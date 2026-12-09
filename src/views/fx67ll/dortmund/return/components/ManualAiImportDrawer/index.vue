<template>
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="导入标准化人工AI结果" :subtitle="drawerSubtitle"
    icon="el-icon-upload2" feature="return" tone="green" size="980px" :level="level"
    :shifted="shifted || templateVisible" @closed="handleClosed">
    <div class="manual-import-drawer-body">
      <section class="import-context-card">
        <header class="import-section-head">
          <div class="import-section-copy">
            <span class="import-heading-icon"><i class="el-icon-data-analysis"></i></span>
            <div>
              <h3>任务概览</h3>
              <p>核对批次范围与现有候选，再选择适合当前场景的导入策略。</p>
            </div>
          </div>
          <span class="import-contract-chip"><i class="el-icon-lock"></i>契约 v1.0</span>
        </header>
        <div class="import-metrics">
          <article class="import-metric is-batch">
            <span class="import-metric-icon"><i class="el-icon-collection-tag"></i></span>
            <div class="import-metric-copy">
              <span>任务批次</span>
              <strong :title="generationCode || '未指定批次'">{{ generationCode || "未指定批次" }}</strong>
            </div>
          </article>
          <article class="import-metric is-existing">
            <span class="import-metric-icon"><i class="el-icon-folder-opened"></i></span>
            <div class="import-metric-copy">
              <span>批次现有</span>
              <strong>{{ existingCount }} <small>条</small></strong>
            </div>
          </article>
          <article class="import-metric is-candidates" :class="{ 'is-ready': previewReady }">
            <span class="import-metric-icon"><i class="el-icon-finished"></i></span>
            <div class="import-metric-copy">
              <span>预检候选</span>
              <strong>{{ candidateCount }} <small>条</small></strong>
            </div>
          </article>
          <article class="import-metric is-source">
            <span class="import-metric-icon"><i class="el-icon-cpu"></i></span>
            <div class="import-metric-copy">
              <span>来源模型</span>
              <strong :title="previewAiSource || '待识别'">{{ previewAiSource || "待识别" }}</strong>
            </div>
          </article>
        </div>
        <footer class="import-context-foot">
          <span><i class="el-icon-document"></i>正文上限 {{ maxResponseSizeText }}</span>
          <span><i class="el-icon-connection"></i>批次最多 {{ maxTotalCandidates }} 条</span>
        </footer>
      </section>
      <section class="import-mode-card">
        <div class="import-mode-copy">
          <span class="import-mode-icon"><i class="el-icon-s-operation"></i></span>
          <div>
            <h3>选择导入策略</h3>
            <p>覆盖重导适合重做同一结论；追加合并适合汇总多个外部AI结果。</p>
          </div>
        </div>
        <div class="import-mode-control">
          <el-radio-group v-model="importMode" size="mini" class="import-mode-group">
            <el-radio-button label="REPLACE">
              <i class="el-icon-refresh-left"></i><span>覆盖重导</span>
            </el-radio-button>
            <el-radio-button label="APPEND">
              <i class="el-icon-circle-plus-outline"></i><span>追加合并</span>
            </el-radio-button>
          </el-radio-group>
          <transition name="import-mode-note" mode="out-in">
            <p :key="importMode" class="import-mode-note">{{ importModeDescription }}</p>
          </transition>
        </div>
      </section>
      <div class="import-workspace">
        <section class="import-editor-card">
          <header class="import-panel-head">
            <div class="import-panel-title">
              <span class="import-panel-icon is-editor"><i class="el-icon-edit-outline"></i></span>
              <div>
                <h3>JSON 内容</h3>
                <p>只接受 responseContract 定义的单个对象</p>
              </div>
            </div>
            <div class="import-editor-actions">
              <el-upload action="#" accept=".json,.txt" :auto-upload="false" :show-file-list="false"
                :on-change="handleFileChange">
                <el-button size="mini" type="primary" plain icon="el-icon-folder-opened">选择 JSON 文件</el-button>
              </el-upload>
              <el-button size="mini" icon="el-icon-delete" :disabled="!responseContent"
                @click="handleClear">清空</el-button>
            </div>
          </header>
          <div class="import-editor-meta">
            <span v-if="selectedFileName" class="import-file-chip" :title="selectedFileName">
              <i class="el-icon-document-checked"></i>{{ selectedFileName }}
            </span>
            <span v-else class="import-editor-hint">可直接粘贴文本，或选择 .json / .txt 文件</span>
            <span class="import-status-chip" :class="editorStatusClass">
              <i :class="editorStatusIcon"></i>{{ editorStatusLabel }}
            </span>
          </div>
          <el-input v-model="responseContent" type="textarea" :rows="19" resize="vertical" class="import-json-input"
            placeholder="粘贴第三方AI返回的标准化JSON..." @input="handleEditorInput" />
          <footer class="import-editor-foot">
            <span><i class="el-icon-warning-outline"></i>提交时重新校验、复算与去重</span>
            <span>{{ contentSizeText }} / {{ maxResponseSizeText }}</span>
          </footer>
        </section>
        <aside class="import-side-column">
          <section class="import-validation-card">
            <header class="import-panel-head is-compact">
              <div class="import-panel-title">
                <span class="import-panel-icon is-validation"><i class="el-icon-circle-check"></i></span>
                <div>
                  <h3>校验与候选</h3>
                  <p>导入前的结构与内容预检</p>
                </div>
              </div>
              <span v-if="previewReady" class="import-ready-badge">已通过</span>
            </header>

            <transition name="import-state" mode="out-in">
              <div v-if="importError" key="error" class="import-state-panel is-error">
                <span class="import-state-icon"><i class="el-icon-warning-outline"></i></span>
                <div>
                  <strong>校验未通过</strong>
                  <p>{{ importError }}</p>
                </div>
              </div>
              <div v-else-if="previewReady" key="ready" class="import-state-panel is-ready">
                <span class="import-state-icon"><i class="el-icon-circle-check"></i></span>
                <div class="import-ready-copy">
                  <strong>契约预检通过</strong>
                  <p>{{ candidateCount }} 条候选 · 来源 {{ previewAiSource }}</p>
                  <code :title="previewTaskId">{{ previewTaskId }}</code>
                </div>
              </div>
              <div v-else key="idle" class="import-state-panel is-idle">
                <span class="import-state-icon"><i class="el-icon-magic-stick"></i></span>
                <div>
                  <strong>等待 JSON 内容</strong>
                  <p>粘贴或选择文件后，这里会实时显示契约校验结果与候选摘要。</p>
                </div>
              </div>
            </transition>

            <div v-if="previewReady && previewCandidates.length" class="import-candidate-list">
              <article v-for="(candidate, index) in previewCandidates" :key="`${candidate.title}-${index}`"
                class="import-candidate" :style="{ '--candidate-delay': `${index * 36}ms` }">
                <span class="import-candidate-index">{{ index + 1 }}</span>
                <div class="import-candidate-body">
                  <div class="import-candidate-top">
                    <strong>{{ candidate.title }}</strong>
                    <span v-if="candidate.confidence != null" class="import-confidence">
                      {{ candidate.confidence }}%
                    </span>
                  </div>
                  <p class="import-selection-line">
                    <i class="el-icon-connection"></i>{{ candidate.selectionCount }} 场 ·
                    {{ candidate.selectionSummary }}
                  </p>
                  <p v-if="candidate.riskNotes" class="import-risk-line">
                    <i class="el-icon-warning-outline"></i>{{ candidate.riskNotes }}
                  </p>
                </div>
              </article>
            </div>
          </section>

          <section class="import-guide-card">
            <header class="import-panel-head is-compact">
              <div class="import-panel-title">
                <span class="import-panel-icon is-guide"><i class="el-icon-guide"></i></span>
                <div>
                  <h3>提交前检查</h3>
                  <p>以下规则会由前端和服务端共同校验。</p>
                </div>
              </div>
            </header>
            <ul class="import-rule-list">
              <li>
                <span>01</span>
                <p>顶层 aiSource 必须填写实际来源模型；DEEPSEEK 或 DOUBAO 仅为示例，不得照抄。</p>
              </li>
              <li>
                <span>02</span>
                <p>每条候选标题必须以“【实际 aiSource】”开头，括号内与顶层来源完全一致。</p>
              </li>
              <li>
                <span>03</span>
                <p>不要填写模型自行计算的倍率、回报或金额，最终数据以后端复算结果为准。</p>
              </li>
              <li>
                <span>04</span>
                <p>confidence 与 riskNotes 为可选项，建议填写，便于后续人工复核。</p>
              </li>
            </ul>
            <div class="import-template-actions">
              <el-button size="mini" class="import-template-button is-primary" icon="el-icon-document"
                @click="openTemplateTab('result')">查看结果模板</el-button>
              <el-button size="mini" class="import-template-button" icon="el-icon-copy-document"
                @click="copyImportPrompt">复制修复提示词</el-button>
              <el-button size="mini" class="import-template-button" icon="el-icon-tickets"
                @click="openTemplateTab('result-fields')">结果字段说明</el-button>
            </div>
          </section>
        </aside>
      </div>
    </div>
    <template slot="footer">
      <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="drawerVisible = false">取消</el-button>
      <el-button type="success" icon="el-icon-check" :loading="importLoading"
        :disabled="!responseContent || Boolean(importError) || !previewReady" @click="handleImport">校验并导入</el-button>
    </template>

    <manual-ai-template-drawer ref="templateDrawer" :visible.sync="templateVisible" :initial-tab="templateTab"
      :level="nestedDrawerLevel" />
  </dortmund-detail-drawer>
</template>

<script>
import DortmundDetailDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import ManualAiTemplateDrawer from "../ManualAiTemplateDrawer/index";
import { importManualResult } from "@/api/fx67ll/dortmund/returnCombination";
import {
  DORTMUND_DRAWER_LAYOUT,
  DORTMUND_MANUAL_AI_CONFIG,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";

const SCHEMA_VERSION = DORTMUND_MANUAL_AI_CONFIG.schemaVersion;
const TASK_TYPE = DORTMUND_MANUAL_AI_CONFIG.taskType;
const MAX_RESPONSE_BYTES = DORTMUND_MANUAL_AI_CONFIG.maxResponseBytes;
const MAX_CANDIDATES = DORTMUND_MANUAL_AI_CONFIG.maxCandidates;
const MAX_TOTAL_CANDIDATES = DORTMUND_MANUAL_AI_CONFIG.maxTotalCandidates;
const MAX_SELECTIONS = DORTMUND_MANUAL_AI_CONFIG.maxSelections;
const SELECTION_TYPES = DORTMUND_MANUAL_AI_CONFIG.selectionTypes;
const AI_SOURCE_PATTERN = new RegExp(DORTMUND_MANUAL_AI_CONFIG.aiSourcePattern);

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === "";
}

function normalizeText(value) {
  return isBlank(value) ? "" : String(value).trim();
}

function normalizeAiSource(value) {
  let source = normalizeText(value);
  if (source.startsWith("【") && source.endsWith("】") && source.length > 2) {
    source = source.substring(1, source.length - 1);
  }
  return source.replace(/\s+/g, "-").toUpperCase();
}

export default {
  name: "ManualAiImportDrawer",
  components: { DortmundDetailDrawer, ManualAiTemplateDrawer },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    generationId: {
      type: [Number, String],
      default: null,
    },
    generationCode: {
      type: String,
      default: "",
    },
    generationStatus: {
      type: [Number, String],
      default: null,
    },
    resultSource: {
      type: String,
      default: "",
    },
    generatedCount: {
      type: [Number, String],
      default: 0,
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
      importLoading: false,
      responseContent: "",
      importMode: "REPLACE",
      importError: "",
      previewReady: false,
      previewTaskId: "",
      previewAiSource: "",
      candidateCount: 0,
      previewCandidates: [],
      selectedFileName: "",
      templateVisible: false,
      templateTab: "result",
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
    maxResponseSizeText() {
      return `${Math.round(MAX_RESPONSE_BYTES / 1024 / 1024)} MiB`;
    },
    maxTotalCandidates() {
      return MAX_TOTAL_CANDIDATES;
    },
    isManualCompleted() {
      return String(this.generationStatus) === "1" && String(this.resultSource) === "M";
    },
    existingCount() {
      const count = Number(this.generatedCount);
      return Number.isFinite(count) && count > 0 ? count : 0;
    },
    importModeDescription() {
      if (this.importMode === "APPEND") {
        return `保留现有候选，合并不同第三方AI结论；同一组合签名自动跳过，批次最多 ${this.maxTotalCandidates} 条。`;
      }
      return "清空本批次未采用、未关联方案且无图片的旧候选后重导。";
    },
    editorStatusLabel() {
      if (this.importError) return "校验未通过";
      if (this.previewReady) return `预检通过 · ${this.candidateCount} 条`;
      return "等待输入";
    },
    editorStatusIcon() {
      if (this.importError) return "el-icon-warning-outline";
      if (this.previewReady) return "el-icon-circle-check";
      return "el-icon-time";
    },
    editorStatusClass() {
      if (this.importError) return "is-error";
      if (this.previewReady) return "is-ready";
      return "is-idle";
    },
    contentSizeText() {
      const bytes = new Blob([String(this.responseContent || "")]).size;
      if (bytes < 1024) return `${bytes} B`;
      return `${(bytes / 1024).toFixed(1)} KiB`;
    },
    drawerSubtitle() {
      if (!this.generationCode) {
        return "粘贴第三方AI返回的标准化JSON，系统将重新校验、复算与落库";
      }
      return `批次编码 · ${this.generationCode} · 可反复覆盖重导或追加其他AI结论`;
    },
    nestedDrawerLevel() {
      const currentLevel = Number.parseInt(this.level, 10);
      const normalizedLevel = Number.isFinite(currentLevel) ? currentLevel : 1;
      return Math.min(DORTMUND_DRAWER_LAYOUT.maxLevel, Math.max(1, normalizedLevel) + 1);
    },
  },
  watch: {
    visible(value) {
      if (!value) return;
      this.importMode = this.isManualCompleted && this.existingCount > 0 ? "APPEND" : "REPLACE";
      this.resetImportState();
    },
  },
  methods: {
    openTemplateTab(tab) {
      this.templateTab = tab || "result";
      this.templateVisible = true;
    },
    copyImportPrompt() {
      const templateDrawer = this.$refs.templateDrawer;
      if (templateDrawer) {
        templateDrawer.copyPrompt("import");
        return;
      }
      // 抽屉内容尚未挂载时先打开模板抽屉，待子组件就绪后再复制修复提示词。
      this.templateTab = "prompt";
      this.templateVisible = true;
      this.$nextTick(() => {
        if (this.$refs.templateDrawer) {
          this.$refs.templateDrawer.copyPrompt("import");
        }
      });
    },
    handleFileChange(file) {
      const rawFile = file && file.raw;
      if (!rawFile) return;
      this.selectedFileName = rawFile.name || "已选择文件";
      if (rawFile.size > MAX_RESPONSE_BYTES) {
        this.importError = `文件超过 ${this.maxResponseSizeText} 上限，请压缩后重新选择`;
        this.previewReady = false;
        this.previewCandidates = [];
        this.previewAiSource = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        this.responseContent = String(reader.result || "");
        this.refreshPreview();
      };
      reader.onerror = () => {
        this.importError = "文件读取失败，请重新选择";
        this.previewReady = false;
        this.previewCandidates = [];
        this.previewAiSource = "";
      };
      reader.readAsText(rawFile, "UTF-8");
    },
    handleClear() {
      this.resetImportState();
    },
    handleEditorInput() {
      this.selectedFileName = "";
      this.refreshPreview();
    },
    resetImportState() {
      this.responseContent = "";
      this.selectedFileName = "";
      this.importError = "";
      this.previewReady = false;
      this.previewTaskId = "";
      this.previewAiSource = "";
      this.candidateCount = 0;
      this.previewCandidates = [];
    },
    refreshPreview() {
      this.previewReady = false;
      this.importError = "";
      this.candidateCount = 0;
      this.previewTaskId = "";
      this.previewAiSource = "";
      this.previewCandidates = [];
      const content = String(this.responseContent || "");
      const raw = content.trim();
      if (!raw) return;
      if (new Blob([content]).size > MAX_RESPONSE_BYTES) {
        this.importError = `正文超过 ${this.maxResponseSizeText} 上限，请压缩后重新导入`;
        return;
      }
      let payload;
      try {
        payload = JSON.parse(this.normalizeJson(raw));
      } catch (error) {
        this.importError = "JSON 解析失败，请确认第三方AI只返回一个完整JSON对象";
        return;
      }
      const validationError = this.validatePayload(payload);
      if (validationError) {
        this.importError = validationError;
        return;
      }
      this.candidateCount = payload.candidates.length;
      this.previewTaskId = payload.taskId;
      this.previewAiSource = normalizeAiSource(payload.aiSource);
      this.previewCandidates = payload.candidates.map((candidate) => ({
        title: normalizeText(candidate.title),
        selectionCount: candidate.selections.length,
        selectionSummary: candidate.selections
          .map((selection) => `${selection.matchId}/${selection.selectionType}`)
          .join("、"),
        confidence: candidate.confidence == null ? null : candidate.confidence,
        riskNotes: normalizeText(candidate.riskNotes),
      }));
      this.previewReady = true;
    },
    validatePayload(payload) {
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return "返回值必须为JSON对象";
      }
      if (payload.schemaVersion !== SCHEMA_VERSION) {
        return `schemaVersion 必须为 ${SCHEMA_VERSION}`;
      }
      if (payload.taskType !== TASK_TYPE) {
        return "taskType 与回报组合人工任务不匹配";
      }
      if (this.generationCode && payload.taskId !== this.generationCode) {
        return "taskId 与当前人工处理批次不一致";
      }
      const aiSource = normalizeAiSource(payload.aiSource);
      if (!aiSource) {
        return "缺少 aiSource 来源模型标识";
      }
      if (aiSource === "AI" || !AI_SOURCE_PATTERN.test(aiSource)) {
        return "aiSource 必须填写实际来源模型短标识，如 DEEPSEEK 或 DOUBAO";
      }
      if (isBlank(payload.analysisContent)) {
        return "缺少 analysisContent";
      }
      if (!Array.isArray(payload.candidates) || !payload.candidates.length) {
        return `candidates 必须为1至${MAX_CANDIDATES}条`;
      }
      if (payload.candidates.length > MAX_CANDIDATES) {
        return `candidates 超过${MAX_CANDIDATES}条上限`;
      }
      for (let index = 0; index < payload.candidates.length; index += 1) {
        const candidate = payload.candidates[index];
        const prefix = `第${index + 1}条候选`;
        if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
          return `${prefix}必须为JSON对象`;
        }
        if (isBlank(candidate.title)) {
          return `${prefix}缺少 title`;
        }
        if (isBlank(candidate.reason)) {
          return `${prefix}缺少 reason`;
        }
        if (candidate.confidence != null) {
          const confidence = Number(candidate.confidence);
          if (!Number.isInteger(confidence) || confidence < 0 || confidence > 100) {
            return `${prefix}的 confidence 必须为0至100整数`;
          }
        }
        if (candidate.riskNotes != null && typeof candidate.riskNotes !== "string") {
          return `${prefix}的 riskNotes 必须为字符串`;
        }
        if (!Array.isArray(candidate.selections) || !candidate.selections.length
          || candidate.selections.length > MAX_SELECTIONS) {
          return `${prefix}的 selections 必须为1至${MAX_SELECTIONS}条`;
        }
        const matchIds = new Set();
        for (let selectionIndex = 0; selectionIndex < candidate.selections.length; selectionIndex += 1) {
          const selection = candidate.selections[selectionIndex];
          const selectionPrefix = `${prefix}第${selectionIndex + 1}个选择`;
          if (!selection || typeof selection !== "object" || Array.isArray(selection)) {
            return `${selectionPrefix}必须为JSON对象`;
          }
          const matchId = Number(selection.matchId);
          if (!Number.isInteger(matchId) || matchId <= 0) {
            return `${selectionPrefix}的 matchId 必须为正整数`;
          }
          if (matchIds.has(matchId)) {
            return `${prefix}内 matchId 不得重复`;
          }
          matchIds.add(matchId);
          if (!SELECTION_TYPES.includes(selection.selectionType)) {
            return `${selectionPrefix}的 selectionType 仅支持 ${SELECTION_TYPES.join("、")}`;
          }
          const weightText = String(selection.appliedWeight);
          if (!/^(0(\.\d{1,4})?|1(\.0{1,4})?)$/.test(weightText)) {
            return `${selectionPrefix}的 appliedWeight 必须为0至1且最多四位小数`;
          }
          if (isBlank(selection.reason)) {
            return `${selectionPrefix}缺少 reason`;
          }
        }
      }
      return "";
    },
    formatImportMode(value) {
      return value === "APPEND" ? "追加合并" : "覆盖重导";
    },
    normalizeJson(content) {
      let value = String(content || "").trim();
      if (!value.startsWith("```")) {
        return value;
      }
      const lineBreak = String.fromCharCode(10);
      const firstBreak = value.indexOf(lineBreak);
      const lastFence = value.lastIndexOf("```");
      if (firstBreak > 0 && lastFence > firstBreak) {
        value = value.substring(firstBreak + 1, lastFence).trim();
      }
      return value;
    },
    handleImport() {
      if (!this.generationId) return;
      this.refreshPreview();
      if (this.importError || !this.previewReady) return;
      this.importLoading = true;
      importManualResult(this.generationId, this.responseContent, this.importMode).then((response) => {
        const result = (response && response.data) || {};
        this.drawerVisible = false;
        const duplicateText = Number(result.duplicateCount) > 0
          ? `，跳过重复 ${result.duplicateCount} 条` : "";
        this.$modal.msgSuccess(`人工结果${this.formatImportMode(result.importMode || this.importMode)}成功：`
          + `新增 ${result.importedCount != null ? result.importedCount : (result.generatedCount || 0)} 条${duplicateText}，`
          + `批次共 ${result.totalCount || 0} 条`);
        this.$emit("imported", result);
      }).catch(() => {
        // 服务端已返回受控校验错误，保留输入便于修正后重试。
      }).finally(() => {
        this.importLoading = false;
      });
    },
    handleClosed() {
      this.resetImportState();
      this.$emit("closed");
    },
  },
};
</script>

<style lang="scss" scoped>
.manual-import-drawer-body {
  --import-line: #e3eee8;
  --import-ink: #203029;
  --import-muted: #7c8d84;
  --import-green: #2ecc71;

  display: grid;
  gap: 14px;
  min-width: 0;
  padding-top: 2px;
  margin-top: 12px;
}

.import-context-card,
.import-mode-card,
.import-editor-card,
.import-validation-card,
.import-guide-card {
  position: relative;
  min-width: 0;
  background: #fff;
  border: 1px solid var(--import-line);
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(38, 109, 77, 0.045);
}

.import-context-card {
  padding: 16px 18px 13px;
  overflow: hidden;
  background: linear-gradient(135deg, #f2fbf6 0%, #fbfefc 58%, #fff 100%);
  animation: importPanelIn 0.32s ease both;

  &::after {
    position: absolute;
    top: -92px;
    right: -56px;
    width: 220px;
    height: 220px;
    pointer-events: none;
    content: "";
    background: radial-gradient(circle, rgba(46, 204, 113, 0.14) 0%, transparent 68%);
    border-radius: 50%;
  }
}

.import-section-head,
.import-panel-head {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  min-width: 0;
}

.import-section-copy,
.import-panel-title,
.import-mode-copy {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.import-heading-icon,
.import-metric-icon,
.import-mode-icon,
.import-panel-icon {
  display: grid;
  flex: 0 0 auto;
  color: #2e9f64;
  background: #e9f9f0;
  border: 1px solid #d4eddf;
  border-radius: 10px;
  transition: transform 0.24s cubic-bezier(0.22, 0.8, 0.32, 1);
  place-items: center;
}

.import-heading-icon,
.import-mode-icon {
  width: 34px;
  height: 34px;
  font-size: 15px;
}

.import-panel-icon {
  width: 30px;
  height: 30px;
  font-size: 14px;
  border-radius: 9px;

  &.is-validation {
    color: #2b9c62;
    background: #edf9f2;
  }

  &.is-guide {
    color: #8b742e;
    background: #fbf7e9;
    border-color: #f0e6c7;
  }
}

.import-section-head:hover .import-heading-icon i,
.import-mode-card:hover .import-mode-icon i,
.import-panel-head:hover .import-panel-icon i {
  transform: rotate(-7deg) scale(1.08);
}

.import-section-copy h3,
.import-panel-title h3,
.import-mode-copy h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 750;
  line-height: 1.35;
  color: var(--import-ink);
}

.import-section-copy p,
.import-panel-title p,
.import-mode-copy p {
  margin: 3px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--import-muted);
}

.import-contract-chip {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 5px;
  align-items: center;
  padding: 4px 9px;
  font-size: 10px;
  font-weight: 650;
  color: #287b51;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid #cfe9db;
  border-radius: 999px;

  i {
    font-size: 11px;
  }
}

.import-metrics {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) repeat(3, minmax(0, 0.72fr));
  gap: 10px;
  margin-top: 14px;
}

.import-metric {
  display: flex;
  gap: 9px;
  align-items: center;
  min-width: 0;
  padding: 9px 11px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid #e5efe9;
  border-radius: 11px;
  transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    background: #fff;
    border-color: #cfe7da;
    box-shadow: 0 5px 15px rgba(46, 204, 113, 0.07);
  }

  &.is-ready {
    border-color: #bfe5cf;
    animation: importReadyPulse 2.4s ease-in-out infinite;
  }
}

.import-metric-icon {
  width: 30px;
  height: 30px;
  font-size: 13px;
}

.import-metric-copy {
  min-width: 0;

  >span {
    display: block;
    margin-bottom: 2px;
    font-size: 10px;
    color: #87978f;
  }

  strong {
    display: block;
    overflow: hidden;
    font-size: 12px;
    font-weight: 700;
    line-height: 1.35;
    color: #315343;
    text-overflow: ellipsis;
    white-space: nowrap;

    small {
      font-size: 10px;
      font-weight: 500;
      color: #829289;
    }
  }
}

.import-context-foot {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  align-items: center;
  padding-top: 9px;
  margin-top: 10px;
  font-size: 10px;
  color: #8a9992;
  border-top: 1px dashed #dcece3;

  span {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  i {
    color: #5da77f;
  }
}

.import-mode-card {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(330px, 1.1fr);
  gap: 16px;
  align-items: center;
  padding: 14px 16px;
  animation: importPanelIn 0.32s ease 0.04s both;
}

.import-mode-control {
  display: flex;
  flex-direction: column;
  gap: 7px;
  align-items: flex-end;
  min-width: 0;
}

.import-mode-group {
  display: inline-flex;
  padding: 3px;
  background: #f4f9f6;
  border: 1px solid #e3eee8;
  border-radius: 10px;

  ::v-deep .el-radio-button__inner {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    padding: 6px 12px;
    font-size: 11px;
    color: #667b71;
    background: transparent;
    border: 0;
    border-radius: 8px !important;
    box-shadow: none !important;
    transition: color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
  }

  ::v-deep .el-radio-button__orig-radio:checked+.el-radio-button__inner {
    color: #fff;
    background: #2ecc71;
    box-shadow: 0 4px 12px rgba(46, 204, 113, 0.22) !important;
  }

  ::v-deep .el-radio-button__inner:hover {
    color: #258d59;
  }
}

.import-mode-note {
  max-width: 460px;
  margin: 0;
  font-size: 10px;
  line-height: 1.5;
  color: #8a9992;
  text-align: right;
}

.import-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(340px, 0.92fr);
  gap: 14px;
  align-items: start;
}

.import-editor-card,
.import-validation-card,
.import-guide-card {
  padding: 15px;
}

.import-editor-card {
  animation: importPanelIn 0.34s ease 0.08s both;
}

.import-side-column {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.import-validation-card {
  animation: importPanelIn 0.34s ease 0.12s both;
}

aside {
  padding: 0 !important;
  background-color: #fff !important;
}

.import-guide-card {
  background: linear-gradient(150deg, #fffdf8 0%, #fbfdfb 100%);
  animation: importPanelIn 0.34s ease 0.16s both;
}

.import-panel-head.is-compact {
  align-items: center;
}

.import-editor-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;

  ::v-deep .el-button+.el-button {
    margin-left: 0;
  }

  ::v-deep .el-button--primary.is-plain {
    color: #258d59;
    background: #effaf4;
    border-color: #bfe4ce;
  }

  ::v-deep .el-button--primary.is-plain:hover,
  ::v-deep .el-button--primary.is-plain:focus {
    color: #fff;
    background: #2ecc71;
    border-color: #2ecc71;
  }
}

.import-editor-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  margin: 11px 0 8px;
  font-size: 10px;
}

.import-file-chip,
.import-editor-hint {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.import-file-chip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  max-width: 65%;
  padding: 3px 7px;
  color: #47705d;
  background: #f1faf5;
  border: 1px solid #dcece3;
  border-radius: 6px;

  i {
    color: #2e9f64;
  }
}

.import-editor-hint {
  color: #91a099;
}

.import-status-chip {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 4px;
  align-items: center;
  padding: 3px 7px;
  color: #85958d;
  background: #f7faf8;
  border: 1px solid #e6eee9;
  border-radius: 999px;

  &.is-ready {
    color: #238b58;
    background: #ecf9f2;
    border-color: #cdebd9;
  }

  &.is-error {
    color: #c4544f;
    background: #fdf3f2;
    border-color: #f1d8d5;
  }
}

.import-json-input ::v-deep .el-textarea__inner {
  min-height: 392px !important;
  padding: 12px 14px;
  font-family: Consolas, Monaco, "Courier New", monospace;
  font-size: 12px;
  line-height: 1.58;
  color: #33463d;
  background: #f8fbf9;
  border: 1px solid #dfeae4;
  border-radius: 10px;
  box-shadow: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;

  &:focus {
    background: #fff;
    border-color: #86d9a9;
    box-shadow: 0 0 0 3px rgba(46, 204, 113, 0.09);
  }
}

.import-editor-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 12px;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 10px;
  color: #899991;

  span {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  i {
    color: #c6973f;
  }
}

@keyframes importPanelIn {
  from {
    opacity: 0;
    transform: translateY(7px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes importReadyPulse {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, 0);
  }

  50% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, 0.06);
  }
}

.import-state-panel {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  min-height: 78px;
  padding: 12px;
  margin-top: 10px;
  overflow: hidden;
  border: 1px solid transparent;
  border-radius: 12px;

  >div {
    min-width: 0;
  }

  strong {
    display: block;
    margin-bottom: 3px;
    font-size: 12px;
    font-weight: 700;
  }

  p {
    margin: 0;
    font-size: 11px;
    line-height: 1.55;
  }

  &.is-idle {
    color: #73837b;
    background: #f8fbf9;
    border-color: #e8f0eb;

    .import-state-icon {
      color: #8b9c93;
      background: #f1f6f3;
      border-color: #e5eee9;
    }
  }

  &.is-ready {
    color: #357454;
    background: linear-gradient(135deg, #eef9f3 0%, #f8fcf9 100%);
    border-color: #cfeada;

    .import-state-icon {
      color: #fff;
      background: #2ecc71;
      border-color: #2ecc71;
      box-shadow: 0 5px 14px rgba(46, 204, 113, 0.2);
    }
  }

  &.is-error {
    color: #a34b46;
    background: #fdf5f4;
    border-color: #f0d8d5;

    .import-state-icon {
      color: #d35b55;
      background: #fff0ee;
      border-color: #f0d4d1;
    }
  }
}

.import-state-icon {
  display: grid;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  font-size: 14px;
  border: 1px solid transparent;
  border-radius: 9px;
  place-items: center;
}

.import-ready-copy {
  code {
    display: inline-block;
    max-width: 100%;
    padding: 2px 5px;
    margin-top: 4px;
    overflow-wrap: anywhere;
    font-family: Consolas, Monaco, "Courier New", monospace;
    font-size: 10px;
    color: #49705d;
    background: rgba(255, 255, 255, 0.72);
    border: 1px solid #d9ebe1;
    border-radius: 5px;
  }
}

.import-ready-badge {
  flex: 0 0 auto;
  padding: 3px 8px;
  font-size: 10px;
  font-weight: 650;
  color: #238b58;
  background: #e9f8ef;
  border: 1px solid #ccebd9;
  border-radius: 999px;
  animation: importBadgePop 0.24s ease both;
}

.import-candidate-list {
  display: grid;
  gap: 7px;
  margin-top: 10px;
}

.import-candidate {
  display: flex;
  gap: 9px;
  align-items: flex-start;
  padding: 10px;
  background: #fbfdfc;
  border: 1px solid #e6efe9;
  border-radius: 10px;
  animation: importCandidateIn 0.28s ease both;
  animation-delay: var(--candidate-delay, 0ms);
  transition: border-color 0.18s ease, background-color 0.18s ease;

  &:hover {
    background: #f7fcf9;
    border-color: #cfe7da;
  }
}

.import-candidate-index {
  display: grid;
  flex: 0 0 23px;
  width: 23px;
  height: 23px;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(145deg, #55c889 0%, #2ecc71 100%);
  border-radius: 8px;
  box-shadow: 0 3px 8px rgba(46, 204, 113, 0.18);
  place-items: center;
}

.import-candidate-body {
  min-width: 0;
  flex: 1;
}

.import-candidate-top {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 8px;
  align-items: flex-start;
  justify-content: space-between;

  strong {
    flex: 1;
    min-width: 0;
    font-size: 11px;
    font-weight: 650;
    line-height: 1.45;
    color: #355344;
    overflow-wrap: anywhere;
  }
}

.import-confidence {
  flex: 0 0 auto;
  padding: 1px 5px;
  font-size: 9px;
  font-weight: 650;
  color: #27865a;
  background: #edf9f2;
  border: 1px solid #d4ebdd;
  border-radius: 999px;
}

.import-selection-line,
.import-risk-line {
  display: flex;
  gap: 4px;
  align-items: flex-start;
  margin: 4px 0 0;
  font-size: 10px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.import-selection-line {
  color: #82938a;

  i {
    margin-top: 2px;
    color: #67a685;
  }
}

.import-risk-line {
  color: #ad7628;

  i {
    margin-top: 2px;
  }
}

.import-rule-list {
  display: grid;
  gap: 7px;
  padding: 0;
  margin: 11px 0 0;
  list-style: none;

  li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }

  span {
    display: grid;
    flex: 0 0 19px;
    width: 19px;
    height: 19px;
    margin-top: 1px;
    font-size: 8px;
    font-weight: 700;
    color: #6f937f;
    background: #f0f8f3;
    border: 1px solid #dcebe3;
    border-radius: 6px;
    place-items: center;
  }

  p {
    margin: 0;
    font-size: 10px;
    line-height: 1.55;
    color: #7d8b83;
  }
}

.import-template-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 10px;
  margin-top: 11px;
  border-top: 1px dashed #e9e0c9;
}

.import-template-button {
  min-height: 27px;
  padding: 5px 9px;
  margin-left: 0 !important;
  font-size: 10px;
  color: #5d7467;
  background: rgba(255, 255, 255, 0.76);
  border-color: #dce8e1;
  border-radius: 7px;
  transition: color 0.18s ease, background-color 0.18s ease, border-color 0.18s ease,
    box-shadow 0.18s ease;

  &:hover,
  &:focus {
    color: #258d59;
    background: #f1fbf5;
    border-color: #bde2cd;
    box-shadow: 0 3px 9px rgba(46, 204, 113, 0.08);
  }

  &.is-primary {
    color: #258d59;
    background: #edf9f2;
    border-color: #c6e8d4;
  }
}

.import-state-enter-active,
.import-state-leave-active,
.import-mode-note-enter-active,
.import-mode-note-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.import-state-enter,
.import-state-leave-to,
.import-mode-note-enter,
.import-mode-note-leave-to {
  opacity: 0;
  transform: translateY(3px);
}

@keyframes importCandidateIn {
  from {
    opacity: 0;
    transform: translateY(5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes importBadgePop {
  from {
    opacity: 0;
    transform: scale(0.88);
  }

  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 900px) {

  .import-mode-card,
  .import-workspace {
    grid-template-columns: minmax(0, 1fr);
  }

  .import-mode-control {
    align-items: flex-start;
  }

  .import-mode-note {
    max-width: none;
    text-align: left;
  }

  .import-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {

  .import-context-card,
  .import-mode-card,
  .import-editor-card,
  .import-validation-card,
  .import-guide-card {
    padding: 13px;
  }

  .import-section-head,
  .import-panel-head {
    flex-wrap: wrap;
  }

  .import-contract-chip {
    margin-left: 44px;
  }

  .import-metrics {
    grid-template-columns: minmax(0, 1fr);
  }

  .import-editor-actions {
    width: 100%;
  }

  .import-editor-meta {
    align-items: flex-start;
    flex-direction: column;
  }

  .import-file-chip {
    max-width: 100%;
  }

  .import-mode-group {
    width: 100%;
  }

  .import-mode-group ::v-deep .el-radio-button {
    flex: 1;
  }

  .import-mode-group ::v-deep .el-radio-button__inner {
    justify-content: center;
    width: 100%;
  }

  .import-editor-foot {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (prefers-reduced-motion: reduce) {

  .import-context-card,
  .import-mode-card,
  .import-editor-card,
  .import-validation-card,
  .import-guide-card,
  .import-metric.is-ready,
  .import-ready-badge,
  .import-candidate {
    animation: none;
  }

  .import-state-enter-active,
  .import-state-leave-active,
  .import-mode-note-enter-active,
  .import-mode-note-leave-active,
  .import-heading-icon,
  .import-heading-icon i,
  .import-mode-icon,
  .import-mode-icon i,
  .import-panel-icon,
  .import-panel-icon i,
  .import-json-input ::v-deep .el-textarea__inner,
  .import-template-button {
    transition: none;
  }
}
</style>
