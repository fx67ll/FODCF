<template>
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="回报组合历史批次" subtitle="查看生成记录、处理状态与组合数量" icon="el-icon-time"
    tone="green" size="1150px" feature="return" hide-eyebrow solid-icon :level="level"
    :shifted="shifted || manualImportVisible" @opened="handleOpened">
    <template slot="header-heading">
      <div class="history-drawer-heading">
        <div class="history-drawer-heading-icon"><i class="el-icon-time"></i></div>
        <div class="history-drawer-heading-copy">
          <strong>回报组合历史批次</strong>
          <span>查看生成记录、处理状态与组合数量</span>
        </div>
      </div>
    </template>
    <template slot="header-actions">
      <span class="history-header-chip return-drawer-chip">
        <i class="el-icon-collection-tag"></i>共 {{ batchTotal }} 批
      </span>
      <span v-if="focusedBatchCode" class="history-header-chip return-drawer-chip is-focus">
        <i class="el-icon-aim"></i>当前批次
      </span>
      <dortmund-export-menu title="回报组合批次" endpoint="/dortmund/return/generation/export"
        :params="buildBatchExportParams" permission="dortmund:return:export" file-prefix="dortmund-return-generation"
        button-label="导出批次" />
    </template>

    <div class="history-drawer-body">
      <section class="history-filter-card">
        <header class="history-filter-heading">
          <div class="history-heading-copy">
            <span class="history-heading-icon"><i class="el-icon-s-operation"></i></span>
            <div>
              <div class="history-heading-line">
                <h3>筛选批次</h3>
                <span v-if="activeFilterCount" class="history-active-filter">{{ activeFilterCount }} 项条件</span>
              </div>
              <p>按状态、模式和来源缩小范围；双击任意记录可查看批次详情。</p>
            </div>
          </div>
          <div class="history-filter-actions">
            <el-button type="primary" size="mini" icon="el-icon-search" :loading="batchLoading"
              @click="handleBatchQuery">搜索</el-button>
            <el-button size="mini" icon="el-icon-refresh-left" :disabled="batchLoading"
              @click="resetBatchQuery">重置</el-button>
            <el-button type="text" class="history-advanced-toggle" :class="{ 'is-open': isMoreBatchQuery }"
              @click="handleMoreBatchQuery">
              <i class="el-icon-set-up"></i>
              <span>高级筛选</span>
              <em v-if="activeFilterCount">{{ activeFilterCount }}</em>
              <i class="el-icon-arrow-down history-advanced-chevron"></i>
            </el-button>
          </div>
        </header>

        <el-form ref="batchQueryForm" :model="batchQuery" class="history-filter-form" size="small"
          @submit.native.prevent>
          <div class="history-filter-fields">
            <el-form-item label="批次状态" prop="generationStatus">
              <el-select v-model="batchQuery.generationStatus" placeholder="全部状态" clearable
                popper-class="dortmund-theme-popper" @change="handleBatchQuery">
                <el-option v-for="item in dict.type.fx67ll_ai_analysis_status || []" :key="item.value"
                  :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="生成模式" prop="generationMode">
              <el-select v-model="batchQuery.generationMode" placeholder="全部模式" clearable
                popper-class="dortmund-theme-popper" @change="handleBatchQuery">
                <el-option label="主观模式" value="S" />
                <el-option label="AI 模式" value="A" />
              </el-select>
            </el-form-item>
          </div>
          <transition name="history-filter-slide">
            <div v-if="isMoreBatchQuery" class="history-filter-fields is-advanced">
              <el-form-item label="任务来源" prop="resultSource">
                <el-select v-model="batchQuery.resultSource" placeholder="全部来源" clearable
                  popper-class="dortmund-theme-popper" @change="handleBatchQuery">
                  <el-option label="自动AI批次" value="A" />
                  <el-option label="人工AI批次" value="M" />
                  <el-option label="方案手动补充" value="L" />
                </el-select>
              </el-form-item>
              <el-form-item label="创建时间">
                <el-date-picker v-model="batchDateRange" type="datetimerange" value-format="yyyy-MM-dd HH:mm:ss"
                  range-separator="至" popper-class="dortmund-theme-popper" start-placeholder="开始时间"
                  end-placeholder="结束时间" clearable @change="handleBatchQuery" />
              </el-form-item>
            </div>
          </transition>
        </el-form>
      </section>

      <!-- 批次概览只基于当前页数据计算，明确标注口径，避免把分页数据误读为全量统计。 -->
      <section class="history-overview" aria-label="当前页批次概览">
        <article v-for="card in batchOverviewCards" :key="card.key" class="history-overview-card"
          :class="`is-${card.tone}`">
          <span class="history-overview-icon"><i :class="card.icon"></i></span>
          <div class="history-overview-copy">
            <strong>{{ card.value }}</strong>
            <span>{{ card.label }}</span>
            <small>{{ card.hint }}</small>
          </div>
        </article>
      </section>

      <section class="history-list-card">
        <header class="history-list-heading">
          <div class="history-list-copy">
            <span class="history-list-icon"><i class="el-icon-collection"></i></span>
            <div>
              <div class="history-heading-line">
                <h3>批次记录</h3>
                <span class="history-total-badge">{{ batchTotal }} 条</span>
              </div>
              <p>{{ batchUpdatedAt ? `更新于 ${batchUpdatedAt} · ${latestSnapshotText} · 双击行查看详情` : "正在同步批次数据" }}</p>
            </div>
          </div>
          <el-tooltip content="刷新批次列表" placement="top" :open-delay="200">
            <button type="button" class="history-refresh-button" :disabled="batchLoading" aria-label="刷新批次列表"
              @click="getBatchList">
              <i :class="batchLoading ? 'el-icon-loading' : 'el-icon-refresh'"></i>
            </button>
          </el-tooltip>
        </header>

        <div ref="batchRecords" v-loading="batchLoading" class="history-record-board">
          <div class="history-record-head" aria-hidden="true">
            <span class="is-batch">批次信息</span>
            <span class="is-status">处理状态</span>
            <span class="is-amount">金额（基础 / 目标）</span>
            <span class="is-count">候选</span>
            <span class="is-time">完成时间</span>
            <span class="is-actions">操作</span>
          </div>
          <div v-if="batchList.length" class="history-record-list" role="list">
            <article v-for="row in batchList" :key="row.generationId" class="history-record"
              :class="[`is-status-${row.generationStatus || '0'}`, { 'is-focused': isFocusedBatch(row) }]"
              role="listitem" tabindex="0" @dblclick="handleGenerationDetail(row)"
              @keydown.enter.self="handleGenerationDetail(row)">
              <div class="history-record-cell is-batch">
                <div class="history-batch-main">
                  <span class="history-batch-code">{{ row.generationCode || `批次 #${row.generationId}` }}</span>
                  <span v-if="isFocusedBatch(row)" class="history-current-badge">
                    <i></i>当前
                  </span>
                </div>
                <div class="history-batch-meta">
                  <el-tag :type="generationTaskType(row).type" size="mini" effect="plain">
                    {{ generationTaskType(row).label }}
                  </el-tag>
                  <span class="history-batch-mode">
                    <i :class="generationModeIcon(row.generationMode)"></i>
                    {{ formatGenerationMode(row.generationMode) }}
                  </span>
                  <span class="history-source-chip" :class="`is-${generationSourceMeta(row).tone}`">
                    <i :class="generationSourceMeta(row).icon"></i>
                    {{ generationSourceMeta(row).label }}
                  </span>
                </div>
              </div>
              <div class="history-record-cell is-status">
                <dict-tag :options="dict.type.fx67ll_ai_analysis_status" :value="row.generationStatus" />
                <small class="history-status-hint" :class="{ 'is-left': String(row.generationStatus || '') === '1' }">{{
                  generationStatusHint(row)
                  }}</small>
              </div>
              <div class="history-record-cell is-amount">
                <div class="history-amount-line">
                  <span>基础</span>
                  <b>{{ formatMoney(row.inputAmount) }}</b>
                </div>
                <div class="history-amount-line is-target">
                  <span>目标</span>
                  <b>{{ formatMoney(row.targetAmount) }}</b>
                </div>
              </div>
              <div class="history-record-cell is-count">
                <span class="history-count-value">{{ row.generatedCount || 0 }}</span>
                <small class="history-count-hint">条候选</small>
              </div>
              <div class="history-record-cell is-time">
                <div class="history-time-cell" :title="`创建于 ${formatBatchDateTime(row.createTime)}`">
                  <span>{{ formatBatchDate(row.finishedTime) || '进行中' }}</span>
                  <small>{{ formatBatchTime(row.finishedTime) || '等待完成' }}</small>
                  <em>{{ formatBatchDuration(row) }}</em>
                </div>
              </div>
              <div class="history-record-cell is-actions" @click.stop>
                <div class="history-row-actions">
                  <dortmund-action-button label="查看批次详情" icon="el-icon-document" action="detail"
                    v-hasPermi="['dortmund:return:query']" @click.stop="handleGenerationDetail(row)" />
                  <dortmund-action-button v-if="isManualTaskRow(row)" label="导出人工AI任务" icon="el-icon-download"
                    action="download" v-hasPermi="['dortmund:return:generate']"
                    @click.stop="handleManualTaskExport(row)" />
                  <dortmund-action-button v-if="isManualTaskRow(row)" label="导入人工AI结果" icon="el-icon-upload2"
                    action="upload" v-hasPermi="['dortmund:return:generate']"
                    @click.stop="handleManualTaskImport(row)" />
                </div>
              </div>
              <div class="history-record-insight">
                <span class="history-insight-item is-status">
                  <i :class="generationStatusIcon(row.generationStatus)"></i>
                  {{ generationStatusHint(row) }}
                </span>
                <span class="history-insight-item">
                  <i class="el-icon-date"></i>
                  数据截止 {{ formatBatchDateTime(row.dataAsOf) || '待记录' }}
                </span>
                <span class="history-insight-item">
                  <i class="el-icon-refresh"></i>
                  执行 {{ row.attemptCount || 0 }}/{{ row.maxAttempts || 0 }} 次
                </span>
                <span v-if="row.generationRemark" class="history-insight-item is-remark" :title="row.generationRemark">
                  <i class="el-icon-chat-line-square"></i>
                  {{ row.generationRemark }}
                </span>
              </div>
            </article>
          </div>
          <div v-else-if="!batchLoading" class="history-empty">
            <span class="history-empty-icon"><i class="el-icon-time"></i></span>
            <strong>暂无符合条件的批次</strong>
            <span>调整筛选条件后再试，或清除当前条件查看全部记录。</span>
            <el-button type="text" class="dortmund-theme-text" @click="resetBatchQuery">清除筛选</el-button>
          </div>
        </div>

        <footer v-if="batchTotal > 0" class="history-pagination-bar">
          <span>第 {{ batchQuery.pageNum }} / {{ batchPageCount }} 页 · 共 {{ batchTotal }} 条批次</span>
          <pagination :total="batchTotal" popper-class="dortmund-theme-popper" :page.sync="batchQuery.pageNum"
            :limit.sync="batchQuery.pageSize" :page-sizes="pageSizes" :auto-scroll="false" @pagination="getBatchList" />
        </footer>
      </section>
    </div>

    <manual-ai-import-drawer :visible.sync="manualImportVisible"
      :generation-id="manualImportContext.generationId || null"
      :generation-code="manualImportContext.generationCode || ''"
      :generation-status="manualImportContext.generationStatus || null"
      :result-source="manualImportContext.resultSource || ''" :generated-count="manualImportContext.generatedCount || 0"
      :level="nestedDrawerLevel" @imported="handleManualImported" />
  </dortmund-detail-drawer>
</template>

<script>
import { getGeneration, getManualTask, listGeneration } from "@/api/fx67ll/dortmund/returnCombination";
import { formatMoneyDisplay } from "@/utils/fx67ll/utils";
import { DORTMUND_DRAWER_LAYOUT, DORTMUND_PAGINATION }
  from "@/views/fx67ll/dortmund/other/config/moduleConfig";
import DortmundDetailDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundExportMenu from "@/views/fx67ll/dortmund/other/component/DortmundExportMenu/index";
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import ManualAiImportDrawer from "../ManualAiImportDrawer/index";

export default {
  name: "ReturnHistoryDrawer",
  dicts: ["fx67ll_ai_analysis_status"],
  components: {
    DortmundDetailDrawer, DortmundExportMenu, DortmundActionButton,
    ManualAiImportDrawer,
  },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    focusGenerationId: {
      type: [String, Number],
      default: null,
    },
    /** 当前抽屉层级：页面直开为 1，由其他详情继续下钻时递增。 */
    level: {
      type: [Number, String],
      default: 1,
    },
    /** 子抽屉打开时由父级控制向左错位，形成层级过渡。 */
    shifted: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      batchList: [],
      batchTotal: 0,
      batchLoading: false,
      batchUpdatedAt: "",
      isMoreBatchQuery: false,
      batchDateRange: [],
      batchQuery: {
        pageNum: 1,
        pageSize: DORTMUND_PAGINATION.defaultPageSize,
        generationStatus: null,
        generationMode: null,
        resultSource: null,
        beginCreateTime: null,
        endCreateTime: null,
      },
      manualImportVisible: false,
      manualImportContext: {},
      pageSizes: DORTMUND_PAGINATION.pageSizes,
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
    focusedBatchCode() {
      const focused = this.batchList.find((row) => this.isFocusedBatch(row));
      return focused ? (focused.generationCode || `#${focused.generationId}`) : "";
    },
    activeFilterCount() {
      let count = 0;
      if (this.batchQuery.generationStatus) count += 1;
      if (this.batchQuery.generationMode) count += 1;
      if (this.batchQuery.resultSource) count += 1;
      if (Array.isArray(this.batchDateRange) && this.batchDateRange.length === 2) count += 1;
      return count;
    },
    batchPageCount() {
      const pageSize = Number(this.batchQuery.pageSize) || 1;
      return Math.max(1, Math.ceil(this.batchTotal / pageSize));
    },
    batchOverviewCards() {
      const rows = Array.isArray(this.batchList) ? this.batchList : [];
      const candidateTotal = rows.reduce((total, row) => total + Number(row.generatedCount || 0), 0);
      const processing = rows.filter((row) => ["0", "3"].includes(String(row.generationStatus || ""))).length;
      const completed = rows.filter((row) => String(row.generationStatus || "") === "1").length;
      const failed = rows.filter((row) => String(row.generationStatus || "") === "2").length;
      return [
        {
          key: "total",
          label: "累计批次",
          value: Number(this.batchTotal || 0),
          hint: "按当前筛选条件",
          icon: "el-icon-collection",
          tone: "green",
        },
        {
          key: "candidates",
          label: "本页候选",
          value: candidateTotal,
          hint: `当前 ${rows.length} 条批次合计`,
          icon: "el-icon-s-grid",
          tone: "blue",
        },
        {
          key: "processing",
          label: "处理中",
          value: processing,
          hint: processing ? "含等待人工回填" : "当前页均已结束",
          icon: "el-icon-loading",
          tone: "amber",
        },
        {
          key: "completed",
          label: "已完成",
          value: completed,
          hint: failed ? `${failed} 条失败可转人工` : "当前页无失败批次",
          icon: "el-icon-circle-check",
          tone: "teal",
        },
      ];
    },
    latestSnapshotText() {
      const timestamps = (this.batchList || [])
        .map((row) => this.parseTime(row.dataAsOf, "{y}-{m}-{d} {h}:{i}") || "")
        .filter(Boolean)
        .sort();
      if (!timestamps.length) return "数据截止时间待记录";
      return `最近数据截止 ${timestamps[timestamps.length - 1]}`;
    },
    nestedDrawerLevel() {
      const currentLevel = Number.parseInt(this.level, 10);
      const normalizedLevel = Number.isFinite(currentLevel) ? currentLevel : 1;
      return Math.min(DORTMUND_DRAWER_LAYOUT.maxLevel, Math.max(1, normalizedLevel) + 1);
    },
  },
  methods: {
    normalizePositiveId(value) {
      const id = Number(value);
      return Number.isInteger(id) && id > 0 ? id : null;
    },
    isFocusedBatch(row) {
      const focusId = this.normalizePositiveId(this.focusGenerationId);
      return Boolean(focusId && row && Number(row.generationId) === focusId);
    },
    handleOpened() {
      this.getBatchList();
    },
    refresh() {
      return this.getBatchList();
    },
    getBatchList() {
      this.batchLoading = true;
      this.batchQuery.beginCreateTime = null;
      this.batchQuery.endCreateTime = null;
      if (this.batchDateRange && this.batchDateRange.length === 2) {
        this.batchQuery.beginCreateTime = this.batchDateRange[0];
        this.batchQuery.endCreateTime = this.batchDateRange[1];
      }
      return listGeneration(this.batchQuery).then((response) => {
        this.batchList = response.rows || [];
        this.batchTotal = response.total || 0;
        this.batchUpdatedAt = this.parseTime(new Date(), "{h}:{i}:{s}");
        this.$nextTick(this.focusBatchRow);
      }).catch(() => {
        this.batchList = [];
        this.batchTotal = 0;
      }).finally(() => {
        this.batchLoading = false;
      });
    },
    focusBatchRow() {
      const row = this.batchList.find((item) => this.isFocusedBatch(item));
      if (!row) return;
      const board = this.$refs.batchRecords;
      const rows = board ? board.querySelectorAll(".history-record") : [];
      const rowElement = rows[this.batchList.indexOf(row)];
      if (rowElement && typeof rowElement.scrollIntoView === "function") {
        rowElement.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    handleBatchQuery() {
      this.batchQuery.pageNum = 1;
      this.getBatchList();
    },
    handleMoreBatchQuery() {
      this.isMoreBatchQuery = !this.isMoreBatchQuery;
    },
    resetBatchQuery() {
      this.batchQuery.generationStatus = null;
      this.batchQuery.generationMode = null;
      this.batchQuery.resultSource = null;
      this.batchDateRange = [];
      this.handleBatchQuery();
    },
    buildBatchExportParams() {
      const params = { ...this.batchQuery };
      delete params.pageNum;
      delete params.pageSize;
      params.beginCreateTime = null;
      params.endCreateTime = null;
      if (this.batchDateRange && this.batchDateRange.length === 2) {
        params.beginCreateTime = this.batchDateRange[0];
        params.endCreateTime = this.batchDateRange[1];
      }
      return params;
    },
    formatGenerationMode(value) {
      if (value === "S") return "主观模式";
      if (value === "A") return "AI 模式";
      return value === "M" ? "方案手动补充" : "-";
    },
    generationModeIcon(value) {
      if (value === "S") return "el-icon-edit-outline";
      if (value === "A") return "el-icon-cpu";
      return "el-icon-collection";
    },
    generationSourceMeta(row) {
      if (row && row.resultSource === "L") {
        return { label: "方案补充", icon: "el-icon-folder-add", tone: "manual" };
      }
      if (row && row.resultSource === "M") {
        return { label: "人工AI", icon: "el-icon-edit-outline", tone: "manual" };
      }
      if (row && row.generationMode === "S") {
        return { label: "主观分析", icon: "el-icon-user", tone: "subject" };
      }
      return { label: "自动AI", icon: "el-icon-cpu", tone: "auto" };
    },
    generationStatusHint(row) {
      const status = String((row && row.generationStatus) || "");
      if (status === "0") return "后台分析进行中";
      if (status === "1") return "候选结果可查看";
      if (status === "2") return "失败，可转人工处理";
      if (status === "3") return "等待人工结果回填";
      return "状态待同步";
    },
    generationStatusIcon(status) {
      if (String(status) === "1") return "el-icon-circle-check";
      if (String(status) === "2") return "el-icon-warning-outline";
      if (String(status) === "3") return "el-icon-edit-outline";
      if (String(status) === "0") return "el-icon-loading";
      return "el-icon-info";
    },
    formatMoney(value) {
      return formatMoneyDisplay(value);
    },
    formatBatchDate(value) {
      return this.parseTime(value, "{y}-{m}-{d}") || "-";
    },
    formatBatchTime(value) {
      return this.parseTime(value, "{h}:{i}:{s}") || "";
    },
    formatBatchDateTime(value) {
      return this.parseTime(value, "{y}-{m}-{d} {h}:{i}") || "";
    },
    formatBatchDuration(row) {
      if (!row || !row.startedTime) return "耗时待记录";
      const started = new Date(String(row.startedTime).replace(/-/g, "/")).getTime();
      if (!Number.isFinite(started)) return "耗时待记录";
      const finished = row.finishedTime
        ? new Date(String(row.finishedTime).replace(/-/g, "/")).getTime() : Date.now();
      if (!Number.isFinite(finished) || finished < started) return "耗时待记录";
      const seconds = Math.max(1, Math.round((finished - started) / 1000));
      if (seconds < 60) return `耗时 ${seconds} 秒`;
      if (seconds < 3600) return `耗时 ${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
      return `耗时 ${Math.floor(seconds / 3600)} 小时 ${Math.floor((seconds % 3600) / 60)} 分`;
    },
    generationTaskType(row) {
      if (row && row.generationStatus === "2") return { label: "自动失败可转人工", type: "danger" };
      if (row && row.resultSource === "L") return { label: "方案手动补充", type: "success" };
      if (row && row.resultSource === "M") {
        return row.generationStatus === "1"
          ? { label: "人工AI已完成", type: "success" }
          : { label: "人工AI任务", type: "warning" };
      }
      return { label: "自动AI", type: "info" };
    },
    isManualTaskRow(row) {
      return Boolean(row) && ["2", "3"].includes(String(row.generationStatus));
    },
    handleGenerationDetail(row) {
      if (!row || !this.normalizePositiveId(row.generationId)) return;
      this.$emit("view-generation", { ...row });
    },
    handleManualTaskExport(row) {
      if (!row || !row.generationId) return;
      getManualTask(row.generationId).then((response) => {
        const task = (response && response.data) || {};
        if (!task.taskId || !task.responseContract || !task.exportPrompt) {
          throw new Error("manual-task-invalid");
        }
        const content = JSON.stringify(task, null, 2);
        const blob = new Blob([content], { type: "application/json;charset=utf-8" });
        this.$download.saveAs(blob, `dortmund-return-manual-task-${row.generationId}.json`);
        this.$modal.msgSuccess("人工AI任务已导出，完整处理提示词已内嵌，可直接交给第三方AI");
      }).catch(() => {
        this.$modal.msgError("人工AI任务导出失败，请刷新批次后重试");
      });
    },
    handleManualTaskImport(row) {
      if (!row || !row.generationId) return;
      const snapshot = {
        generationId: row.generationId,
        generationCode: row.generationCode || "",
        generationStatus: row.generationStatus || null,
        resultSource: row.resultSource || "",
        generatedCount: row.generatedCount || 0,
      };
      this.manualImportContext = snapshot;
      this.manualImportVisible = true;
      getGeneration(row.generationId).then((response) => {
        if (String(this.manualImportContext.generationId) !== String(row.generationId)) return;
        this.manualImportContext = { ...snapshot, ...((response && response.data) || {}) };
      }).catch(() => {
      });
    },
    handleManualImported() {
      this.getBatchList();
      this.$emit("changed", { source: "manual-import" });
    },
  },
};
</script>

<style lang="scss" scoped>
.history-drawer-heading {
  display: flex;
  flex: 1;
  gap: 12px;
  align-items: center;
  min-width: 0;
  animation: historyDrawerHeadingIn 0.3s ease both;
}

.history-drawer-heading-icon {
  display: grid;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  font-size: 20px;
  color: #fff;
  background: linear-gradient(135deg, #43d785 0%, #27ae60 100%);
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(46, 204, 113, 0.3);
  place-items: center;
}

.history-drawer-heading-copy {
  display: grid;
  gap: 3px;
  min-width: 0;

  strong {
    overflow: hidden;
    font-size: 16px;
    font-weight: 600;
    color: #2b3a36;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    overflow: hidden;
    font-size: 12px;
    color: #8a9a92;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.history-drawer-body {
  --history-line: #e4eee8;
  --history-line-strong: #d5e8dd;
  --history-ink: #203029;
  --history-muted: #7c8d84;
  --history-green: #2ecc71;

  display: grid;
  gap: 14px;
  min-width: 0;
  margin-top: 16px;
}

.history-header-chip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 5px 10px;
  font-size: 12px;
  color: #5f746b;
  white-space: nowrap;
  background: #f2fbf6;
  border: 1px solid #e0eee6;
  border-radius: 999px;

  i {
    font-size: 12px;
    color: #35a86a;
  }

  &.is-focus {
    font-weight: 600;
    color: #257c50;
    background: #eaf9f0;
    border-color: #c9e8d6;
    animation: historyFocusBreath 2.4s ease-in-out infinite;
  }
}

.history-filter-card,
.history-list-card {
  position: relative;
  min-width: 0;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--history-line);
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(38, 109, 77, 0.05);
}

.history-filter-card {
  padding: 15px 17px 16px;
  background: linear-gradient(135deg, #f4fbf7 0%, #fbfefc 55%, #ffffff 100%);
  animation: historyPanelIn 0.32s ease both;

  &::after {
    position: absolute;
    top: -78px;
    right: -62px;
    width: 190px;
    height: 190px;
    pointer-events: none;
    content: "";
    background: radial-gradient(circle, rgba(46, 204, 113, 0.13) 0%, transparent 68%);
    border-radius: 50%;
  }
}

.history-list-card {
  padding: 15px 17px 14px;
  animation: historyPanelIn 0.34s ease 0.05s both;
}

.history-overview {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
  animation: historyPanelIn 0.32s ease 0.03s both;
}

.history-overview-card {
  position: relative;
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  padding: 11px 12px;
  overflow: hidden;
  background: linear-gradient(145deg, #fbfefc 0%, #ffffff 62%);
  border: 1px solid #e5efe9;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(38, 109, 77, 0.035);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease,
    transform 0.2s ease;

  &::after {
    position: absolute;
    top: -24px;
    right: -18px;
    width: 70px;
    height: 70px;
    pointer-events: none;
    content: "";
    background: radial-gradient(circle, rgba(46, 204, 113, 0.08), transparent 70%);
    border-radius: 50%;
  }

  &:hover {
    border-color: #cfe7d9;
    box-shadow: 0 6px 16px rgba(38, 109, 77, 0.06);
    transform: translateY(-1px);
  }
}

.history-overview-icon {
  display: grid;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  color: #2b9c64;
  font-size: 14px;
  background: #eaf9f0;
  border: 1px solid #d5eddf;
  border-radius: 10px;
  place-items: center;
}

.history-overview-copy {
  display: grid;
  min-width: 0;
  line-height: 1.25;

  strong {
    font-size: 20px;
    font-variant-numeric: tabular-nums;
    font-weight: 750;
    color: #20372b;
  }

  span {
    margin-top: 2px;
    font-size: 11px;
    font-weight: 650;
    color: #536e60;
  }

  small {
    margin-top: 3px;
    overflow: hidden;
    font-size: 10px;
    color: #93a199;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.history-overview-card.is-blue .history-overview-icon {
  color: #3478c8;
  background: #edf5ff;
  border-color: #d4e5fa;
}

.history-overview-card.is-amber .history-overview-icon {
  color: #ad782c;
  background: #fdf7ea;
  border-color: #f2e4c8;
}

.history-overview-card.is-amber .history-overview-icon i {
  animation: historySoftSpin 2.4s linear infinite;
}

.history-overview-card.is-teal .history-overview-icon {
  color: #138d86;
  background: #eafaf8;
  border-color: #caebe7;
}

.history-filter-heading,
.history-list-heading {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 14px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
}

.history-list-heading {
  margin-bottom: 12px;
}

.history-heading-copy,
.history-list-copy {
  display: flex;
  flex: 1;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.history-heading-icon,
.history-list-icon {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  color: #2e9f64;
  font-size: 15px;
  background: #e9f9f0;
  border: 1px solid #d4eddf;
  border-radius: 10px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
  transition: transform 0.24s cubic-bezier(0.22, 0.8, 0.32, 1);
  place-items: center;
}

.history-filter-heading:hover .history-heading-icon i,
.history-list-heading:hover .history-list-icon i {
  transform: rotate(-7deg) scale(1.08);
}

.history-heading-line {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 750;
    line-height: 1.35;
    color: var(--history-ink);
  }
}

.history-heading-copy p,
.history-list-copy p {
  margin: 3px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--history-muted);
}

.history-active-filter {
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 650;
  color: #287b51;
  background: #e9f8ef;
  border: 1px solid #d1ebdc;
  border-radius: 999px;
  animation: historyBadgePop 0.26s ease both;
}

.history-total-badge {
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 500;
  color: #517266;
  background: #f4f9f6;
  border: 1px solid #e5eee9;
  border-radius: 999px;
}

.history-filter-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  justify-content: center;

  ::v-deep .el-button+.el-button {
    margin-left: 0;
  }
}

.history-advanced-toggle {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 6px 8px !important;
  margin-left: 1px !important;
  font-size: 12px;
  color: #557066 !important;
  border-radius: 8px;
  transition: color 0.18s ease, background-color 0.18s ease;

  em {
    display: inline-grid;
    min-width: 17px;
    height: 17px;
    padding: 0 4px;
    font-size: 10px;
    font-style: normal;
    color: #fff;
    background: #2ecc71;
    border-radius: 999px;
    place-items: center;
  }

  &:hover,
  &:focus,
  &.is-open {
    color: #248c59 !important;
    background: rgba(46, 204, 113, 0.08) !important;
  }

  &.is-open .history-advanced-chevron {
    transform: rotate(180deg);
  }
}

.history-advanced-chevron {
  font-size: 11px;
  transition: transform 0.24s cubic-bezier(0.22, 0.8, 0.32, 1);
}

.history-filter-form {
  position: relative;
  z-index: 1;
  margin-top: 14px;

  ::v-deep .el-form-item {
    margin: 0;
  }

  ::v-deep .el-form-item__label {
    padding: 0 0 6px;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
    color: #708178;
  }

  ::v-deep .el-form-item__content {
    min-width: 0;
  }

  ::v-deep .el-select,
  ::v-deep .el-date-editor {
    width: 100% !important;
  }
}

.history-filter-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 235px));
  gap: 10px 14px;
  align-items: end;

  &.is-advanced {
    grid-template-columns: minmax(0, 235px) minmax(320px, 1fr);
    padding-top: 12px;
    margin-top: 12px;
    border-top: 1px dashed #dcece3;
  }
}

.history-filter-slide-enter-active,
.history-filter-slide-leave-active {
  max-height: 150px;
  overflow: hidden;
  transition: max-height 0.28s ease, opacity 0.22s ease, transform 0.24s ease;
}

.history-filter-slide-enter,
.history-filter-slide-leave-to {
  max-height: 0;
  opacity: 0;
  transform: translateY(-5px);
}

.history-refresh-button {
  display: grid;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  padding: 0;
  color: #657b71;
  cursor: pointer;
  background: #f7faf8;
  border: 1px solid #e2ece6;
  border-radius: 9px;
  transition: color 0.18s ease, background-color 0.18s ease, border-color 0.18s ease,
    box-shadow 0.18s ease;
  place-items: center;

  i {
    font-size: 14px;
    transition: transform 0.28s cubic-bezier(0.22, 0.8, 0.32, 1);
  }

  &:hover:not(:disabled),
  &:focus-visible:not(:disabled) {
    color: #238b58;
    background: #edf9f2;
    border-color: #bfe3cf;
    outline: none;
    box-shadow: 0 4px 12px rgba(46, 204, 113, 0.12);
  }

  &:hover:not(:disabled) i {
    transform: rotate(90deg);
  }

  &:disabled {
    cursor: wait;
    opacity: 0.62;
  }
}

.history-record-board {
  position: relative;
  min-height: 220px;
  overflow: hidden;
  background: #fff;
  border: 1px solid #e8f0ec;
  border-radius: 12px;
}

.history-record-head,
.history-record {
  display: grid;
  grid-template-areas: "batch status amount count time actions";
  grid-template-columns: minmax(230px, 1.55fr) 124px 182px 78px 144px 116px;
  gap: 10px 12px;
  align-items: center;
  justify-items: center;
}

.history-record-head {
  /* 对齐记录卡片网格：8px 列表内边距 + 1px 卡片边框 + 16px 卡片内边距。 */
  padding: 11px 25px;
  font-size: 12px;
  font-weight: 720;
  letter-spacing: 0;
  color: #5b7166;
  background: #f5f9f7;
  border-bottom: 1px solid #e2ece6;

  >span {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    text-align: center;
  }

  .is-batch {
    grid-area: batch;
    justify-self: stretch;
    text-align: left;
  }

  .is-status {
    grid-area: status;
    text-align: center;
  }

  .is-amount {
    grid-area: amount;
    text-align: center;
  }

  .is-count {
    grid-area: count;
    text-align: center;
  }

  .is-time {
    grid-area: time;
    text-align: center;
  }

  .is-actions {
    grid-area: actions;
    text-align: center;
  }
}

.history-record-list {
  display: grid;
  gap: 8px;
  padding: 8px;
  background: #f5f9f7;
}

.history-record {
  position: relative;
  padding: 15px 16px;
  cursor: pointer;
  outline: none;
  background: #fff;
  border: 1px solid #e7f0eb;
  border-radius: 12px;
  box-shadow: 0 3px 10px rgba(38, 109, 77, 0.035);
  animation: historyRecordIn 0.34s ease both;
  transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease,
    transform 0.2s ease;

  &:last-child {
    border-bottom: 1px solid #e7f0eb;
  }

  /* 用左侧状态色带和轻量底色区分完成、处理中与失败批次，避免所有卡片都是同一种绿色。 */
  &.is-status-1 {
    background: linear-gradient(90deg, #f3fcf7 0%, #fff 18%);
    border-left: 3px solid #22b573;
  }

  &.is-status-0,
  &.is-status-3 {
    background: linear-gradient(90deg, #fffaf0 0%, #fff 18%);
    border-left: 3px solid #e9a23b;
  }

  &.is-status-2 {
    background: linear-gradient(90deg, #fff5f3 0%, #fff 18%);
    border-left: 3px solid #e36f62;
  }

  &:hover {
    background: #fbfefc;
    border-color: #cde7d8;
    box-shadow: 0 8px 20px rgba(38, 109, 77, 0.08);
    transform: translateY(-1px);
  }

  &:focus-visible {
    z-index: 1;
    background: #f4fbf7;
    box-shadow: inset 0 0 0 2px rgba(46, 204, 113, 0.3);
  }

  &.is-focused {
    background: linear-gradient(90deg, #eef9f3 0%, #f9fdfb 46%, #fff 100%);
    border-color: #c4e6d4;
    box-shadow: inset 3px 0 0 #2ecc71;
  }

  &.is-focused:hover {
    background: linear-gradient(90deg, #e9f8ef 0%, #f5fbf8 46%, #fff 100%);
  }
}

.history-record-cell {
  width: 100%;
  min-width: 0;

  &.is-batch {
    grid-area: batch;
    justify-self: stretch;
    text-align: left;
  }

  &.is-status {
    grid-area: status;
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
    text-align: center;
  }

  &.is-amount {
    grid-area: amount;
    display: flex;
    flex-direction: column;
    justify-content: center;
    text-align: center;
  }

  &.is-count {
    grid-area: count;
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-items: center;
    text-align: center;
  }

  &.is-time {
    grid-area: time;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
  }

  &.is-actions {
    grid-area: actions;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.history-batch-main {
  display: flex;
  gap: 7px;
  align-items: center;
  min-width: 0;
}

.history-batch-code {
  overflow: hidden;
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.4;
  color: #233a56;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-current-badge {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 4px;
  align-items: center;
  padding: 2px 6px;
  font-size: 11px;
  font-weight: 650;
  color: #238b58;
  background: #e8f8ef;
  border: 1px solid #ccebd9;
  border-radius: 999px;

  i {
    width: 5px;
    height: 5px;
    background: #2ecc71;
    border-radius: 50%;
    box-shadow: 0 0 0 3px rgba(46, 204, 113, 0.12);
  }
}

.history-batch-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 7px;
  color: #829289;
}

.history-batch-mode {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;

  i {
    font-size: 11px;
    color: #8ca097;
  }
}

.history-source-chip {
  display: inline-flex;
  gap: 3px;
  align-items: center;
  padding: 2px 7px;
  font-size: 10px;
  color: #55766a;
  background: #f4f9f6;
  border: 1px solid #e3eee8;
  border-radius: 999px;

  i {
    font-size: 10px;
  }

  &.is-manual {
    color: #986624;
    background: #fff8ea;
    border-color: #f1e1c4;
  }

  &.is-subject {
    color: #2d7657;
    background: #edf8f2;
    border-color: #d6ece0;
  }
}

.history-status-hint,
.history-count-hint {
  display: block;
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.4;
  color: #91a099;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 已完成批次的“候选结果可查看”按用户习惯保持左对齐，其余状态提示继续居中。 */
.history-status-hint.is-left {
  width: 100%;
  padding: 1px 3px;
  color: #226e4d;
  font-weight: 650;
  text-align: left;
}

.history-amount-line {
  display: flex;
  gap: 6px;
  align-items: baseline;
  justify-content: center;
  font-size: 12px;
  line-height: 1.45;
  color: #7f9087;

  &+& {
    margin-top: 3px;
  }

  span {
    flex: 0 0 25px;
    font-size: 11px;
    color: #91a099;
    text-align: right;
  }

  b {
    min-width: 0;
    overflow: hidden;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: #425c50;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-target b {
    color: #b4771d;
  }
}

.history-count-value {
  display: inline-grid;
  min-width: 34px;
  height: 27px;
  padding: 0 9px;
  font-size: 14px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #2f68b2;
  background: #eef5ff;
  border: 1px solid #d8e6fa;
  border-radius: 8px;
  place-items: center;
}

.history-time-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  line-height: 1.45;
  justify-content: center;

  span {
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: #4d637b;
    text-align: center;
  }

  small {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: #95a39c;
    text-align: center;
  }

  em {
    margin-top: 2px;
    overflow: hidden;
    font-size: 10px;
    font-style: normal;
    color: #7c9186;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-align: center;
  }
}

.history-record-insight {
  display: flex;
  grid-column: 1 / -1;
  flex-wrap: wrap;
  gap: 6px 8px;
  align-items: center;
  min-width: 0;
  padding-top: 10px;
  margin-top: 2px;
  border-top: 1px dashed #e7f0eb;
}

.history-insight-item {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  padding: 3px 8px;
  font-size: 11px;
  line-height: 1.45;
  color: #72867b;
  background: #f7fbf9;
  border: 1px solid #ebf2ee;
  border-radius: 999px;

  i {
    flex: 0 0 auto;
    font-size: 10px;
    color: #87a094;
  }

  &.is-status {
    color: #246e8a;
    background: #edf8fb;
    border-color: #d3e9f0;

    i {
      color: #2a91b1;
    }
  }

  &.is-remark {
    flex: 1;
    max-width: 340px;
    overflow: hidden;
    color: #89682f;
    background: #fffaf0;
    border-color: #f1e5ce;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.history-row-actions {
  display: inline-flex;
  width: 100%;
  gap: 5px;
  align-items: center;
  justify-content: center;
}

.history-row-action {
  display: inline-grid;
  width: 27px;
  height: 27px;
  padding: 0;
  color: #6c8077;
  cursor: pointer;
  background: transparent;
  border: 1px solid #e4ece8;
  border-radius: 8px;
  outline: none;
  transition: color 0.18s ease, background-color 0.18s ease, border-color 0.18s ease,
    box-shadow 0.18s ease, transform 0.18s ease;
  place-items: center;

  i {
    font-size: 13px;
    transition: transform 0.22s cubic-bezier(0.22, 0.8, 0.32, 1);
  }

  &:hover,
  &:focus-visible {
    color: #248b58;
    background: #eef9f2;
    border-color: #bfe2cd;
    box-shadow: 0 3px 9px rgba(46, 204, 113, 0.11);
  }

  &:hover i {
    transform: scale(1.1);
  }

  &:active {
    transform: scale(0.94);
  }

  &.is-more:hover i {
    transform: none;
  }

  &.is-detail {
    display: inline-flex;
    width: auto;
    gap: 4px;
    padding: 0 8px;

    span {
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
    }
  }
}

.history-empty {
  display: grid;
  gap: 5px;
  align-content: center;
  justify-items: center;
  min-height: 220px;
  padding: 26px 16px;
  color: #96a69e;

  strong {
    font-size: 13px;
    font-weight: 650;
    color: #64776e;
  }

  >span:not(.history-empty-icon) {
    max-width: 340px;
    font-size: 11px;
    line-height: 1.5;
    text-align: center;
  }

  .el-button {
    padding: 2px 4px;
  }
}

.history-empty-icon {
  display: grid;
  width: 44px;
  height: 44px;
  margin-bottom: 2px;
  color: #79a88e;
  font-size: 21px;
  background: #f2faf6;
  border: 1px solid #e0eee6;
  border-radius: 14px;
  animation: historyEmptyFloat 2.8s ease-in-out infinite;
  place-items: center;
}

.history-pagination-bar {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  margin-top: 4px;
  font-size: 11px;
  color: #87978f;

  ::v-deep .pagination-container {
    display: flex;
    align-items: center;
    height: auto;
    padding: 0;
    margin: 0;
    background: transparent;
  }

  ::v-deep .el-pagination {
    padding: 0;
    font-weight: 400;
  }
}

@keyframes historyPanelIn {
  from {
    opacity: 0;
    transform: translateY(8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes historyRecordIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.history-record:nth-child(2) {
  animation-delay: 0.04s;
}

.history-record:nth-child(3) {
  animation-delay: 0.08s;
}

.history-record:nth-child(4) {
  animation-delay: 0.12s;
}

.history-record:nth-child(5) {
  animation-delay: 0.16s;
}

.history-record:nth-child(n + 6) {
  animation-delay: 0.2s;
}

@keyframes historyFocusBreath {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, 0);
  }

  50% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, 0.08);
  }
}

@keyframes historyBadgePop {
  from {
    opacity: 0;
    transform: scale(0.88);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes historyEmptyFloat {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-3px);
  }
}

@keyframes historySoftSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes historyDrawerHeadingIn {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@media (max-width: 767px) {

  .history-filter-card,
  .history-list-card {
    padding: 14px;
  }

  .history-drawer-heading-copy span {
    white-space: normal;
  }

  .history-filter-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .history-filter-actions {
    justify-content: center;
    width: 100%;
  }

  .history-filter-fields,
  .history-filter-fields.is-advanced {
    grid-template-columns: minmax(0, 1fr);
  }

  .history-list-heading {
    align-items: flex-start;
  }

  .history-overview {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .history-record-head {
    display: none;
  }

  .history-record {
    grid-template-areas:
      "batch status"
      "amount count"
      "time actions";
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px 14px;
    padding: 13px 14px;
  }

  .history-record-insight {
    gap: 5px;
  }

  .history-insight-item.is-remark {
    flex-basis: 100%;
    max-width: 100%;
  }

  .history-record-cell.is-status,
  .history-record-cell.is-actions {
    justify-self: end;
  }

  .history-record-cell.is-amount .history-amount-line {
    justify-content: center;
  }

  .history-record-cell.is-amount .history-amount-line span {
    text-align: left;
  }

  .history-record-cell.is-time {
    align-self: center;
  }

  .history-pagination-bar {
    align-items: flex-start;
    flex-direction: column;
  }

  .history-pagination-bar ::v-deep .pagination-container {
    flex-wrap: wrap;
    row-gap: 4px;
    max-width: 100%;
  }
}

@media (max-width: 1024px) and (min-width: 768px) {

  .history-record-head,
  .history-record {
    grid-template-columns: minmax(190px, 1.4fr) 104px 154px 66px 118px 116px;
  }
}

@media (max-width: 900px) and (min-width: 768px) {

  .history-record-head,
  .history-record {
    grid-template-areas: "batch status amount count actions";
    grid-template-columns: minmax(180px, 1.4fr) 100px 132px 58px 116px;
  }

  .history-record-head .is-time,
  .history-record-cell.is-time {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {

  .history-filter-card,
  .history-list-card,
  .history-header-chip.is-focus,
  .history-active-filter,
  .history-empty-icon {
    animation: none;
  }

  .history-overview-card.is-amber .history-overview-icon i {
    animation: none;
  }

  .history-filter-slide-enter-active,
  .history-filter-slide-leave-active,
  .history-refresh-button,
  .history-refresh-button i,
  .history-row-action,
  .history-row-action i,
  .history-heading-icon,
  .history-list-icon {
    transition: none;
  }
}
</style>
