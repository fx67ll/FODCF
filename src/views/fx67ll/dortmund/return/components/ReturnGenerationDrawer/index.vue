<template>
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="生成批次详情" :subtitle="drawerSubtitle" icon="el-icon-time"
    tone="green" size="1000px" :loading="loading" feature="return" :level="level"
    :shifted="shifted || manualImportVisible || manualTemplateVisible" @closed="handleClosed">
    <dortmund-detail-card title="批次概览" icon="el-icon-data-analysis" tone="green">
      <dortmund-detail-block variant="metric" tone="green" :items="generationMetricItems" />
    </dortmund-detail-card>

    <dortmund-detail-card title="批次生命周期" icon="el-icon-time" tone="green" subtitle="独立追踪任务创建、证据流程与批次完成节点">
      <dortmund-detail-block variant="timeline" tone="green" :items="generationLifecycle" />
      <el-alert v-if="generationDetail.generationStatus === '2'" class="return-detail-alert-block" type="error"
        :closable="false" show-icon :title="generationDetail.generationRemark || '生成失败，没有产生可用的半截数据。'" />
      <el-alert v-if="generationDetail.generationStatus === '3'" class="return-detail-alert-block" type="warning"
        :closable="false" show-icon title="人工AI任务已创建。导出任务已内嵌完整处理提示词，交给第三方AI后再导入标准化结果完成批次。" />
      <el-alert v-if="generationDetail.aiEvidenceError" class="return-detail-alert-block" type="error" :closable="false"
        show-icon :title="`证据流程：${generationDetail.aiEvidenceError}`" />
    </dortmund-detail-card>

    <dortmund-detail-card v-if="showAiWorkflow" title="AI分析工作流" icon="el-icon-share" tone="green"
      subtitle="追溯规划、检索、分析、校验与落库；异常和偏置会给出诊断提示">
      <return-ai-workflow :generation="generationDetail" :can-view-raw="hasRemarkQueryPermission" />
    </dortmund-detail-card>

    <manual-ai-task-panel :generation-id="generationDetail.generationId || null"
      :generation-code="generationDetail.generationCode || ''"
      :generation-status="generationDetail.generationStatus || null"
      :result-source="generationDetail.resultSource || ''" :generated-count="generationDetail.generatedCount || 0"
      @open-import="handleManualPanelImport" @open-template="handleManualTemplateOpen" />

    <dortmund-detail-card v-if="generationInputSummary" title="业务输入摘要" icon="el-icon-document" tone="green">
      <pre class="generation-input-summary">{{ generationInputSummary }}</pre>
    </dortmund-detail-card>

    <dortmund-detail-card title="批次组合" icon="el-icon-collection-tag" tone="green"
      :subtitle="`共 ${(generationDetail.combinations || []).length} 条`">
      <el-table :data="generationDetail.combinations || []" size="small" empty-text="暂无组合"
        class="generation-combination-table">
        <el-table-column label="回报组合标题" prop="combinationTitle" align="left" header-align="left" width="230"
          show-overflow-tooltip class-name="dortmund-long-text-cell" />
        <el-table-column label="预计回报" header-align="center" align="center" prop="estimatedReturn" width="80" />
        <el-table-column label="偏差金额" header-align="center" align="center" prop="deviationAmount" width="90">
          <template slot-scope="scope">
            <span :class="['deviation-amount', deviationTone(scope.row.deviationAmount)]">
              <i v-if="deviationIcon(scope.row.deviationAmount)" :class="deviationIcon(scope.row.deviationAmount)"></i>
              {{ formatMoneyDisplay(scope.row.deviationAmount) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="AI置信度" header-align="center" align="center" prop="aiConfidence" width="90">
          <template slot-scope="scope">{{ formatConfidence(scope.row.aiConfidence) }}</template>
        </el-table-column>
        <el-table-column label="AI风险提示" align="left" header-align="left" prop="riskNotes" min-width="180"
          show-overflow-tooltip class-name="dortmund-long-text-cell" />
        <el-table-column label="采用状态" header-align="center" align="center" prop="adoptedFlag" width="80" fixed="right">
          <template slot-scope="scope">
            <el-tag :type="scope.row.adoptedFlag === 'Y' ? 'success' : 'info'" size="mini">
              {{ scope.row.adoptedFlag === "Y" ? "已采用" : "未采用" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="核验状态" header-align="center" align="center" prop="verificationStatus" width="90"
          fixed="right">
          <template slot-scope="scope">
            <dortmund-verification-status-tag :status="scope.row.verificationStatus" />
          </template>
        </el-table-column>
        <el-table-column label="操作" header-align="center" align="center" class-name="dortmund-action-column" width="110"
          fixed="right">
          <template slot-scope="scope">
            <dortmund-action-button label="查看" icon="el-icon-document" action="detail"
              @click="handleViewCombination(scope.row)" />
            <dortmund-action-button v-if="scope.row.adoptedFlag !== 'Y'" label="采用" icon="el-icon-check" action="adopt"
              :disabled="Boolean(scope.row.planLinked)" :title="scope.row.planLinked ? '已被方案计划引用，不能调整采用状态' : '采用'"
              :loading="reviewingId === scope.row.combinationId" v-hasPermi="['dortmund:return:review']"
              @click="handleReview(scope.row, 'Y')" />
            <dortmund-action-button v-else label="不采用" icon="el-icon-close" action="reject"
              :disabled="Boolean(scope.row.planLinked)" :title="scope.row.planLinked ? '已被方案计划引用，不能调整采用状态' : '不采用'"
              :loading="reviewingId === scope.row.combinationId" v-hasPermi="['dortmund:return:review']"
              @click="handleReview(scope.row, 'N')" />
          </template>
        </el-table-column>
      </el-table>
    </dortmund-detail-card>

    <template slot="footer">
      <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="drawerVisible = false">关闭</el-button>
    </template>

    <manual-ai-import-drawer :visible.sync="manualImportVisible"
      :generation-id="manualImportContext.generationId || null"
      :generation-code="manualImportContext.generationCode || ''"
      :generation-status="manualImportContext.generationStatus || null"
      :result-source="manualImportContext.resultSource || ''" :generated-count="manualImportContext.generatedCount || 0"
      :level="nestedDrawerLevel" @imported="handleManualImported" />
    <manual-ai-template-drawer :visible.sync="manualTemplateVisible" :initial-tab="manualTemplateTab"
      :level="nestedDrawerLevel" />
  </dortmund-detail-drawer>
</template>

<script>
import { checkPermi } from "@/utils/common/permission";
import { formatMoneyDisplay } from "@/utils/fx67ll/utils";
import { adoptCombination, getGeneration, rejectCombination } from "@/api/fx67ll/dortmund/returnCombination";
import DortmundDetailDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundDetailBlock from "@/views/fx67ll/dortmund/other/component/DortmundDetailBlock/index";
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import DortmundVerificationStatusTag
  from "@/views/fx67ll/dortmund/other/component/DortmundVerificationStatusTag/index";
import {
  DORTMUND_DRAWER_LAYOUT,
  formatPreferenceDimensionSummary,
  getPreferenceLabel,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";
import ManualAiTaskPanel from "../ManualAiTaskPanel/index";
import ManualAiImportDrawer from "../ManualAiImportDrawer/index";
import ManualAiTemplateDrawer from "../ManualAiTemplateDrawer/index";
import ReturnAiWorkflow from "../ReturnAiWorkflow/index";

export default {
  name: "ReturnGenerationDrawer",
  components: {
    DortmundDetailDrawer, DortmundDetailCard, DortmundDetailBlock, DortmundActionButton,
    DortmundVerificationStatusTag, ManualAiTaskPanel, ManualAiImportDrawer, ManualAiTemplateDrawer,
    ReturnAiWorkflow,
  },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    generationId: {
      type: [String, Number],
      default: null,
    },
    seed: {
      type: Object,
      default: () => ({}),
    },
    level: {
      type: [Number, String],
      default: 1,
    },
    shifted: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      generationDetail: {},
      loading: false,
      requestSequence: 0,
      reviewingId: null,
      manualImportVisible: false,
      manualImportContext: {},
      manualTemplateVisible: false,
      manualTemplateTab: "task-fields",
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
    drawerSubtitle() {
      return this.generationDetail.generationCode
        ? `批次编码 · ${this.generationDetail.generationCode}`
        : "查看批次状态、业务输入与生成组合";
    },
    hasRemarkQueryPermission() {
      return checkPermi(["dortmund:return:remark:query"]);
    },
    nestedDrawerLevel() {
      const currentLevel = Number.parseInt(this.level, 10);
      const normalizedLevel = Number.isFinite(currentLevel) ? currentLevel : 1;
      return Math.min(DORTMUND_DRAWER_LAYOUT.maxLevel, Math.max(1, normalizedLevel) + 1);
    },
    isManualGeneration() {
      return ["M", "L"].includes(String(this.generationDetail.resultSource || ""));
    },
    showAiWorkflow() {
      if (!this.generationDetail.generationId || this.isManualGeneration) return false;
      return String(this.generationDetail.generationStatus || "") !== "3";
    },
    generationMetricItems() {
      return [
        { label: "生成模式", value: this.formatGenerationMode(this.generationDetail.generationMode), icon: "el-icon-magic-stick" },
        {
          label: "批次状态",
          value: this.formatGenerationStatus(this.generationDetail.generationStatus),
          icon: "el-icon-data-analysis",
          state: this.generationDetail.generationStatus === "1"
            ? "success" : (this.generationDetail.generationStatus === "2" ? "danger" : "warning"),
        },
        { label: "结果来源", value: this.formatResultSource(this.generationDetail.resultSource), icon: "el-icon-connection" },
        { label: "基础金额", value: this.generationDetail.inputAmount || "-", icon: "el-icon-money" },
        { label: "目标金额", value: this.generationDetail.targetAmount || "-", icon: "el-icon-aim" },
        { label: "组合数", value: this.generationDetail.generatedCount || 0, icon: "el-icon-collection-tag" },
        {
          label: "完成时间",
          value: this.parseTime(this.generationDetail.finishedTime, "{y}-{m}-{d} {h}:{i}:{s}") || "-",
          icon: "el-icon-time",
        },
      ];
    },
    generationLifecycle() {
      const items = [
        {
          label: "任务创建",
          value: this.parseTime(this.generationDetail.createTime, "{y}-{m}-{d} {h}:{i}:{s}") || "-",
          icon: "el-icon-time",
        },
        {
          label: "批次完成",
          value: this.parseTime(this.generationDetail.finishedTime, "{y}-{m}-{d} {h}:{i}:{s}") || "-",
          icon: "el-icon-circle-check",
          state: this.generationDetail.generationStatus === "1" ? "success" : "warning",
        },
      ];
      if (!this.isManualGeneration) {
        items.splice(1, 0, {
          label: "证据流程",
          value: this.generationDetail.generationMode === "A"
            ? this.formatEvidenceStatus(this.generationDetail.aiEvidenceStatus) : "非AI模式",
          icon: "el-icon-share",
          state: this.generationDetail.aiEvidenceError ? "danger" : "success",
        });
      }
      return items;
    },
    generationInputSummary() {
      const snapshot = this.generationDetail.requestSnapshot;
      if (!snapshot) return "";
      try {
        const value = JSON.parse(snapshot);
        const dimensionSummary = formatPreferenceDimensionSummary(value.preferenceDimensions);
        return `模式：${this.formatGenerationMode(value.generationMode)}\n偏好：${getPreferenceLabel(value.preferenceCode)}`
          + `${dimensionSummary ? `\n组合维度：${dimensionSummary}` : ""}`
          + `\n基础金额：${value.inputAmount}\n目标金额：${value.targetAmount}\n比赛：已选 ${(value.matchIds || []).length} 场`;
      } catch (error) {
        return snapshot;
      }
    },
  },
  watch: {
    visible(value) {
      if (value) this.loadDetail();
    },
    generationId() {
      if (this.visible) this.loadDetail();
    },
  },
  methods: {
    normalizePositiveId(value) {
      const id = Number(value);
      return Number.isInteger(id) && id > 0 ? id : null;
    },
    loadDetail() {
      const generationId = this.normalizePositiveId(this.generationId);
      if (!generationId) {
        this.generationDetail = {};
        return Promise.resolve();
      }
      const seedMatches = this.seed && this.normalizePositiveId(this.seed.generationId) === generationId;
      this.generationDetail = seedMatches ? { ...this.seed } : { generationId };
      return this.refreshDetail(true);
    },
    refreshDetail(showLoading = false) {
      const generationId = this.normalizePositiveId(this.generationId);
      if (!generationId) return Promise.resolve();
      const requestSequence = this.requestSequence + 1;
      this.requestSequence = requestSequence;
      if (showLoading) this.loading = true;
      return getGeneration(generationId).then((response) => {
        if (requestSequence !== this.requestSequence) return;
        this.generationDetail = { ...this.generationDetail, ...((response && response.data) || {}) };
      }).catch(() => {
        // 保留列表行快照，接口异常时详情抽屉仍可展示基础上下文。
      }).finally(() => {
        if (showLoading && requestSequence === this.requestSequence) this.loading = false;
      });
    },
    handleViewCombination(combination) {
      const combinationId = this.normalizePositiveId(combination && combination.combinationId);
      if (!combinationId) {
        this.$modal.msgWarning("该候选组合尚未生成有效编号，请等待批次完成或刷新后重试");
        return;
      }
      this.$emit("view-combination", {
        combination: { ...combination, combinationId },
        batch: { ...this.generationDetail },
      });
    },
    handleReview(combination, adoptedFlag) {
      const action = adoptedFlag === "Y" ? "采用" : "不采用";
      this.$modal.confirm(`确认${action}组合「${combination.combinationTitle || combination.combinationCode}」？`).then(() => {
        this.reviewingId = combination.combinationId;
        return adoptedFlag === "Y"
          ? adoptCombination(combination.combinationId)
          : rejectCombination(combination.combinationId);
      }).then(() => {
        this.$modal.msgSuccess(`${action}成功`);
        return this.refreshDetail(false).then(() => {
          this.$emit("changed", { combinationId: combination.combinationId, adoptedFlag });
        });
      }).catch(() => {
      }).finally(() => {
        this.reviewingId = null;
      });
    },
    handleManualPanelImport(context) {
      this.manualImportContext = { ...(context || {}) };
      this.manualImportVisible = true;
    },
    handleManualTemplateOpen(tab) {
      this.manualTemplateTab = tab || "task-fields";
      this.manualTemplateVisible = true;
    },
    handleManualImported() {
      this.refreshDetail(false).then(() => {
        this.$emit("changed", { source: "manual-import" });
      });
    },
    handleClosed() {
      this.$emit("closed");
    },
    formatMoneyDisplay(value) {
      return formatMoneyDisplay(value);
    },
    formatGenerationMode(value) {
      const labels = { S: "主观模式", A: "AI 模式", M: "方案手动补充" };
      return labels[value] || "-";
    },
    formatGenerationStatus(value) {
      const labels = { 0: "处理中", 1: "成功", 2: "失败", 3: "待人工导入" };
      return labels[value] || "-";
    },
    formatResultSource(value) {
      if (value === "A") return "自动AI";
      if (value === "M") return "人工AI";
      if (value === "L") return "方案手动补充";
      return "-";
    },
    formatEvidenceStatus(value) {
      const labels = { N: "不适用", P: "规划/检索中", R: "检索完成", S: "证据已固化", F: "失败" };
      return labels[value] || "-";
    },
    formatConfidence(value) {
      return value == null ? "-" : `${value}%`;
    },
    deviationTone(value) {
      const numericValue = Number(value);
      if (!Number.isFinite(numericValue) || numericValue === 0) return "is-zero";
      return numericValue > 0 ? "is-positive" : "is-negative";
    },
    deviationIcon(value) {
      const tone = this.deviationTone(value);
      if (tone === "is-positive") return "el-icon-top";
      if (tone === "is-negative") return "el-icon-bottom";
      return "";
    },
  },
};
</script>

<style lang="scss" scoped>
.generation-input-summary {
  padding: 14px 16px;
  margin: 0;
  overflow: auto;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.6;
  color: #44604f;
  white-space: pre-wrap;
  background: #fafcfb;
  border: 1px solid #e2eee7;
  border-radius: 8px;
}

.return-detail-alert-block {
  margin-top: 10px;
}

.generation-combination-table {
  min-width: 900px;

  ::v-deep th.el-table__cell {
    color: #53635b;
    background: #f4f8f5;
  }

  ::v-deep .el-table__row:hover>td.el-table__cell {
    background: #f3fbf6;
  }
}

.deviation-amount {
  display: inline-flex;
  gap: 3px;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-variant-numeric: tabular-nums;

  i {
    font-size: 12px;
  }

  &.is-positive {
    color: #ff5a5f;
  }

  &.is-negative {
    color: #2ecc71;
  }

  &.is-zero {
    font-weight: 400;
    color: #999;
  }
}
</style>
