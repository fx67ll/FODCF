<template>
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="回报组合详情" :subtitle="subtitle" icon="el-icon-connection"
    tone="green" size="780px" :loading="loading" feature="return" :level="level">
    <return-manual-result v-if="isManual" :combination="detail" :batch="batchContext"
      :can-view-reason="hasRemarkQueryPermission" />
    <return-analysis-result v-else :combination="detail" :batch="batchContext"
      :can-view-reason="hasRemarkQueryPermission" />

    <dortmund-odds-statistics-panel :rows="detail.oddsStatistics || []" title="组合倍率选择统计"
      subtitle="逐场展示组合已选倍率、倍率快照与比赛赛果，数据由后端 SQL 聚合返回" />

    <dortmund-actual-metrics-editor :combination="detail" :locked="Boolean(detail.planLinked)"
      @saved="handleActualMetricsSaved" />

    <dortmund-detail-card v-if="hasImageQueryPermission" title="组合图片" icon="el-icon-picture-outline" tone="amber"
      icon-variant="voucher">
      <dortmund-return-image-upload :combination-id="detail.combinationId || null" :images="detail.images || []"
        :adopted-flag="detail.adoptedFlag || ''" :can-upload="hasImageUploadPermission"
        @changed="refreshDetail(false)" />
    </dortmund-detail-card>

    <template slot="footer">
      <el-tooltip :disabled="!detail.planLinked" content="已被方案计划引用的回报组合不能调整采用状态" placement="top">
        <span class="return-detail-review-action">
          <el-button type="success" plain icon="el-icon-check"
            :disabled="Boolean(detail.planLinked) || detail.adoptedFlag === 'Y' || reviewing" :loading="reviewing"
            v-hasPermi="['dortmund:return:review']" @click="submitReview('Y')">采用</el-button>
        </span>
      </el-tooltip>
      <el-tooltip :disabled="!detail.planLinked" content="已被方案计划引用的回报组合不能调整为不采用" placement="top">
        <span class="return-detail-review-action">
          <el-button type="danger" plain icon="el-icon-close"
            :disabled="Boolean(detail.planLinked) || detail.adoptedFlag !== 'Y' || reviewing" :loading="reviewing"
            v-hasPermi="['dortmund:return:review']" @click="submitReview('N')">不采用</el-button>
        </span>
      </el-tooltip>
      <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="drawerVisible = false">关闭</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import { checkPermi } from "@/utils/common/permission";
import {
  adoptCombination,
  getCombination,
  getGeneration,
  rejectCombination,
} from "@/api/fx67ll/dortmund/returnCombination";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundActualMetricsEditor
  from "@/views/fx67ll/dortmund/other/component/DortmundActualMetricsEditor/index";
import DortmundOddsStatisticsPanel
  from "@/views/fx67ll/dortmund/other/component/DortmundOddsStatisticsPanel/index";
import ReturnManualResult from "@/views/fx67ll/dortmund/return/components/ReturnManualResult/index";
import ReturnAnalysisResult from "@/views/fx67ll/dortmund/return/components/ReturnAnalysisResult/index";
import DortmundReturnImageUpload from "@/views/fx67ll/dortmund/other/component/DortmundReturnImageUpload/index";

export default {
  name: "DortmundReturnCombinationDetailDrawer",
  components: {
    DortmundDetailDrawer, DortmundDetailCard, ReturnManualResult, ReturnAnalysisResult,
    DortmundReturnImageUpload, DortmundActualMetricsEditor, DortmundOddsStatisticsPanel
  },
  props: {
    visible: { type: Boolean, default: false },
    combinationId: { type: [Number, String], default: null },
    snapshot: { type: Object, default: () => ({}) },
    // 由列表直接打开时为 1，由方案或已采用组合抽屉继续下钻时为 2 或 3。
    level: { type: [Number, String], default: 1 },
  },
  data() {
    return {
      loading: false,
      reviewing: false,
      detail: {},
      batch: {},
    };
  },
  computed: {
    drawerVisible: {
      get() {
        return this.visible;
      },
      set(value) {
        this.$emit("update:visible", value);
      },
    },
    subtitle() {
      if (this.detail.combinationCode) {
        return `组合编码 · ${this.detail.combinationCode}`;
      }
      return this.isManual ? "查看组合指标、第三方AI分析与逐场理由"
        : "查看组合指标、证据链、图片与逐场明细";
    },
    batchContext() {
      if (!this.batch || !this.detail) {
        return null;
      }
      return this.batch.generationId && String(this.batch.generationId) === String(this.detail.generationId)
        ? this.batch : null;
    },
    isManual() {
      const source = String(this.detail.resultSource || this.batch.resultSource || "");
      return ["M", "L"].includes(source);
    },
    hasImageQueryPermission() {
      return checkPermi(["dortmund:return:image:query"]);
    },
    hasImageUploadPermission() {
      return checkPermi(["dortmund:return:image:upload"]);
    },
    hasRemarkQueryPermission() {
      return checkPermi(["dortmund:return:remark:query"]);
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.refreshDetail(true);
      }
    },
    combinationId(value) {
      if (this.visible && value) {
        this.refreshDetail(true);
      }
    },
  },
  methods: {
    normalizeCombinationId(value) {
      const id = Number(value);
      return Number.isInteger(id) && id > 0 ? id : null;
    },
    refreshDetail(showLoading = true) {
      const targetId = this.combinationId || (this.snapshot && this.snapshot.combinationId)
        || (this.detail && this.detail.combinationId);
      const normalizedId = this.normalizeCombinationId(targetId);
      if (!normalizedId) {
        this.detail = { ...(this.snapshot || {}) };
        this.batch = {};
        return Promise.resolve();
      }
      const snapshot = { ...(this.snapshot || {}), ...(this.detail || {}) };
      if (showLoading) {
        this.loading = true;
      }
      return getCombination(normalizedId).then((response) => {
        this.detail = { ...snapshot, ...((response && response.data) || {}) };
        if (!this.detail.generationId) {
          this.batch = {};
          return null;
        }
        return getGeneration(this.detail.generationId).then((generationResponse) => {
          this.batch = (generationResponse && generationResponse.data) || {};
        }).catch(() => {
          // 批次上下文只增强来源说明，失败不影响组合主体展示。
          this.batch = {};
        });
      }).catch(() => {
        // 请求拦截器已经提示错误；保留打开前的列表快照。
      }).finally(() => {
        if (showLoading) {
          this.loading = false;
        }
      });
    },
    // 实际执行数据保存后合并服务端返回值，与回报组合列表详情保持同一展示口径。
    handleActualMetricsSaved(latest) {
      this.detail = { ...this.detail, ...(latest || {}) };
    },
    // 详情内审核复用列表的采用/不采用接口，成功后刷新当前快照并通知上层刷新列表。
    submitReview(adoptedFlag) {
      const combinationId = this.normalizeCombinationId(this.detail.combinationId);
      if (!combinationId || this.reviewing) return;
      if (this.detail.planLinked) {
        this.$modal.msgWarning("该回报组合已被方案计划引用，不能调整采用状态");
        return;
      }
      const action = adoptedFlag === "Y" ? "采用" : "不采用";
      this.$modal.confirm(`确认${action}组合「${this.detail.combinationTitle || this.detail.combinationCode}」？`)
        .then(() => {
          this.reviewing = true;
          return adoptedFlag === "Y" ? adoptCombination(combinationId) : rejectCombination(combinationId);
        }).then(() => {
          this.$modal.msgSuccess(`${action}成功`);
          this.$emit("reviewed", { combinationId, adoptedFlag });
          return this.refreshDetail(false);
        }).catch(() => {
          // 请求拦截器统一展示后端业务错误，例如图片未移除时禁止取消采用。
        }).finally(() => {
          this.reviewing = false;
        });
    },
  },
};
</script>

<style lang="scss" scoped>
.return-detail-review-action {
  display: inline-flex;
  margin-right: 10px;
  vertical-align: middle;
}
</style>
