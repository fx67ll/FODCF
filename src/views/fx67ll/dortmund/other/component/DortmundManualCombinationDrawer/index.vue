<template>
  <!-- 方案内手动补充回报组合：新增、编辑与只读查看共用同一侧弹窗。 -->
  <dortmund-detail-drawer :visible.sync="drawerVisible" :title="drawerTitle" :subtitle="drawerSubtitle"
    icon="el-icon-magic-stick" tone="green" size="1160px" feature="plan" :level="2" :shifted="matchSelectorVisible">
    <div class="manual-workspace">
      <aside class="manual-rail" aria-label="手动补充回报组合录入轨迹">
        <span class="manual-rail-orbit" aria-hidden="true"></span>
        <div class="manual-rail-head">
          <span class="manual-rail-kicker"><i class="el-icon-connection"></i>LIGHTWEIGHT ANNEX</span>
          <h3>{{ editable ? '逐段完成组合录入' : '组合信息快照' }}</h3>
          <p>身份、关联比赛、预计、实际与凭证逐段维护；左侧状态随当前输入即时更新。</p>
        </div>
        <div class="manual-completion">
          <div class="manual-progress-dial" :style="{ '--manual-progress': `${requiredProgress * 3.6}deg` }" role="img"
            :aria-label="`必填完成度 ${requiredProgress}%`">
            <span>{{ requiredProgress }}<small>%</small></span>
          </div>
          <div class="manual-completion-copy">
            <strong>必填完成度</strong>
            <small>{{ requiredProgress === 100 ? '三项必填节点均已就绪' : '完成身份、关联比赛与预计口径后即可保存' }}</small>
          </div>
        </div>
        <div class="manual-step-caption">
          <span>录入路径</span>
          <small>{{ readyStageCount }} / {{ stageNav.length }} 节点就绪</small>
        </div>
        <nav class="manual-step-nav" aria-label="快速定位填写分区">
          <button v-for="stage in stageNav" :key="stage.key" type="button" class="manual-step-link"
            :class="{ 'is-active': activeStep === stage.key, 'is-ready': stage.ready, 'is-optional': stage.optional }"
            :aria-current="activeStep === stage.key ? 'step' : null" @click="scrollToStep(stage.key)">
            <span class="manual-step-dot">
              <i v-if="stage.ready" class="el-icon-check"></i>
              <template v-else>{{ stage.index }}</template>
            </span>
            <span class="manual-step-copy">
              <strong>{{ stage.label }}</strong>
              <small>{{ stage.hint }}</small>
            </span>
            <i class="el-icon-arrow-right manual-step-arrow"></i>
          </button>
        </nav>
        <div class="manual-live-panel">
          <div class="manual-live-head">
            <span><i class="manual-live-dot"></i>即时结果</span>
            <small>自动更新</small>
          </div>
          <div class="manual-live-row">
            <span>组合倍率</span><strong>{{ formattedCombinedOdds || '—' }}</strong>
          </div>
          <div class="manual-live-row">
            <span>推算本金</span><strong>{{ formattedExpectedPrincipal || '—' }}</strong>
          </div>
          <div class="manual-live-row">
            <span>实际回报</span><strong>{{ displayFieldValue(form.actualReturn) }}</strong>
          </div>
        </div>
        <p class="manual-rail-note"><i class="el-icon-lock"></i>仅当前方案可见，保存方案后生效</p>
      </aside>

      <div class="manual-workbench">
        <div ref="structureStep" class="manual-stage-anchor" aria-hidden="true"></div>
        <dortmund-detail-card class="manual-stage-card is-structure" title="组合身份" icon="el-icon-collection-tag"
          tone="green" :subtitle="editable ? '先填写组合名称，再继续关联比赛、金额口径与组合凭证' : '查看组合名称、关联比赛、金额口径与凭证概况'">
          <template slot="extra">
            <span class="manual-status-tip" :class="{ 'is-ready': identityReady }">
              <i :class="identityReady ? 'el-icon-success' : 'el-icon-edit-outline'"></i>
              {{ identityReady ? '身份就绪' : '待命名' }}
            </span>
          </template>
          <div v-if="editable" class="manual-title-field" :class="{ 'is-filled': titleReady }">
            <div class="manual-field-label">
              <span class="manual-field-label-copy">
                <span class="manual-title-label">
                  组合名称
                  <el-tooltip content="组合名称为保存必填项，用于方案内识别该条轻量组合" placement="top" :open-delay="220">
                    <b class="manual-status-tip is-required">必填</b>
                  </el-tooltip>
                </span>
                <small>用于在方案内快速识别这条轻量组合</small>
              </span>
              <b class="manual-status-tip" :class="{ 'is-ready': titleReady }">
                <i :class="titleReady ? 'el-icon-check' : 'el-icon-edit-outline'"></i>
                {{ titleReady ? '已命名' : '等待命名' }}
              </b>
            </div>
            <el-input v-model="form.combinationTitle" class="manual-title-input" :maxlength="limits.combinationTitle"
              show-word-limit placeholder="例如：多特蒙德大十字黄黑信仰回报组合" />
          </div>
          <div v-else class="manual-view-title">
            <span>组合名称</span>
            <strong>{{ form.combinationTitle || '未命名手动补充回报组合' }}</strong>
          </div>

          <div class="manual-overview-grid">
            <article class="manual-overview-card is-primary">
              <header>
                <span class="manual-overview-icon"><i class="el-icon-s-operation"></i></span>
                <span>组合倍率</span>
                <el-tooltip content="由各场所选有效倍率快照自动连乘，不支持手工改写" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-auto">自动</b>
                </el-tooltip>
              </header>
              <div class="manual-overview-value">
                <strong>{{ formattedCombinedOdds || '—' }}</strong>
                <em v-if="formattedCombinedOdds">倍</em>
              </div>
              <small>数据来源：各场所选有效倍率快照连乘</small>
            </article>
            <article class="manual-overview-card is-matches">
              <header>
                <span class="manual-overview-icon"><i class="el-icon-football"></i></span>
                <span>比赛数量</span>
                <el-tooltip content="按当前已选比赛实时汇总，同一组合内每场只允许一条明细" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-summary">汇总</b>
                </el-tooltip>
              </header>
              <div class="manual-overview-value">
                <strong>{{ form.matches.length }}</strong>
                <em>/ {{ MATCH_LIMIT }} 场</em>
              </div>
              <small>同一组合内每场比赛只能选择一次</small>
            </article>
            <article class="manual-overview-card is-principal">
              <header>
                <span class="manual-overview-icon"><i class="el-icon-coin"></i></span>
                <span>推算本金</span>
                <el-tooltip content="预计本金由预计回报减偏差金额推算，仅展示、不单独保存" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-readonly">只读</b>
                </el-tooltip>
              </header>
              <div class="manual-overview-value">
                <strong>{{ formattedExpectedPrincipal || '—' }}</strong>
                <em v-if="formattedExpectedPrincipal">元</em>
              </div>
              <small>预计回报 − 偏差金额，页面展示值不单独保存</small>
            </article>
            <article class="manual-overview-card is-image">
              <header>
                <span class="manual-overview-icon"><i class="el-icon-picture-outline"></i></span>
                <span>凭证图片</span>
                <el-tooltip content="凭证图片不参与保存校验，可随组合后续补充" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-optional">选填</b>
                </el-tooltip>
              </header>
              <div class="manual-overview-value">
                <strong>{{ imageTotal }}</strong>
                <em>张</em>
              </div>
              <small>整条组合最多 3 张</small>
            </article>
          </div>
        </dortmund-detail-card>

        <dortmund-detail-card ref="matchesStep" class="manual-stage-card is-matches" title="关联比赛"
          icon="el-icon-connection" tone="green" :subtitle="`${form.matches.length} 场关联，至少 1 场、最多 ${MATCH_LIMIT} 场`">
          <template slot="extra">
            <span class="manual-status-tip" :class="{ 'is-ready': matchesReady }">
              <i :class="matchesReady ? 'el-icon-football' : 'el-icon-circle-plus-outline'"></i>
              {{ matchesReady ? `${form.matches.length} / ${MATCH_LIMIT} 场` : (form.matches.length ? '待补倍率' : '待选择') }}
            </span>
            <el-button v-if="editable" type="success" plain size="mini" icon="el-icon-plus"
              @click="matchSelectorVisible = true">选择比赛</el-button>
          </template>

          <div v-if="!form.matches.length" class="manual-match-empty">
            <span class="manual-match-empty-icon"><i class="el-icon-football"></i></span>
            <strong>{{ editable ? '还没有选择关联比赛' : '该组合没有关联比赛' }}</strong>
            <p v-if="editable">从已有比赛中选择当前有效倍率，至少关联一场即可继续填写预计口径。</p>
          </div>

          <transition-group v-else name="manual-match" tag="div" class="manual-match-list">
            <article v-for="(item, index) in form.matches" :key="`manual-item-${item.itemId || item.matchId}`"
              class="manual-match-card">
              <header class="manual-match-head">
                <span class="manual-match-index">{{ String(index + 1).padStart(2, '0') }}</span>
                <div class="manual-match-copy">
                  <strong>{{ formatMatchName(item) }}</strong>
                  <small>
                    <span><i class="el-icon-time"></i>{{ formatMatchTime(item.matchTime) }}</span>
                    <span v-if="item.matchCode"><i class="el-icon-collection-tag"></i>{{ item.matchCode }}</span>
                  </small>
                </div>
                <div class="manual-match-head-actions">
                  <span class="manual-status-tip" :class="{ 'is-ready': Boolean(item.selectionType) }">
                    {{ item.selectionType ? '已选倍率' : '待选倍率' }}
                  </span>
                  <el-button v-if="editable" type="text" class="manual-match-remove" icon="el-icon-delete"
                    title="移除该场比赛" @click="removeMatch(index)" />
                </div>
              </header>

              <div v-if="item.oddsLoading" class="manual-odds-loading">
                <i class="el-icon-loading"></i>
                <span>正在读取当前有效倍率…</span>
              </div>
              <div v-else-if="item.oddsLoadFailed" class="manual-odds-error">
                <i class="el-icon-warning-outline"></i>
                <span>当前比赛没有可用的有效倍率，请移除后重新选择。</span>
              </div>
              <template v-else>
                <div class="manual-odds-options">
                  <button v-for="option in buildOddsOptions(item)" :key="option.type" type="button"
                    class="manual-odds-option"
                    :class="{ 'is-active': item.selectionType === option.type, 'is-unavailable': !option.available }"
                    :disabled="!editable || !option.available" @click="selectOddsType(item, option.type)">
                    <span class="manual-odds-code">{{ option.type }}</span>
                    <strong>{{ option.available ? option.displayValue : '--' }}</strong>
                    <small>{{ option.label }}</small>
                    <i v-if="item.selectionType === option.type" class="el-icon-check"></i>
                  </button>
                </div>
                <div class="manual-selection-summary">
                  <span><i class="el-icon-s-claim"></i>{{ formatSelectedType(item) }}</span>
                  <strong>{{ selectedValueDisplay(item) }}</strong>
                </div>
              </template>
            </article>
          </transition-group>

        </dortmund-detail-card>

        <dortmund-detail-card ref="expectedStep" class="manual-stage-card is-expected" title="预计口径"
          icon="el-icon-data-line" tone="green" :subtitle="expectedTip || '填写预计回报或偏差金额，剩余金额自动推算'">
          <template slot="extra">
            <span class="manual-status-tip" :class="{ 'is-ready': expectedReady }">
              <i :class="expectedReady ? 'el-icon-success' : 'el-icon-edit-outline'"></i>
              {{ expectedReady ? '已完成' : '待填写' }}
            </span>
          </template>
          <div class="manual-metric-grid is-equation">
            <label class="manual-metric-field is-linked">
              <span class="manual-metric-label">
                <span>预计回报 <small>结算前预期返还</small></span>
                <el-tooltip content="预计回报与偏差金额任填一项，另一项由当前推算本金自动补全" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-linked">任填一项</b>
                </el-tooltip>
              </span>
              <el-input :value="form.estimatedReturn" :disabled="!editable" inputmode="decimal" clearable
                placeholder="如 325.00" @input="handleExpectedInput('estimatedReturn', $event)"
                @clear="handleExpectedInput('estimatedReturn', '')">
                <template slot="append">元</template>
              </el-input>
            </label>
            <span class="manual-equation-operator" aria-hidden="true">−</span>
            <label class="manual-metric-field is-linked">
              <span class="manual-metric-label">
                <span>偏差金额 <small>预计回报减本金</small></span>
                <el-tooltip content="预计回报与偏差金额任填一项，另一项由当前推算本金自动补全" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-linked">任填一项</b>
                </el-tooltip>
              </span>
              <el-input :value="form.deviationAmount" :disabled="!editable" inputmode="decimal" clearable
                placeholder="如 225.00" @input="handleExpectedInput('deviationAmount', $event)"
                @clear="handleExpectedInput('deviationAmount', '')">
                <template slot="append">元</template>
              </el-input>
            </label>
            <span class="manual-equation-operator" aria-hidden="true">=</span>
            <label class="manual-metric-field is-readonly">
              <span class="manual-metric-label">
                <span>推算本金 <small>自动计算，不单独保存</small></span>
                <el-tooltip content="推算本金由组合倍率与任一预计金额计算，页面展示值不单独保存" placement="top" :open-delay="220">
                  <b class="manual-status-tip is-readonly"><i class="el-icon-lock"></i>只读</b>
                </el-tooltip>
              </span>
              <el-input :value="formattedExpectedPrincipal" readonly placeholder="等待预计口径">
                <template slot="prefix"><i class="el-icon-lock manual-readonly-icon"></i></template>
              </el-input>
            </label>
          </div>
          <div class="manual-data-source">
            <span><i class="el-icon-link"></i>数据来源：所选比赛的当前有效倍率快照</span>
            <span><i class="el-icon-cpu"></i>计算依据：组合倍率 + 任一预计金额</span>
          </div>
          <transition name="manual-note">
            <div v-if="expectedAutoNote" class="manual-calc-note"><i class="el-icon-magic-stick"></i>{{ expectedAutoNote
            }}
            </div>
          </transition>
        </dortmund-detail-card>

        <dortmund-detail-card ref="actualStep" class="manual-stage-card is-actual" title="实际执行" icon="el-icon-coin"
          tone="green" subtitle="选填；任意两项填写后自动推算第三项，三项均已填写时修改任一项会联动另一项保持关系一致，全部留空表示暂不贡献方案实际汇总">
          <template slot="extra">
            <span class="manual-status-tip is-optional" :class="{ 'is-ready': actualReady }">
              <i :class="actualReady ? 'el-icon-success' : 'el-icon-plus'"></i>
              {{ actualReady ? '已登记' : (actualFilledCount ? `${actualFilledCount} / 3` : '选填') }}
            </span>
          </template>
          <div class="manual-metric-grid is-equation">
            <div v-for="(field, index) in actualFields" :key="field.key" class="manual-equation-fragment">
              <label class="manual-metric-field" :class="{ 'is-auto': autoActualField === field.key }">
                <span class="manual-metric-label">
                  <span>{{ field.label }} <small>{{ field.hint }}</small></span>
                  <el-tooltip :content="actualFieldTip(field.key)" placement="top" :open-delay="220">
                    <b class="manual-status-tip" :class="autoActualField === field.key ? 'is-auto' : 'is-optional'">
                      {{ autoActualField === field.key ? '自动推算' : '任填两项' }}
                    </b>
                  </el-tooltip>
                </span>
                <el-input :value="form[field.key]" :disabled="!editable" inputmode="decimal" clearable
                  :placeholder="field.placeholder" @input="handleActualInput(field.key, $event)"
                  @clear="handleActualInput(field.key, '')">
                  <template slot="append">{{ field.unit }}</template>
                </el-input>
              </label>
              <span v-if="index < actualFields.length - 1" class="manual-equation-operator" aria-hidden="true">{{
                index === 0 ? '×' : '=' }}</span>
            </div>
          </div>
          <div class="manual-data-source is-neutral">
            <span><i class="el-icon-user"></i>数据来源：用户登记的实际执行结果</span>
            <span><i class="el-icon-refresh"></i>不随关联比赛的倍率变化自动改值</span>
          </div>
          <transition name="manual-note">
            <div v-if="actualAutoNote" class="manual-calc-note"><i class="el-icon-magic-stick"></i>{{ actualAutoNote }}
            </div>
          </transition>
        </dortmund-detail-card>

        <dortmund-detail-card ref="imagesStep" class="manual-stage-card is-images" title="组合凭证"
          icon="el-icon-picture-outline" icon-variant="voucher" tone="amber" subtitle="整条轻量组合共用，最多 3 张，保存后随组合一并归档">
          <dortmund-return-image-upload :images="form.images" :can-upload="editable" entity-label="凭证图片"
            :limit="imageLimit" :delete-enabled="canDeleteCombinationImages" :upload-action="combinationUploadAction"
            :delete-handler="deleteCombinationImage" :empty-hint-text="imageEmptyHint" :tip-text-override="imageTip"
            @upload-start="handleImageUploadStart" @upload-settled="handleImageUploadSettled"
            @uploaded="handleImageUploaded" @removed="handleImageRemoved" />
        </dortmund-detail-card>
      </div>
    </div>

    <!-- 复用多特通用比赛选择器，只允许选择当前存在有效倍率的比赛。 -->
    <dortmund-match-selector-modal :visible.sync="matchSelectorVisible" multiple require-active-odds
      :max-count="MATCH_LIMIT" :selected-items="form.matches" @confirm="handleMatchSelectorConfirm" />

    <template slot="footer">
      <span class="manual-footer-tip">
        <i class="el-icon-info"></i>手动补充回报组合仅在当前方案内可见，不会进入回报组合工作台。
      </span>
      <el-button class="dortmund-theme-cancel" @click="drawerVisible = false">取消</el-button>
      <el-button v-if="editable" type="success" class="dortmund-theme-confirm" icon="el-icon-check"
        @click="submitForm">保存组合</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import { getActiveOdds } from "@/api/fx67ll/dortmund/odds";
import {
  removeManualCombinationImage,
  removeManualCombinationTempImage,
} from "@/api/fx67ll/dortmund/plan";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundMatchSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundMatchSelectorModal/index";
import DortmundReturnImageUpload
  from "@/views/fx67ll/dortmund/other/component/DortmundReturnImageUpload/index";
import { ODDS_MATRIX_ROWS } from "@/views/fx67ll/dortmund/other/utils/odds";
import { DORTMUND_IMAGE_LIMITS, DORTMUND_LIMITS } from "@/views/fx67ll/dortmund/other/config/moduleConfig";

const MATCH_LIMIT = 8;

const ACTUAL_FIELDS = Object.freeze([
  { key: "actualPrincipal", label: "实际本金", hint: "实际投入金额", unit: "元", placeholder: "如 100.00", scale: 2 },
  { key: "actualOdds", label: "实际倍率", hint: "实际组合倍率", unit: "倍", placeholder: "如 3.250000", scale: 6 },
  { key: "actualReturn", label: "实际回报", hint: "实际结算返还", unit: "元", placeholder: "如 325.00", scale: 2 },
]);
// 与后端 normalizeManualActualMetrics 保持一致：三项同时存在时按分允许误差校验乘除关系。
const ACTUAL_RELATION_TOLERANCE = 0.01;

function normalizeText(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function parseNumber(value) {
  const normalized = normalizeText(value);
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function formatAutoNumber(value, scale) {
  if (!Number.isFinite(value)) return "";
  return Number(value.toFixed(scale)).toString();
}

function isActualRelationConsistent(principal, odds, actualReturn) {
  if (principal === null || odds === null || actualReturn === null) {
    return false;
  }
  if (principal <= 0 || odds <= 0) {
    return false;
  }
  return Math.abs(principal * odds - actualReturn) <= ACTUAL_RELATION_TOLERANCE;
}

export default {
  name: "DortmundManualCombinationDrawer",
  components: { DortmundDetailCard, DortmundDetailDrawer, DortmundMatchSelectorModal, DortmundReturnImageUpload },
  props: {
    visible: { type: Boolean, default: false },
    mode: { type: String, default: "view" },
    planId: { type: [Number, String], default: null },
    combination: { type: Object, default: () => ({}) },
  },
  data() {
    return {
      MATCH_LIMIT,
      actualFields: ACTUAL_FIELDS,
      form: this.buildForm(this.combination),
      matchSelectorVisible: false,
      expectedAutoNote: "",
      actualAutoNote: "",
      autoActualField: "",
      lastExpectedField: "",
      activeStep: "structure",
      submitted: false,
      contentScrollEl: null,
      scrollSpyFrame: null,
      scrollBindTimer: null,
      scrollSettleTimer: null,
      suppressScrollSpyUntil: 0,
      imageUploadingCount: 0,
    };
  },
  computed: {
    limits() {
      return DORTMUND_LIMITS;
    },
    editable() {
      return this.mode === "edit";
    },
    imageUploading() {
      return this.imageUploadingCount > 0;
    },
    drawerVisible: {
      get() { return this.visible; },
      set(value) { this.$emit("update:visible", value); },
    },
    drawerTitle() {
      if (!this.editable) return "手动补充回报组合详情";
      return this.form.combinationId ? "编辑手动补充回报组合" : "新增手动补充回报组合";
    },
    drawerSubtitle() {
      return this.editable
        ? "按组合身份、关联比赛、预计口径、实际执行与组合凭证逐段完成录入，左侧概览会随当前输入同步更新"
        : "检查组合身份、关联比赛、倍率快照、金额口径、实际执行与凭证";
    },
    titleReady() {
      return Boolean(normalizeText(this.form.combinationTitle));
    },
    identityReady() {
      return this.titleReady;
    },
    matchesReady() {
      return this.form.matches.length > 0
        && this.form.matches.every((item) => Boolean(item.selectionType)
          && !item.oddsLoading
          && !item.oddsLoadFailed);
    },
    expectedReady() {
      return this.expectedPrincipal !== null;
    },
    actualFilledCount() {
      return ACTUAL_FIELDS.filter((field) => parseNumber(this.form[field.key]) !== null).length;
    },
    actualReady() {
      return this.actualFilledCount === ACTUAL_FIELDS.length;
    },
    requiredProgress() {
      const requiredStages = [this.identityReady, this.matchesReady, this.expectedReady];
      return Math.round(requiredStages.filter(Boolean).length / requiredStages.length * 100);
    },
    readyStageCount() {
      return this.stageNav.filter((stage) => stage.ready).length;
    },
    stageNav() {
      return [
        {
          key: "structure",
          index: "01",
          label: "组合身份",
          hint: this.identityReady ? "组合名称已填写" : "先填写组合名称",
          ready: this.identityReady,
        },
        {
          key: "matches",
          index: "02",
          label: "关联比赛",
          hint: this.matchesReady ? `${this.form.matches.length} 场有效倍率已关联`
            : (this.form.matches.length ? `${this.form.matches.length} 场中仍有待选倍率` : "至少选择 1 场关联比赛"),
          ready: this.matchesReady,
        },
        {
          key: "expected",
          index: "03",
          label: "预计口径",
          hint: this.expectedReady ? "预计金额与推算本金已就绪" : "填写预计金额与偏差",
          ready: this.expectedReady,
        },
        {
          key: "actual",
          index: "04",
          label: "实际执行",
          hint: this.actualReady ? "三项实际数据已登记"
            : (this.actualFilledCount ? `${this.actualFilledCount} / 3 项已登记` : "选填，可稍后补充"),
          ready: this.actualReady,
          optional: true,
        },
        {
          key: "images",
          index: "05",
          label: "组合凭证",
          hint: this.imageTotal ? `${this.imageTotal} / ${this.imageLimit} 张凭证已上传` : "选填，可稍后上传",
          ready: this.imageTotal > 0,
          optional: true,
        },
      ];
    },
    combinedOdds() {
      if (!this.form.matches.length) return null;
      let total = 1;
      for (const item of this.form.matches) {
        const option = this.buildOddsOptions(item).find((row) => row.type === item.selectionType);
        if (!option || !option.available) return null;
        total *= option.value;
      }
      return Number.isFinite(total) && total > 0 ? total : null;
    },
    formattedCombinedOdds() {
      return this.combinedOdds === null ? "" : this.combinedOdds.toFixed(6);
    },
    expectedPrincipal() {
      const estimatedReturn = parseNumber(this.form.estimatedReturn);
      const deviationAmount = parseNumber(this.form.deviationAmount);
      if (estimatedReturn === null || deviationAmount === null) return null;
      const principal = estimatedReturn - deviationAmount;
      return principal > 0 ? principal : null;
    },
    formattedExpectedPrincipal() {
      return this.expectedPrincipal === null ? "" : formatAutoNumber(this.expectedPrincipal, 2);
    },
    expectedTip() {
      if (!this.combinedOdds) return "先选择比赛倍率，再填写预计回报或偏差金额";
      return `组合倍率 ${this.formattedCombinedOdds}；预计回报或偏差金额填写任一项后，另一项自动补齐`;
    },
    imageLimit() {
      return DORTMUND_IMAGE_LIMITS.maxCount;
    },
    imageTotal() {
      return (this.form.images || []).length;
    },
    combinationUploadAction() {
      if (!this.isSavedCombination) {
        return process.env.VUE_APP_BASE_API + "/dortmund/plan/manual-combination/temp-image";
      }
      return process.env.VUE_APP_BASE_API + "/dortmund/plan/" + this.planId
        + "/manual-combination/" + this.form.combinationId + "/image";
    },
    canDeleteCombinationImages() {
      return this.editable
        && (this.isSavedCombination || (this.form.images || []).some((image) => this.isTempImage(image)));
    },
    imageEmptyHint() {
      return this.editable ? "凭证图片选填，可先上传暂存" : "该组合暂未上传凭证图片";
    },
    imageTip() {
      if (!this.editable) return "凭证图片随方案详情只读展示。";
      if (this.imageTotal >= this.imageLimit) {
        return `已达到整条回报组合最多 ${this.imageLimit} 张图片的上限。`;
      }
      if (!this.isSavedCombination) {
        return "新增组合可先上传暂存，保存方案时统一绑定到当前轻量组合。";
      }
      return "凭证图片归属整条轻量组合，不随关联比赛或倍率调整而转移。";
    },
    isSavedCombination() {
      return Boolean(this.planId && this.form.combinationId);
    },
  },
  watch: {
    visible(value) {
      if (!value) {
        if (!this.submitted) {
          this.releaseDraftTempImages();
        }
        this.submitted = false;
        this.activeStep = "structure";
        this.unbindContentScroll();
        this.clearScrollTimers();
        return;
      }
      this.submitted = false;
      this.resetForm();
      this.activeStep = "structure";
      this.$nextTick(() => {
        this.bindContentScroll();
        this.clearScrollBindTimer();
        this.scrollBindTimer = setTimeout(() => {
          this.scrollBindTimer = null;
          this.bindContentScroll();
          this.updateActiveStepFromScroll();
        }, 360);
      });
      if (this.editable) {
        this.form.matches.forEach((item) => this.loadActiveOdds(item));
      }
    },
    combinedOdds() {
      this.syncExpectedFromLastField();
    },
  },
  beforeDestroy() {
    this.unbindContentScroll();
    this.clearScrollTimers();
  },
  methods: {
    handleImageUploadStart() {
      this.imageUploadingCount += 1;
    },
    handleImageUploadSettled() {
      this.imageUploadingCount = Math.max(this.imageUploadingCount - 1, 0);
    },
    // 左侧轨迹绑定抽屉自己的滚动容器，点击定位并同步当前分区高亮。
    scrollToStep(key) {
      const targetRef = this.$refs[`${key}Step`];
      const target = targetRef && (targetRef.$el || targetRef);
      const content = this.resolveContentScrollEl();
      if (!target) return;
      this.activeStep = key;
      if (!content) {
        if (typeof target.scrollIntoView === "function") {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
      const top = content.scrollTop
        + target.getBoundingClientRect().top
        - content.getBoundingClientRect().top
        - 10;
      this.suppressScrollSpyUntil = Date.now() + 520;
      if (typeof content.scrollTo === "function") {
        content.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      } else {
        content.scrollTop = Math.max(0, top);
      }
      clearTimeout(this.scrollSettleTimer);
      this.scrollSettleTimer = setTimeout(() => {
        this.scrollSettleTimer = null;
        this.suppressScrollSpyUntil = 0;
        this.updateActiveStepFromScroll();
      }, 540);
    },
    resolveContentScrollEl() {
      const stepRef = this.$refs.structureStep;
      const stepEl = stepRef && (stepRef.$el || stepRef);
      return stepEl && stepEl.closest
        ? stepEl.closest(".dortmund-detail-content")
        : null;
    },
    bindContentScroll() {
      const content = this.resolveContentScrollEl();
      if (!content) return;
      if (this.contentScrollEl === content) {
        this.updateActiveStepFromScroll();
        return;
      }
      this.unbindContentScroll();
      this.contentScrollEl = content;
      content.addEventListener("scroll", this.handleContentScroll, { passive: true });
      this.updateActiveStepFromScroll();
    },
    unbindContentScroll() {
      if (this.contentScrollEl) {
        this.contentScrollEl.removeEventListener("scroll", this.handleContentScroll);
      }
      this.contentScrollEl = null;
      if (this.scrollSpyFrame !== null) {
        cancelAnimationFrame(this.scrollSpyFrame);
        this.scrollSpyFrame = null;
      }
    },
    handleContentScroll() {
      if (this.scrollSpyFrame !== null) return;
      this.scrollSpyFrame = requestAnimationFrame(() => {
        this.scrollSpyFrame = null;
        this.updateActiveStepFromScroll();
      });
    },
    updateActiveStepFromScroll() {
      const content = this.contentScrollEl;
      if (!content || Date.now() < this.suppressScrollSpyUntil) return;
      const stages = this.stageNav;
      if (!stages.length) return;
      if (content.scrollTop + content.clientHeight >= content.scrollHeight - 6) {
        this.activeStep = stages[stages.length - 1].key;
        return;
      }
      const contentTop = content.getBoundingClientRect().top;
      let currentStep = stages[0].key;
      for (const stage of stages) {
        const stepRef = this.$refs[`${stage.key}Step`];
        const stepEl = stepRef && (stepRef.$el || stepRef);
        if (!stepEl) continue;
        if (stepEl.getBoundingClientRect().top - contentTop <= 58) {
          currentStep = stage.key;
        } else {
          break;
        }
      }
      if (this.activeStep !== currentStep) {
        this.activeStep = currentStep;
      }
    },
    clearScrollBindTimer() {
      if (this.scrollBindTimer) {
        clearTimeout(this.scrollBindTimer);
        this.scrollBindTimer = null;
      }
    },
    clearScrollTimers() {
      this.clearScrollBindTimer();
      if (this.scrollSettleTimer) {
        clearTimeout(this.scrollSettleTimer);
        this.scrollSettleTimer = null;
      }
      this.suppressScrollSpyUntil = 0;
    },
    displayFieldValue(value) {
      const normalized = normalizeText(value);
      return normalized || "—";
    },
    buildForm(source) {
      const value = source || {};
      return {
        combinationId: value.combinationId || null,
        combinationTitle: value.combinationTitle || "",
        combinedOdds: value.combinedOdds ?? null,
        estimatedReturn: value.estimatedReturn ?? "",
        deviationAmount: value.deviationAmount ?? "",
        actualPrincipal: value.actualPrincipal ?? "",
        actualOdds: value.actualOdds ?? "",
        actualReturn: value.actualReturn ?? "",
        images: Array.isArray(value.images) ? value.images.slice() : [],
        matches: Array.isArray(value.matches) ? value.matches.map((item) => this.buildItem(item)) : [],
      };
    },
    buildItem(source) {
      const value = source || {};
      return {
        itemId: value.itemId || null,
        matchId: value.matchId || null,
        oddsId: value.oddsId || null,
        selectionType: value.selectionType || "",
        oddsValueSnapshot: value.oddsValueSnapshot ?? value.oddsValue ?? null,
        matchCode: value.matchCode || "",
        homeTeamName: value.homeTeamName || "",
        awayTeamName: value.awayTeamName || "",
        matchTime: value.matchTime || "",
        oddsData: null,
        oddsLoading: false,
        oddsLoadFailed: false,
      };
    },
    resetForm() {
      this.form = this.buildForm(this.combination);
      this.expectedAutoNote = "";
      this.actualAutoNote = "";
      this.autoActualField = "";
      this.lastExpectedField = this.form.estimatedReturn !== "" ? "estimatedReturn"
        : (this.form.deviationAmount !== "" ? "deviationAmount" : "");
    },
    formatMatchName(item) {
      const teams = [item.homeTeamName, item.awayTeamName].filter(Boolean).join(" vs ");
      return teams || item.matchCode || `比赛 #${item.matchId}`;
    },
    formatMatchTime(value) {
      return this.parseTime(value, "{y}-{m}-{d} {h}:{i}:{s}") || "时间待补充";
    },
    buildOddsOptions(item) {
      return ODDS_MATRIX_ROWS.map((row) => {
        const rawValue = item.oddsData ? item.oddsData[row.oddsField] : item.oddsValueSnapshot;
        const numeric = Number(rawValue);
        const available = item.oddsData
          ? Number.isFinite(numeric) && numeric > 0
          : item.selectionType === row.type && Number.isFinite(numeric) && numeric > 0;
        return {
          type: row.type,
          label: row.oddsLabel,
          value: numeric,
          available,
          displayValue: available ? Number(numeric).toFixed(4) : "--",
        };
      });
    },
    formatSelectedType(item) {
      const option = ODDS_MATRIX_ROWS.find((row) => row.type === item.selectionType);
      return option ? option.oddsLabel : "尚未选择倍率类型";
    },
    selectedValueDisplay(item) {
      const option = this.buildOddsOptions(item).find((row) => row.type === item.selectionType);
      return option && option.available ? Number(option.value).toFixed(4) : "待选择";
    },
    selectOddsType(item, type) {
      if (!this.editable) return;
      const option = this.buildOddsOptions(item).find((row) => row.type === type);
      if (!option || !option.available) return;
      item.selectionType = type;
      item.oddsValueSnapshot = option.value;
      if (item.oddsData && item.oddsData.oddsId) item.oddsId = item.oddsData.oddsId;
      this.syncExpectedFromLastField();
    },
    async loadActiveOdds(item) {
      if (!item.matchId) return;
      item.oddsLoading = true;
      item.oddsLoadFailed = false;
      try {
        const response = await getActiveOdds(item.matchId);
        const odds = (response && response.data) || null;
        if (!odds) {
          item.oddsLoadFailed = true;
          item.selectionType = "";
          return;
        }
        item.oddsData = odds;
        item.oddsId = odds.oddsId;
        const current = this.buildOddsOptions(item).find((row) => row.type === item.selectionType && row.available);
        if (!current) {
          const first = this.buildOddsOptions(item).find((row) => row.available);
          item.selectionType = first ? first.type : "";
          item.oddsValueSnapshot = first ? first.value : null;
        } else {
          item.oddsValueSnapshot = current.value;
        }
      } catch (error) {
        item.oddsLoadFailed = true;
      } finally {
        item.oddsLoading = false;
      }
    },
    syncExpectedFromLastField() {
      if (!this.editable || this.combinedOdds === null) return;
      if (this.lastExpectedField === "deviationAmount") {
        this.recalculateExpectedReturn();
      } else {
        this.recalculateDeviationAmount();
      }
    },
    recalculateExpectedReturn() {
      const deviation = parseNumber(this.form.deviationAmount);
      const odds = this.combinedOdds;
      if (deviation === null || odds === null || odds === 1) return;
      const principal = deviation / (odds - 1);
      if (!Number.isFinite(principal) || principal <= 0) return;
      this.form.estimatedReturn = formatAutoNumber(principal * odds, 2);
      this.expectedAutoNote = "已按偏差金额与组合倍率推算预计回报和本金。";
    },
    recalculateDeviationAmount() {
      const estimatedReturn = parseNumber(this.form.estimatedReturn);
      const odds = this.combinedOdds;
      if (estimatedReturn === null || odds === null || odds <= 0) return;
      const principal = estimatedReturn / odds;
      if (!Number.isFinite(principal) || principal <= 0) return;
      this.form.deviationAmount = formatAutoNumber(estimatedReturn - principal, 2);
      this.expectedAutoNote = "已按预计回报与组合倍率推算偏差金额和本金。";
    },
    handleExpectedInput(key, value) {
      this.$set(this.form, key, value);
      this.lastExpectedField = key;
      this.expectedAutoNote = "";
      if (!normalizeText(value)) return;
      this.syncExpectedFromLastField();
    },
    handleActualInput(key, value) {
      this.$set(this.form, key, value);
      this.actualAutoNote = "";
      this.autoActualField = "";
      if (!this.editable) return;
      const principal = parseNumber(this.form.actualPrincipal);
      const odds = parseNumber(this.form.actualOdds);
      const actualReturn = parseNumber(this.form.actualReturn);
      const filledCount = [principal, odds, actualReturn].filter((item) => item !== null).length;
      if (filledCount === ACTUAL_FIELDS.length) {
        // 回显后三项均已存在时，继续修改任一项必须以当前输入为主，自动修正另一项；
        // 否则三项关系失配会被后端拒绝，并连带回滚同一次方案保存中的其他修改。
        if (isActualRelationConsistent(principal, odds, actualReturn)) {
          return;
        }
        if (key === "actualOdds") {
          if (principal !== null && principal > 0 && odds !== null && odds > 0) {
            this.form.actualReturn = formatAutoNumber(principal * odds, 2);
            this.autoActualField = "actualReturn";
            this.actualAutoNote = "已按修改后的实际倍率与实际本金重算实际回报，保持三项关系一致。";
          }
          return;
        }
        if (principal !== null && principal > 0 && actualReturn !== null) {
          const nextOdds = actualReturn / principal;
          if (nextOdds > 0) {
            this.form.actualOdds = formatAutoNumber(nextOdds, 6);
            this.autoActualField = "actualOdds";
            this.actualAutoNote = "已按修改后的实际本金与实际回报重算实际倍率，保持三项关系一致。";
          }
        }
        return;
      }
      if (filledCount !== 2) return;
      if (principal !== null && odds !== null) {
        if (odds <= 0) return;
        this.form.actualReturn = formatAutoNumber(principal * odds, 2);
        this.autoActualField = "actualReturn";
        this.actualAutoNote = "已按实际本金 × 实际倍率推算实际回报。";
        return;
      }
      if (principal !== null && actualReturn !== null) {
        if (principal <= 0) return;
        this.form.actualOdds = formatAutoNumber(actualReturn / principal, 6);
        this.autoActualField = "actualOdds";
        this.actualAutoNote = "已按实际回报 ÷ 实际本金推算实际倍率。";
        return;
      }
      if (odds !== null && actualReturn !== null) {
        if (odds <= 0) return;
        this.form.actualPrincipal = formatAutoNumber(actualReturn / odds, 2);
        this.autoActualField = "actualPrincipal";
        this.actualAutoNote = "已按实际回报 ÷ 实际倍率推算实际本金。";
      }
    },
    removeMatch(index) {
      if (!this.editable) return;
      this.form.matches.splice(index, 1);
    },
    handleMatchSelectorConfirm(rows) {
      if (!this.editable) return;
      const selected = Array.isArray(rows) ? rows.filter(Boolean) : [];
      const existing = new Map(this.form.matches.map((item) => [item.matchId, item]));
      const selectedIds = new Set(selected.map((row) => row.matchId));
      const nextItems = selected.map((row) => {
        const current = existing.get(row.matchId);
        if (current) {
          current.homeTeamName = row.homeTeamName || current.homeTeamName;
          current.awayTeamName = row.awayTeamName || current.awayTeamName;
          current.matchTime = row.matchTime || current.matchTime;
          current.matchCode = row.matchCode || current.matchCode;
          return current;
        }
        return this.buildItem({
          matchId: row.matchId,
          matchCode: row.matchCode,
          homeTeamName: row.homeTeamName,
          awayTeamName: row.awayTeamName,
          matchTime: row.matchTime,
        });
      });
      this.form.matches = nextItems;
      nextItems.filter((item) => !item.oddsData && !item.oddsLoading).forEach((item) => this.loadActiveOdds(item));
    },
    isTempImage(image) {
      return Boolean(image && image.imageState === "T");
    },
    actualFieldTip(fieldKey) {
      if (this.autoActualField === fieldKey) {
        return "已根据其余两项实际执行结果自动推算；再次手工修改该字段时，会继续联动另一项保持关系一致";
      }
      return "实际执行三项均为选填，任意两项填写后自动推算第三项；三项均已填写时修改任一项会联动另一项保持乘除关系，全部留空表示暂不贡献方案实际汇总";
    },
    deleteCombinationImage(image) {
      return this.isTempImage(image)
        ? removeManualCombinationTempImage(image.imageId)
        : removeManualCombinationImage(this.planId, this.form.combinationId, image.imageId);
    },
    handleImageUploaded(payload) {
      const image = payload && payload.response && payload.response.data;
      if (!image || !image.imageId) return;
      this.form.images.push(image);
      if (!this.isTempImage(image)) {
        this.$emit("image-changed", { combinationId: this.form.combinationId });
      }
    },
    handleImageRemoved(image) {
      this.form.images = this.form.images.filter((row) => row.imageId !== image.imageId);
      if (!this.isTempImage(image)) {
        this.$emit("image-changed", { combinationId: this.form.combinationId });
      }
    },
    validateForm() {
      const combinationTitle = normalizeText(this.form.combinationTitle);
      if (!combinationTitle) {
        this.$modal.msgWarning("请填写手动补充回报组合标题");
        return false;
      }
      if (combinationTitle.length > this.limits.combinationTitle) {
        this.$modal.msgWarning(`手动补充回报组合标题不能超过 ${this.limits.combinationTitle} 个字符`);
        return false;
      }
      if (!this.form.matches.length || this.form.matches.length > MATCH_LIMIT) {
        this.$modal.msgWarning(`请选择 1 至 ${MATCH_LIMIT} 场关联比赛`);
        return false;
      }
      if (this.form.matches.some((item) => !item.selectionType || !item.oddsId)) {
        this.$modal.msgWarning("请为每场关联比赛选择倍率类型");
        return false;
      }
      if (this.imageUploading) {
        this.$modal.msgWarning("凭证图片仍在上传，请等待上传完成后再保存组合");
        return false;
      }
      if (this.combinedOdds === null) {
        this.$modal.msgWarning("组合倍率尚未计算完成，请检查关联比赛的倍率选择");
        return false;
      }
      const estimatedReturn = parseNumber(this.form.estimatedReturn);
      const deviationAmount = parseNumber(this.form.deviationAmount);
      if (estimatedReturn === null && deviationAmount === null) {
        this.$modal.msgWarning("请填写预计回报或偏差金额");
        return false;
      }
      if (this.expectedPrincipal === null || this.expectedPrincipal <= 0) {
        this.$modal.msgWarning("预计口径推算的本金必须大于 0，请检查金额");
        return false;
      }
      for (const field of ACTUAL_FIELDS) {
        const value = parseNumber(this.form[field.key]);
        if (value === null) continue;
        if ((field.key === "actualPrincipal" || field.key === "actualOdds") && value <= 0) {
          this.$modal.msgWarning(`${field.label}必须大于 0`);
          return false;
        }
        if (field.key === "actualReturn" && value < 0) {
          this.$modal.msgWarning("实际回报不能小于 0");
          return false;
        }
      }
      const actualPrincipal = parseNumber(this.form.actualPrincipal);
      const actualOdds = parseNumber(this.form.actualOdds);
      const actualReturn = parseNumber(this.form.actualReturn);
      if (actualPrincipal !== null && actualOdds !== null && actualReturn !== null
        && !isActualRelationConsistent(actualPrincipal, actualOdds, actualReturn)) {
        this.$modal.msgWarning("实际本金、实际倍率与实际回报之间的关系不一致，请重新核对三项数值");
        return false;
      }
      return true;
    },
    submitForm() {
      if (!this.validateForm()) return;
      this.submitted = true;
      const payload = {
        combinationId: this.form.combinationId,
        combinationTitle: normalizeText(this.form.combinationTitle),
        combinedOdds: Number(this.combinedOdds.toFixed(6)),
        estimatedReturn: parseNumber(this.form.estimatedReturn),
        deviationAmount: parseNumber(this.form.deviationAmount),
        actualPrincipal: parseNumber(this.form.actualPrincipal),
        actualOdds: parseNumber(this.form.actualOdds),
        actualReturn: parseNumber(this.form.actualReturn),
        images: (this.form.images || [])
          .filter((image) => image && image.imageState === "T" && image.imageId)
          .map((image) => ({ imageId: image.imageId })),
        matches: this.form.matches.map((item) => ({
          itemId: item.itemId || null,
          matchId: item.matchId,
          oddsId: item.oddsId,
          selectionType: item.selectionType,
          oddsValueSnapshot: item.oddsValueSnapshot,
          matchCode: item.matchCode,
          homeTeamName: item.homeTeamName,
          awayTeamName: item.awayTeamName,
          matchTime: item.matchTime,
        })),
      };
      this.$emit("save", payload);
    },
    releaseTempImages(images) {
      (images || []).filter((image) => this.isTempImage(image)).forEach((image) => {
        removeManualCombinationTempImage(image.imageId).catch(() => { });
      });
    },
    releaseDraftTempImages() {
      this.releaseTempImages(this.form.images);
    },
  },
};
</script>

<style lang="scss" scoped>
.manual-workspace {
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}

/* 左侧轨迹将身份、关联比赛、预计、实际与凭证串成一条可定位的录入路径。 */
.manual-rail {
  position: sticky;
  top: 8px;
  z-index: 2;
  padding: 16px 14px 13px;
  overflow: hidden;
  color: #e9f7ef;
  background:
    radial-gradient(circle at 112% -8%, rgba(94, 229, 157, .24) 0%, rgba(94, 229, 157, 0) 40%),
    linear-gradient(155deg, #10271c 0%, #173327 54%, #1d4231 100%);
  border: 1px solid rgba(105, 203, 144, .25);
  border-radius: 16px;
  box-shadow: 0 18px 36px rgba(13, 49, 31, .2);
  animation: manualRailIn .46s cubic-bezier(.2, .78, .24, 1) both;
}

.manual-rail-orbit {
  position: absolute;
  top: -45px;
  right: -54px;
  width: 142px;
  height: 142px;
  pointer-events: none;
  border: 1px solid rgba(129, 235, 170, .14);
  border-radius: 50%;

  &::after {
    position: absolute;
    inset: 18px;
    content: "";
    border: 1px dashed rgba(129, 235, 170, .11);
    border-radius: inherit;
    animation: manualOrbitSpin 28s linear infinite;
  }
}

.manual-rail-head {
  position: relative;
  z-index: 1;
  padding-bottom: 13px;
  border-bottom: 1px solid rgba(220, 248, 231, .1);

  h3 {
    margin: 7px 0 4px;
    font-size: 16px;
    font-weight: 760;
    line-height: 1.3;
    color: #f5fff8;
  }

  p {
    margin: 0;
    font-size: 10px;
    line-height: 1.6;
    color: rgba(226, 247, 234, .62);
  }
}

.manual-rail-kicker {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  font-size: 8px;
  font-weight: 760;
  letter-spacing: .1em;
  color: #73e1a4;

  i {
    font-size: 10px;
  }
}

.manual-completion {
  display: flex;
  gap: 11px;
  align-items: center;
  padding: 13px 0 12px;
  border-bottom: 1px solid rgba(220, 248, 231, .1);
}

.manual-progress-dial {
  position: relative;
  display: grid;
  flex: 0 0 58px;
  width: 58px;
  height: 58px;
  padding: 4px;
  background: conic-gradient(#5ee59d var(--manual-progress, 0deg), rgba(255, 255, 255, .13) 0);
  border-radius: 50%;
  box-shadow: 0 0 22px rgba(72, 221, 139, .13);
  transition: background .42s ease;
  place-items: center;

  &::before {
    position: absolute;
    inset: 4px;
    content: "";
    background: #173327;
    border-radius: 50%;
  }

  span {
    position: relative;
    z-index: 1;
    font-size: 16px;
    font-weight: 760;
    color: #f4fff8;
  }

  small {
    margin-left: 1px;
    font-size: 8px;
    font-weight: 600;
    color: rgba(229, 253, 238, .58);
  }
}

.manual-completion-copy {
  display: grid;
  gap: 3px;
  min-width: 0;

  strong {
    font-size: 11px;
    color: #e9fff1;
  }

  small {
    font-size: 9px;
    line-height: 1.5;
    color: rgba(226, 247, 234, .55);
  }
}

.manual-step-caption {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 7px 0;
  font-size: 9px;
  font-weight: 650;
  color: rgba(229, 253, 238, .58);

  small {
    font-size: 8px;
    font-weight: 500;
    color: rgba(114, 225, 160, .72);
  }
}

.manual-step-nav {
  position: relative;
  display: grid;
  gap: 4px;
  padding: 7px 0 4px;

  /* 细线只负责串起五个节点，当前分区的强调仍由按钮自身表达。 */
  &::before {
    position: absolute;
    top: 24px;
    bottom: 22px;
    left: 18px;
    width: 1px;
    content: "";
    background: linear-gradient(180deg, rgba(115, 225, 160, .3), rgba(115, 225, 160, .08));
  }
}

.manual-step-link {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 25px minmax(0, 1fr) 12px;
  gap: 8px;
  align-items: center;
  width: 100%;
  padding: 7px 7px 7px 6px;
  color: rgba(227, 247, 235, .7);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 9px;
  transition: color .2s ease, background-color .2s ease, transform .24s cubic-bezier(.22, .8, .32, 1);

  &:hover,
  &:focus-visible {
    color: #f5fff8;
    background: rgba(110, 225, 157, .1);
    outline: 0;
    transform: translateX(2px);

    .manual-step-arrow {
      opacity: 1;
      transform: translateX(1px);
    }

    .manual-step-dot {
      background: rgba(94, 229, 157, .2);
    }
  }

  &.is-ready {
    color: #dfffea;

    .manual-step-dot {
      color: #0d3420;
      background: #67e6a1;
      border-color: rgba(139, 255, 187, .55);
      box-shadow: 0 0 13px rgba(94, 229, 157, .25);
    }
  }

  &.is-active {
    color: #f8fffb;
    background: linear-gradient(90deg, rgba(94, 229, 157, .2) 0%, rgba(94, 229, 157, .075) 100%);
    box-shadow: inset 0 0 0 1px rgba(139, 245, 183, .18);
    transform: translateX(2px);

    &::before {
      position: absolute;
      top: 8px;
      bottom: 8px;
      left: 0;
      width: 2px;
      content: "";
      background: linear-gradient(180deg, #8bf2b8 0%, #45d887 100%);
      border-radius: 999px;
      box-shadow: 0 0 10px rgba(94, 229, 157, .35);
    }

    .manual-step-dot {
      color: #0d3420;
      background: #8bf2b8;
      border-color: rgba(181, 255, 210, .72);
      box-shadow: 0 0 0 3px rgba(94, 229, 157, .12), 0 0 16px rgba(94, 229, 157, .32);
      transform: scale(1.04);

      &::after {
        position: absolute;
        inset: -5px;
        content: "";
        border: 1px solid rgba(139, 242, 184, .5);
        border-radius: 11px;
        animation: manualStepPulse 1.9s ease-out infinite;
      }
    }

    .manual-step-copy small {
      color: rgba(235, 255, 243, .73);
    }

    .manual-step-arrow {
      opacity: 1;
      transform: translateX(2px);
    }
  }

  /* 选填节点保留绿色主路径，仅用虚线、浅金激活态提示“可跳过”。 */
  &.is-optional {
    .manual-step-dot {
      border-style: dashed;
    }

    &.is-ready .manual-step-dot {
      color: #51360e;
      background: #ffd88f;
      border-color: rgba(255, 224, 164, .72);
      box-shadow: 0 0 13px rgba(236, 186, 89, .2);
    }

    &.is-active {
      background: linear-gradient(90deg, rgba(240, 193, 98, .18) 0%, rgba(240, 193, 98, .055) 100%);
      box-shadow: inset 0 0 0 1px rgba(255, 218, 143, .18);

      &::before {
        background: linear-gradient(180deg, #ffe0a1 0%, #e7b653 100%);
        box-shadow: 0 0 10px rgba(236, 186, 89, .3);
      }

      .manual-step-dot {
        color: #4f350f;
        background: #ffd88f;
        border-color: rgba(255, 224, 164, .8);
        box-shadow: 0 0 0 3px rgba(236, 186, 89, .1), 0 0 15px rgba(236, 186, 89, .26);

        &::after {
          border-color: rgba(255, 218, 143, .5);
        }
      }
    }
  }
}

.manual-step-dot {
  position: relative;
  z-index: 2;
  display: grid;
  width: 25px;
  height: 25px;
  font-size: 9px;
  font-weight: 760;
  color: #8de8b3;
  background: #17352a;
  border: 1px solid rgba(120, 227, 164, .2);
  border-radius: 8px;
  transition: color .2s ease, background-color .2s ease, border-color .2s ease, box-shadow .2s ease;
  place-items: center;

  i {
    font-size: 11px;
    animation: manualCheckIn .28s cubic-bezier(.2, .8, .3, 1.4) both;
  }
}

.manual-step-copy {
  display: grid;
  gap: 1px;
  min-width: 0;

  strong {
    font-size: 10px;
    font-weight: 650;
  }

  small {
    overflow: hidden;
    font-size: 8px;
    line-height: 1.4;
    color: rgba(222, 245, 231, .42);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.manual-step-arrow {
  font-size: 10px;
  opacity: 0;
  transition: opacity .2s ease, transform .2s ease;
}

.manual-live-panel {
  padding: 11px 10px 9px;
  margin-top: 7px;
  background: rgba(255, 255, 255, .055);
  border: 1px solid rgba(137, 231, 173, .13);
  border-radius: 11px;
  backdrop-filter: blur(6px);
}

.manual-live-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 7px;
  margin-bottom: 4px;
  border-bottom: 1px solid rgba(219, 249, 229, .08);

  span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    font-size: 9px;
    font-weight: 650;
    color: #dffff0;
  }

  small {
    font-size: 8px;
    color: rgba(222, 245, 231, .4);
  }
}

.manual-live-dot {
  width: 5px;
  height: 5px;
  background: #63e69f;
  border-radius: 50%;
  box-shadow: 0 0 0 0 rgba(99, 230, 159, .38);
  animation: manualLivePulse 2.2s ease-out infinite;
}

.manual-live-row {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
  padding: 4px 0;

  span {
    font-size: 8px;
    color: rgba(223, 247, 232, .5);
  }

  strong {
    overflow: hidden;
    font-size: 11px;
    font-weight: 720;
    color: #ebfff4;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.manual-rail-note {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  margin: 10px 0 0;
  font-size: 8px;
  line-height: 1.5;
  color: rgba(222, 245, 231, .38);
}

.manual-workbench {
  min-width: 0;
}

.manual-stage-anchor {
  width: 1px;
  height: 1px;
  margin-top: -1px;
  pointer-events: none;
}

.manual-stage-card {
  scroll-margin-top: 8px;
}

/* 必填、选填、只读、自动等状态统一使用同一套胶囊提示，差异只通过语义色变体表达。 */
.manual-status-tip {
  display: inline-flex;
  flex-shrink: 0;
  gap: 4px;
  align-items: center;
  padding: 2px 8px;
  margin-left: auto;
  font-size: 10px;
  font-weight: 650;
  font-style: normal;
  line-height: 1.5;
  white-space: nowrap;
  color: #778a80;
  background: #f6f9f7;
  border: 1px solid #e6ece8;
  border-radius: 999px;
  transition: color .2s ease, background-color .2s ease, border-color .2s ease,
    box-shadow .22s ease, transform .22s cubic-bezier(.22, .8, .32, 1);

  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 5px 12px rgba(39, 118, 76, .12);
  }

  &.is-required {
    color: #b85f4d;
    background: #fff4ef;
    border-color: #f4d8cd;
  }

  &.is-auto {
    color: #218e58;
    background: #edf9f2;
    border-color: #ccebda;
  }

  &.is-linked {
    color: #9b6e25;
    background: #fff9ed;
    border-color: #f0e2c2;
  }

  &.is-readonly {
    color: #667a70;
    background: #f3f7f5;
    border-color: #e1e9e4;
  }

  &.is-summary {
    color: #477e67;
    background: #f0f8f4;
    border-color: #dcece4;
  }

  &.is-optional {
    color: #7c8c84;
    background: #f7f9f8;
    border-color: #e5ebe7;
  }

  &.is-ready {
    color: #258b58;
    background: #edf9f2;
    border-color: #cfeadd;
  }

  &.is-optional:not(.is-ready) {
    color: #8c7a5e;
    background: #fbf8f2;
    border-color: #eee5d5;
  }
}

.manual-title-field {
  display: grid;
  gap: 9px;
  padding: 13px 14px;
  background: linear-gradient(135deg, #fbfefc 0%, #f5fbf7 100%);
  border: 1px solid #deede5;
  border-radius: 12px;
  transition: border-color .22s ease, background-color .22s ease, box-shadow .24s ease, transform .24s ease;

  &:focus-within {
    background: #fff;
    border-color: #8dd6ac;
    box-shadow: 0 9px 22px rgba(38, 145, 91, .09);
    transform: translateY(-1px);
  }

  &.is-filled {
    border-color: #cfe8db;
  }
}

.manual-field-label {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: flex-start;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 650;
  color: #365848;

  small {
    display: block;
    margin-top: 2px;
    font-size: 10px;
    font-weight: 400;
    color: #8b9b92;
  }
}

.manual-title-label {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;

  >.el-tooltip {
    display: inline-flex;
    margin-left: 0;
  }

  .manual-status-tip {
    margin-left: 0;
  }
}

.manual-field-label-copy {
  display: grid;
  gap: 1px;
  min-width: 0;
}

.manual-title-input {
  ::v-deep .el-input__inner {
    height: 38px;
    line-height: 38px;
    color: #29483a;
    background: rgba(255, 255, 255, .9);
    border-color: #dcebe3;
    border-radius: 9px;
    transition: border-color .2s ease, box-shadow .2s ease, background-color .2s ease;
  }

  ::v-deep .el-input__inner:focus {
    background: #fff;
    border-color: #63c98c;
    box-shadow: 0 0 0 3px rgba(46, 204, 113, .09);
  }
}

.manual-view-title {
  display: grid;
  gap: 4px;
  padding: 13px 14px;
  margin-bottom: 4px;
  background: linear-gradient(135deg, #f5fcf8 0%, #fff 100%);
  border: 1px solid #dfeee6;
  border-left: 3px solid #56c882;
  border-radius: 10px;

  span {
    font-size: 9px;
    font-weight: 650;
    letter-spacing: .08em;
    color: #7f9288;
  }

  strong {
    font-size: 17px;
    font-weight: 750;
    line-height: 1.4;
    color: #263d31;
    overflow-wrap: anywhere;
  }
}

.manual-overview-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 15px;
}

.manual-overview-card {
  position: relative;
  min-width: 0;
  padding: 11px 11px 10px;
  overflow: hidden;
  background: #fbfdfc;
  border: 1px solid #e2eee7;
  border-radius: 11px;
  transition: border-color .22s ease, box-shadow .22s ease, transform .24s cubic-bezier(.22, .8, .32, 1);

  &::before {
    position: absolute;
    top: 0;
    right: 12px;
    left: 12px;
    height: 2px;
    content: "";
    background: linear-gradient(90deg, rgba(46, 204, 113, .55), rgba(46, 204, 113, 0));
    opacity: 0;
    transition: opacity .22s ease;
  }

  &:hover {
    border-color: #c5e5d3;
    box-shadow: 0 8px 19px rgba(46, 136, 88, .08);
    transform: translateY(-2px);

    &::before {
      opacity: 1;
    }
  }

  &.is-primary {
    background: linear-gradient(145deg, #edfaf3 0%, #f8fffb 100%);
    border-color: #c9e9d7;
  }

  &.is-matches {
    background: linear-gradient(145deg, #fbfdfc 0%, #f6fbf8 100%);
  }

  &.is-principal {
    background: linear-gradient(145deg, #fffaf2 0%, #fffdf9 100%);
    border-color: #eee4d2;
  }

  &.is-image {
    background: linear-gradient(145deg, #fcfaf4 0%, #fffdfa 100%);
    border-color: #ece4d5;
  }

  header {
    display: flex;
    gap: 6px;
    align-items: center;
    min-width: 0;
    font-size: 10px;
    color: #648071;
  }

  header>span:not(.manual-overview-icon) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  header>.el-tooltip {
    display: inline-flex;
    margin-left: auto;
  }

  .manual-status-tip {
    padding: 1px 6px;
    font-size: 9px;
  }

  strong {
    display: block;
    font-size: 21px;
    font-weight: 760;
    line-height: 1.25;
    color: #24533d;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    min-height: 28px;
    margin-top: 4px;
    font-size: 10px;
    line-height: 1.5;
    color: #8b9a92;
  }
}

.manual-overview-icon {
  display: grid;
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  font-size: 10px;
  color: #2c9f64;
  background: #e8f8ef;
  border-radius: 7px;
  place-items: center;
}

.manual-overview-value {
  display: flex;
  gap: 3px;
  align-items: baseline;
  margin-top: 7px;

  em {
    font-size: 9px;
    font-style: normal;
    font-weight: 600;
    color: #87978e;
  }
}

.manual-match-list {
  display: grid;
  gap: 12px;
}

.manual-match-card {
  position: relative;
  padding: 14px;
  overflow: hidden;
  background: linear-gradient(150deg, #fbfefc 0%, #f6fcf8 58%, #fbfaf5 100%);
  border: 1px solid #dcece3;
  border-radius: 13px;
  box-shadow: 0 5px 16px rgba(37, 113, 72, .035);
  transition: border-color .24s ease, box-shadow .24s ease, transform .26s cubic-bezier(.22, .8, .32, 1);

  &::before {
    position: absolute;
    top: 14px;
    bottom: 14px;
    left: 0;
    width: 2px;
    content: "";
    background: linear-gradient(180deg, #64d493 0%, rgba(100, 212, 147, .08) 100%);
    border-radius: 0 2px 2px 0;
    opacity: .7;
    transition: opacity .22s ease, transform .26s ease;
  }

  &::after {
    position: absolute;
    top: -35%;
    bottom: -35%;
    left: -24%;
    width: 18%;
    pointer-events: none;
    content: "";
    background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, .64), rgba(255, 255, 255, 0));
    opacity: 0;
    transform: skewX(-18deg);
    transition: left .58s cubic-bezier(.2, .72, .28, 1), opacity .22s ease;
  }

  &:hover,
  &:focus-within {
    border-color: #b6dec7;
    box-shadow: 0 12px 26px rgba(37, 124, 78, .09);
    transform: translateY(-2px);

    &::before {
      opacity: 1;
      transform: scaleY(1.06);
    }

    &::after {
      left: 112%;
      opacity: .8;
    }
  }
}

.manual-match-head {
  display: flex;
  gap: 11px;
  align-items: flex-start;
}

.manual-match-index {
  display: grid;
  flex: 0 0 33px;
  width: 33px;
  height: 33px;
  font-size: 11px;
  font-weight: 750;
  color: #f3fff8;
  background: linear-gradient(145deg, #45bd7a 0%, #238c58 100%);
  box-shadow: 0 5px 13px rgba(39, 147, 91, .18);
  border-radius: 10px;
  place-items: center;
}

.manual-match-copy {
  min-width: 0;
  flex: 1;

  strong {
    display: block;
    overflow: hidden;
    font-size: 13px;
    font-weight: 700;
    color: #2e493c;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: help;
  }

  small {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 5px;
    font-size: 10px;
    color: #879990;
  }
}

.manual-match-head-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
  align-items: center;
  margin-left: auto;
}

.manual-match-remove {
  padding: 4px;
  color: #9b7768;

  &:hover,
  &:focus {
    color: #d06958;
  }
}

.manual-odds-loading,
.manual-odds-error {
  display: flex;
  gap: 7px;
  align-items: center;
  padding: 10px 12px;
  margin-top: 12px;
  font-size: 12px;
  border-radius: 9px;
}

.manual-odds-loading {
  color: #4a7c63;
  background: #f0faf4;
  border: 1px solid #dcefe4;
}

.manual-odds-error {
  color: #9a6545;
  background: #fff8f1;
  border: 1px solid #f1dfd0;
}

.manual-odds-options {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 7px;
  margin-top: 12px;
}

.manual-odds-option {
  position: relative;
  display: grid;
  gap: 2px;
  align-content: center;
  min-width: 0;
  min-height: 66px;
  padding: 8px 5px;
  color: #53675d;
  text-align: center;
  cursor: pointer;
  background: #fff;
  border: 1px solid #e4eee8;
  border-radius: 10px;
  transition: border-color .18s ease, background-color .18s ease, box-shadow .18s ease, transform .18s ease;

  &:hover:not(:disabled) {
    border-color: #8fd7ad;
    box-shadow: 0 6px 14px rgba(46, 160, 98, .1);
    transform: translateY(-1px);
  }

  &.is-active {
    color: #1d7349;
    background: linear-gradient(145deg, #effcf4 0%, #e2f8ea 100%);
    border-color: #63c98c;
    box-shadow: 0 0 0 2px rgba(46, 204, 113, .11);
  }

  &.is-unavailable {
    color: #b0bbb5;
    cursor: not-allowed;
    background: #fafcfb;
  }

  >i {
    position: absolute;
    top: 4px;
    right: 5px;
    font-size: 11px;
    color: #2ecc71;
  }

  strong {
    font-size: 13px;
    font-weight: 730;
  }

  small {
    overflow: hidden;
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.manual-odds-code {
  font-size: 9px;
  font-weight: 760;
  letter-spacing: .08em;
  opacity: .64;
}

.manual-selection-summary {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 11px;
  margin-top: 9px;
  font-size: 11px;
  color: #628072;
  background: #f6fbf8;
  border-radius: 8px;

  span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
  }

  strong {
    font-size: 13px;
    color: #2d7c54;
  }
}

.manual-match-empty {
  display: grid;
  place-items: center;
  padding: 30px 20px;
  text-align: center;
  background: #fbfdfc;
  border: 1px dashed #dcebe3;
  border-radius: 12px;

  strong {
    margin-top: 10px;
    font-size: 13px;
    color: #4f6b5d;
  }

  p {
    max-width: 420px;
    margin: 5px 0 0;
    font-size: 11px;
    line-height: 1.6;
    color: #8a9a91;
  }
}

.manual-match-empty-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  font-size: 19px;
  color: #50a877;
  background: #edf9f2;
  border-radius: 12px;
}

.manual-metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.manual-metric-grid.is-equation {
  grid-template-columns: minmax(0, 1fr) 18px minmax(0, 1fr) 18px minmax(0, 1fr);
  gap: 8px;
  align-items: stretch;
}

/* 每个字段与其后的运算符共享一个 fragment，用 display:contents 保持原五列网格布局。 */
.manual-equation-fragment {
  display: contents;
}

.manual-equation-operator {
  display: grid;
  align-self: center;
  width: 18px;
  height: 28px;
  font-size: 15px;
  font-weight: 720;
  line-height: 1;
  color: #74a88a;
  background: linear-gradient(180deg, rgba(240, 249, 244, .9), rgba(248, 252, 250, .9));
  border-radius: 7px;
  place-items: center;
}

.manual-metric-field {
  display: grid;
  gap: 7px;
  min-width: 0;
  padding: 11px;
  background: linear-gradient(145deg, #fbfefc 0%, #f5fbf7 100%);
  border: 1px solid #dfede6;
  border-radius: 11px;
  transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;

  &:focus-within {
    border-color: #74cc99;
    box-shadow: 0 8px 20px rgba(46, 170, 104, .1);
    transform: translateY(-1px);
  }

  &.is-readonly {
    background: repeating-linear-gradient(135deg, #f8fbf9 0, #f8fbf9 7px, #f5f9f7 7px, #f5f9f7 14px);
    border-color: #dce8e1;

    ::v-deep .el-input__inner {
      color: #547166;
      cursor: default;
      background: #f6faf8;
    }

    .manual-readonly-icon {
      font-size: 11px;
      color: #8ca197;
    }
  }

  &.is-auto {
    border-color: #7bd29e;
    background: linear-gradient(145deg, #f2fcf6 0%, #e8f8ef 100%);
    animation: manualMetricGlow .55s ease both;

    .manual-status-tip.is-auto {
      animation: manualStatusPulse .55s ease both;
    }
  }

  >span {
    font-size: 12px;
    font-weight: 650;
    color: #365848;
  }

  small {
    margin-left: 4px;
    font-size: 9px;
    font-weight: 400;
    color: #8b9b92;
  }
}

.manual-metric-label {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  justify-content: space-between;
  min-width: 0;

  >span {
    min-width: 0;
  }

  .manual-status-tip {
    margin-top: -1px;
  }
}

.manual-data-source {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 16px;
  align-items: center;
  padding: 8px 10px;
  margin-top: 10px;
  font-size: 10px;
  line-height: 1.55;
  color: #527562;
  background: rgba(245, 251, 247, .9);
  border: 1px solid #dfeee6;
  border-left: 3px solid #79cfa0;
  border-radius: 8px;

  span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
  }

  i {
    color: #48ae78;
  }

  &.is-neutral {
    color: #6c7c74;
    background: #f8faf9;
    border-color: #e6ece8;
    border-left-color: #b7c7bf;

    i {
      color: #84978d;
    }
  }
}

.manual-calc-note {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 8px 10px;
  margin-top: 9px;
  font-size: 11px;
  color: #337c55;
  background: #effaf4;
  border: 1px solid #d5efe0;
  border-radius: 8px;
}

.manual-footer-tip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  margin-right: auto;
  font-size: 10px;
  color: #89988f;
}

.manual-note-enter-active,
.manual-note-leave-active {
  transition: opacity .2s ease, transform .2s ease;
}

.manual-note-enter,
.manual-note-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.manual-match-enter-active,
.manual-match-leave-active {
  transition: opacity .24s ease, transform .24s ease;
}

.manual-match-enter,
.manual-match-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@keyframes manualMetricGlow {
  0% {
    box-shadow: 0 0 0 rgba(46, 204, 113, 0);
  }

  45% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, .1);
  }

  100% {
    box-shadow: 0 0 0 rgba(46, 204, 113, 0);
  }
}

@keyframes manualRailIn {
  from {
    opacity: 0;
    transform: translateX(-9px);
  }

  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes manualOrbitSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes manualLivePulse {
  0% {
    box-shadow: 0 0 0 0 rgba(99, 230, 159, .34);
  }

  62% {
    box-shadow: 0 0 0 5px rgba(99, 230, 159, 0);
  }

  100% {
    box-shadow: 0 0 0 0 rgba(99, 230, 159, 0);
  }
}

@keyframes manualCheckIn {
  from {
    opacity: 0;
    transform: scale(.62) rotate(-12deg);
  }

  to {
    opacity: 1;
    transform: scale(1) rotate(0);
  }
}

@keyframes manualStepPulse {
  0% {
    opacity: .7;
    transform: scale(.9);
  }

  70% {
    opacity: 0;
    transform: scale(1.24);
  }

  100% {
    opacity: 0;
    transform: scale(1.24);
  }
}

@keyframes manualStatusPulse {
  0% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, .18);
  }

  60% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, 0);
  }

  100% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, 0);
  }
}

@media screen and (max-width: 980px) {
  .manual-overview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .manual-odds-options {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media screen and (max-width: 860px) {
  .manual-workspace {
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .manual-rail {
    position: static;
  }

  .manual-step-nav {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;

    &::before {
      display: none;
    }
  }

  .manual-step-link {
    grid-template-columns: 25px minmax(0, 1fr);
  }

  .manual-step-arrow {
    display: none;
  }
}

@media screen and (max-width: 680px) {
  .manual-overview-grid {
    grid-template-columns: 1fr;
  }

  .manual-metric-grid,
  .manual-metric-grid.is-equation {
    grid-template-columns: 1fr;
  }

  .manual-equation-operator {
    display: none;
  }

  .manual-step-copy small {
    display: none;
  }

  .manual-title-field {
    padding: 11px;
  }

  .manual-match-head {
    flex-wrap: wrap;
  }

  .manual-match-head-actions {
    width: 100%;
    justify-content: flex-end;
  }
}

@media (prefers-reduced-motion: reduce) {

  .manual-rail,
  .manual-rail-orbit::after,
  .manual-live-dot,
  .manual-step-dot i,
  .manual-step-link.is-active .manual-step-dot::after,
  .manual-metric-field.is-auto,
  .manual-metric-field.is-auto .manual-status-tip.is-auto {
    animation: none;
  }
}
</style>
