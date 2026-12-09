<template>
  <!-- 方案计划编写场景（创建/修改共用整页，进入场景时从父页面初始表单复制出可编辑副本） -->
  <div class="dortmund-secondary-page plan-edit-scene" :class="{ 'is-embedded': embedded, 'is-draft-mode': draftMode }">
    <!-- 头部横幅：渐变图标 + 标题 + 副标题 -->
    <div class="plan-edit-hero" v-if="!embedded && !draftMode">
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
      <div class="plan-edit-hero-actions">
        <el-button type="text" class="dortmund-theme-text dortmund-back-button plan-edit-hero-back" icon="el-icon-back"
          @click="handleBackToList">返回总览
        </el-button>
      </div>
    </div>

    <div class="plan-edit-body">
      <!-- 左侧：表单主区 -->
      <div class="plan-edit-main">
        <el-form ref="editForm" :model="editForm" :rules="editRules" label-position="left" label-width="auto"
          class="plan-edit-form" v-loading="editLoading">
          <!-- 分区一：方案内容 -->
          <div class="plan-edit-card plan-content-card">
            <div class="plan-edit-card-header">
              <span class="plan-edit-card-chip">
                <i class="el-icon-edit-outline"></i>
              </span>
              <div class="plan-edit-card-heading">
                <span class="plan-edit-card-title">方案内容</span>
                <small>正文与其他说明集中填写，回报组合和数值口径在下方分区登记</small>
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
                    clearable show-word-limit placeholder="请输入其他说明" />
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

          <!-- 分区二：关联回报组合 -->
          <div class="plan-edit-card plan-linked-card" v-loading="detailLoading">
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
                <el-tooltip :disabled="!selectedCombinationCount" :content="selectedCombinationTooltip" placement="top"
                  popper-class="dortmund-theme-popper">
                  <el-input :value="selectedCombinationSummary" class="dortmund-clickable-input" readonly clearable
                    placeholder="可选择 0 至多条已采用的回报组合" prefix-icon="el-icon-trophy"
                    @click.native="handleCombinationInputClick" @clear="handleCombinationClear" />
                </el-tooltip>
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
              <div class="plan-combination-item" v-for="combination in selectedCombinationPreviewList"
                :key="combination.combinationId">
                <span class="plan-combination-title">{{ combination.combinationTitle || combination.combinationCode ||
                  '未命名组合' }}</span>
                <dortmund-verification-status-tag :status="combination.verificationStatus" />
                <span class="plan-combination-metrics is-error" v-if="combination._detailLoadFailed">
                  明细加载失败
                </span>
                <span class="plan-combination-metrics" v-else>
                  回报 {{ formatMoneyDisplay(combination.estimatedReturn) }} · {{ combination.matchCount ||
                    countRowMatches(combination) }}场
                </span>
                <div class="plan-combination-actions">
                  <el-tooltip content="查看回报组合详情" placement="top" popper-class="dortmund-theme-popper">
                    <dortmund-action-button label="查看回报组合详情" action="detail"
                      @click="openCombinationDetail(combination)" />
                  </el-tooltip>
                  <el-tooltip content="取消关联该回报组合" placement="top" popper-class="dortmund-theme-popper">
                    <dortmund-action-button label="取消关联该回报组合" action="delete"
                      @click="removeCombinationSelection(combination)" />
                  </el-tooltip>
                </div>
              </div>
            </div>
          </div>

          <!-- 分区三：方案内手动补充回报组合，仅随当前方案保存，不进入通用回报组合工作台 -->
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
                <span class="plan-combination-metrics">{{ countRowMatches(combination) }}场 ·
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
          <!-- 分区四：实际与预计口径并排展示，汇总上方组合后再登记结算事实和预估口径。 -->
          <div class="plan-finance-row" v-loading="detailLoading" element-loading-text="正在按最新组合汇总方案数据">
            <!-- 实际数据：汇总关联组合与手动补充组合已登记的实际本金、实际回报，再派生实际倍率。 -->
            <div class="plan-edit-card plan-finance-card">
              <div class="plan-finance-head">
                <span class="plan-finance-step">01</span>
                <div class="plan-finance-copy">
                  <strong>实际数据</strong>
                  <small>汇总关联组合与手动补充组合已登记的实际本金、实际回报，再以实际回报 ÷ 实际本金派生实际倍率</small>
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
                      :disabled="detailLoading" placeholder="请输入实际投入本金" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planActualOdds" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案实际倍率" />
                    </template>
                    <el-input :value="editForm.planActualOdds" @input="handlePlanActualInput('planActualOdds', $event)"
                      :disabled="detailLoading" placeholder="赛事结算后登记实际倍率" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planActualReturn" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案实际回报" />
                    </template>
                    <el-input :value="editForm.planActualReturn"
                      @input="handlePlanActualInput('planActualReturn', $event)" :disabled="detailLoading"
                      placeholder="赛事结算后登记实际回报" />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>

            <!-- 预计数据：关联组合取预计口径，手动补充组合取实际口径，最后派生预计倍率。 -->
            <div class="plan-edit-card plan-finance-card is-expected">
              <div class="plan-finance-head">
                <span class="plan-finance-step">02</span>
                <div class="plan-finance-copy">
                  <strong>预计数据</strong>
                  <small>汇总关联组合的预计本金、预计回报，加上手动补充组合的实际本金、实际回报，再派生预计倍率</small>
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
                      :disabled="detailLoading" clearable placeholder="关联组合后自动带出，可手动修正" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planExpectedOdds" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案预计倍率" />
                    </template>
                    <el-input :value="editForm.planExpectedOdds"
                      @input="handlePlanExpectedInput('planExpectedOdds', $event)" :disabled="detailLoading" clearable
                      placeholder="关联组合后自动带出，可手动修正" />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item prop="planExpectedReturn" label-width="auto">
                    <template slot="label">
                      <dortmund-form-label label="方案预计回报" />
                    </template>
                    <el-input :value="editForm.planExpectedReturn"
                      @input="handlePlanExpectedInput('planExpectedReturn', $event)" :disabled="detailLoading" clearable
                      placeholder="关联组合后自动带出，可手动修正" />
                  </el-form-item>
                </el-col>
              </el-row>
            </div>
          </div>

          <div class="plan-finance-formula-note">
            <span class="plan-finance-formula-icon"><i class="el-icon-guide"></i></span>
            <div class="plan-finance-formula-copy">
              <strong>自动汇总口径</strong>
              <span>实际数据：关联组合与手动补充组合的实际本金合计、实际回报合计，实际倍率 = 实际回报 ÷ 实际本金。</span>
              <span>预计数据：关联组合的预计本金与预计回报，加手动补充组合的实际本金与实际回报，预计倍率 = 预计回报 ÷ 预计本金。</span>
              <span>两组默认自动计算，也可手工修正；关联组合或手动补充组合新增、删除、修改以及点击“重新计算”后，都会恢复自动汇总。</span>
            </div>
            <el-button v-if="!draftMode" type="warning" plain size="mini" class="plan-finance-formula-action"
              icon="el-icon-refresh" :loading="detailLoading" :disabled="!totalCombinationCount"
              title="解除六项手工编辑锁，按全部关联组合重新汇总" @click="handleRecalculate">重新计算</el-button>
          </div>

        </el-form>

        <div class="plan-edit-footer">
          <el-button v-if="draftMode" type="success" plain icon="el-icon-s-order" class="plan-calculator-trigger"
            @click="calculatorVisible = true">计算器</el-button>
          <el-button type="success" class="dortmund-theme-confirm" :loading="submitting" @click="submitEditForm">
            {{ draftMode ? "加入新建列表" : "保存" }}
          </el-button>
          <el-button class="dortmund-theme-cancel dortmund-back-button" @click="handleBackToList">
            {{ embedded ? "取消" : "返回总览" }}
          </el-button>
        </div>
      </div>

      <!-- 右侧：实时摘要预览栏（窄屏移到全部表单之前，纯展示） -->
      <div class="plan-edit-preview" v-if="!draftMode">
        <div class="plan-preview-card plan-preview-main">
          <div class="plan-preview-title">
            <i class="el-icon-data-board"></i>
            <span>实时摘要</span>
          </div>
          <div class="plan-preview-metrics">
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
              <span class="plan-preview-value">{{ hasValue(editForm.planExpectedOdds) ? editForm.planExpectedOdds :
                "未填写"
                }}</span>
            </div>
            <div class="plan-preview-row">
              <span class="plan-preview-label">当前预计回报</span>
              <span class="plan-preview-value">{{ hasValue(editForm.planExpectedReturn) ? editForm.planExpectedReturn :
                (autoPreview.expectedReturn || "使用自动值") }}</span>
            </div>
            <div class="plan-preview-row">
              <span class="plan-preview-label">实际本金</span>
              <span class="plan-preview-value">{{ hasValue(editForm.planActualPrincipal) ? editForm.planActualPrincipal
                :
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
          </div>
          <div class="plan-preview-hint" :class="{ ok: totalCombinationCount > 0 }">
            <i :class="totalCombinationCount > 0 ? 'el-icon-success' : 'el-icon-info'"></i>
            <span v-if="totalCombinationCount > 0">已按关联组合与手动补充明细派生 {{ derivedMatchCount }} 场去重比赛</span>
            <span v-else>尚未关联回报组合，可直接保存，后续在编辑中补充</span>
          </div>
          <div class="plan-preview-actions">
            <el-button type="warning" plain size="small" class="plan-preview-action plan-edit-reset-button"
              :icon="editMode === 'add' ? 'el-icon-refresh-left' : 'el-icon-refresh'" @click="handleSceneReset">{{
                editMode
                  === "add" ? "重新编写" : "初始化修改" }}</el-button>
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
        <div class="plan-preview-card" v-if="!draftMode && derivedMatches.length > 0">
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
      :selected-items="combinationDetails" disable-plan-linked :exclude-plan-id="editForm.planId"
      @confirm="handleCombinationSelectorConfirm" />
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
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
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

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function cloneManualCombination(combination) {
  const source = combination || {};
  return {
    ...source,
    _localKey: source._localKey || (source.combinationId ? `manual-${source.combinationId}` : `manual-new-${Date.now()}-${Math.random()}`),
    images: Array.isArray(source.images) ? source.images.map((image) => ({ ...image })) : [],
    matches: toArray(source.matches).map((item) => ({ ...item })),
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

// 实际口径只汇总已登记的本金与回报，不再根据组合倍率补造缺失值；倍率统一由方案总额反推。
function addRecordedActualTotals(totals, combination) {
  const principal = toFiniteNumber(combination && combination.actualPrincipal);
  const actualReturn = toFiniteNumber(combination && combination.actualReturn);
  if (principal !== null) {
    totals.principal += principal;
    totals.hasPrincipal = true;
  }
  if (actualReturn !== null) {
    totals.actualReturn += actualReturn;
    totals.hasReturn = true;
  }
}

function formatPlanFinanceAmount(value) {
  return Number(value).toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits);
}

function formatPlanFinanceOdds(value) {
  return Number(value).toFixed(DORTMUND_NUMERIC.calculatedRateFractionDigits);
}

export default {
  name: "PlanEditScene",
  components: {
    Calculator,
    DortmundCombinationSelectorModal,
    DortmundActionButton,
    DortmundFormLabel,
    DortmundReturnCombinationDetailDrawer,
    DortmundMatchDetailDrawer,
    DortmundManualCombinationDrawer,
    DortmundVerificationStatusTag,
  },
  props: {
    // 上级记录内当场新建模式：复用方案编辑场景，仅收集标准方案字段与已有比赛。
    draftMode: {
      type: Boolean,
      default: false,
    },
    // 嵌入抽屉等宿主容器时隐藏页级横幅，保留同一套表单、校验、汇总与保存逻辑。
    embedded: {
      type: Boolean,
      default: false,
    },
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
      // 修改页首次载入以服务端已保存的六项确认值为准，不能在明细异步回填时覆盖用户上次保存的修正值。
      planFieldsManuallyEdited: false,
      // 记录最近一次父级异步回填的初始表单，避免深度监听重复重建用户正在编辑的副本。
      lastInitialForm: null,
    };
  },
  computed: {
    limits() {
      return DORTMUND_LIMITS;
    },
    numeric() {
      return DORTMUND_NUMERIC;
    },
    // 已选回报组合数量
    selectedCombinationCount() {
      return toArray(this.editForm.combinationIds).length;
    },
    // 关联组合区概览只做前端展示，金额仍由既有六项指标逻辑负责汇总与提交。
    selectedDistinctMatchCount() {
      const matchIds = new Set();
      this.selectedCombinationPreviewList.forEach((combination) => {
        toArray(combination.matches).forEach((match) => {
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
      return toArray(this.editForm.manualCombinations);
    },
    // 手动补充区概览只做前端汇总展示，数值仍由现有六项指标逻辑计算与提交。
    manualDistinctMatchCount() {
      const matchIds = new Set();
      this.manualCombinations.forEach((combination) => {
        toArray(combination.matches).forEach((match) => {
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
    // 输入框只保留简短摘要，悬浮提示完整列出全部已选组合，避免多选时信息不可见。
    selectedCombinationTooltip() {
      if (!this.selectedCombinationCount) {
        return "";
      }
      const titles = this.combinationDetails.map((combination) => (
        combination.combinationTitle || combination.combinationCode || `组合 #${combination.combinationId}`
      ));
      return `已选择 ${this.selectedCombinationCount} 条：${titles.join("；")}`;
    },
    // 已选组合的只读预览（优先使用已加载明细，退回选项摘要）
    selectedCombinationPreviewList() {
      const selectedIds = new Set(toArray(this.editForm.combinationIds));
      return this.combinationDetails.filter((item) => selectedIds.has(item.combinationId));
    },
    // 组合明细派生并去重后的比赛清单
    derivedMatches() {
      const matchMap = new Map();
      this.combinationDetails.forEach((combination) => {
        toArray(combination.matches).forEach((match) => {
          if (match.matchId != null && !matchMap.has(match.matchId)) {
            matchMap.set(match.matchId, match);
          }
        });
      });
      this.manualCombinations.forEach((combination) => {
        toArray(combination.matches).forEach((match) => {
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
    // 实际数据汇总全部组合已登记的实际本金与实际回报；预计数据汇总关联组合的预计口径与手动补充组合的实际口径。
    autoPreview() {
      let expectedPrincipalTotal = 0;
      let expectedReturnTotal = 0;
      let actualPrincipalTotal = 0;
      let actualReturnTotal = 0;
      let hasExpectedPrincipal = false;
      let hasExpectedReturn = false;
      const actualTotals = { principal: 0, actualReturn: 0, hasPrincipal: false, hasReturn: false };
      const addExpected = (principal, returnValue) => {
        const principalValue = toFiniteNumber(principal);
        const returnAmount = toFiniteNumber(returnValue);
        if (principalValue !== null) {
          expectedPrincipalTotal += principalValue;
          hasExpectedPrincipal = true;
        }
        if (returnAmount !== null) {
          expectedReturnTotal += returnAmount;
          hasExpectedReturn = true;
        }
      };
      this.combinationDetails.forEach((combination) => {
        addExpected(combination.generationInputAmount, combination.estimatedReturn);
        addRecordedActualTotals(actualTotals, combination);
      });
      this.manualCombinations.forEach((combination) => {
        // 手动补充组合未接入统一生成批次，预计口径以该组合已登记的实际本金与实际回报计入。
        addExpected(combination.actualPrincipal, combination.actualReturn);
        addRecordedActualTotals(actualTotals, combination);
      });
      actualPrincipalTotal = actualTotals.principal;
      actualReturnTotal = actualTotals.actualReturn;
      const expectedReturn = hasExpectedReturn
        ? expectedReturnTotal.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits) : null;
      const expectedPrincipal = hasExpectedPrincipal
        ? expectedPrincipalTotal.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits) : null;
      const expectedOdds = hasExpectedPrincipal && hasExpectedReturn && expectedPrincipalTotal > 0
        ? (expectedReturnTotal / expectedPrincipalTotal).toFixed(DORTMUND_NUMERIC.calculatedRateFractionDigits) : null;
      // 实际三项属于结算事实，即使当前没有组合或金额为 0 也要展示明确数值；
      // 先汇总实际本金与实际回报，再由两者反推实际倍率。
      const actualPrincipal = actualPrincipalTotal.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits);
      const actualReturn = actualReturnTotal.toFixed(DORTMUND_NUMERIC.maxPlanAmountFractionDigits);
      const actualOdds = actualPrincipalTotal > 0
        ? (actualReturnTotal / actualPrincipalTotal).toFixed(DORTMUND_NUMERIC.calculatedRateFractionDigits)
        : "0.00";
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
    // 独立修改标签页会先挂载编辑场景、后异步回填父级初始表单；同步重建可编辑副本，确保详情回显。
    initialForm: {
      handler(next) {
        if (!next || next === this.lastInitialForm) {
          return;
        }
        const nextPlanId = next.planId || null;
        const currentPlanId = this.editForm.planId || null;
        if (this.editMode === "add" && !nextPlanId && !currentPlanId) {
          return;
        }
        this.lastInitialForm = next;
        this.editForm = this.buildEditForm(next);
        // 修改页已有方案编号时锁定回显值；只有关联变更或主动重新计算才恢复自动汇总。
        this.planFieldsManuallyEdited = this.editMode === "update" && !!this.editForm.planId;
        this.combinationDetailErrorIds = [];
        this.combinationDetails = [];
        this.combinationLoadSerial += 1;
        if (this.editForm.combinationIds.length) {
          this.handleCombinationChange(this.editForm.combinationIds, true);
        }
        if (!this.planFieldsManuallyEdited) {
          this.$nextTick(() => this.syncFinanceFieldsFromAutoPreview({ force: true }));
        }
      },
      deep: true,
    },
  },
  created() {
    // 修改场景先保留服务端回显值；新增场景仍由自动汇总初始化实际三项为 0.00。
    this.planFieldsManuallyEdited = this.editMode === "update" && !!this.editForm.planId;
    if (this.editForm.combinationIds.length) {
      this.handleCombinationChange(this.editForm.combinationIds);
    }
    if (!this.planFieldsManuallyEdited) {
      this.$nextTick(() => {
        this.syncFinanceFieldsFromAutoPreview();
      });
    }
  },
  methods: {
    // 从父页面传入的初始表单复制出本场景可编辑副本
    buildEditForm(initialForm) {
      const initial = initialForm || this.initialForm || {};
      const combinationIds = [...toArray(initial.combinationIds)];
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
        manualCombinations: toArray(initial.manualCombinations).map(cloneManualCombination),
        summaryUpdateFlag: initial.summaryUpdateFlag || "Y",
        summaryContent: initial.summaryContent || null,
      };
    },
    /**
     * 关联回报组合发生新增、编辑或删除后，关联数据的最新汇总优先于历史手工值。
     * 主动清除手工编辑锁，并在当前渲染完成后按自动汇总覆盖六项。
     */
    refreshFinanceAfterAssociationChange() {
      this.planFieldsManuallyEdited = false;
      this.$nextTick(() => this.syncFinanceFieldsFromAutoPreview({ force: true }));
    },
    /**
     * 组合多选变化：拉取最新明细并生成前端预览。
     * associatedCombinationChanged 表示用户主动新增、替换或移除普通关联组合，需优先覆盖历史手工值。
     */
    handleCombinationChange(combinationIds, forceRefresh = false, associatedCombinationChanged = false) {
      const selectedIds = [...new Set(toArray(combinationIds).filter((id) => id !== null && id !== undefined))];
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
      const previousIds = new Set(toArray(this.editForm.combinationIds));
      const associatedCombinationChanged = nextCombinationIds.length !== previousIds.size
        || nextCombinationIds.some((combinationId) => !previousIds.has(combinationId));
      this.editForm.combinationIds = nextCombinationIds;
      const detailMap = new Map(this.combinationDetails.map((item) => [item.combinationId, item]));
      selectedRows.forEach((item) => {
        detailMap.set(item.combinationId, { ...(detailMap.get(item.combinationId) || {}), ...item });
      });
      this.combinationDetails = toArray(this.editForm.combinationIds).map((id) => (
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
        this.handleCombinationChange([...toArray(this.editForm.combinationIds)]);
      }
    },
    // 显式重新计算：主动解除六项手工编辑锁，重新拉取关联组合后再按自动汇总覆盖六项。
    handleRecalculate() {
      if (!this.totalCombinationCount || this.detailLoading) {
        return;
      }
      this.planFieldsManuallyEdited = false;
      this.handleCombinationChange([...toArray(this.editForm.combinationIds)], true).then(() => {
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
    // 新增场景恢复空白表单；修改场景交由父级重新拉取已保存详情并整体重挂载，避免旧明细与校验残留。
    handleSceneReset() {
      const isAdd = this.editMode === "add";
      const message = isAdd
        ? "确认重新编写？当前填写的方案内容、关联组合和手动补充组合都会清空，恢复到全新方案。"
        : "确认初始化修改？当前未保存的修改会丢弃，并重新加载该方案已保存的数据。";
      this.$modal.confirm(message).then(() => {
        if (isAdd) {
          this.resetToNewPlan();
          return;
        }
        this.$emit("reload");
      }).catch(() => {
      });
    },
    // 新方案重置必须同时清理组合明细、手动补充、抽屉状态与自动汇总锁，不能只替换表单对象。
    resetToNewPlan() {
      this.combinationLoadSerial += 1;
      this.editForm = this.buildEditForm({});
      this.combinationDetails = [];
      this.combinationDetailErrorIds = [];
      this.detailLoading = false;
      this.planFieldsManuallyEdited = false;
      this.lastInitialForm = null;
      this.combinationSelectorVisible = false;
      this.combinationDetailVisible = false;
      this.selectedCombinationId = null;
      this.selectedCombination = null;
      this.manualCombinationVisible = false;
      this.activeManualCombination = {};
      this.matchDetailVisible = false;
      this.selectedMatchId = null;
      this.selectedMatch = null;
      this.calculatorVisible = false;
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate();
        this.syncFinanceFieldsFromAutoPreview({ force: true });
        if (this.$refs.editForm && this.$refs.editForm.$el) {
          this.$refs.editForm.$el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      this.$modal.msgSuccess("已恢复为全新方案，可重新编写");
    },
    // 清除按钮的点击也会冒泡到输入框，排除清除图标后再打开选择侧弹窗。
    handleCombinationInputClick(event) {
      if (event && event.target && event.target.closest && event.target.closest(".el-input__clear")) {
        return;
      }
      this.combinationSelectorVisible = true;
    },
    // 关联组合属于选填项：一键清空全部选择，并同步撤销待加载请求和重置自动汇总。
    handleCombinationClear() {
      if (this.detailLoading) {
        this.combinationLoadSerial += 1;
      }
      this.editForm.combinationIds = [];
      this.combinationDetails = [];
      this.combinationDetailErrorIds = [];
      this.handleCombinationChange([], false, true);
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate("combinationIds");
      });
    },
    // 实际口径任一输入均视为手工编辑：先暂停六项自动汇总，再优先按本金与回报联动实际倍率。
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
     * 2. 自动汇总始终先确认本金与回报，再以“回报 ÷ 本金”派生倍率。
     * 3. 手工修改本金或回报时，优先用两者联动倍率；修改倍率时按“本金 × 倍率”重算回报。
     *    缺少本金时，才由“回报 ÷ 倍率”补齐本金，保证三项口径仍可继续修正。
     */
    handlePlanFinanceInput(groupKey, field, value) {
      this.$set(this.editForm, field, value);
      this.planFieldsManuallyEdited = true;
      const group = PLAN_FINANCE_GROUPS[groupKey];
      if (!group || !hasDisplayValue(value)) {
        this.clearPlanFinanceValidation(group);
        return;
      }
      const principal = toFiniteNumber(this.editForm[group.principal]);
      const odds = toFiniteNumber(this.editForm[group.odds]);
      const returnValue = toFiniteNumber(this.editForm[group.return]);
      if (field === group.return || field === group.principal) {
        if (principal !== null && principal > 0 && returnValue !== null) {
          this.$set(this.editForm, group.odds, formatPlanFinanceOdds(returnValue / principal));
        } else if (field === group.return && odds !== null && odds > 0 && returnValue !== null) {
          this.$set(this.editForm, group.principal, formatPlanFinanceAmount(returnValue / odds));
        } else if (field === group.principal && principal !== null && odds !== null) {
          this.$set(this.editForm, group.return, formatPlanFinanceAmount(principal * odds));
        }
      } else if (principal !== null && odds !== null && principal >= 0) {
        this.$set(this.editForm, group.return, formatPlanFinanceAmount(principal * odds));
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
    /**
     * 关联组合或手动补充组合数据变化时的六项自动重算：
     * 修改页首次载入保留服务端已保存值；关联变更后按最新数据自动覆盖；用户手工编辑后暂停覆盖，
     * 直到关联组合发生新增、编辑或删除，或用户主动点击“重新计算”才恢复自动汇总。
     */
    syncFinanceFieldsFromAutoPreview(options = {}) {
      if (this.detailLoading) {
        return;
      }
      if (!options.force && this.combinationDetailErrorIds.length) {
        return;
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
    countRowMatches(row) {
      return toArray(row && row.matches).length;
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
    // 单条取消关联：立即移除当前选择并恢复自动汇总，保留其余已选组合。
    removeCombinationSelection(combination) {
      const combinationId = combination && combination.combinationId;
      if (combinationId === null || combinationId === undefined) {
        return;
      }
      const currentIds = toArray(this.editForm.combinationIds);
      const nextIds = currentIds.filter((id) => String(id) !== String(combinationId));
      if (nextIds.length === currentIds.length) {
        return;
      }
      this.editForm.combinationIds = nextIds;
      this.handleCombinationChange(nextIds, false, true);
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate("combinationIds");
      });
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
        images: toArray(combination.images)
          .filter((image) => image && image.imageState === "T" && image.imageId)
          .map((image) => ({ imageId: image.imageId })),
        matches: toArray(combination.matches).map((item) => ({
          itemId: item.itemId || null,
          matchId: item.matchId,
          oddsId: item.oddsId,
          selectionType: item.selectionType,
        })),
      }));
    },
    /** 提交按钮：校验通过后构建请求体交由父页面提交，失败时保留已填文字和组合选择 */
    submitEditForm() {
      if (this.draftMode && !this.totalCombinationCount) {
        this.$modal.msgWarning("请至少关联一组回报组合或手动补充组合");
        return;
      }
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
          combinationIds: toArray(this.editForm.combinationIds),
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
/* 嵌入当场新建抽屉时，由抽屉头部承载标题，编辑器只保留业务分区和操作区。 */
.plan-edit-scene.is-embedded {
  padding: 0;
  background: transparent;

  .plan-edit-footer {
    margin-bottom: 0;
  }
}

/* 上级记录内当场新建：继承方案页同一套卡片、汇总与输入联动，不重复页级装饰。 */
.plan-edit-scene.is-draft-mode {
  .plan-edit-footer {
    justify-content: flex-end;
    padding-top: 16px;
  }
}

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
  display: flex;
  flex-direction: column;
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

/* 编排顺序固定为正文、关联组合、手动补充组合、实际/预计数据，手动补充视图不改变原分区语义。 */
.plan-edit-form>.plan-content-card {
  order: 1;
}

.plan-edit-form>.plan-linked-card {
  order: 2;
}

.plan-edit-form>.plan-manual-card {
  order: 3;
}

.plan-edit-form>.plan-finance-row {
  order: 4;
}

.plan-edit-form>.plan-finance-formula-note {
  order: 5;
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

/* 实际与预计数据优先并排；可用宽度不足两张卡片时自动纵向堆叠，六项输入保持完整可用。 */
.plan-finance-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(420px, 1fr));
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

/* 自动汇总口径说明：与两张金额卡片保持同一视觉层级，避免计算规则只存在于提示文案中。 */
.plan-finance-formula-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  margin: -2px 0 16px;
  color: #567065;
  background: linear-gradient(135deg, #f8fcfa 0%, #f3faf6 58%, #f7fbfd 100%);
  border: 1px solid #dceae2;
  border-radius: 12px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .9);
}

.plan-finance-formula-action {
  flex: 0 0 auto;
  align-self: center;
  margin-left: auto !important;
}

.plan-edit-hero-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
}

.plan-edit-reset-button.el-button {
  margin: 0;
  border-radius: 10px;
  transition: color .2s ease, background-color .2s ease, border-color .2s ease,
    box-shadow .24s ease, transform .2s ease;

  &:hover,
  &:focus {
    color: #fff;
    background: #e6a23c;
    border-color: #e6a23c;
    box-shadow: 0 7px 16px rgba(230, 162, 60, .22);
    transform: translateY(-1px);
  }
}

.plan-finance-formula-icon {
  display: grid;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  font-size: 13px;
  color: #2b9060;
  background: #e8f7ee;
  border: 1px solid #d0ecdc;
  border-radius: 8px;
  place-items: center;
}

.plan-finance-formula-copy {
  display: grid;
  gap: 3px;
  min-width: 0;
  font-size: 12px;
  line-height: 1.55;

  strong {
    margin-bottom: 1px;
    font-size: 12px;
    color: #315746;
  }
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

/* 实时摘要底部并排动作：重新编写/初始化修改在左，计算器在右。 */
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
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: #2b3a36;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.plan-combination-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
  align-items: center;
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

.plan-preview-metrics {
  display: grid;
  gap: 0;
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

/* 响应式：窄屏把实时摘要移到全部表单之前，避免关键信息被直接隐藏。 */
@media screen and (max-width: 1100px) {
  .plan-edit-body {
    flex-direction: column;
  }

  .plan-edit-main {
    width: 100%;
  }

  .plan-edit-preview {
    order: -1;
    width: 100%;
    margin: 0 0 16px;
  }

  /* 实时摘要移到表单顶部后横向空间充足，改为三列指标卡，避免单行两端拉出过大空白。 */
  .plan-preview-metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 10px;
  }

  .plan-preview-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    padding: 9px 10px;
    margin-bottom: 0;
    background: #f8fcfa;
    border: 1px solid #e6f1eb;
    border-radius: 9px;
    transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease;

    &:hover {
      background: #fff;
      border-color: #cfe9da;
      transform: translateY(-1px);
    }
  }

  .plan-preview-value {
    width: 100%;
    text-align: left;
    overflow-wrap: anywhere;
  }
}

@media screen and (max-width: 767px) {
  .plan-finance-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .plan-preview-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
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
