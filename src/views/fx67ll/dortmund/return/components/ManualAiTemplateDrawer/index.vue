<template>
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="人工AI标准交换模板与字段说明"
    subtitle="独立查阅字段契约、任务模板与第三方AI提示词，无需先打开批次详情" icon="el-icon-document-copy" feature="return" tone="green" size="1120px"
    :level="level" :shifted="shifted" @closed="handleClosed">
    <div v-loading="templateLoading" class="manual-template-body">
      <section class="manual-template-intro">
        <span class="manual-template-intro-icon"><i class="el-icon-guide"></i></span>
        <div class="manual-template-intro-copy">
          <div class="manual-template-intro-head">
            <strong>标准交换契约</strong>
            <span>只读 · v{{ templateSchemaVersion }}</span>
          </div>
          <p>{{ templateInstruction || "模板仅说明结构；实际导出请使用当前批次任务，导入前必须把taskId替换为当前批次编码。" }}</p>
          <div class="manual-template-flow" aria-label="人工AI交换流程">
            <span><b>1</b>导出任务</span>
            <i class="el-icon-right"></i>
            <span><b>2</b>委托分析</span>
            <i class="el-icon-right"></i>
            <span><b>3</b>校验导入</span>
          </div>
        </div>
      </section>
      <el-tabs v-model="templateTab" class="manual-template-tabs">
        <el-tab-pane label="导出任务字段" name="task-fields">
          <div class="manual-template-toolbar">
            <span>按分组逐项说明导出任务 JSON 的字段、类型、必填性和用途。<em>{{ taskFields.length }} 项字段</em></span>
            <el-button size="mini" type="primary" plain icon="el-icon-copy-document" :disabled="!taskFields.length"
              @click="copyFieldGuide('task')">复制字段说明</el-button>
          </div>
          <div v-if="taskFields.length" class="manual-field-groups">
            <section v-for="(group, groupIndex) in taskFieldGroups" :key="group.name" class="manual-field-group">
              <header class="manual-field-group-head">
                <span class="manual-field-group-index">{{ String(groupIndex + 1).padStart(2, "0") }}</span>
                <h4>{{ group.name }}</h4>
                <em>{{ group.fields.length }} 项</em>
              </header>
              <div class="manual-field-list">
                <article v-for="(field, fieldIndex) in group.fields" :key="field.path || `${group.name}-${fieldIndex}`"
                  class="manual-field-item" :class="{ 'is-required': field.required }">
                  <div class="manual-field-item-head">
                    <code>{{ field.path }}</code>
                    <div class="manual-field-badges">
                      <span class="manual-field-label">{{ field.label }}</span>
                      <span class="manual-field-type">{{ field.type }}</span>
                      <span class="manual-field-required" :class="{ 'is-required': field.required }">
                        {{ field.required ? "必填" : "可选" }}
                      </span>
                    </div>
                  </div>
                  <p>{{ field.description }}</p>
                  <div v-if="field.example" class="manual-field-example">
                    <span>示例</span><code>{{ field.example }}</code>
                  </div>
                </article>
              </div>
            </section>
          </div>
          <div v-else class="manual-template-empty">字段说明加载中...</div>
        </el-tab-pane>
        <el-tab-pane label="导入结果字段" name="result-fields">
          <div class="manual-template-toolbar">
            <span>逐项说明第三方 AI 必须返回的结果字段；可选字段建议填写，便于复核。<em>{{ resultFields.length }} 项字段</em></span>
            <el-button size="mini" type="success" plain icon="el-icon-copy-document" :disabled="!resultFields.length"
              @click="copyFieldGuide('result')">复制字段说明</el-button>
          </div>
          <div v-if="resultFields.length" class="manual-field-groups">
            <section v-for="(group, groupIndex) in resultFieldGroups" :key="group.name" class="manual-field-group">
              <header class="manual-field-group-head">
                <span class="manual-field-group-index">{{ String(groupIndex + 1).padStart(2, "0") }}</span>
                <h4>{{ group.name }}</h4>
                <em>{{ group.fields.length }} 项</em>
              </header>
              <div class="manual-field-list">
                <article v-for="(field, fieldIndex) in group.fields" :key="field.path || `${group.name}-${fieldIndex}`"
                  class="manual-field-item" :class="{ 'is-required': field.required }">
                  <div class="manual-field-item-head">
                    <code>{{ field.path }}</code>
                    <div class="manual-field-badges">
                      <span class="manual-field-label">{{ field.label }}</span>
                      <span class="manual-field-type">{{ field.type }}</span>
                      <span class="manual-field-required" :class="{ 'is-required': field.required }">
                        {{ field.required ? "必填" : "可选" }}
                      </span>
                    </div>
                  </div>
                  <p>{{ field.description }}</p>
                  <div v-if="field.example" class="manual-field-example">
                    <span>示例</span><code>{{ field.example }}</code>
                  </div>
                </article>
              </div>
            </section>
          </div>
          <div v-else class="manual-template-empty">字段说明加载中...</div>
        </el-tab-pane>
        <el-tab-pane label="导出任务模板" name="task">
          <div class="manual-template-toolbar">
            <span>说明人工AI任务的输入骨架，不能替代当前批次实际导出数据。</span>
            <el-button size="mini" type="primary" plain icon="el-icon-copy-document" :disabled="!templateTask"
              @click="copyText(templateTask, '任务模板已复制')">复制任务模板</el-button>
          </div>
          <pre class="manual-template-code">{{ templateTask || "模板加载中..." }}</pre>
        </el-tab-pane>
        <el-tab-pane label="导入结果模板" name="result">
          <div class="manual-template-toolbar">
            <span>第三方AI必须返回此结构；taskId必须替换为当前批次编码。</span>
            <el-button size="mini" type="success" plain icon="el-icon-copy-document" :disabled="!templateResult"
              @click="copyText(templateResult, '结果模板已复制')">复制结果模板</el-button>
          </div>
          <pre class="manual-template-code">{{ templateResult || "模板加载中..." }}</pre>
        </el-tab-pane>
        <el-tab-pane label="第三方AI提示词" name="prompt">
          <div class="manual-prompt-grid">
            <div class="manual-prompt-card">
              <div class="manual-prompt-head">
                <div>
                  <strong>处理提示词</strong>
                  <span>完整提示词已内嵌在导出任务的exportPrompt字段，也可在此单独复制。</span>
                </div>
                <el-button size="mini" type="warning" plain icon="el-icon-copy-document"
                  :disabled="!templateExportPrompt" @click="copyPrompt('export')">复制处理提示词</el-button>
              </div>
              <pre class="manual-template-code manual-prompt-code">{{ templateExportPrompt || "提示词加载中..." }}</pre>
            </div>
            <div class="manual-prompt-card">
              <div class="manual-prompt-head">
                <div>
                  <strong>修复提示词</strong>
                  <span>导入前发现格式偏差时，用它在外部AI中只修复结构。</span>
                </div>
                <el-button size="mini" type="success" plain icon="el-icon-copy-document"
                  :disabled="!templateImportPrompt" @click="copyPrompt('import')">复制修复提示词</el-button>
              </div>
              <pre class="manual-template-code manual-prompt-code">{{ templateImportPrompt || "提示词加载中..." }}</pre>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>
    <template slot="footer">
      <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="drawerVisible = false">关闭</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import DortmundDetailDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import { getManualTemplate } from "@/api/fx67ll/dortmund/returnCombination";

export default {
  name: "ManualAiTemplateDrawer",
  components: { DortmundDetailDrawer },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    initialTab: {
      type: String,
      default: "task-fields",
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
      templateLoading: false,
      templateLoaded: false,
      templatePromise: null,
      templateTab: "task-fields",
      templateInstruction: "",
      templateSchemaVersion: "1.0",
      templateTask: "",
      templateResult: "",
      templateExportPrompt: "",
      templateImportPrompt: "",
      taskFields: [],
      resultFields: [],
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
    taskFieldGroups() {
      return this.groupTemplateFields(this.taskFields);
    },
    resultFieldGroups() {
      return this.groupTemplateFields(this.resultFields);
    },
  },
  watch: {
    visible(value) {
      if (!value) return;
      this.templateTab = this.initialTab || "task-fields";
      this.ensureTemplate();
    },
    initialTab(value) {
      if (this.visible && value) {
        this.templateTab = value;
      }
    },
  },
  methods: {
    openTab(tab) {
      this.templateTab = tab || "task-fields";
      this.drawerVisible = true;
      return this.ensureTemplate();
    },
    ensureTemplate() {
      if (this.templateLoaded) {
        return Promise.resolve();
      }
      if (this.templatePromise) {
        return this.templatePromise;
      }
      this.templateLoading = true;
      this.templatePromise = getManualTemplate().then((response) => {
        const template = (response && response.data) || {};
        this.templateInstruction = template.instruction || "";
        this.templateSchemaVersion = template.schemaVersion || "1.0";
        this.templateTask = this.formatTemplateJson(template.taskTemplate);
        this.templateResult = this.formatTemplateJson(template.resultTemplate);
        this.templateExportPrompt = template.exportPrompt || "";
        this.templateImportPrompt = template.importPrompt || "";
        this.taskFields = Array.isArray(template.taskFields) ? template.taskFields : [];
        this.resultFields = Array.isArray(template.resultFields) ? template.resultFields : [];
        this.templateLoaded = true;
      }).catch(() => {
        this.templateTask = "";
        this.templateResult = "";
        this.templateExportPrompt = "";
        this.templateImportPrompt = "";
        this.taskFields = [];
        this.resultFields = [];
        this.$modal.msgError("标准模板加载失败，请刷新后重试");
      }).finally(() => {
        this.templateLoading = false;
        this.templatePromise = null;
      });
      return this.templatePromise;
    },
    groupTemplateFields(fields) {
      const groups = [];
      const groupIndex = new Map();
      (Array.isArray(fields) ? fields : []).forEach((field) => {
        const name = (field && field.group) || "其他字段";
        if (!groupIndex.has(name)) {
          groupIndex.set(name, groups.length);
          groups.push({ name, fields: [] });
        }
        groups[groupIndex.get(name)].fields.push(field);
      });
      return groups;
    },
    formatTemplateJson(content) {
      if (!content) return "";
      try {
        return JSON.stringify(typeof content === "string" ? JSON.parse(content) : content, null, 2);
      } catch (error) {
        return String(content);
      }
    },
    copyText(content, successMessage) {
      if (!content) return;
      const message = successMessage || "内容已复制";
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(content).then(() => {
          this.$modal.msgSuccess(message);
        }).catch(() => this.fallbackCopyText(content, message));
        return;
      }
      this.fallbackCopyText(content, message);
    },
    fallbackCopyText(content, successMessage) {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        this.$modal.msgSuccess(successMessage);
      } catch (error) {
        this.$modal.msgError("复制失败，请手动选择文本");
      } finally {
        document.body.removeChild(textarea);
      }
    },
    copyFieldGuide(type) {
      const fields = type === "task" ? this.taskFields : this.resultFields;
      if (!fields.length) return;
      const title = type === "task" ? "回报组合人工AI导出任务字段说明" : "回报组合人工AI导入结果字段说明";
      const lines = [title, ""];
      fields.forEach((field) => {
        lines.push(`- ${field.path}（${field.label}，${field.type}${field.required ? "，必填" : "，可选"}）：${field.description}`);
        if (field.example) {
          lines.push(`  示例：${field.example}`);
        }
      });
      this.copyText(lines.join("\n"), "字段说明已复制");
    },
    copyPrompt(type) {
      return this.ensureTemplate().then(() => {
        const content = type === "import" ? this.templateImportPrompt : this.templateExportPrompt;
        if (!content) {
          this.$modal.msgWarning("提示词尚未加载，请稍后重试");
          return;
        }
        this.copyText(content, type === "import" ? "修复提示词已复制" : "处理提示词已复制");
      });
    },
    handleClosed() {
      this.$emit("closed");
    },
  },
};
</script>

<style lang="scss" scoped>
.manual-template-body {
  min-height: 340px;
  padding-bottom: 4px;
}

.manual-template-body {
  --template-line: #e3eee8;
  --template-ink: #203029;
  --template-muted: #7c8d84;
  --template-green: #2ecc71;
}

.manual-template-intro {
  position: relative;
  display: flex;
  gap: 13px;
  align-items: flex-start;
  padding: 16px 18px;
  margin-top: 12px;
  margin-bottom: 14px;
  overflow: hidden;
  background: linear-gradient(135deg, #f2fbf6 0%, #fbfefc 58%, #fff 100%);
  border: 1px solid #dfeee5;
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(38, 109, 77, 0.045);
  animation: templatePanelIn 0.3s ease both;

  &::after {
    position: absolute;
    top: -86px;
    right: -46px;
    width: 210px;
    height: 210px;
    pointer-events: none;
    content: "";
    background: radial-gradient(circle, rgba(46, 204, 113, 0.13) 0%, transparent 68%);
    border-radius: 50%;
  }
}

.manual-template-intro-icon {
  position: relative;
  z-index: 1;
  display: grid;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  color: #2e9f64;
  font-size: 16px;
  background: #e9f9f0;
  border: 1px solid #d4eddf;
  border-radius: 11px;
  transition: transform 0.24s cubic-bezier(0.22, 0.8, 0.32, 1);
  place-items: center;
}

.manual-template-intro:hover .manual-template-intro-icon i {
  transform: rotate(-7deg) scale(1.08);
}

.manual-template-intro-copy {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;
}

.manual-template-intro-head {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;

  strong {
    font-size: 14px;
    font-weight: 750;
    color: var(--template-ink);
  }

  span {
    padding: 2px 7px;
    font-size: 10px;
    font-weight: 650;
    color: #287b51;
    background: rgba(255, 255, 255, 0.78);
    border: 1px solid #cfe9db;
    border-radius: 999px;
  }
}

.manual-template-intro p {
  margin: 5px 0 0;
  font-size: 11px;
  line-height: 1.65;
  color: var(--template-muted);
  overflow-wrap: anywhere;
}

.manual-template-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
  margin-top: 10px;

  span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    padding: 3px 7px 3px 4px;
    font-size: 10px;
    color: #587064;
    background: rgba(255, 255, 255, 0.74);
    border: 1px solid #dcebe3;
    border-radius: 999px;
  }

  b {
    display: grid;
    width: 17px;
    height: 17px;
    font-size: 9px;
    color: #fff;
    background: #56b985;
    border-radius: 50%;
    place-items: center;
  }

  i {
    font-size: 10px;
    color: #90a298;
  }
}

.manual-template-tabs {
  min-width: 0;

  ::v-deep .el-tabs__header {
    position: sticky;
    top: 0;
    z-index: 6;
    padding-top: 5px;
    margin: 0 0 13px;
    background: #fff;
  }

  ::v-deep .el-tabs__nav-wrap::after {
    height: 1px;
    background: #e5eee9;
  }

  ::v-deep .el-tabs__item {
    height: 38px;
    padding: 0 15px;
    font-size: 12px;
    line-height: 38px;
    color: #6f8077;
    transition: color 0.18s ease;
  }

  ::v-deep .el-tabs__item:hover {
    color: #258d59;
  }

  ::v-deep .el-tabs__item.is-active {
    font-weight: 650;
    color: #238b58;
  }

  ::v-deep .el-tabs__active-bar {
    height: 2px;
    background-color: #2ecc71;
    border-radius: 999px;
  }

  ::v-deep .el-tabs__content {
    overflow: visible;
  }
}

.manual-template-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
  min-width: 0;
  padding: 0 2px;
  margin-bottom: 12px;
  font-size: 11px;
  line-height: 1.55;
  color: #7d8b84;

  >span {
    min-width: 0;
    flex: 1;
  }

  em {
    display: inline-block;
    padding: 1px 6px;
    margin-left: 6px;
    font-size: 9px;
    font-style: normal;
    color: #5a7767;
    background: #f2f9f5;
    border: 1px solid #dceae2;
    border-radius: 999px;
  }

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

  ::v-deep .el-button--success.is-plain {
    color: #258d59;
    background: #effaf4;
    border-color: #bfe4ce;
  }
}

.manual-field-groups {
  display: grid;
  gap: 13px;
  min-width: 0;
}

.manual-field-group {
  min-width: 0;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--template-line);
  border-radius: 14px;
  box-shadow: 0 5px 18px rgba(38, 109, 77, 0.035);
}

.manual-field-group-head {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 13px;
  background: linear-gradient(135deg, #f5fbf7 0%, #fbfefc 100%);
  border-bottom: 1px solid #e7f0eb;

  h4 {
    margin: 0;
    font-size: 12px;
    font-weight: 700;
    color: #355344;
  }

  em {
    margin-left: auto;
    font-size: 9px;
    font-style: normal;
    color: #82938a;
  }
}

.manual-field-group-index {
  display: grid;
  width: 22px;
  height: 22px;
  font-size: 9px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(145deg, #69c995 0%, #39b873 100%);
  border-radius: 7px;
  box-shadow: 0 3px 8px rgba(46, 204, 113, 0.16);
  place-items: center;
}

.manual-field-list {
  display: grid;
}

.manual-field-item {
  min-width: 0;
  padding: 11px 13px;
  border-bottom: 1px solid #eef4f0;
  transition: background-color 0.18s ease;

  &:last-child {
    border-bottom: 0;
  }

  &:hover {
    background: #fafdfb;
  }

  &.is-required {
    box-shadow: inset 3px 0 0 rgba(46, 204, 113, 0.34);
  }
}

@keyframes templatePanelIn {
  from {
    opacity: 0;
    transform: translateY(7px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.manual-field-item-head {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
  align-items: flex-start;
  justify-content: space-between;
  min-width: 0;

  >code {
    flex: 1 1 300px;
    min-width: 0;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
    font-size: 11px;
    font-weight: 650;
    line-height: 1.55;
    color: #29483a;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
}

.manual-field-badges {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  justify-content: flex-end;
}

.manual-field-label,
.manual-field-type,
.manual-field-required {
  display: inline-flex;
  align-items: center;
  min-height: 19px;
  padding: 1px 6px;
  font-size: 9px;
  line-height: 1.45;
  border: 1px solid transparent;
  border-radius: 5px;
  white-space: nowrap;
}

.manual-field-label {
  color: #536d60;
  background: #f4f9f6;
  border-color: #e2ece6;
}

.manual-field-type {
  color: #6f8178;
  background: #f8faf9;
  border-color: #e8efeb;
}

.manual-field-required {
  color: #7e8e86;
  background: #f7faf8;
  border-color: #e6eee9;

  &.is-required {
    color: #a26b2c;
    background: #fff8ed;
    border-color: #f2dfb9;
  }
}

.manual-field-item>p {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.65;
  color: #6f8077;
  overflow-wrap: anywhere;
  white-space: normal;
}

.manual-field-example {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  min-width: 0;
  padding: 6px 8px;
  margin-top: 7px;
  background: #f8fbf9;
  border: 1px solid #e9f1ec;
  border-radius: 8px;

  >span {
    flex: 0 0 auto;
    padding-top: 1px;
    font-size: 9px;
    color: #91a099;
  }

  code {
    min-width: 0;
    font-family: Consolas, Monaco, "Courier New", monospace;
    font-size: 10px;
    line-height: 1.55;
    color: #4d6859;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    word-break: break-word;
  }
}

.manual-template-empty {
  display: grid;
  min-height: 160px;
  font-size: 11px;
  color: #8b9a92;
  background: #f8fbf9;
  border: 1px dashed #dcebe3;
  border-radius: 12px;
  place-items: center;
}

.manual-template-code {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 14px;
  margin: 0;
  overflow: visible;
  font-family: Consolas, Monaco, "Courier New", monospace;
  font-size: 11px;
  line-height: 1.65;
  color: #33463d;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  background: linear-gradient(145deg, #f8fbf9 0%, #fbfdfc 100%);
  border: 1px solid #e2ece6;
  border-radius: 12px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

.manual-prompt-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
  min-width: 0;
}

.manual-prompt-card {
  min-width: 0;
  padding: 14px;
  background: linear-gradient(150deg, #fffdf8 0%, #fbfdfb 100%);
  border: 1px solid #eee1c7;
  border-radius: 14px;
  box-shadow: 0 5px 18px rgba(109, 86, 38, 0.035);
  animation: templatePanelIn 0.28s ease both;

  &:nth-child(2) {
    animation-delay: 0.04s;
  }
}

.manual-prompt-head {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;

  >div {
    min-width: 0;
    flex: 1;
  }

  strong {
    display: block;
    margin-bottom: 3px;
    font-size: 13px;
    font-weight: 700;
    color: #5b4517;
  }

  span {
    display: block;
    font-size: 10px;
    line-height: 1.55;
    color: #8b7442;
  }

  ::v-deep .el-button {
    margin-left: 0;
  }

  ::v-deep .el-button--warning.is-plain {
    color: #8c6a1f;
    background: #fffaf0;
    border-color: #eddaae;
  }

  ::v-deep .el-button--success.is-plain {
    color: #258d59;
    background: #effaf4;
    border-color: #bfe4ce;
  }
}

.manual-prompt-code {
  max-height: none;
  background: #fff;
}

@media screen and (max-width: 900px) {
  .manual-prompt-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media screen and (max-width: 640px) {
  .manual-template-intro {
    padding: 13px;
  }

  .manual-template-flow {
    align-items: flex-start;
    flex-direction: column;

    i {
      display: none;
    }
  }

  .manual-template-tabs ::v-deep .el-tabs__item {
    padding: 0 10px;
    font-size: 11px;
  }

  .manual-template-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .manual-field-item-head {
    flex-direction: column;
  }

  .manual-field-badges {
    justify-content: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {

  .manual-template-intro,
  .manual-prompt-card,
  .manual-template-intro-icon i,
  .manual-field-item {
    animation: none;
    transition: none;
  }
}
</style>
