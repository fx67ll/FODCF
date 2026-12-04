<template>
  <div v-if="visible" class="manual-ai-task-panel">
    <div class="manual-head">
      <div class="manual-heading">
        <div class="manual-icon"><i class="el-icon-upload2"></i></div>
        <div>
          <strong>{{ panelTitle }}</strong>
          <span>{{ panelSubtitle }}</span>
        </div>
      </div>
      <div class="manual-actions">
        <el-button type="primary" plain size="mini" icon="el-icon-document-copy"
          @click="openTemplateTab('task-fields')">字段与模板</el-button>
        <el-button type="info" plain size="mini" icon="el-icon-chat-line-square"
          @click="openTemplateTab('prompt')">AI提示词</el-button>
        <el-button type="warning" plain size="mini" icon="el-icon-download" :loading="taskLoading"
          @click="handleExportTask">导出处理任务</el-button>
        <el-button type="success" plain size="mini" icon="el-icon-upload2" @click="openImportDialog">
          {{ isManualCompleted ? "重新导入结果" : "导入标准化结果" }}
        </el-button>
      </div>
    </div>

    <div class="manual-workflow">
      <div v-for="(step, index) in workflowSteps" :key="index" class="manual-step">
        <span class="manual-step-index">{{ index + 1 }}</span>
        <div class="manual-step-copy">
          <strong>{{ stepTitles[index] || `步骤${index + 1}` }}</strong>
          <span>{{ step }}</span>
        </div>
      </div>
    </div>
    <div class="manual-note">
      <i class="el-icon-lock"></i>
      <span>{{ panelNote }}</span>
    </div>
  </div>
</template>

<script>
import { checkPermi } from "@/utils/common/permission";
import { getManualTask } from "@/api/fx67ll/dortmund/returnCombination";

const STEP_TITLES = ["导出任务", "外部AI处理", "导入结果"];
const DEFAULT_STEPS = [
  "导出当前批次处理任务；业务快照已冻结，页面刷新后仍可重新导出。",
  "把任务JSON交给第三方AI，完整处理提示词已内嵌在exportPrompt字段；中间检索和推理由外部AI完成。",
  "只把1.0标准JSON导入系统；后端重新校验、复算、去重并落库。",
];

export default {
  name: "ManualAiTaskPanel",
  props: {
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
  },
  data() {
    return {
      taskLoading: false,
      workflowSteps: DEFAULT_STEPS.slice(),
    };
  },
  computed: {
    isManualPending() {
      return String(this.generationStatus) === "3";
    },
    isManualCompleted() {
      return String(this.generationStatus) === "1" && String(this.resultSource) === "M";
    },
    panelTitle() {
      if (this.isManualCompleted) return "人工AI结果复核与重复导入";
      return this.isManualPending ? "人工AI任务处理" : "自动AI失败批次兼容处理";
    },
    panelSubtitle() {
      if (this.isManualCompleted) {
        return "可保留现有候选追加其他AI结论，也可在未进入采用/方案/图片流程时覆盖重导";
      }
      return this.isManualPending
        ? "任务已冻结业务快照，导出后交给第三方AI并按标准契约回填"
        : "该批次属于自动AI最终失败的历史兼容分支，可复用原快照转人工处理";
    },
    panelNote() {
      return "人工模式不执行平台内证据检索，沿用1.0结构化输入输出契约；第三方AI必须主动补充最新真实信息，不得把球队标签当作完整档案。导入后重新执行候选校验、签名去重、金额复算和落库。";
    },
    visible() {
      return Boolean(this.generationId)
        && (["2", "3"].includes(String(this.generationStatus)) || this.isManualCompleted)
        && checkPermi(["dortmund:return:generate"]);
    },
    stepTitles() {
      return STEP_TITLES;
    },
  },
  methods: {
    handleExportTask() {
      if (!this.generationId) return;
      this.taskLoading = true;
      getManualTask(this.generationId).then((response) => {
        const task = (response && response.data) || {};
        if (!task.taskId || !task.responseContract || !task.exportPrompt
          || (this.generationCode && task.taskId !== this.generationCode)) {
          throw new Error("manual-task-invalid");
        }
        const content = JSON.stringify(task, null, 2);
        const blob = new Blob([content], { type: "application/json;charset=utf-8" });
        this.$download.saveAs(blob, `dortmund-return-manual-task-${this.generationId}.json`);
        this.$modal.msgSuccess("人工AI任务已导出，完整处理提示词已内嵌，可直接交给第三方AI");
      }).catch(() => {
        this.$modal.msgError("人工AI任务导出失败，请刷新批次后重试");
      }).finally(() => {
        this.taskLoading = false;
      });
    },
    openImportDialog() {
      this.$emit("open-import", this.buildDrawerContext());
    },
    openTemplateTab(tab) {
      this.$emit("open-template", tab || "task-fields");
    },
    buildDrawerContext() {
      return {
        generationId: this.generationId,
        generationCode: this.generationCode,
        generationStatus: this.generationStatus,
        resultSource: this.resultSource,
        generatedCount: this.generatedCount,
      };
    },
  },
};
</script>

<style lang="scss" scoped>
.manual-ai-task-panel {
  padding: 16px 18px;
  margin: 14px 0 4px;
  background: linear-gradient(135deg, #fffdf7 0%, #fff8e8 100%);
  border: 1px solid #f1dfb7;
  border-radius: 14px;
}

.manual-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.manual-heading {
  display: flex;
  align-items: center;
  min-width: 0;

  strong {
    display: block;
    margin-bottom: 3px;
    font-size: 14px;
    color: #5b4517;
  }

  span {
    display: block;
    font-size: 12px;
    line-height: 1.5;
    color: #8b7442;
  }
}

.manual-icon {
  display: grid;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  margin-right: 11px;
  color: #fff;
  background: linear-gradient(135deg, #d9a441, #c78624);
  border-radius: 11px;
  box-shadow: 0 7px 16px rgba(199, 134, 36, 0.22);
  place-items: center;
}

.manual-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;

  .el-button+.el-button {
    margin-left: 0;
  }
}

.manual-workflow {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.manual-step {
  position: relative;
  display: flex;
  align-items: flex-start;
  min-width: 0;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid #f0e2c2;
  border-radius: 10px;
}

.manual-step-index {
  display: grid;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  margin-right: 9px;
  font-size: 12px;
  font-weight: 700;
  color: #8a5a11;
  background: #ffe9b9;
  border-radius: 50%;
  place-items: center;
}

.manual-step-copy {
  min-width: 0;

  strong {
    display: block;
    margin-bottom: 3px;
    font-size: 12px;
    color: #6a4b12;
  }

  span {
    display: block;
    font-size: 11px;
    line-height: 1.55;
    color: #8e7950;
  }
}

.manual-note {
  display: flex;
  align-items: flex-start;
  padding-top: 11px;
  margin-top: 12px;
  font-size: 12px;
  line-height: 1.55;
  color: #806b3e;
  border-top: 1px dashed #eeddb8;

  i {
    margin: 2px 7px 0 0;
  }
}

@media screen and (max-width: 900px) {
  .manual-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .manual-actions {
    justify-content: flex-start;
    width: 100%;
  }

  .manual-workflow {
    grid-template-columns: 1fr;
  }
}
</style>
