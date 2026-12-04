<template>
  <!-- 方案计划编写场景（创建/修改共用整页，进入场景时从父页面初始表单复制出可编辑副本） -->
  <div class="dortmund-secondary-page plan-edit-scene">
    <!-- 头部横幅：渐变图标 + 标题 + 副标题 -->
    <div class="plan-edit-hero">
      <div class="plan-edit-hero-left">
        <div class="plan-edit-hero-icon">
          <i class="el-icon-document"></i>
        </div>
        <div class="plan-edit-hero-text">
          <div class="plan-edit-hero-eyebrow">
            <span class="plan-edit-hero-dot"></span>
            {{ editMode === "add" ? "新建记录" : "编辑记录" }}
          </div>
          <h2>{{ editMode === "add" ? "编写方案计划" : "修改方案计划" }}</h2>
          <p>填写正文后关联已采用回报组合，系统自动派生比赛并汇总金额</p>
        </div>
      </div>
      <el-button type="text" class="dortmund-theme-text dortmund-back-button plan-edit-hero-back" icon="el-icon-back"
        @click="handleBackToList">返回总览
      </el-button>
    </div>

    <div class="plan-edit-body">
      <!-- 左侧：表单主区 -->
      <div class="plan-edit-main">
        <el-form ref="editForm" :model="editForm" :rules="editRules" label-position="left" class="plan-edit-form"
          v-loading="editLoading">
          <!-- 分区一：方案内容 -->
          <div class="plan-edit-card plan-content-card">
            <div class="plan-edit-card-header">
              <span class="plan-edit-card-chip">
                <i class="el-icon-edit-outline"></i>
              </span>
              <div class="plan-edit-card-heading">
                <span class="plan-edit-card-title">方案内容</span>
                <small>正文与其他说明集中填写，数值口径在下方分区登记</small>
              </div>
            </div>
            <el-row :gutter="20">
              <el-col :span="24">
                <el-form-item prop="planContent" label-width="auto">
                  <template slot="label">
                    <dortmund-form-label label="方案计划" />
                  </template>
                  <el-input v-model="editForm.planContent" type="textarea" :rows="4" :maxlength="limits.planContent"
                    show-word-limit placeholder="请输入方案计划" />
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item prop="planRemark" label-width="auto">
                  <template slot="label">
                    <dortmund-form-label label="其他说明" />
                  </template>
                  <el-input v-model="editForm.planRemark" type="textarea" :rows="2" :maxlength="limits.planRemark"
                    show-word-limit placeholder="请输入其他说明" />
                </el-form-item>
              </el-col>
              <el-col :span="24" v-if="editMode === 'update'">
                <el-form-item label="摘要状态" label-width="auto">
                  <div class="plan-summary-flag">
                    <el-radio-group v-model="editForm.summaryUpdateFlag" size="mini">
                      <el-radio-button label="Y">标记待刷新</el-radio-button>
                      <el-radio-button label="N" :disabled="!editForm.summaryContent">标记为已同步</el-radio-button>
                    </el-radio-group>
                    <span class="plan-summary-flag-tip">
                      仅当摘要已存在且正文、预计/实际数值、说明、组合关系均未变化时可提交 N；后端检测到变化或摘要为空时会强制改为 Y。
                    </span>
                  </div>
                </el-form-item>
              </el-col>
            </el-row>
          </div>

          <!-- 分区二、三：实际与预计口径并排展示，便于对照登记结算事实和预估口径。 -->
          <div class="plan-finance-row">
            <!-- 实际数据（必填，仅登记结算事实，重新计算不会覆盖） -->
            <div class="plan-edit-card plan-finance-card">
              <div class="plan-finance-head">
                <span class="plan-finance-step">01</span>
                <div class="plan-finance-copy">
                  <strong>实际数据</strong>
                  <small>可由关联组合的完整实际口径自动带出；手工编辑后暂停自动覆盖，关联组合增删改后重新汇总并覆盖六项</small>
                </div>
                <span class="plan-finance-tag is-required">必填</span>
              </div>
              <el-row :gutter="20">
                <!-- 实际本金独占一行，保证长金额在窄卡片内仍然完整可读。 -->
                <el-col :span="24">
                  <el-form-item prop="planActualPrincipal" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案实际本金" />
                    </template>
                    <el-input :value="editForm.planActualPrincipal"
                      @input="handlePlanActualInput('planActualPrincipal', $event)" class="plan-money-field-input"
                      clearable placeholder="请输入实际投入本金" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planActualOdds" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案实际倍率" />
                    </template>
                    <el-input :value="editForm.planActualOdds" @input="handlePlanActualInput('planActualOdds', $event)"
                      clearable placeholder="赛事结算后登记实际倍率" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planActualReturn" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案实际回报" />
                    </template>
                    <el-input :value="editForm.planActualReturn"
                      @input="handlePlanActualInput('planActualReturn', $event)" clearable placeholder="赛事结算后登记实际回报" />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>

            <!-- 预计数据（选填，关联组合后自动派生，允许手工修正） -->
            <div class="plan-edit-card plan-finance-card is-expected">
              <div class="plan-finance-head">
                <span class="plan-finance-step">02</span>
                <div class="plan-finance-copy">
                  <strong>预计数据</strong>
                  <small>关联组合后自动带出；手工修改本金或倍率会重算回报，手工修改回报会重算倍率，关联组合增删改后重新汇总</small>
                </div>
                <span class="plan-finance-tag is-optional">选填</span>
              </div>
              <el-row :gutter="20">
                <!-- 预计本金独占一行，保证长金额在窄卡片内仍然完整可读。 -->
                <el-col :span="24">
                  <el-form-item prop="planExpectedPrincipal" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案预计本金" />
                    </template>
                    <el-input :value="editForm.planExpectedPrincipal"
                      @input="handlePlanExpectedInput('planExpectedPrincipal', $event)" class="plan-money-field-input"
                      clearable placeholder="关联组合后自动带出，可手动修正" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planExpectedOdds" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案预计倍率" />
                    </template>
                    <el-input :value="editForm.planExpectedOdds"
                      @input="handlePlanExpectedInput('planExpectedOdds', $event)" clearable
                      placeholder="关联组合后自动带出，可手动修正" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planExpectedReturn" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案预计回报" />
                    </template>
                    <el-input :value="editForm.planExpectedReturn"
                      @input="handlePlanExpectedInput('planExpectedReturn', $event)" clearable
                      placeholder="关联组合后自动带出，可手动修正" />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
          </div>

          <!-- 分区四：关联回报组合 -->
          <div class="plan-edit-card" v-loading="detailLoading">
            <div class="plan-edit-card-header">
              <span class="plan-edit-card-chip">
                <i class="el-icon-trophy"></i>
              </span>
              <span class="plan-edit-card-title">关联回报组合</span>
              <span class="plan-edit-card-count" :class="{ ok: selectedCombinationCount > 0 }">
                共{{ selectedCombinationCount }}条
              </span>
            </div>
            <el-form-item label="回报组合" prop="combinationIds" label-width="auto">
              <div class="plan-combination-selector">
                <el-input :value="selectedCombinationSummary" class="dortmund-clickable-input" readonly
                  placeholder="可选择 0 至多条已采用的回报组合" prefix-icon="el-icon-trophy"
                  @click="combinationSelectorVisible = true" />
                <el-button type="success" plain icon="el-icon-s-operation"
                  @click="combinationSelectorVisible = true">选择组合</el-button>
              </div>
            </el-form-item>
            <div class="plan-edit-tip">
              比赛清单由组合明细自动派生并去重，不能直接增删比赛；回报组合可暂不关联，后续再补充
            </div>
            <div class="plan-combination-empty" v-if="!selectedCombinationCount">
              暂未关联回报组合，可直接保存为 0 条
            </div>
            <div class="plan-combination-load-error" v-if="combinationDetailErrorIds.length" role="alert">
              <i class="el-icon-warning-outline"></i>
              <span>{{ combinationDetailErrorIds.length }} 条组合明细未完整加载，已保留选择，可重试恢复预览。</span>
              <el-button type="text" class="dortmund-theme-text" icon="el-icon-refresh"
                @click="retryCombinationDetails">重试加载</el-button>
            </div>
            <div class="plan-combination-list" v-if="selectedCombinationCount">
              <div class="plan-combination-item is-clickable" v-for="combination in selectedCombinationPreviewList"
                :key="combination.combinationId" role="button" tabindex="0" @click="openCombinationDetail(combination)"
                @keyup.enter="openCombinationDetail(combination)">
                <span class="plan-combination-title">{{ combination.combinationTitle || combination.combinationCode ||
                  '未命名组合' }}</span>
                <dortmund-verification-status-tag :status="combination.verificationStatus" />
                <span class="plan-combination-metrics is-error" v-if="combination._detailLoadFailed">
                  明细加载失败
                </span>
                <span class="plan-combination-metrics" v-else>
                  回报 {{ formatMoneyDisplay(combination.estimatedReturn) }} · {{ combination.matchCount ||
                    (combination.matches || []).length }}场
                </span>
              </div>
            </div>
          </div>

          <!-- 分区五：方案内手动补充回报组合，仅随当前方案保存，不进入通用回报组合工作台 -->
          <div class="plan-edit-card plan-manual-card">
            <div class="plan-edit-card-header">
              <span class="plan-edit-card-chip">
                <i class="el-icon-magic-stick"></i>
              </span>
              <span class="plan-edit-card-title">手动补充回报组合</span>
              <span class="plan-edit-card-count" :class="{ ok: manualCombinations.length > 0 }">
                共{{ manualCombinations.length }}条
              </span>
              <el-button type="danger" plain icon="el-icon-plus" class="plan-manual-add-button"
                @click="openManualCombinationDrawer(null)">
                新增补充
              </el-button>
            </div>
            <div class="plan-edit-tip plan-manual-tip">
              仅随当前方案保存，不进入通用回报组合工作台；选择比赛倍率并登记预计与实际执行数据即可参与方案六项汇总
            </div>
            <div class="plan-combination-empty" v-if="!manualCombinations.length">
              暂未手动补充回报组合，可直接保存为 0 条
            </div>
            <transition-group v-else name="plan-manual-list" tag="div" class="plan-combination-list">
              <div v-for="(combination, index) in manualCombinations"
                :key="combination._localKey || combination.combinationId"
                class="plan-combination-item is-clickable plan-manual-item" role="button" tabindex="0"
                @click="viewManualCombination(combination)" @keyup.enter="viewManualCombination(combination)"
                @keydown.space.prevent="viewManualCombination(combination)">
                <span class="plan-combination-title">{{ combination.combinationTitle || '未命名手动补充回报组合' }}</span>
                <span class="plan-manual-kind">轻量补充</span>
                <span class="plan-combination-metrics">{{ (combination.matches || []).length }}场 ·
                  {{ countManualImages(combination) }}张凭证</span>
                <span class="plan-combination-metrics">倍率 {{ formatManualOdds(combination.combinedOdds) }} · 预计
                  {{ formatMoneyDisplay(combination.estimatedReturn) }}</span>
                <span class="plan-manual-actual">
                  实际 {{ hasValue(combination.actualReturn) ? formatMoneyDisplay(combination.actualReturn) : '待登记' }}
                </span>
                <div class="plan-manual-actions">
                  <el-button type="text" icon="el-icon-edit" title="编辑手动补充回报组合"
                    @click.stop="openManualCombinationDrawer(combination)">编辑</el-button>
                  <el-button type="text" class="is-danger" icon="el-icon-delete" title="移除手动补充回报组合"
                    @click.stop="removeManualCombination(index)">移除</el-button>
                </div>
              </div>
            </transition-group>
          </div>
        </el-form>

        <div class="plan-edit-footer">
          <el-button type="success" class="dortmund-theme-confirm" :loading="submitting" @click="submitEditForm">保
            存</el-button>
          <el-button class="dortmund-theme-cancel dortmund-back-button" @click="handleBackToList">返回总览</el-button>
        </div>
      </div>

      <!-- 右侧：实时摘要预览栏（窄屏自动隐藏，纯展示） -->
      <div class="plan-edit-preview">
        <div class="plan-preview-card plan-preview-main">
          <div class="plan-preview-title">
            <i class="el-icon-data-board"></i>
            <span>实时摘要</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">组合数</span>
            <span class="plan-preview-value" :class="{ ok: totalCombinationCount > 0 }">
              {{ totalCombinationCount || "尚未关联" }}
            </span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">自动预计本金</span>
            <span class="plan-preview-value">{{ autoPreview.expectedPrincipal || "按组合保存后生成" }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">自动预计回报</span>
            <span class="plan-preview-value">{{ autoPreview.expectedReturn || "按组合保存后生成" }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">当前预计本金</span>
            <span class="plan-preview-value">{{ hasValue(editForm.planExpectedPrincipal) ?
              editForm.planExpectedPrincipal :
              (autoPreview.expectedPrincipal || "使用自动值") }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">当前预计倍率</span>
            <span class="plan-preview-value">{{ hasValue(editForm.planExpectedOdds) ? editForm.planExpectedOdds : "未填写"
            }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">当前预计回报</span>
            <span class="plan-preview-value">{{ hasValue(editForm.planExpectedReturn) ? editForm.planExpectedReturn :
              (autoPreview.expectedReturn || "使用自动值") }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">实际本金</span>
            <span class="plan-preview-value">{{ hasValue(editForm.planActualPrincipal) ? editForm.planActualPrincipal :
              "等待手工填写" }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">实际倍率</span>
            <span class="plan-preview-value">{{ hasValue(editForm.planActualOdds) ? editForm.planActualOdds : "等待手工填写"
            }}</span>
          </div>
          <div class="plan-preview-row">
            <span class="plan-preview-label">实际回报</span>
            <span class="plan-preview-value">{{ hasValue(editForm.planActualReturn) ? editForm.planActualReturn :
              "等待手工填写"
            }}</span>
          </div>
          <div class="plan-preview-hint" :class="{ ok: totalCombinationCount > 0 }">
            <i :class="totalCombinationCount > 0 ? 'el-icon-success' : 'el-icon-info'"></i>
            <span v-if="totalCombinationCount > 0">已按关联组合与手动补充明细派生 {{ derivedMatchCount }} 场去重比赛</span>
            <span v-else>尚未关联回报组合，可直接保存，后续在编辑中补充</span>
          </div>
          <div class="plan-preview-actions">
            <el-button type="warning" plain size="small" class="plan-preview-action plan-combination-recalculate"
              icon="el-icon-refresh" :loading="detailLoading" :disabled="!totalCombinationCount"
              title="解除六项手工编辑锁，按全部关联组合重新汇总" @click="handleRecalculate">重新计算</el-button>
            <el-button type="success" plain size="small" class="plan-preview-action plan-calculator-trigger"
              icon="el-icon-s-order" title="打开数值计算器，快速核算实际本金、实际回报与实际倍率"
              @click="calculatorVisible = true">计算器</el-button>
          </div>
        </div>

        <!-- 正文摘要预览 -->
        <div class="plan-preview-card" v-if="editForm.planContent">
          <div class="plan-preview-title">
            <i class="el-icon-document"></i>
            <span>正文预览</span>
          </div>
          <div class="plan-preview-content">{{ editForm.planContent }}</div>
        </div>

        <!-- 已派生比赛预览（只读，来源为组合明细） -->
        <div class="plan-preview-card" v-if="derivedMatches.length > 0">
          <div class="plan-preview-title">
            <i class="el-icon-football"></i>
            <span>比赛清单</span>
          </div>
          <el-tooltip v-for="(match, index) in derivedMatches" :key="'p-open-' + index" placement="left"
            :content="formatMatchLabel(match)" popper-class="dortmund-theme-popper plan-preview-match-tooltip">
            <div class="plan-preview-match is-clickable" role="button" tabindex="0" @click="openMatchDetail(match)"
              @keyup.enter="openMatchDetail(match)">
              <span class="plan-preview-match-vs">{{ formatMatchLabel(match) }}</span>
            </div>
          </el-tooltip>
        </div>
      </div>
    </div>

    <dortmund-combination-selector-modal :visible.sync="combinationSelectorVisible" multiple
      :selected-items="combinationDetails" @confirm="handleCombinationSelectorConfirm" />
    <dortmund-return-combination-detail-drawer :visible.sync="combinationDetailVisible"
      :combination-id="selectedCombinationId" :snapshot="selectedCombination" />
    <dortmund-match-detail-drawer :visible.sync="matchDetailVisible" :match-id="selectedMatchId"
      :snapshot="selectedMatch" />
    <dortmund-manual-combination-drawer :visible.sync="manualCombinationVisible" :mode="manualCombinationMode"
      :plan-id="editForm.planId" :combination="activeManualCombination" @save="handleManualCombinationSave"
      @image-changed="handleManualImageChanged" />
    <calculator :visible.sync="calculatorVisible" :history-enabled="true"
      history-storage-key="dortmund.plan.calculator.history" />
  </div>
</template>

<script>
import Calculator from "@/components/Calculator/index";
import { formatMoneyDisplay } from "@/utils/fx67ll/utils";
import { getCombination, getGeneration } from "@/api/fx67ll/dortmund/returnCombination";
import DortmundCombinationSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundCombinationSelectorModal/index";
import DortmundFormLabel from "@/views/fx67ll/dortmund/other/component/DortmundFormLabel/index";
import DortmundReturnCombinationDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundReturnCombinationDetailDrawer/index";
import DortmundMatchDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundMatchDetailDrawer/index";
import DortmundManualCombinationDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundManualCombinationDrawer/index";
import DortmundVerificationStatusTag
  from "@/views/fx67ll/dortmund/other/component/DortmundVerificationStatusTag/index";
import {
  DORTMUND_LIMITS,
  decimalRule,
  optionalTextRule,
  requiredTextRule,
  trimText,
} from "@/views/fx67ll/dortmund/other/utils/validation";
import { DORTMUND_NUMERIC } from "@/views/fx67ll/dortmund/other/config/moduleConfig";

function hasDisplayValue(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

function toFiniteNumber(value) {
  if (!hasDisplayValue(value)) return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function cloneManualCombination(combination) {
  const source = combination || {};
  return {
    ...source,
    _localKey: source._localKey || (source.combinationId ? `manual-${source.combinationId}` : `manual-new-${Date.now()}-${Math.random()}`),
    images: Array.isArray(source.images) ? source.images.map((image) => ({ ...image })) : [],
    matches: (source.matches || []).map((item) => ({ ...item })),
  };
}

// 预计与实际两组金额字段的契约完全一致：本金 × 倍率 = 回报。
const PLAN_FINANCE_GROUPS = Object.freeze({
  expected: {
    principal: "planExpectedPrincipal",
    odds: "planExpectedOdds",
    return: "planExpectedReturn",
  },
  actual: {
    principal: "planActualPrincipal",
    odds: "planActualOdds",
    return: "planActualReturn",
  },
});

const PLAN_FINANCE_FIELDS = Object.freeze([
  ...Object.values(PLAN_FINANCE_GROUPS.expected),
  ...Object.values(PLAN_FINANCE_GROUPS.actual),
]);

// 组合实际口径只有三项均完整时才进入方案汇总；缺一项时按乘除关系补齐。
function resolveCombinationActual(combination) {
  const principal = toFiniteNumber(combination && combination.actualPrincipal);
  const odds = toFiniteNumber(combination && combination.actualOdds);
  let actualReturn = toFiniteNumber(combination && combination.actualReturn);
  const filledCount = [principal, odds, actualReturn].filter((item) => item !== null).length;
  if (filledCount < 2) return null;
  let resolvedPrincipal = principal;
  let resolvedOdds = odds;
  if (resolvedPrincipal === null) {
    if (resolvedOdds === null || resolvedOdds <= 0) return null;
    resolvedPrincipal = actualReturn / resolvedOdds;
  } else if (resolvedOdds === null) {
    if (resolvedPrincipal <= 0) return null;
    resolvedOdds = actualReturn / resolvedPrincipal;
  } else if (actualReturn === null) {
    actualReturn = resolvedPrincipal * resolvedOdds;
  }
  if (resolvedPrincipal <= 0 || resolvedOdds <= 0 || actualReturn < 0) return null;
  return { principal: resolvedPrincipal, odds: resolvedOdds, actualReturn };
}

function formatPlanFinanceAmount(value) {
  return Number(value).toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits);
}

function formatPlanFinanceOdds(value) {
  return Number(value).toFixed(DORTMUND_NUMERIC.calculatedRateFractionDigits);
}

function isSameFinanceNumber(left, right) {
  return Math.abs(left - right) <= 0.000001;
}

export default {
  name: "PlanEditScene",
  components: {
    Calculator,
    DortmundCombinationSelectorModal,
    DortmundFormLabel,
    DortmundReturnCombinationDetailDrawer,
    DortmundMatchDetailDrawer,
    DortmundManualCombinationDrawer,
    DortmundVerificationStatusTag,
  },
  props: {
    // 编写场景模式（add新增 update修改）
    editMode: {
      type: String,
      default: "add",
    },
    // 进入场景时的初始表单（父页面构建，本场景复制出可编辑副本）
    initialForm: {
      type: Object,
      default: () => ({}),
    },
    // 修改时由后端派生的历史比赛（只读展示）
    readonlyMatches: {
      type: Array,
      default: () => [],
    },
    // 编写场景表单遮罩层
    editLoading: {
      type: Boolean,
      default: false,
    },
    // 编写场景提交中状态
    submitting: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      // 编写场景表单参数（创建与修改共用，从父页面初始表单复制，修改时另带 planId）
      editForm: this.buildEditForm(),
      // 编写场景表单校验
      editRules: {
        planContent: [requiredTextRule("方案计划", DORTMUND_LIMITS.planContent)],
        planExpectedPrincipal: [decimalRule("方案预计本金", {
          min: 0,
          maxIntegerDigits: DORTMUND_NUMERIC.maxPlanAmountIntegerDigits,
          maxFractionDigits: DORTMUND_NUMERIC.maxPlanAmountFractionDigits,
        })],
        planExpectedOdds: [decimalRule("方案预计倍率", {
          minExclusive: 0,
          maxIntegerDigits: DORTMUND_NUMERIC.maxPlanRateIntegerDigits,
          maxFractionDigits: DORTMUND_NUMERIC.maxPlanRateFractionDigits,
        })],
        planExpectedReturn: [decimalRule("方案预计回报", {
          min: 0,
          maxIntegerDigits: DORTMUND_NUMERIC.maxPlanAmountIntegerDigits,
          maxFractionDigits: DORTMUND_NUMERIC.maxPlanAmountFractionDigits,
        })],
        planActualPrincipal: [decimalRule("方案实际本金", {
          required: true,
          min: 0,
          maxIntegerDigits: DORTMUND_NUMERIC.maxPlanAmountIntegerDigits,
          maxFractionDigits: DORTMUND_NUMERIC.maxPlanAmountFractionDigits,
        })],
        planActualOdds: [decimalRule("方案实际倍率", {
          required: true,
          min: 0,
          maxIntegerDigits: DORTMUND_NUMERIC.maxPlanRateIntegerDigits,
          maxFractionDigits: DORTMUND_NUMERIC.maxPlanRateFractionDigits,
        })],
        planActualReturn: [decimalRule("方案实际回报", {
          required: true,
          min: 0,
          maxIntegerDigits: DORTMUND_NUMERIC.maxPlanAmountIntegerDigits,
          maxFractionDigits: DORTMUND_NUMERIC.maxPlanAmountFractionDigits,
        })],
        planRemark: [optionalTextRule("其他说明", DORTMUND_LIMITS.planRemark)],
        combinationIds: [],
      },
      // 选中组合的明细缓存
      combinationDetails: [],
      // 明细加载状态
      detailLoading: false,
      combinationSelectorVisible: false,
      combinationLoadSerial: 0,
      combinationDetailErrorIds: [],
      // 关联组合详情抽屉：保存前即可查看组合分析，不改变当前选择。
      combinationDetailVisible: false,
      selectedCombinationId: null,
      selectedCombination: null,
      // 派生比赛详情抽屉：用于核对比赛原始资料。
      matchDetailVisible: false,
      selectedMatchId: null,
      selectedMatch: null,
      // 通用计算器弹层：仅辅助实际字段核算，不参与表单自动赋值。
      calculatorVisible: false,
      // 手动补充回报组合编辑与查看抽屉
      manualCombinationVisible: false,
      manualCombinationMode: "edit",
      activeManualCombination: {},
      // 自动汇总锁：用户手工编辑后暂停关联自动覆盖；关联组合新增、编辑或删除时强制重算并覆盖六项。
      // 首次从编辑对象进入时通过初始值与自动值差异识别既有手工口径，避免打开页面即被覆盖。
      financeAutoLockInitialized: false,
      planFieldsManuallyEdited: false,
    };
  },
  computed: {
    limits() {
      return DORTMUND_LIMITS;
    },
    numeric() {
      return DORTMUND_NUMERIC;
    },
    // 当场新建比赛必填项是否填写完整
    isNewMatchFilled() {
      const newMatch = this.editForm?.newMatch || {};
      return newMatch.seasonId != null && newMatch.homeTeamId != null && newMatch.awayTeamId != null
        && newMatch.matchTime != null && newMatch.matchTime !== "";
    },
    // 已选回报组合数量
    selectedCombinationCount() {
      return (this.editForm.combinationIds || []).length;
    },
    // 关联组合区概览只做前端展示，金额仍由既有六项指标逻辑负责汇总与提交。
    selectedDistinctMatchCount() {
      const matchIds = new Set();
      this.selectedCombinationPreviewList.forEach((combination) => {
        (combination.matches || []).forEach((match) => {
          if (match.matchId !== null && match.matchId !== undefined) {
            matchIds.add(String(match.matchId));
          }
        });
      });
      return matchIds.size;
    },
    selectedExpectedReturnTotal() {
      return this.selectedCombinationPreviewList.reduce((total, combination) => (
        total + (Number(combination.estimatedReturn) || 0)
      ), 0);
    },
    selectedVerifiedCombinationCount() {
      return this.selectedCombinationPreviewList.filter((combination) => (
        combination.verificationStatus === "Y"
      )).length;
    },
    manualCombinations() {
      return this.editForm.manualCombinations || [];
    },
    // 手动补充区概览只做前端汇总展示，数值仍由现有六项指标逻辑计算与提交。
    manualDistinctMatchCount() {
      const matchIds = new Set();
      this.manualCombinations.forEach((combination) => {
        (combination.matches || []).forEach((match) => {
          if (match.matchId !== null && match.matchId !== undefined) {
            matchIds.add(String(match.matchId));
          }
        });
      });
      return matchIds.size;
    },
    manualExpectedReturnTotal() {
      return this.manualCombinations.reduce((total, combination) => (
        total + (Number(combination.estimatedReturn) || 0)
      ), 0);
    },
    manualImageTotal() {
      return this.manualCombinations.reduce((total, combination) => (
        total + this.countManualImages(combination)
      ), 0);
    },
    totalCombinationCount() {
      return this.selectedCombinationCount + this.manualCombinations.length;
    },
    selectedCombinationSummary() {
      const count = this.selectedCombinationCount;
      if (!count) {
        return "";
      }
      const first = this.selectedCombinationPreviewList[0];
      const firstName = first && (first.combinationTitle || first.combinationCode);
      return count === 1 && firstName ? firstName : `已选择 ${count} 条已采用组合`;
    },
    // 已选组合的只读预览（优先使用已加载明细，退回选项摘要）
    selectedCombinationPreviewList() {
      const selectedIds = new Set(this.editForm.combinationIds || []);
      return this.combinationDetails.filter((item) => selectedIds.has(item.combinationId));
    },
    // 组合明细派生并去重后的比赛清单
    derivedMatches() {
      const matchMap = new Map();
      this.combinationDetails.forEach((combination) => {
        (combination.matches || []).forEach((match) => {
          if (match.matchId != null && !matchMap.has(match.matchId)) {
            matchMap.set(match.matchId, match);
          }
        });
      });
      this.manualCombinations.forEach((combination) => {
        (combination.matches || []).forEach((match) => {
          if (match.matchId != null && !matchMap.has(match.matchId)) {
            matchMap.set(match.matchId, match);
          }
        });
      });
      return Array.from(matchMap.values());
    },
    derivedMatchCount() {
      return this.derivedMatches.length;
    },
    // 自动值前端预览：方案六项指标的计算归属在本组件，不请求后端代算。
    // 由关联组合的预计/实际口径实时汇总；手工编辑仅暂停覆盖，关联组合增删改后仍会恢复自动汇总。
    autoPreview() {
      let totalReturn = 0;
      let totalInput = 0;
      let totalActualReturn = 0;
      let totalActualPrincipal = 0;
      this.combinationDetails.forEach((combination) => {
        totalReturn += Number(combination.estimatedReturn || 0);
        totalInput += Number(combination.generationInputAmount || 0);
        const actual = resolveCombinationActual(combination);
        if (actual) {
          totalActualPrincipal += actual.principal;
          totalActualReturn += actual.actualReturn;
        }
      });
      this.manualCombinations.forEach((combination) => {
        const expectedReturn = Number(combination.estimatedReturn || 0);
        const expectedInput = Number(combination.estimatedReturn || 0) - Number(combination.deviationAmount || 0);
        totalReturn += expectedReturn;
        totalInput += expectedInput > 0 ? expectedInput : 0;
        const actual = resolveCombinationActual(combination);
        if (actual) {
          totalActualPrincipal += actual.principal;
          totalActualReturn += actual.actualReturn;
        }
      });
      const expectedReturn = totalInput > 0
        ? totalReturn.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits) : null;
      const expectedPrincipal = totalInput > 0
        ? totalInput.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits) : null;
      const expectedOdds = totalInput > 0
        ? (totalReturn / totalInput).toFixed(DORTMUND_NUMERIC.calculatedRateFractionDigits) : null;
      const actualPrincipal = totalActualPrincipal > 0
        ? totalActualPrincipal.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits) : null;
      const actualReturn = totalActualPrincipal > 0
        ? totalActualReturn.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits) : null;
      const actualOdds = totalActualPrincipal > 0
        ? (totalActualReturn / totalActualPrincipal).toFixed(DORTMUND_NUMERIC.calculatedRateFractionDigits) : null;
      return { expectedPrincipal, expectedOdds, expectedReturn, actualPrincipal, actualOdds, actualReturn };
    },
  },
  watch: {
    // 关联组合或轻量组合数据变化后，未手工编辑时同步重算；用户触发的关联增删改另行强制覆盖。
    autoPreview: {
      handler() {
        this.$nextTick(() => this.syncFinanceFieldsFromAutoPreview());
      },
      deep: true,
    },
  },
  created() {
    if (this.editForm.combinationIds.length) {
      this.handleCombinationChange(this.editForm.combinationIds);
    }
    this.$nextTick(() => {
      this.syncFinanceFieldsFromAutoPreview();
    });
  },
  methods: {
    // 从父页面传入的初始表单复制出本场景可编辑副本
    buildEditForm() {
      const initial = this.initialForm || {};
      const combinationIds = [...(initial.combinationIds || [])];
      return {
        planId: initial.planId || null,
        planContent: initial.planContent || null,
        // 使用空值合并保留合法的0，避免实际无返还或零回报被误判为未填写。
        planExpectedPrincipal: initial.planExpectedPrincipal ?? null,
        planExpectedOdds: initial.planExpectedOdds ?? null,
        planExpectedReturn: initial.planExpectedReturn ?? null,
        planActualPrincipal: initial.planActualPrincipal ?? null,
        planActualOdds: initial.planActualOdds ?? null,
        planActualReturn: initial.planActualReturn ?? null,
        planRemark: initial.planRemark || null,
        combinationIds,
        manualCombinations: (initial.manualCombinations || []).map(cloneManualCombination),
        summaryUpdateFlag: initial.summaryUpdateFlag || "Y",
        summaryContent: initial.summaryContent || null,
      };
    },
    /**
     * 关联回报组合发生新增、编辑或删除后，关联数据的最新汇总优先于历史手工值。
     * 主动清除手工编辑锁，并在当前渲染完成后按自动汇总覆盖六项。
     */
    refreshFinanceAfterAssociationChange() {
      this.financeAutoLockInitialized = true;
      this.planFieldsManuallyEdited = false;
      this.$nextTick(() => this.syncFinanceFieldsFromAutoPreview({ force: true }));
    },
    /**
     * 组合多选变化：拉取最新明细并生成前端预览。
     * associatedCombinationChanged 表示用户主动新增、替换或移除普通关联组合，需优先覆盖历史手工值。
     */
    handleCombinationChange(combinationIds, forceRefresh = false, associatedCombinationChanged = false) {
      const selectedIds = [...new Set((combinationIds || []).filter((id) => id !== null && id !== undefined))];
      const loadSerial = ++this.combinationLoadSerial;
      const loadedMap = new Map(this.combinationDetails.map((item) => [item.combinationId, item]));
      this.combinationDetails = selectedIds.map((id) => loadedMap.get(id) || this.createCombinationPlaceholder(id));
      const missingIds = forceRefresh ? selectedIds : selectedIds.filter((id) => {
        const detail = loadedMap.get(id);
        return !detail || detail._detailLoaded !== true || detail._partialLoadError;
      });
      if (!missingIds.length) {
        this.combinationDetailErrorIds = this.combinationDetailErrorIds.filter((id) => selectedIds.includes(id));
        this.detailLoading = false;
        this.$nextTick(() => this.syncFinanceFieldsFromAutoPreview({ force: associatedCombinationChanged }));
        return Promise.resolve();
      }
      this.detailLoading = true;
      return Promise.all(missingIds.map((combinationId) => this.loadCombinationDetail(combinationId)
        .then((detail) => ({ combinationId, detail }))
        .catch(() => ({ combinationId, detail: null }))))
        .then((results) => {
          if (loadSerial !== this.combinationLoadSerial) {
            return;
          }
          const detailMap = new Map(this.combinationDetails.map((item) => [item.combinationId, item]));
          const errorIds = new Set(this.combinationDetailErrorIds.filter((id) => selectedIds.includes(id)));
          results.forEach(({ combinationId, detail }) => {
            if (detail) {
              detailMap.set(combinationId, detail);
              if (detail._partialLoadError) {
                errorIds.add(combinationId);
              } else {
                errorIds.delete(combinationId);
              }
            } else {
              detailMap.set(combinationId, this.createCombinationPlaceholder(
                combinationId,
                detailMap.get(combinationId),
                true
              ));
              errorIds.add(combinationId);
            }
          });
          this.combinationDetails = selectedIds.map((id) => detailMap.get(id));
          this.combinationDetailErrorIds = [...errorIds];
        })
        .finally(() => {
          if (loadSerial === this.combinationLoadSerial) {
            this.detailLoading = false;
            this.$nextTick(() => this.syncFinanceFieldsFromAutoPreview({ force: associatedCombinationChanged }));
          }
        });
    },
    handleCombinationSelectorConfirm(combinations) {
      // 选择器兼容单选对象与多选数组两种回调形态，避免筛选值无法回填。
      const selectedRows = Array.isArray(combinations) ? combinations.filter(Boolean) : [combinations].filter(Boolean);
      const nextCombinationIds = selectedRows.map((item) => item.combinationId);
      const previousIds = new Set(this.editForm.combinationIds || []);
      const associatedCombinationChanged = nextCombinationIds.length !== previousIds.size
        || nextCombinationIds.some((combinationId) => !previousIds.has(combinationId));
      this.editForm.combinationIds = nextCombinationIds;
      const detailMap = new Map(this.combinationDetails.map((item) => [item.combinationId, item]));
      selectedRows.forEach((item) => {
        detailMap.set(item.combinationId, { ...(detailMap.get(item.combinationId) || {}), ...item });
      });
      this.combinationDetails = this.editForm.combinationIds.map((id) => (
        detailMap.get(id) || this.createCombinationPlaceholder(id)
      ));
      const detailRequest = this.handleCombinationChange(this.editForm.combinationIds, false, associatedCombinationChanged);
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate("combinationIds");
      });
      return detailRequest;
    },
    // 拉取单条组合与所属生成批次，组合内容只读
    loadCombinationDetail(combinationId) {
      return getCombination(combinationId).then((combinationResponse) => {
        const combination = {
          combinationId,
          ...((combinationResponse && combinationResponse.data) || {}),
        };
        if (!combination.generationId) {
          return { ...combination, _detailLoaded: true };
        }
        return getGeneration(combination.generationId).then((generationResponse) => {
          const generation = (generationResponse && generationResponse.data) || {};
          return {
            ...combination,
            generationInputAmount: generation.inputAmount || 0,
            _detailLoaded: true,
          };
        }).catch(() => ({
          ...combination,
          generationInputAmount: 0,
          _detailLoaded: true,
          _partialLoadError: true,
        }));
      });
    },
    createCombinationPlaceholder(combinationId, source = {}, loadFailed = false) {
      return {
        ...source,
        combinationId,
        combinationTitle: source.combinationTitle || source.combinationCode || "未命名组合",
        _detailLoaded: false,
        _detailLoadFailed: loadFailed,
      };
    },
    retryCombinationDetails() {
      if (!this.detailLoading) {
        this.handleCombinationChange([...(this.editForm.combinationIds || [])]);
      }
    },
    // 显式重新计算：主动解除六项手工编辑锁，重新拉取关联组合后再按自动汇总覆盖六项。
    handleRecalculate() {
      if (!this.totalCombinationCount || this.detailLoading) {
        return;
      }
      this.financeAutoLockInitialized = true;
      this.planFieldsManuallyEdited = false;
      this.handleCombinationChange([...(this.editForm.combinationIds || [])], true).then(() => {
        if (this.combinationDetailErrorIds.length) {
          this.$modal.msgWarning("部分回报组合明细刷新失败，请稍后重试；当前保留已有选择");
          return;
        }
        this.syncFinanceFieldsFromAutoPreview({ force: true });
        this.$modal.msgSuccess("已按关联回报组合重新计算六项指标");
      }).catch(() => {
        this.$modal.msgWarning("重新计算未完成，请检查网络后重试；当前保留已有选择");
      });
    },
    // 实际口径任一输入均视为手工编辑：先暂停六项自动汇总，再按“任意两项推第三项”联动当前组。
    handlePlanActualInput(field, value) {
      this.handlePlanFinanceInput("actual", field, value);
    },
    // 预计口径与实际口径共用完全相同的两项推第三项规则和关联变更优先策略。
    handlePlanExpectedInput(field, value) {
      this.handlePlanFinanceInput("expected", field, value);
    },
    /**
     * 方案金融字段统一输入规则：
     * 1. 三格全空时不计算；用户输入任意一格后六项自动汇总暂停，但后续关联组合新增、编辑或删除时
     *    会重新启用自动汇总并覆盖六项。
     * 2. 修改本金或倍率时，用“本金 × 倍率”重算回报；修改回报时，用“回报 ÷ 本金”重算倍率。
     * 3. 若当前组只有两项有效，则用同一乘除关系补齐第三项；本金为零或无效时不执行除以本金的运算，
     *    改由“回报 ÷ 倍率”补齐本金，仍保持任意两项推第三项的业务语义。
     */
    handlePlanFinanceInput(groupKey, field, value) {
      this.$set(this.editForm, field, value);
      this.financeAutoLockInitialized = true;
      this.planFieldsManuallyEdited = true;
      const group = PLAN_FINANCE_GROUPS[groupKey];
      if (!group || !hasDisplayValue(value)) {
        this.clearPlanFinanceValidation(group);
        return;
      }
      const principal = toFiniteNumber(this.editForm[group.principal]);
      const odds = toFiniteNumber(this.editForm[group.odds]);
      const returnValue = toFiniteNumber(this.editForm[group.return]);
      if (field === group.return) {
        if (principal !== null && principal > 0 && returnValue !== null) {
          this.$set(this.editForm, group.odds, formatPlanFinanceOdds(returnValue / principal));
        } else if (odds !== null && odds > 0 && returnValue !== null) {
          this.$set(this.editForm, group.principal, formatPlanFinanceAmount(returnValue / odds));
        }
      } else if (principal !== null && odds !== null) {
        this.$set(this.editForm, group.return, formatPlanFinanceAmount(principal * odds));
      } else if (principal !== null && principal > 0 && returnValue !== null) {
        this.$set(this.editForm, group.odds, formatPlanFinanceOdds(returnValue / principal));
      } else if (odds !== null && odds > 0 && returnValue !== null) {
        this.$set(this.editForm, group.principal, formatPlanFinanceAmount(returnValue / odds));
      }
      this.clearPlanFinanceValidation(group);
    },
    clearPlanFinanceValidation(group) {
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate([
          group.principal, group.odds, group.return,
        ]);
      });
    },
    // 首次同步时识别既有方案是否已存在手工口径；六项全为空或实际三项均为默认 0 不算手工编辑。
    detectInitialFinanceManualOverride() {
      if (this.editMode === "add") {
        return false;
      }
      const initial = this.initialForm || {};
      const auto = this.autoPreview;
      return Object.keys(PLAN_FINANCE_GROUPS).some((groupKey) => {
        const group = PLAN_FINANCE_GROUPS[groupKey];
        const fields = [group.principal, group.odds, group.return];
        const values = fields.map((field) => toFiniteNumber(initial[field]));
        if (values.every((item) => item === null)) {
          return false;
        }
        if (groupKey === "actual" && values.every((item) => item === null || item === 0)) {
          return false;
        }
        return fields.some((field) => {
          const initialValue = toFiniteNumber(initial[field]);
          if (initialValue === null) {
            return false;
          }
          const autoValue = toFiniteNumber(auto[field]);
          return autoValue === null || !isSameFinanceNumber(initialValue, autoValue);
        });
      });
    },
    /**
     * 关联 S/A 或 L 组合数据变化时的六项自动重算：
     * 尚未发生手工编辑时按最新关联数据自动覆盖；用户手工编辑后暂停覆盖，
     * 直到关联组合发生新增、编辑或删除，或用户主动点击“重新计算”才恢复自动汇总。
     */
    syncFinanceFieldsFromAutoPreview(options = {}) {
      if (this.detailLoading) {
        return;
      }
      if (!options.force && this.combinationDetailErrorIds.length) {
        return;
      }
      if (!this.financeAutoLockInitialized) {
        this.financeAutoLockInitialized = true;
        this.planFieldsManuallyEdited = this.detectInitialFinanceManualOverride();
      }
      if (!options.force && this.planFieldsManuallyEdited) {
        return;
      }
      if (options.force) {
        this.planFieldsManuallyEdited = false;
      }
      const mapping = {
        planExpectedPrincipal: this.autoPreview.expectedPrincipal,
        planExpectedOdds: this.autoPreview.expectedOdds,
        planExpectedReturn: this.autoPreview.expectedReturn,
        planActualPrincipal: this.autoPreview.actualPrincipal,
        planActualOdds: this.autoPreview.actualOdds,
        planActualReturn: this.autoPreview.actualReturn,
      };
      PLAN_FINANCE_FIELDS.forEach((field) => {
        this.$set(this.editForm, field, hasDisplayValue(mapping[field]) ? mapping[field] : null);
      });
    },
    openManualCombinationDrawer(combination) {
      this.manualCombinationMode = "edit";
      this.activeManualCombination = combination ? cloneManualCombination(combination) : {};
      this.manualCombinationVisible = true;
    },
    viewManualCombination(combination) {
      this.manualCombinationMode = "view";
      this.activeManualCombination = cloneManualCombination(combination);
      this.manualCombinationVisible = true;
    },
    // 侧弹窗只负责编辑当前方案内的本地集合，统一随方案保存请求提交。
    handleManualCombinationSave(payload) {
      const next = cloneManualCombination(payload);
      const existingIndex = this.manualCombinations.findIndex((item) => (
        (next.combinationId && item.combinationId === next.combinationId)
        || (!next.combinationId && item._localKey === this.activeManualCombination._localKey)
      ));
      if (existingIndex >= 0) {
        next._localKey = this.manualCombinations[existingIndex]._localKey;
        this.$set(this.editForm.manualCombinations, existingIndex, next);
      } else {
        this.editForm.manualCombinations.push(next);
      }
      // 手动补充回报组合新增或编辑属于关联变更：无论此前是否手工编辑，均恢复自动汇总并覆盖六项。
      this.refreshFinanceAfterAssociationChange();
      this.manualCombinationVisible = false;
      if (this.$refs.editForm) {
        this.$refs.editForm.clearValidate("combinationIds");
      }
    },
    removeManualCombination(index) {
      const combination = this.manualCombinations[index];
      if (!combination) return;
      this.$modal.confirm(`确认移除手动补充回报组合「${combination.combinationTitle || "未命名组合"}」？`)
        .then(() => {
          this.editForm.manualCombinations.splice(index, 1);
          // 删除手动补充回报组合同样属于关联变更：无论此前是否手工编辑，均恢复自动汇总并覆盖六项。
          this.refreshFinanceAfterAssociationChange();
        }).catch(() => {
        });
    },
    handleManualImageChanged() {
      // 图片由子抽屉即时维护并保留在本地组合中，方案保存时会携带最新图片快照。
    },
    countManualImages(combination) {
      return Array.isArray(combination.images) ? combination.images.length : 0;
    },
    formatManualOdds(value) {
      if (!this.hasValue(value)) return "-";
      const numeric = Number(value);
      return Number.isFinite(numeric)
        ? numeric.toFixed(DORTMUND_NUMERIC.maxPlanRateFractionDigits).replace(/\.?0+$/, "")
        : String(value);
    },
    // 在编写场景内打开已关联回报组合详情，不打断当前表单。
    openCombinationDetail(combination) {
      const combinationId = combination && combination.combinationId;
      if (combinationId === null || combinationId === undefined) {
        return;
      }
      this.selectedCombination = { ...(combination || {}) };
      this.selectedCombinationId = combinationId;
      this.combinationDetailVisible = true;
    },
    // 在编写场景内打开派生比赛详情，便于核对球队与开赛时间。
    openMatchDetail(match) {
      const matchId = match && match.matchId;
      if (matchId === null || matchId === undefined) {
        return;
      }
      this.selectedMatch = { ...(match || {}) };
      this.selectedMatchId = matchId;
      this.matchDetailVisible = true;
    },
    // 返回总览（交由父页面切回列表场景并刷新）
    handleBackToList() {
      this.$emit("back");
    },
    // 比赛下拉展示文案：主队 vs 客队 + 开赛时间（时间为空时只展示对阵）
    formatMatchLabel(match) {
      const matchTime = this.parseTime(match.matchTime, "{y}-{m}-{d} {h}:{i}:{s}");
      const teams = [match.homeTeamName, match.awayTeamName].filter(Boolean).join(" vs ");
      const vsText = teams || match.matchSummary || match.matchCode || "比赛信息待补充";
      return matchTime ? `${vsText}（${matchTime}）` : vsText;
    },
    // 表单预览空值判断：0是有效数值，仅 null、undefined 和空串视为未填写。
    hasValue(value) {
      return value !== null && value !== undefined && String(value).trim() !== "";
    },
    formatMoneyDisplay(value) {
      return formatMoneyDisplay(value);
    },
    // 只提交后端组合契约允许的手动补充字段；界面本地键、展示快照不进入请求体。
    buildManualCombinationsPayload() {
      return this.manualCombinations.map((combination) => ({
        combinationId: combination.combinationId || null,
        combinationTitle: trimText(combination.combinationTitle),
        combinedOdds: combination.combinedOdds,
        estimatedReturn: combination.estimatedReturn,
        deviationAmount: combination.deviationAmount,
        actualPrincipal: combination.actualPrincipal,
        actualOdds: combination.actualOdds,
        actualReturn: combination.actualReturn,
        images: (combination.images || [])
          .filter((image) => image && image.imageState === "T" && image.imageId)
          .map((image) => ({ imageId: image.imageId })),
        matches: (combination.matches || []).map((item) => ({
          itemId: item.itemId || null,
          matchId: item.matchId,
          oddsId: item.oddsId,
          selectionType: item.selectionType,
        })),
      }));
    },
    /** 提交按钮：校验通过后构建请求体交由父页面提交，失败时保留已填文字和组合选择 */
    submitEditForm() {
      this.$refs["editForm"].validate(valid => {
        if (!valid) {
          return;
        }
        const isAdd = this.editMode === "add";
        // 六项方案指标均由当前前端在编辑过程中汇总或按两项推第三项得出；后端只保存这组最终确认值。
        const data = {
          planContent: trimText(this.editForm.planContent),
          planExpectedPrincipal: trimText(this.editForm.planExpectedPrincipal),
          planExpectedOdds: trimText(this.editForm.planExpectedOdds),
          planExpectedReturn: trimText(this.editForm.planExpectedReturn),
          // 方案实际三项按表约束必填；没有完整组合实际口径且用户未登记时按 0 提交。
          planActualPrincipal: this.hasValue(this.editForm.planActualPrincipal)
            ? trimText(this.editForm.planActualPrincipal) : "0",
          planActualOdds: this.hasValue(this.editForm.planActualOdds)
            ? trimText(this.editForm.planActualOdds) : "0",
          planActualReturn: this.hasValue(this.editForm.planActualReturn)
            ? trimText(this.editForm.planActualReturn) : "0",
          planRemark: trimText(this.editForm.planRemark),
          combinationIds: this.editForm.combinationIds || [],
          manualCombinations: this.buildManualCombinationsPayload(),
        };
        if (!isAdd) {
          data.planId = this.editForm.planId;
          data.summaryUpdateFlag = this.editForm.summaryUpdateFlag || "Y";
        }
        this.$emit("save", data);
      });
    },
  },
};
</script>

<style lang="scss" scoped>
/* ===== 编写场景头部横幅 ===== */
.plan-edit-hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 20px 22px;
  margin-bottom: 18px;
  overflow: hidden;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(242, 252, 247, 0.96) 58%, rgba(249, 252, 255, 0.96) 100%);
  border: 1px solid #dceee4;
  border-radius: 18px;
  box-shadow: 0 16px 36px rgba(46, 204, 113, 0.09);
  animation: planEditFadeUp 0.3s ease both;

  &::after {
    position: absolute;
    top: -70px;
    right: -50px;
    width: 230px;
    height: 230px;
    content: "";
    background: radial-gradient(circle, rgba(46, 204, 113, .1), rgba(46, 204, 113, 0) 70%);
    border-radius: 50%;
    pointer-events: none;
  }
}

.plan-edit-hero-left {
  display: flex;
  align-items: center;
  min-width: 0;
}

.plan-edit-hero-icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 46px;
  height: 46px;
  margin-right: 14px;
  font-size: 22px;
  color: #218f57;
  background: linear-gradient(145deg, rgba(240, 252, 245, 0.98) 0%, rgba(219, 246, 230, 0.94) 100%);
  border: 1px solid rgba(46, 204, 113, 0.24);
  border-radius: 14px;
  box-shadow: 0 9px 20px rgba(46, 204, 113, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.92);
  animation: planHeroIconFloat 2.8s ease-in-out infinite;

  &::after {
    position: absolute;
    inset: -4px;
    content: "";
    pointer-events: none;
    border: 1px solid rgba(46, 204, 113, 0.24);
    border-radius: 18px;
    animation: planHeroIconHalo 2.8s ease-out infinite;
  }

  i {
    transition: transform 0.24s ease;
  }

  &:hover i {
    color: #167c49;
    transform: rotate(-7deg) scale(1.08);
  }
}

.plan-edit-hero-eyebrow {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #5d8c73;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.plan-edit-hero-dot {
  width: 8px;
  height: 8px;
  background: #2ecc71;
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgba(46, 204, 113, 0.16), 0 0 12px rgba(46, 204, 113, 0.36);
  animation: planHeroDotPulse 2.1s ease-in-out infinite;
}

.plan-edit-hero-text h2 {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.25;
  color: #21312a;
  letter-spacing: -0.02em;
}

.plan-edit-hero-text p {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: #7c8b84;
}

.plan-edit-hero-back {
  flex-shrink: 0;
}

/* ===== 编写场景双栏布局：左表单右预览 ===== */
.plan-edit-body {
  display: flex;
  align-items: flex-start;
}

.plan-edit-main {
  flex: 1;
  min-width: 0;
}

.plan-edit-preview {
  flex-shrink: 0;
  width: 300px;
  margin-left: 16px;
}

.plan-edit-form {
  padding: 0;
  background: none;
  border-radius: 0;
  box-shadow: none;

  /* 每个表单项按自身标签文字宽度自适应并左对齐，避免个别长标签同步撑宽整张表单。 */
  ::v-deep .el-form-item__label {
    padding-left: 0;
    text-align: left;
    white-space: nowrap;
  }
}

/* 编写场景分区卡片 */
.plan-edit-card {
  margin-bottom: 16px;
  padding: 16px 20px 8px;
  background-color: #fff;
  border: 1px solid #e2eee7;
  border-radius: 14px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  animation: planEditFadeUp 0.3s ease both;

  &:nth-of-type(2) {
    animation-delay: 0.05s;
  }

  &:nth-of-type(3) {
    animation-delay: 0.1s;
  }
}

.plan-edit-card-header {
  display: flex;
  align-items: center;
  margin-bottom: 14px;
}

/* 实际与预计数据并排成一组，卡片等高；窄屏仍回退为单列。 */
.plan-finance-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.plan-finance-row>.plan-edit-card {
  display: flex;
  flex-direction: column;
  margin-bottom: 0;
}

.plan-finance-row>.plan-edit-card>.el-row {
  flex: 1;
}

.plan-edit-card-heading {
  display: grid;
  gap: 2px;
  min-width: 0;

  small {
    font-size: 12px;
    line-height: 1.45;
    color: #8a9892;
  }
}

.plan-edit-card-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: 10px;
  font-size: 14px;
  color: #27ad60;
  background: #e7f8ee;
  border-radius: 8px;
}

.plan-edit-card-title {
  font-size: 14px;
  font-weight: 700;
  color: #2b3a36;
}

/* 预计/实际数据分区标题：沿用回报组合分析页的步骤徽标、标题说明和状态标签层级。 */
.plan-finance-head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 13px 14px;
  margin-bottom: 16px;
  background: #f2fbf6;
  border: 1px solid #d8eee1;
  border-radius: 12px;
}

.plan-finance-step {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;
  font-size: 11px;
  font-weight: 700;
  color: #1c9e55;
  background: #e8f8ef;
  border: 1px solid #d4efdf;
  border-radius: 9px;
}

.plan-finance-copy {
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 13px;
    color: #2b3a36;
  }

  small {
    font-size: 12px;
    line-height: 1.45;
    color: #8a9892;
  }
}

.plan-finance-tag {
  flex-shrink: 0;
  padding: 3px 9px;
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  border: 1px solid transparent;
  border-radius: 999px;

  &.is-optional {
    color: #2f7d58;
    background: #effaf4;
    border-color: #cbeed9;
  }

  &.is-required {
    color: #c45656;
    background: #fef0f0;
    border-color: #fbd9d9;
  }
}

.plan-finance-card.is-expected {
  .plan-finance-head {
    background: #fffaf4;
    border-color: #f4e3cd;
  }

  .plan-finance-step {
    color: #b9791c;
    background: #fdf3e6;
    border-color: #f4dfc2;
  }
}

.plan-money-field-input {
  width: 100%;
}

/* 实时摘要底部并排动作：重新计算（预计口径）在前，计算器（实际口径）在后。 */
.plan-preview-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px dashed #dcece4;
}

.plan-preview-action.el-button {
  width: 100%;
  margin-left: 0;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;

  &:hover,
  &:focus {
    transform: translateY(-1px);
    box-shadow: 0 6px 14px rgba(46, 148, 95, 0.12);
  }

  &:active {
    transform: translateY(0) scale(0.97);
  }
}

.plan-edit-card-count {
  margin-left: 10px;
  padding: 1px 8px;
  font-size: 12px;
  color: #7c8b84;
  background: #f0f4f2;
  border-radius: 999px;

  &.ok {
    color: #27ad60;
    background: #e7f8ee;
  }
}

.plan-summary-flag {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.plan-summary-flag-tip {
  flex: 1;
  min-width: 260px;
  font-size: 12px;
  line-height: 1.5;
  color: #7c8b84;
}

.plan-combination-selector {
  display: flex;
  align-items: center;
  gap: 12px;

  .el-input {
    flex: 1;
    min-width: 0;
  }

  .el-button {
    flex-shrink: 0;
  }
}

.plan-new-match-panel .plan-edit-tip {
  padding-left: 14px;
}

.plan-edit-tip {
  margin: 4px 0 8px;
  font-size: 12px;
  line-height: 1.5;
  color: #909399;
  position: relative;
  top: -12px;
  left: 68px;
}

.plan-combination-empty {
  padding: 12px;
  margin: 10px 0;
  font-size: 12px;
  color: #b88230;
  text-align: center;
  background: #fdf6ec;
  border: 1px dashed #f5e6c8;
  border-radius: 10px;
}

.plan-combination-load-error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  margin: 10px 0;
  font-size: 12px;
  color: #a66a18;
  background: #fdf6ec;
  border: 1px solid #f5dfbb;
  border-radius: 10px;

  .el-button {
    flex-shrink: 0;
    padding: 0;
    margin-left: auto;
  }
}

.plan-combination-list {
  display: grid;
  gap: 8px;
  margin-top: 10px;
}

.plan-combination-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  background: #f9fcfa;
  border: 1px solid #e8f2ed;
  border-radius: 10px;
  transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;

  &:hover {
    border-color: #2ecc71;
    box-shadow: 0 6px 14px rgba(46, 204, 113, 0.12);
    transform: translateY(-1px);
  }
}

/* 可点击组合行：明确交互反馈，避免用户误以为只是静态文本。 */
.plan-combination-item.is-clickable {
  cursor: pointer;
}

.plan-combination-title {
  flex: 1;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: #2b3a36;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.plan-combination-metrics {
  flex-shrink: 0;
  font-size: 11px;
  color: #7c8b84;

  &.is-error {
    color: #e6a23c;
  }
}

/* 已关联但后来被关闭的比赛只读标签 */
.plan-closed-match-list {
  padding-left: 106px;
}

/* ===== 当场新建比赛滑出面板 ===== */
.plan-new-match-panel {
  padding: 14px 14px 14px 0;
  margin-bottom: 12px;
  background: linear-gradient(135deg, #f8fafc 0%, #f2fbf6 100%);
  border: 1px solid #dcebe3;
  border-left: 4px solid #2ecc71;
  border-radius: 12px;

  /* 校验失败抖动提示 */
  &.shake {
    animation: planPanelShake 0.4s ease;
  }
}

.plan-new-match-panel-title {
  display: flex;
  align-items: center;
  margin-bottom: 14px;
  padding-left: 14px;
  font-size: 13px;
  font-weight: 600;
  color: #2b3a36;
}

.plan-new-match-panel-title i {
  margin-right: 6px;
  color: #2ecc71;
}

/* 对阵行：主队 VS 客队 */
.plan-new-match-vs-col {
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 4px;
}

.plan-new-match-vs {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  font-size: 13px;
  font-weight: 700;
  color: #27ad60;
  background: #e7f8ee;
  border: 1px solid #c8edd8;
  border-radius: 50%;
  box-shadow: 0 4px 10px rgba(46, 204, 113, 0.15);
  animation: planVsPulse 1.8s ease infinite;
}

.plan-new-match-actions {
  padding-left: 14px;
}

/* ===== 已加入的当场新建比赛小卡片 ===== */
.plan-new-match-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.plan-new-match-item {
  flex: 1 1 260px;
  max-width: 100%;
  padding: 10px 14px;
  background: #fff;
  border: 1px solid #e7f8ee;
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(46, 204, 113, 0.08);
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;

  &:hover {
    transform: translateY(-2px);
    border-color: #2ecc71;
    box-shadow: 0 8px 18px rgba(46, 204, 113, 0.14);
  }
}

.plan-new-match-item-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.plan-new-match-item-vs {
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  color: #2b3a36;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-new-match-item-time {
  flex-shrink: 0;
  margin-left: 10px;
  padding: 1px 8px;
  font-size: 12px;
  color: #27ad60;
  background: #e7f8ee;
  border-radius: 999px;
}

.plan-new-match-item-sub {
  margin-top: 4px;
  overflow: hidden;
  font-size: 12px;
  color: #7c8b84;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-new-match-item-ops {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

/* 小卡片进出动画 */
.match-card-pop-enter-active,
.match-card-pop-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.match-card-pop-enter,
.match-card-pop-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

/* 面板过渡兜底（高度与透明度动画由JS钩子驱动，此段仅在不支持JS钩子时兜底透明度） */
.slide-panel-enter-active,
.slide-panel-leave-active {
  transition: opacity 0.3s ease;
}

.slide-panel-enter,
.slide-panel-leave-to {
  opacity: 0;
}

/* ===== 右侧实时摘要预览栏 ===== */
.plan-preview-card {
  margin-bottom: 14px;
  padding: 14px 16px;
  background-color: #fff;
  border: 1px solid #e2eee7;
  border-radius: 14px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  animation: planEditFadeUp 0.3s ease 0.1s both;
}

.plan-preview-title {
  display: flex;
  align-items: center;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 700;
  color: #2b3a36;

  i {
    margin-right: 6px;
    color: #2ecc71;
  }
}

.plan-preview-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
}

.plan-preview-label {
  color: #7c8b84;
}

.plan-preview-value {
  font-weight: 600;
  color: #2b3a36;

  &.ok {
    color: #27ad60;
  }
}

/* 完整度提示行 */
.plan-preview-hint {
  display: flex;
  align-items: flex-start;
  padding: 8px 10px;
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.5;
  border-radius: 8px;

  i {
    margin-right: 6px;
    font-size: 14px;
  }

  &.ok {
    color: #27ad60;
    background: #f2fbf6;
    border: 1px solid #d5f0e2;
  }

  &.warn {
    color: #b88230;
    background: #fdf6ec;
    border: 1px solid #f5e6c8;
  }
}

.plan-preview-content {
  max-height: 160px;
  padding: 8px 10px;
  overflow: auto;
  font-size: 12px;
  line-height: 1.6;
  color: #44604f;
  word-break: break-all;
  white-space: pre-wrap;
  background: #fafcfb;
  border: 1px solid #e2eee7;
  border-radius: 8px;
}

.plan-preview-match {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 12px;
}

.plan-preview-match.is-clickable {
  gap: 8px;
  padding: 6px 8px;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: 8px;
  transition: transform 0.22s ease, background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;

  &:hover {
    background: #f2fbf6;
    border-color: #d5f0e2;
    box-shadow: 0 6px 14px rgba(46, 204, 113, 0.12);
    transform: translateX(2px);
  }
}

.plan-preview-match-vs {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: #44604f;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-preview-match-flag {
  flex-shrink: 0;
  margin-left: 8px;
  padding: 1px 8px;
  font-size: 11px;
  color: #7c8b84;
  background: #f0f4f2;
  border-radius: 999px;
}

.plan-preview-match-new .plan-preview-match-flag {
  color: #27ad60;
  background: #e7f8ee;
}

/* 编写场景进入动画 */
@keyframes planEditFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes planHeroIconFloat {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-3px);
  }
}

@keyframes planHeroIconHalo {

  0%,
  100% {
    opacity: 0.42;
    transform: scale(0.96);
  }

  50% {
    opacity: 0.08;
    transform: scale(1.08);
  }
}

@keyframes planHeroDotPulse {

  0%,
  100% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, 0.16), 0 0 12px rgba(46, 204, 113, 0.36);
    transform: scale(1);
  }

  50% {
    box-shadow: 0 0 0 9px rgba(46, 204, 113, 0.01), 0 0 17px 3px rgba(46, 204, 113, 0.26);
    transform: scale(1.2);
  }
}

/* 面板校验失败抖动 */
@keyframes planPanelShake {

  0%,
  100% {
    transform: translateX(0);
  }

  20% {
    transform: translateX(-6px);
  }

  40% {
    transform: translateX(6px);
  }

  60% {
    transform: translateX(-4px);
  }

  80% {
    transform: translateX(4px);
  }
}

/* 对阵徽标呼吸动效 */
@keyframes planVsPulse {

  0%,
  100% {
    box-shadow: 0 4px 10px rgba(46, 204, 113, 0.15);
  }

  50% {
    box-shadow: 0 4px 14px rgba(46, 204, 113, 0.4);
  }
}

/* 响应式：窄屏收起右侧预览栏 */
@media screen and (max-width: 1100px) {
  .plan-edit-preview {
    display: none;
  }
}

@media screen and (max-width: 767px) {
  .plan-finance-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .plan-combination-selector {
    align-items: stretch;
    flex-direction: column;

    .el-button {
      align-self: flex-start;
    }
  }

  .plan-edit-tip {
    padding-left: 0;
  }

  .plan-combination-load-error {
    align-items: flex-start;
    flex-wrap: wrap;

    .el-button {
      margin-left: 22px;
    }
  }
}

/* 编写场景底部按钮 */
.plan-edit-footer {
  margin-top: 4px;
  padding: 14px 20px;
  text-align: center;
  background-color: #fff;
  border: 1px solid #e2eee7;
  border-radius: 14px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  animation: planEditFadeUp 0.3s ease 0.15s both;
}

/* 手动补充回报组合：沿用方案页原始白卡、标题层级与紧凑列表，仅以浅绿强调方案专属属性。 */
.plan-manual-add-button {
  margin-left: auto;
  color: #c95b5b;
  background: #fff6f5;
  border-color: #f2cccc;

  &:hover,
  &:focus {
    color: #fff;
    background: #d96a6a;
    border-color: #d96a6a;
  }
}

.plan-manual-tip {
  top: 0;
  left: 0;
  margin: 0 0 10px;
}

.plan-manual-item {
  align-items: center;
}

.plan-manual-item .plan-combination-title {
  flex: 1 1 170px;
}

.plan-manual-kind {
  flex-shrink: 0;
  padding: 1px 7px;
  font-size: 11px;
  color: #2f7d58;
  background: #effaf4;
  border: 1px solid #cbeed9;
  border-radius: 999px;
}

.plan-manual-actual {
  flex-shrink: 0;
  font-size: 11px;
  color: #7c8b84;
}

.plan-manual-actions {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;

  ::v-deep .el-button {
    padding: 3px 5px;
    font-size: 11px;
  }

  .is-danger {
    color: #c45656;
  }
}

.plan-manual-list-enter-active,
.plan-manual-list-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.plan-manual-list-enter,
.plan-manual-list-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

@media screen and (max-width: 1100px) {
  .plan-manual-item {
    flex-wrap: wrap;
  }

  .plan-manual-actions {
    margin-left: auto;
  }
}

@media screen and (max-width: 767px) {
  .plan-manual-add-button {
    margin-left: 0;
  }

  .plan-manual-item .plan-combination-title {
    flex-basis: calc(100% - 78px);
  }

  .plan-manual-actual {
    width: 100%;
    margin-left: 0;
  }

  .plan-manual-actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>

<style lang="scss">
/* 比赛清单窄栏默认省略长标题，悬浮提示完整展示对阵与开赛时间。 */
.plan-preview-match-tooltip.el-tooltip__popper {
  max-width: 360px;
  line-height: 1.6;
  word-break: break-word;
}
</style>
