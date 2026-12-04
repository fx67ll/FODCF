<template>
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="回报组合历史批次" subtitle="查看生成记录、处理状态与组合数量" icon="el-icon-time"
    tone="green" size="1044px" feature="return" :level="level" :shifted="shifted || manualImportVisible"
    @opened="handleOpened">
    <template slot="header-actions">
      <span class="history-header-chip">
        <i class="el-icon-collection-tag"></i>共 {{ batchTotal }} 批
      </span>
      <span v-if="focusedBatchCode" class="history-header-chip is-focus">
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

      <section class="history-list-card">
        <header class="history-list-heading">
          <div class="history-list-copy">
            <span class="history-list-icon"><i class="el-icon-collection"></i></span>
            <div>
              <div class="history-heading-line">
                <h3>批次记录</h3>
                <span class="history-total-badge">{{ batchTotal }} 条</span>
              </div>
              <p>{{ batchUpdatedAt ? `更新于 ${batchUpdatedAt} · 双击行查看详情` : "正在同步批次数据" }}</p>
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
            <span class="is-count">组合</span>
            <span class="is-time">完成时间</span>
            <span class="is-actions">操作</span>
          </div>
          <div v-if="batchList.length" class="history-record-list" role="list">
            <article v-for="row in batchList" :key="row.generationId" class="history-record"
              :class="{ 'is-focused': isFocusedBatch(row) }" role="listitem" tabindex="0"
              @dblclick="handleGenerationDetail(row)" @keydown.enter.self="handleGenerationDetail(row)">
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
                </div>
              </div>
              <div class="history-record-cell is-status">
                <dict-tag :options="dict.type.fx67ll_ai_analysis_status" :value="row.generationStatus" />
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
              </div>
              <div class="history-record-cell is-time">
                <div class="history-time-cell">
                  <span>{{ formatBatchDate(row.finishedTime) }}</span>
                  <small>{{ formatBatchTime(row.finishedTime) }}</small>
                </div>
              </div>
              <div class="history-record-cell is-actions" @click.stop>
                <div class="history-row-actions">
                  <button type="button" class="history-row-action is-detail" title="查看批次详情"
                    v-hasPermi="['dortmund:return:query']" @click.stop="handleGenerationDetail(row)">
                    <i class="el-icon-document"></i>
                  </button>
                  <el-dropdown v-if="isManualTaskRow(row)" trigger="click" placement="bottom-end"
                    popper-class="dortmund-theme-popper" @command="handleRowCommand($event, row)"
                    v-hasPermi="['dortmund:return:generate']">
                    <button type="button" class="history-row-action is-more" title="更多操作">
                      <i class="el-icon-more"></i>
                    </button>
                    <el-dropdown-menu slot="dropdown">
                      <el-dropdown-item command="export" icon="el-icon-download">导出任务</el-dropdown-item>
                      <el-dropdown-item command="import" icon="el-icon-upload2">导入结果</el-dropdown-item>
                    </el-dropdown-menu>
                  </el-dropdown>
                </div>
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
import ManualAiImportDrawer from "../ManualAiImportDrawer/index";

export default {
  name: "ReturnHistoryDrawer",
  dicts: ["fx67ll_ai_analysis_status"],
  components: {
    DortmundDetailDrawer, DortmundExportMenu,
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
    formatMoney(value) {
      return formatMoneyDisplay(value);
    },
    formatBatchDate(value) {
      return this.parseTime(value, "{y}-{m}-{d}") || "-";
    },
    formatBatchTime(value) {
      return this.parseTime(value, "{h}:{i}:{s}") || "";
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
    handleRowCommand(command, row) {
      if (command === "export") {
        this.handleManualTaskExport(row);
      } else if (command === "import") {
        this.handleManualTaskImport(row);
      }
    },
    handleManualImported() {
      this.getBatchList();
      this.$emit("changed", { source: "manual-import" });
    },
  },
};
</script>

<style lang="scss" scoped>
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
  color: #5c7268;
  white-space: nowrap;
  background: #f4faf7;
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
    font-size: 14px;
    font-weight: 750;
    line-height: 1.35;
    color: var(--history-ink);
  }
}

.history-heading-copy p,
.history-list-copy p {
  margin: 3px 0 0;
  font-size: 11px;
  line-height: 1.45;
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
  padding: 2px 8px;
  font-size: 10px;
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
  justify-content: flex-end;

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
    font-size: 11px;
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
  grid-template-columns: minmax(210px, 1.55fr) 98px 154px 64px 116px 102px;
  gap: 12px;
  align-items: center;
}

.history-record-head {
  padding: 9px 14px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.035em;
  color: #6f8278;
  background: #f5f9f7;
  border-bottom: 1px solid #e2ece6;

  .is-batch {
    grid-area: batch;
  }

  .is-status {
    grid-area: status;
    text-align: center;
  }

  .is-amount {
    grid-area: amount;
    text-align: right;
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
}

.history-record {
  position: relative;
  padding: 12px 14px;
  cursor: pointer;
  outline: none;
  border-bottom: 1px solid #eef4f0;
  transition: background-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;

  &:last-child {
    border-bottom: 0;
  }

  &:hover {
    background: #f8fcfa;
  }

  &:focus-visible {
    z-index: 1;
    background: #f4fbf7;
    box-shadow: inset 0 0 0 2px rgba(46, 204, 113, 0.3);
  }

  &.is-focused {
    background: linear-gradient(90deg, #eef9f3 0%, #f8fcfa 46%, #fff 100%);
    box-shadow: inset 3px 0 0 #2ecc71;
  }

  &.is-focused:hover {
    background: linear-gradient(90deg, #e9f8ef 0%, #f5fbf8 46%, #fff 100%);
  }
}

.history-record-cell {
  min-width: 0;

  &.is-batch {
    grid-area: batch;
  }

  &.is-status {
    grid-area: status;
    text-align: center;
  }

  &.is-amount {
    grid-area: amount;
  }

  &.is-count {
    grid-area: count;
    text-align: center;
  }

  &.is-time {
    grid-area: time;
  }

  &.is-actions {
    grid-area: actions;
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
  font-size: 12px;
  font-weight: 650;
  line-height: 1.4;
  color: #29483a;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-current-badge {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 4px;
  align-items: center;
  padding: 2px 6px;
  font-size: 10px;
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
  gap: 8px;
  align-items: center;
  margin-top: 5px;
  color: #829289;
}

.history-batch-mode {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  min-width: 0;
  overflow: hidden;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;

  i {
    font-size: 11px;
    color: #8ca097;
  }
}

.history-amount-line {
  display: flex;
  gap: 6px;
  align-items: baseline;
  justify-content: flex-end;
  font-size: 11px;
  line-height: 1.45;
  color: #7f9087;

  &+& {
    margin-top: 2px;
  }

  span {
    flex: 0 0 25px;
    font-size: 10px;
    color: #91a099;
    text-align: right;
  }

  b {
    min-width: 0;
    overflow: hidden;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: #425c50;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-target b {
    color: #248b59;
  }
}

.history-count-value {
  display: inline-grid;
  min-width: 30px;
  height: 24px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: #2f6f54;
  background: #f4faf7;
  border: 1px solid #e3eee8;
  border-radius: 8px;
  place-items: center;
}

.history-time-cell {
  display: flex;
  flex-direction: column;
  gap: 1px;
  line-height: 1.35;

  span {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: #63776d;
  }

  small {
    font-size: 10px;
    font-variant-numeric: tabular-nums;
    color: #95a39c;
  }
}

.history-row-actions {
  display: inline-flex;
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

@media (max-width: 767px) {

  .history-filter-card,
  .history-list-card {
    padding: 14px;
  }

  .history-filter-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .history-filter-actions {
    justify-content: flex-start;
    width: 100%;
  }

  .history-filter-fields,
  .history-filter-fields.is-advanced {
    grid-template-columns: minmax(0, 1fr);
  }

  .history-list-heading {
    align-items: flex-start;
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

  .history-record-cell.is-status,
  .history-record-cell.is-actions {
    justify-self: end;
  }

  .history-record-cell.is-amount .history-amount-line {
    justify-content: flex-start;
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

@media (prefers-reduced-motion: reduce) {

  .history-filter-card,
  .history-list-card,
  .history-header-chip.is-focus,
  .history-active-filter,
  .history-empty-icon {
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
