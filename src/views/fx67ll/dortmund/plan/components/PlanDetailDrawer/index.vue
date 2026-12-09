<template>
  <!-- 方案计划只读详情抽屉（数据由父页面拉取，摘要操作仍在抽屉底部完成） -->
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="方案计划详情" :subtitle="'查看方案正文、关联比赛与摘要操作'"
    icon="el-icon-notebook-2" tone="green" size="950px" :loading="reviewLoading" feature="plan"
    :shifted="combinationDetailVisible || matchDetailVisible || manualDetailVisible || statsMatchDetailVisible || matchListVisible">
    <dortmund-detail-card title="方案内容" icon="el-icon-document" tone="green">
      <div class="plan-detail-metric-groups">
        <section v-for="group in planMetricGroups" :key="group.key" class="plan-detail-metric-group"
          :data-kind="group.key">
          <header class="plan-detail-group-head">
            <span class="plan-detail-group-title"><i :class="group.icon"></i>{{ group.title }}</span>
            <span class="plan-detail-group-note">{{ group.note }}</span>
          </header>
          <div class="plan-detail-metric-grid">
            <article v-for="item in group.items" :key="item.label" class="plan-detail-metric">
              <span>{{ item.label }}</span>
              <strong>{{ item.value }}</strong>
            </article>
          </div>
        </section>
      </div>
      <div class="plan-detail-context-row">
        <span v-for="item in planContextItems" :key="item.label" class="plan-detail-context-item">
          <i :class="item.icon"></i>
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </span>
      </div>
      <section class="plan-detail-copy plan-detail-copy--main">
        <header class="plan-detail-copy-head">
          <span><i class="el-icon-document"></i>方案正文</span>
          <small>计划策略与执行说明</small>
        </header>
        <div class="plan-detail-content">{{ detailModel.planContent || '暂无方案正文' }}</div>
      </section>
      <section class="plan-detail-copy plan-detail-copy--remark">
        <header class="plan-detail-copy-head">
          <span><i class="el-icon-chat-line-square"></i>其他说明</span>
          <small>补充备注</small>
        </header>
        <div class="plan-detail-remark">{{ detailModel.planRemark || '暂无其他说明' }}</div>
      </section>
    </dortmund-detail-card>

    <dortmund-odds-statistics-panel :rows="oddsStatisticsRows" :manual-combination-ids="manualCombinationIds"
      show-combination interactive title="方案倍率选择统计" subtitle="按比赛与倍率赛果去重合并关联组合及手动补充组合的逐场选择，展示倍率快照与来源组合"
      @match-click="openStatsMatchDetail" @combination-click="openStatsCombinationDetail"
      @manual-combination-click="openStatsManualCombinationDetail" />

    <dortmund-detail-card title="关联比赛" icon="el-icon-football" tone="green" :subtitle="`共 ${detailMatches.length} 场`">
      <dortmund-plan-linked-matches-table :matches="detailMatches" :level="1"
        @detail-change="matchDetailVisible = $event" />
    </dortmund-detail-card>

    <dortmund-detail-card title="关联回报组合" icon="el-icon-connection" tone="green"
      :subtitle="`共 ${combinationRows.length} 条`">
      <template slot="extra">
        <dortmund-verification-status-tag v-if="combinationIds.length"
          :status="detailModel.combinationVerificationStatus" />
      </template>
      <el-table :data="combinationRows" v-loading="combinationLoading" size="small" empty-text="暂无关联回报组合"
        class="plan-linked-table">
        <el-table-column label="回报组合标题" prop="combinationTitle" min-width="230" show-overflow-tooltip
          class-name="dortmund-long-text-cell" align="left" />
        <el-table-column label="组合倍率" prop="combinedOdds" width="100" align="center" />
        <el-table-column label="预计回报" prop="estimatedReturn" width="110" align="center">
          <template slot-scope="scope">{{ formatMoneyDisplay(scope.row.estimatedReturn) }}</template>
        </el-table-column>
        <el-table-column label="场次" prop="matchCount" width="80" align="center">
          <template slot-scope="scope">
            <button v-if="scope.row.matchCount > 0" type="button" class="plan-match-count-button"
              :title="`查看组合内 ${scope.row.matchCount} 场比赛`" @click.stop="openMatchList(scope.row)">
              {{ scope.row.matchCount }}
            </button>
            <span v-else class="plan-match-count-zero">0</span>
          </template>
        </el-table-column>
        <el-table-column label="核验状态" prop="verificationStatus" width="100" align="center">
          <template slot-scope="scope">
            <dortmund-verification-status-tag :status="scope.row.verificationStatus" />
          </template>
        </el-table-column>
        <el-table-column label="操作" align="center" class-name="dortmund-action-column" width="136" fixed="right">
          <template slot-scope="scope">
            <dortmund-action-button label="核验" icon="el-icon-circle-check" action="review"
              :loading="verifyingId === scope.row.combinationId" @click="quickVerify(scope.row)"
              v-hasPermi="['dortmund:return:review']" />
            <dortmund-action-button label="详情" icon="el-icon-document" action="detail"
              @click="openCombinationDetail(scope.row)" />
          </template>
        </el-table-column>
      </el-table>
    </dortmund-detail-card>

    <dortmund-detail-card title="手动补充回报组合" icon="el-icon-magic-stick" tone="green"
      :subtitle="`共 ${manualCombinationRows.length} 条，参与方案六项指标汇总`">
      <el-table :data="manualCombinationRows" size="small" empty-text="暂无手动补充回报组合" class="plan-linked-table">
        <el-table-column label="组合标题" prop="combinationTitle" min-width="160" show-overflow-tooltip
          class-name="dortmund-long-text-cell" align="left" />
        <el-table-column label="组合倍率" prop="combinedOdds" width="92" align="center" />
        <el-table-column label="预计回报" width="104" align="center">
          <template slot-scope="scope">{{ formatMoneyDisplay(scope.row.estimatedReturn) }}</template>
        </el-table-column>
        <el-table-column label="实际回报" width="104" align="center">
          <template slot-scope="scope">{{ formatMoneyDisplay(scope.row.actualReturn) }}</template>
        </el-table-column>
        <el-table-column label="场次" width="72" align="center">
          <template slot-scope="scope">
            <button v-if="countRowMatches(scope.row)" type="button" class="plan-match-count-button"
              :title="`查看组合内 ${countRowMatches(scope.row)} 场比赛`" @click.stop="openMatchList(scope.row)">
              {{ countRowMatches(scope.row) }}
            </button>
            <span v-else class="plan-match-count-zero">0</span>
          </template>
        </el-table-column>
        <el-table-column label="凭证" width="72" align="center">
          <template slot-scope="scope">{{ countManualImages(scope.row) }} 张</template>
        </el-table-column>
        <el-table-column label="操作" align="center" class-name="dortmund-action-column" width="104" fixed="right">
          <template slot-scope="scope">
            <dortmund-action-button label="详情" icon="el-icon-document" action="detail"
              @click="openManualCombinationDetail(scope.row)" />
          </template>
        </el-table-column>
      </el-table>
    </dortmund-detail-card>
    <dortmund-return-combination-detail-drawer :visible.sync="combinationDetailVisible"
      :combination-id="selectedCombinationId" :snapshot="selectedCombination" :level="2" />
    <dortmund-match-detail-drawer :visible.sync="statsMatchDetailVisible" :match-id="statsMatchId"
      :snapshot="statsMatchSnapshot" :level="2" />
    <dortmund-linked-matches-drawer :visible.sync="matchListVisible" :matches="matchListRows"
      :loading="matchListLoading" :context-label="matchListContext" :level="2" subtitle="查看该回报组合包含的比赛场次、赛果与倍率快照"
      empty-text="该回报组合暂未关联比赛" />
    <dortmund-manual-combination-drawer :visible.sync="manualDetailVisible" mode="view" :plan-id="detailModel.planId"
      :combination="selectedManualCombination" />
    <template slot="footer">
      <el-button v-if="hasSummaryPermission" type="primary" plain icon="el-icon-document-copy" :loading="summaryLoading"
        @click="$emit('copy-summary')">复制摘要</el-button>
      <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="drawerVisible = false">关闭</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundPlanLinkedMatchesTable
  from "@/views/fx67ll/dortmund/other/component/DortmundPlanLinkedMatchesTable/index";
import DortmundReturnCombinationDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundReturnCombinationDetailDrawer/index";
import DortmundMatchDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundMatchDetailDrawer/index";
import DortmundVerificationStatusTag
  from "@/views/fx67ll/dortmund/other/component/DortmundVerificationStatusTag/index";
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import DortmundOddsStatisticsPanel
  from "@/views/fx67ll/dortmund/other/component/DortmundOddsStatisticsPanel/index";
import DortmundManualCombinationDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundManualCombinationDrawer/index";
import DortmundLinkedMatchesDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundLinkedMatchesDrawer/index";
import { getCombination, verifyCombination } from "@/api/fx67ll/dortmund/returnCombination";
import { formatMoneyDisplay } from "@/utils/fx67ll/utils";
import { formatAuditActor } from "@/views/fx67ll/dortmund/other/utils/audit";

export default {
  name: "PlanDetailDrawer",
  dicts: ["sys_notice_status", "fx67ll_match_result", "fx67ll_dortmund_odds_type"],
  components: {
    DortmundDetailDrawer,
    DortmundDetailCard,
    DortmundPlanLinkedMatchesTable,
    DortmundReturnCombinationDetailDrawer,
    DortmundMatchDetailDrawer,
    DortmundVerificationStatusTag,
    DortmundActionButton,
    DortmundOddsStatisticsPanel,
    DortmundManualCombinationDrawer,
    DortmundLinkedMatchesDrawer,
  },
  data() {
    return {
      combinationRows: [],
      combinationLoading: false,
      combinationLoadSerial: 0,
      combinationDetailVisible: false,
      selectedCombinationId: null,
      selectedCombination: null,
      manualDetailVisible: false,
      selectedManualCombination: {},
      matchDetailVisible: false,
      matchListVisible: false,
      matchListLoading: false,
      matchListRows: [],
      matchListContext: "",
      statsMatchDetailVisible: false,
      statsMatchId: null,
      statsMatchSnapshot: {},
      verifyingId: null,
    };
  },
  computed: {
    planExpectedMetrics() {
      return [
        { label: '预计本金', value: this.formatAmountZero(this.detailModel.planExpectedPrincipal) },
        { label: '预计倍率', value: this.displayNumber(this.detailModel.planExpectedOdds) },
        { label: '预计回报', value: this.formatAmountZero(this.detailModel.planExpectedReturn) },
      ];
    },
    planActualMetrics() {
      return [
        { label: '实际本金', value: this.formatAmountZero(this.detailModel.planActualPrincipal) },
        { label: '实际倍率', value: this.displayNumber(this.detailModel.planActualOdds) },
        { label: '实际回报', value: this.formatAmountZero(this.detailModel.planActualReturn) },
      ];
    },
    planMetricGroups() {
      return [
        { key: 'expected', title: '预计口径', note: '目标值与手工修正', icon: 'el-icon-data-line', items: this.planExpectedMetrics },
        { key: 'actual', title: '实际口径', note: '结算后的真实数据', icon: 'el-icon-finished', items: this.planActualMetrics },
      ];
    },
    // 列表快照可能由旧版空值格式化逻辑把集合字段写成短横线，详情展示统一还原为数组。
    detailMatches() {
      return Array.isArray(this.detailModel.matches) ? this.detailModel.matches : [];
    },
    oddsStatisticsRows() {
      return Array.isArray(this.detailModel.oddsStatistics) ? this.detailModel.oddsStatistics : [];
    },
    combinationIds() {
      return Array.isArray(this.detailModel.combinationIds) ? this.detailModel.combinationIds : [];
    },
    manualCombinationRows() {
      return Array.isArray(this.detailModel.manualCombinations) ? this.detailModel.manualCombinations : [];
    },
    manualCombinationIds() {
      return this.manualCombinationRows
        .map((combination) => combination && combination.combinationId)
        .filter((combinationId) => combinationId !== null && combinationId !== undefined);
    },
    planContextItems() {
      // 关联比赛之后紧接着展示组合数量和记录更新人，便于从方案摘要直接核对关联规模与最近维护者。
      const regularCount = this.combinationIds.length || this.combinationRows.length;
      return [
        { label: '关联比赛', value: this.detailMatches.length + ' 场', icon: 'el-icon-football' },
        { label: '关联回报组合', value: `${regularCount} + ${this.manualCombinationRows.length} 条`, icon: 'el-icon-connection' },
        { label: '记录更新人', value: formatAuditActor(this.detailModel.updateBy), icon: 'el-icon-user' },
        { label: '最近更新', value: this.parseTime(this.detailModel.updateTime, '{y}-{m}-{d} {h}:{i}:{s}') || '-', icon: 'el-icon-refresh' },
      ];
    },
    // 将父页面开关代理到共享详情抽屉
    drawerVisible: {
      get() {
        return this.visible;
      },
      set(value) {
        this.$emit("update:visible", value);
      },
    },
  },
  watch: {
    visible(value) {
      if (value) {
        this.loadCombinationRows();
      }
    },
    "detailModel.combinationIds": {
      handler() {
        if (this.visible) {
          this.loadCombinationRows();
        }
      },
      deep: true,
    },
  },
  props: {
    // 抽屉开关（父页面 .sync 维护）
    visible: {
      type: Boolean,
      default: false,
    },
    // 完整只读详情（父页面拉取，拉取前为空对象兜底）
    detailModel: {
      type: Object,
      default: () => ({}),
    },
    // 详情加载状态
    reviewLoading: {
      type: Boolean,
      default: false,
    },
    // 是否拥有方案计划摘要权限
    hasSummaryPermission: {
      type: Boolean,
      default: false,
    },
    // 复制摘要前的刷新请求状态
    summaryLoading: {
      type: Boolean,
      default: false,
    },
  },
  methods: {
    formatMoneyDisplay(value) {
      return formatMoneyDisplay(value);
    },
    // 详情口径中的金额缺失时统一展示 0，不再使用短横线占位。
    formatAmountZero(value) {
      const displayValue = formatMoneyDisplay(value);
      return !displayValue || displayValue === "-" ? "0" : displayValue;
    },
    displayNumber(value) {
      return value === null || value === undefined || value === "" || value === "-" ? 0 : value;
    },
    // 详情接口只返回组合主键；按主键补全标题和指标，供只读抽屉展示与打开详情。
    loadCombinationRows() {
      const ids = [...new Set(this.combinationIds.filter((id) => id !== null && id !== undefined))];
      const loadSerial = ++this.combinationLoadSerial;
      if (!ids.length) {
        this.combinationRows = [];
        this.combinationLoading = false;
        return Promise.resolve();
      }
      this.combinationLoading = true;
      return Promise.all(ids.map((combinationId) => getCombination(combinationId)
        .then((response) => ({ combinationId, ...((response && response.data) || {}) }))
        .catch(() => ({ combinationId, combinationTitle: "未命名组合" }))))
        .then((rows) => {
          if (loadSerial === this.combinationLoadSerial) {
            this.combinationRows = rows;
          }
        })
        .finally(() => {
          if (loadSerial === this.combinationLoadSerial) {
            this.combinationLoading = false;
          }
        });
    },
    openCombinationDetail(row) {
      if (!row || row.combinationId === null || row.combinationId === undefined) {
        return;
      }
      this.selectedCombination = { ...row };
      this.selectedCombinationId = row.combinationId;
      this.combinationDetailVisible = true;
    },
    // 场次列打开独立比赛清单；缺少快照时按组合主键补齐，不复用组合详情抽屉。
    openMatchList(row) {
      if (!row) return;
      const label = row.combinationTitle || row.combinationCode || row.combinationId || "当前组合";
      this.matchListContext = `回报组合「${label}」`;
      this.matchListRows = this.extractMatchRows(row);
      this.matchListVisible = true;
      if (this.matchListRows.length || row.combinationId === null || row.combinationId === undefined) {
        this.matchListLoading = false;
        return;
      }
      this.matchListLoading = true;
      getCombination(row.combinationId).then((response) => {
        this.matchListRows = this.extractMatchRows(response && response.data);
      }).catch(() => {
        // 统一异常提示由请求拦截器处理，抽屉保留空态。
      }).finally(() => {
        this.matchListLoading = false;
      });
    },
    extractMatchRows(source) {
      const detail = source || {};
      let matches = [];
      if (Array.isArray(detail.matches)) {
        matches = detail.matches;
      } else if (Array.isArray(detail.matchList)) {
        matches = detail.matchList;
      } else if (Array.isArray(detail.oddsStatistics)) {
        matches = detail.oddsStatistics;
      }
      const seen = new Set();
      return matches.filter((match) => {
        if (!match) return false;
        const key = match.matchId ?? [
          match.homeTeamName || "",
          match.awayTeamName || "",
          match.matchTime || "",
        ].join("|");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    },
    // 手动补充组合可能来自旧快照，场次字段统一先还原为数组再计数。
    countRowMatches(row) {
      return this.extractMatchRows(row).length;
    },
    // 倍率统计中的比赛与来源组合均可点击，直接打开对应详情抽屉，不离开方案详情。
    openStatsMatchDetail(row) {
      if (!row || row.matchId === null || row.matchId === undefined) {
        return;
      }
      this.statsMatchSnapshot = { ...row };
      this.statsMatchId = row.matchId;
      this.statsMatchDetailVisible = true;
    },
    openStatsCombinationDetail(row) {
      this.openCombinationDetail(row);
    },
    // 手动补充组合没有通用组合详情契约，按主键回查方案详情快照后打开专用只读抽屉。
    openStatsManualCombinationDetail(row) {
      if (!row || row.combinationId === null || row.combinationId === undefined) {
        return;
      }
      const combination = this.manualCombinationRows.find((item) => (
        item && String(item.combinationId) === String(row.combinationId)
      ));
      this.selectedManualCombination = { ...(combination || row) };
      this.manualDetailVisible = true;
    },
    openManualCombinationDetail(row) {
      this.selectedManualCombination = { ...(row || {}) };
      this.manualDetailVisible = true;
    },
    countManualImages(row) {
      return Array.isArray(row.images) ? row.images.length : 0;
    },
    // 方案详情内快捷核验：确认后按当前赛果重新核验，并把最新状态合并回当前行。
    quickVerify(row) {
      if (!row || row.combinationId === null || row.combinationId === undefined || this.verifyingId) {
        return;
      }
      const label = row.combinationTitle || row.combinationCode || row.combinationId;
      const confirmMessage = row.verificationStatus === "Y" || row.verificationStatus === "N"
        ? `该记录已经核验过，是否重新核验「${label}」？`
        : `确认按当前倍率赛果核验回报组合「${label}」？`;
      this.$modal.confirm(confirmMessage).then(() => {
        this.verifyingId = row.combinationId;
        return verifyCombination(row.combinationId);
      }).then(() => getCombination(row.combinationId)).then((response) => {
        const latest = (response && response.data) || {};
        const target = this.combinationRows.find((item) => item.combinationId === row.combinationId);
        if (target) {
          Object.assign(target, latest);
        }
        this.$modal.msgSuccess("赛果核验完成");
        this.$emit("combination-updated", latest);
      }).catch(() => {
        // 取消确认或接口异常均保持当前列表，由统一拦截器提示业务错误。
      }).finally(() => {
        this.verifyingId = null;
      });
    },
  },
};
</script>

<style lang="scss" scoped>
.plan-linked-table {
  overflow: hidden;
  border: 1px solid #e3eee8;
  border-radius: 10px;

  &::before {
    display: none;
  }

  ::v-deep .el-table__header-wrapper th,
  ::v-deep .el-table__fixed-header-wrapper th {
    font-weight: 600;
    color: #44604f;
    background-color: #f3f9f5;
    border-bottom: 1px solid #e3eee8;
  }

  ::v-deep .el-table__body td.el-table__cell {
    border-bottom: 1px solid #f0f5f2;
  }

  ::v-deep .el-table__body tr {
    transition: background-color 0.18s ease;
  }

  ::v-deep .el-table__body tr:hover>td.el-table__cell {
    background-color: #f0faf4;
  }

  ::v-deep .el-table__body td.el-table__cell .cell {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ::v-deep .dortmund-action-column .cell {
    display: flex;
    justify-content: center;
  }
}

/* 场次数字统一为可下钻按钮，与回报组合列表和方案列表保持同一交互语义。 */
.plan-match-count-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  min-height: 27px;
  padding: 3px 9px;
  font-size: 13px;
  font-weight: 720;
  color: #23995a;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
  transition: color .22s ease, background-color .22s ease, box-shadow .28s ease, transform .18s ease;

  &:hover,
  &:focus-visible {
    color: #177b48;
    background: #e9f9f0;
    box-shadow: 0 5px 13px rgba(46, 204, 113, .18), inset 0 0 0 1px #cdecdd;
    outline: none;
    transform: translateY(-2px);
  }

  &:active {
    transform: translateY(0) scale(.95);
  }
}

.plan-match-count-zero {
  font-size: 13px;
  font-weight: 700;
  color: #a4b0aa;
}

.plan-detail-metric-groups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.plan-detail-metric-group {
  padding: 14px;
  background: #f7fbf8;
  border: 1px solid #e3eee7;
  border-radius: 12px;
}

.plan-detail-metric-group[data-kind='actual'] {
  background: #fffbf5;
  border-color: #f0e4d3;
}

.plan-detail-group-head {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 11px;
}

.plan-detail-group-title {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  font-weight: 720;
  color: #2f6350;
}

.plan-detail-group-title i {
  font-size: 13px;
}

.plan-detail-metric-group[data-kind='actual'] .plan-detail-group-title {
  color: #8b6240;
}

.plan-detail-group-note {
  font-size: 10px;
  color: #8a9791;
}

.plan-detail-metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.plan-detail-metric {
  min-width: 0;
  padding: 10px 11px;
  background: #fff;
  border: 1px solid #e8f0eb;
  border-radius: 9px;
}

.plan-detail-metric-group[data-kind='actual'] .plan-detail-metric {
  border-color: #f1e8dc;
}

.plan-detail-metric span {
  display: block;
  margin-bottom: 4px;
  font-size: 10px;
  font-weight: 700;
  color: #84928b;
  letter-spacing: .04em;
}

.plan-detail-metric strong {
  display: block;
  font-size: 16px;
  font-weight: 720;
  line-height: 1.4;
  color: #263a30;
  overflow-wrap: anywhere;
}

.plan-detail-metric-group[data-kind='actual'] .plan-detail-metric strong {
  color: #8b5d36;
}

.plan-detail-context-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.plan-detail-context-item {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px;
  background: #f7f9f8;
  border: 1px solid #eef2ef;
  border-radius: 9px;
}

.plan-detail-context-item i {
  color: #3f9d72;
  font-size: 12px;
}

.plan-detail-context-item span {
  font-size: 10px;
  color: #8a9791;
}

.plan-detail-context-item strong {
  font-size: 12px;
  font-weight: 650;
  line-height: 1.4;
  color: #405248;
  overflow-wrap: anywhere;
}

.plan-detail-copy {
  padding: 14px 16px;
  margin-top: 12px;
  background: #f6fbf8;
  border: 1px solid #e1eee7;
  border-radius: 11px;
}

.plan-detail-copy--remark {
  background: #fbfbfa;
  border-color: #eef0ee;
}

.plan-detail-copy-head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.plan-detail-copy-head span {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  font-weight: 720;
  color: #2f6350;
}

.plan-detail-copy--remark .plan-detail-copy-head span {
  color: #5c6962;
}

.plan-detail-copy-head small {
  font-size: 10px;
  color: #8a9791;
}

.plan-detail-content {
  min-height: 0;
  height: auto;
  padding: 0;
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: #33453d;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: transparent;
  border: 0;
  border-radius: 0;
}

.plan-detail-remark {
  padding: 0;
  font-size: 13px;
  line-height: 1.7;
  color: #65736c;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

@media (max-width: 760px) {
  .plan-detail-metric-groups {
    grid-template-columns: 1fr;
  }

  .plan-detail-context-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 520px) {
  .plan-detail-metric-grid {
    grid-template-columns: 1fr;
  }

  .plan-detail-context-row {
    grid-template-columns: 1fr;
  }

  .plan-detail-copy {
    padding: 13px 14px;
  }
}
</style>
