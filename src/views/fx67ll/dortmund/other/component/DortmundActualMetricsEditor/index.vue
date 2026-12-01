<template>
  <dortmund-detail-card title="实际执行数据" icon="el-icon-coin" tone="green" subtitle="选填三项实际口径；任意两项填写后自动推算第三项，保存前可继续修正">
    <template slot="extra">
      <span class="actual-metrics-state" :class="{ 'is-locked': locked }">
        <i :class="locked ? 'el-icon-lock' : 'el-icon-edit-outline'"></i>
        {{ locked ? "方案引用后已锁定" : "可维护" }}
      </span>
    </template>

    <div class="actual-metrics-panel" :class="{ 'is-locked': locked }">
      <div class="actual-metrics-grid">
        <label v-for="item in fields" :key="item.key" class="actual-metric-field"
          :class="{ 'is-auto': autoCalculatedField === item.key }">
          <span class="actual-metric-label">
            {{ item.label }}
            <small>{{ item.hint }}</small>
          </span>
          <el-input :value="form[item.key]" :disabled="locked || saving" inputmode="decimal"
            :placeholder="item.placeholder" @input="handleFieldInput(item.key, $event)">
            <template slot="append">{{ item.unit }}</template>
          </el-input>
        </label>
      </div>

      <transition name="actual-note">
        <div v-if="calculationTip" class="actual-calculation-tip">
          <i class="el-icon-magic-stick"></i>
          <span>{{ calculationTip }}</span>
        </div>
      </transition>

      <div v-if="locked" class="actual-lock-note">
        <i class="el-icon-lock"></i>
        <span>该回报组合已被方案计划引用，实际本金、实际倍率与实际回报均不可再修改，与组合图片使用同一锁定规则。</span>
      </div>

      <footer class="actual-metrics-footer">
        <span class="actual-metrics-hint">
          <i class="el-icon-info"></i>
          金额保留两位小数，倍率最多六位小数；全部留空也可保存。
        </span>
        <el-button type="success" plain size="small" icon="el-icon-check" :loading="saving" :disabled="locked || !dirty"
          @click="saveActualMetrics" v-hasPermi="['dortmund:return:review']">
          保存实际数据
        </el-button>
      </footer>
    </div>
  </dortmund-detail-card>
</template>

<script>
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import { updateCombinationActualMetrics } from "@/api/fx67ll/dortmund/returnCombination";

const FIELDS = Object.freeze([
  { key: "actualPrincipal", label: "实际本金", hint: "实际投入金额", unit: "元", placeholder: "如 100.00", scale: 2 },
  { key: "actualOdds", label: "实际倍率", hint: "本次实际组合倍率", unit: "倍", placeholder: "如 3.250000", scale: 6 },
  { key: "actualReturn", label: "实际回报", hint: "实际结算回报", unit: "元", placeholder: "如 325.00", scale: 2 },
]);

function normalizeInputValue(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function toFiniteNumber(value) {
  const normalized = normalizeInputValue(value);
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function formatCalculated(value, scale) {
  if (!Number.isFinite(value)) return "";
  return Number(value.toFixed(scale)).toString();
}

export default {
  name: "DortmundActualMetricsEditor",
  components: { DortmundDetailCard },
  props: {
    combination: {
      type: Object,
      default: () => ({}),
    },
    locked: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      fields: FIELDS,
      form: this.buildForm(this.combination),
      savedForm: this.buildForm(this.combination),
      saving: false,
      autoCalculatedField: "",
      calculationTip: "",
    };
  },
  computed: {
    dirty() {
      return FIELDS.some((field) => normalizeInputValue(this.form[field.key])
        !== normalizeInputValue(this.savedForm[field.key]));
    },
  },
  watch: {
    "combination.combinationId"(value, oldValue) {
      if (String(value || "") === String(oldValue || "")) return;
      this.resetForm(this.combination);
    },
    "combination.actualPrincipal"() {
      this.syncFromCombinationWhenPristine();
    },
    "combination.actualOdds"() {
      this.syncFromCombinationWhenPristine();
    },
    "combination.actualReturn"() {
      this.syncFromCombinationWhenPristine();
    },
  },
  methods: {
    buildForm(combination) {
      const source = combination || {};
      return {
        actualPrincipal: normalizeInputValue(source.actualPrincipal),
        actualOdds: normalizeInputValue(source.actualOdds),
        actualReturn: normalizeInputValue(source.actualReturn),
      };
    },
    resetForm(combination) {
      this.form = this.buildForm(combination);
      this.savedForm = this.buildForm(combination);
      this.autoCalculatedField = "";
      this.calculationTip = "";
    },
    // 详情接口刷新时只在当前表单未编辑的情况下同步，避免覆盖用户正在输入的内容。
    syncFromCombinationWhenPristine() {
      if (!this.dirty) this.resetForm(this.combination);
    },
    handleFieldInput(key, value) {
      this.$set(this.form, key, value);
      this.autoCalculatedField = "";
      this.calculationTip = "";
      if (this.locked) return;

      const principal = toFiniteNumber(this.form.actualPrincipal);
      const odds = toFiniteNumber(this.form.actualOdds);
      const actualReturn = toFiniteNumber(this.form.actualReturn);
      const filledCount = [principal, odds, actualReturn].filter((item) => item !== null).length;
      if (filledCount !== 2) return;

      if (principal !== null && odds !== null) {
        if (odds <= 0) {
          this.calculationTip = "实际倍率必须大于 0，暂无法推算实际回报。";
          return;
        }
        this.$set(this.form, "actualReturn", formatCalculated(principal * odds, 2));
        this.autoCalculatedField = "actualReturn";
        this.calculationTip = "已按实际本金 × 实际倍率自动推算实际回报。";
        return;
      }
      if (principal !== null && actualReturn !== null) {
        if (principal <= 0) {
          this.calculationTip = "实际本金必须大于 0，暂无法推算实际倍率。";
          return;
        }
        this.$set(this.form, "actualOdds", formatCalculated(actualReturn / principal, 6));
        this.autoCalculatedField = "actualOdds";
        this.calculationTip = "已按实际回报 ÷ 实际本金自动推算实际倍率。";
        return;
      }
      if (odds !== null && actualReturn !== null) {
        if (odds <= 0) {
          this.calculationTip = "实际倍率必须大于 0，暂无法推算实际本金。";
          return;
        }
        this.$set(this.form, "actualPrincipal", formatCalculated(actualReturn / odds, 2));
        this.autoCalculatedField = "actualPrincipal";
        this.calculationTip = "已按实际回报 ÷ 实际倍率自动推算实际本金。";
      }
    },
    validateForm() {
      for (const field of FIELDS) {
        const rawValue = normalizeInputValue(this.form[field.key]);
        if (!rawValue) continue;
        const number = Number(rawValue);
        if (!Number.isFinite(number) || number < 0) {
          this.$modal.msgWarning(`${field.label}必须是非负数字`);
          return false;
        }
        if ((field.key === "actualPrincipal" || field.key === "actualOdds") && number === 0) {
          this.$modal.msgWarning(`${field.label}必须大于 0`);
          return false;
        }
      }
      return true;
    },
    saveActualMetrics() {
      if (this.locked || this.saving || !this.validateForm()) return;
      const combinationId = this.combination && this.combination.combinationId;
      if (!combinationId) {
        this.$modal.msgWarning("回报组合编号无效，请刷新后重试");
        return;
      }
      const payload = {};
      FIELDS.forEach((field) => {
        const rawValue = normalizeInputValue(this.form[field.key]);
        payload[field.key] = rawValue ? Number(rawValue) : null;
      });
      this.saving = true;
      updateCombinationActualMetrics(combinationId, payload).then((response) => {
        const latest = (response && response.data) || { ...this.combination, ...payload };
        this.savedForm = this.buildForm(latest);
        this.form = this.buildForm(latest);
        this.autoCalculatedField = "";
        this.calculationTip = "实际执行数据已保存。";
        this.$modal.msgSuccess("实际执行数据已保存");
        this.$emit("saved", latest);
      }).catch(() => {
        // 统一请求拦截器已呈现业务错误，当前输入保留供用户修正后重试。
      }).finally(() => {
        this.saving = false;
      });
    },
  },
};
</script>

<style lang="scss" scoped>
.actual-metrics-panel {
  padding: 2px;
  animation: actualMetricsIn .28s ease both;
}

.actual-metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.actual-metric-field {
  display: grid;
  gap: 7px;
  min-width: 0;
  padding: 12px;
  background: linear-gradient(145deg, #fbfefc 0%, #f4fbf7 100%);
  border: 1px solid #deeee5;
  border-radius: 12px;
  transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;

  &:focus-within {
    border-color: #63c98c;
    box-shadow: 0 8px 20px rgba(46, 204, 113, .12);
    transform: translateY(-1px);
  }

  &.is-auto {
    border-color: #8ad7a8;
    background: linear-gradient(145deg, #f3fcf7 0%, #eaf9f0 100%);
    animation: actualMetricGlow .55s ease both;
  }
}

.actual-metric-label {
  display: flex;
  gap: 6px;
  align-items: baseline;
  font-size: 13px;
  font-weight: 650;
  color: #315545;

  small {
    font-size: 11px;
    font-weight: 400;
    color: #8a9b91;
  }
}

.actual-metrics-state {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 3px 9px;
  font-size: 11px;
  color: #327a52;
  background: #edf9f2;
  border: 1px solid #d3eee0;
  border-radius: 999px;

  &.is-locked {
    color: #8a6a2f;
    background: #fff8eb;
    border-color: #f0e1c3;
  }
}

.actual-calculation-tip,
.actual-lock-note {
  display: flex;
  gap: 7px;
  align-items: flex-start;
  padding: 9px 11px;
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.55;
  border-radius: 9px;
}

.actual-calculation-tip {
  color: #2e7a51;
  background: #effaf4;
  border: 1px solid #d6f0e0;
}

.actual-lock-note {
  color: #866b38;
  background: #fff9ef;
  border: 1px solid #f3e4c7;
}

.actual-metrics-footer {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}

.actual-metrics-hint {
  font-size: 11px;
  line-height: 1.5;
  color: #87968e;
}

.actual-note-enter-active,
.actual-note-leave-active {
  transition: opacity .2s ease, transform .2s ease;
}

.actual-note-enter,
.actual-note-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@keyframes actualMetricsIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes actualMetricGlow {
  0% {
    box-shadow: 0 0 0 rgba(46, 204, 113, 0);
  }

  45% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, .11);
  }

  100% {
    box-shadow: 0 0 0 rgba(46, 204, 113, 0);
  }
}

@media screen and (max-width: 720px) {
  .actual-metrics-grid {
    grid-template-columns: 1fr;
  }

  .actual-metrics-footer {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
