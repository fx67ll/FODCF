<template>
  <!-- 方案内手动补充回报组合：新增、编辑与只读查看共用同一侧弹窗。 -->
  <dortmund-detail-drawer :visible.sync="drawerVisible" :title="drawerTitle" :subtitle="drawerSubtitle"
    icon="el-icon-magic-stick" tone="green" size="980px" feature="plan" :level="2" :shifted="matchSelectorVisible">
    <dortmund-detail-card title="组合概况" icon="el-icon-collection-tag" tone="green"
      :subtitle="editable ? '填写标题并挑选比赛倍率，三项预计口径会按所选倍率自动收敛' : '查看组合标题、预计与实际执行口径'">
      <div v-if="editable" class="manual-title-field">
        <span class="manual-field-label">组合标题 <em>必填</em></span>
        <el-input v-model="form.combinationTitle" clearable maxlength="128" show-word-limit placeholder="例如：周末双场稳健组合" />
      </div>
      <div v-else class="manual-view-title">{{ form.combinationTitle || '未命名手动补充组合' }}</div>

      <div class="manual-overview-grid">
        <article class="manual-overview-card is-primary">
          <span><i class="el-icon-s-operation"></i>组合倍率</span>
          <strong>{{ formattedCombinedOdds || '待选择' }}</strong>
          <small>全部明细倍率连乘，最多 6 位小数</small>
        </article>
        <article class="manual-overview-card">
          <span><i class="el-icon-football"></i>比赛数量</span>
          <strong>{{ form.matches.length }} / {{ MATCH_LIMIT }}</strong>
          <small>同一组合内每场比赛只能选择一次</small>
        </article>
        <article class="manual-overview-card">
          <span><i class="el-icon-coin"></i>推算本金</span>
          <strong>{{ formattedExpectedPrincipal || '待填写' }}</strong>
          <small>预计回报减去偏差金额</small>
        </article>
        <article class="manual-overview-card is-image">
          <span><i class="el-icon-picture-outline"></i>凭证图片</span>
          <strong>{{ imageTotal }} 张</strong>
          <small>每条比赛倍率明细最多 3 张</small>
        </article>
      </div>
    </dortmund-detail-card>

    <dortmund-detail-card title="比赛倍率明细" icon="el-icon-connection" tone="green"
      :subtitle="`${form.matches.length} 条选择，至少 1 条、最多 ${MATCH_LIMIT} 条`">
      <template slot="extra">
        <el-button v-if="editable" type="success" plain size="mini" icon="el-icon-plus"
          @click="matchSelectorVisible = true">选择比赛</el-button>
      </template>

      <div v-if="!form.matches.length" class="manual-match-empty">
        <span class="manual-match-empty-icon"><i class="el-icon-football"></i></span>
        <strong>{{ editable ? '还没有选择比赛倍率' : '该组合没有比赛倍率明细' }}</strong>
        <p v-if="editable">从已有比赛中选择当前有效倍率，至少选择一场即可继续填写预计口径。</p>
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
            <el-button v-if="editable" type="text" class="manual-match-remove" icon="el-icon-delete" title="移除该场比赛"
              @click="removeMatch(index)" />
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

          <section class="manual-item-images">
            <div class="manual-item-images-head">
              <span><i class="el-icon-picture-outline"></i>已购凭证</span>
              <small>{{ item.images.length }} / 3</small>
            </div>
            <div class="manual-image-grid">
              <div v-for="image in item.images" :key="image.imageId" class="manual-image-tile">
                <el-image class="manual-image-thumb" :src="resolveImageUrl(image.objectKey)" fit="cover"
                  :preview-src-list="item.images.map((row) => resolveImageUrl(row.objectKey))" />
                <button v-if="editable && isSavedItem(item)" type="button" class="manual-image-delete"
                  :class="{ 'is-busy': deletingImageId === image.imageId }" title="删除凭证图片"
                  @click="handleDeleteImage(item, image)">
                  <i :class="deletingImageId === image.imageId ? 'el-icon-loading' : 'el-icon-close'"></i>
                </button>
              </div>
              <el-upload v-if="canUploadImage(item)" class="manual-image-uploader" :action="itemUploadAction(item)"
                :headers="uploadHeaders" :show-file-list="false" :multiple="false"
                :before-upload="(file) => beforeUploadImage(item, file)"
                :on-success="(response, file, fileList) => handleUploadSuccess(item, response, file, fileList)"
                :on-error="(error, file, fileList) => handleUploadError(item, error, file, fileList)">
                <span class="manual-image-upload-tile" :class="{ 'is-busy': item.uploading }">
                  <i :class="item.uploading ? 'el-icon-loading' : 'el-icon-plus'"></i>
                  <small>{{ item.uploading ? '上传中' : '上传图片' }}</small>
                </span>
              </el-upload>
            </div>
            <p class="manual-image-tip">
              <i class="el-icon-info"></i>
              <span v-if="!editable">凭证图片随方案详情只读展示。</span>
              <span v-else-if="!isSavedCombination">保存方案后，才能为这条组合的比赛倍率上传凭证图片。</span>
              <span v-else-if="!isSavedItem(item)">保存方案后，这条新增明细才能上传凭证图片。</span>
              <span v-else>更换比赛倍率或移除明细时，对应凭证会随保存自动转入回收流程。</span>
            </p>
          </section>
        </article>
      </transition-group>
    </dortmund-detail-card>

    <dortmund-detail-card title="预计口径" icon="el-icon-data-line" tone="green"
      :subtitle="expectedTip || '填写预计回报或偏差金额，剩余金额自动推算'">
      <div class="manual-metric-grid">
        <label class="manual-metric-field">
          <span>预计回报 <small>结算前预期返还</small></span>
          <el-input :value="form.estimatedReturn" :disabled="!editable" inputmode="decimal" placeholder="如 325.00"
            @input="handleExpectedInput('estimatedReturn', $event)">
            <template slot="append">元</template>
          </el-input>
        </label>
        <label class="manual-metric-field">
          <span>偏差金额 <small>预计回报减本金</small></span>
          <el-input :value="form.deviationAmount" :disabled="!editable" inputmode="decimal" placeholder="如 225.00"
            @input="handleExpectedInput('deviationAmount', $event)">
            <template slot="append">元</template>
          </el-input>
        </label>
        <label class="manual-metric-field is-readonly">
          <span>推算本金 <small>自动计算，不单独保存</small></span>
          <el-input :value="formattedExpectedPrincipal" readonly placeholder="等待预计口径" />
        </label>
      </div>
      <transition name="manual-note">
        <div v-if="expectedAutoNote" class="manual-calc-note"><i class="el-icon-magic-stick"></i>{{ expectedAutoNote }}
        </div>
      </transition>
    </dortmund-detail-card>

    <dortmund-detail-card title="实际口径" icon="el-icon-coin" tone="green" subtitle="选填；任意两项填写后自动推算第三项，全部留空表示暂不贡献方案实际汇总">
      <div class="manual-metric-grid">
        <label v-for="field in actualFields" :key="field.key" class="manual-metric-field"
          :class="{ 'is-auto': autoActualField === field.key }">
          <span>{{ field.label }} <small>{{ field.hint }}</small></span>
          <el-input :value="form[field.key]" :disabled="!editable" inputmode="decimal" :placeholder="field.placeholder"
            @input="handleActualInput(field.key, $event)">
            <template slot="append">{{ field.unit }}</template>
          </el-input>
        </label>
      </div>
      <transition name="manual-note">
        <div v-if="actualAutoNote" class="manual-calc-note"><i class="el-icon-magic-stick"></i>{{ actualAutoNote }}
        </div>
      </transition>
    </dortmund-detail-card>

    <!-- 复用多特通用比赛选择器，只允许选择当前存在有效倍率的比赛。 -->
    <dortmund-match-selector-modal :visible.sync="matchSelectorVisible" multiple require-active-odds
      :max-count="MATCH_LIMIT" :selected-items="form.matches" @confirm="handleMatchSelectorConfirm" />

    <template slot="footer">
      <span class="manual-footer-tip">
        <i class="el-icon-info"></i>手动补充组合仅在当前方案内可见，不会进入回报组合工作台。
      </span>
      <el-button class="dortmund-theme-cancel" @click="drawerVisible = false">取消</el-button>
      <el-button v-if="editable" type="success" class="dortmund-theme-confirm" icon="el-icon-check"
        @click="submitForm">确定</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import { getToken } from "@/utils/common/auth";
import { getActiveOdds } from "@/api/fx67ll/dortmund/odds";
import { removeManualCombinationImage } from "@/api/fx67ll/dortmund/plan";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundMatchSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundMatchSelectorModal/index";
import { ODDS_MATRIX_ROWS } from "@/views/fx67ll/dortmund/other/utils/odds";
import { DORTMUND_IMAGE_LIMITS } from "@/views/fx67ll/dortmund/other/config/moduleConfig";

const MATCH_LIMIT = 8;

const ACTUAL_FIELDS = Object.freeze([
  { key: "actualPrincipal", label: "实际本金", hint: "实际投入金额", unit: "元", placeholder: "如 100.00", scale: 2 },
  { key: "actualOdds", label: "实际倍率", hint: "实际组合倍率", unit: "倍", placeholder: "如 3.250000", scale: 6 },
  { key: "actualReturn", label: "实际回报", hint: "实际结算返还", unit: "元", placeholder: "如 325.00", scale: 2 },
]);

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

export default {
  name: "DortmundManualCombinationDrawer",
  components: { DortmundDetailCard, DortmundDetailDrawer, DortmundMatchSelectorModal },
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
      deletingImageId: null,
      uploadHeaders: { Authorization: "Bearer " + getToken() },
    };
  },
  computed: {
    editable() {
      return this.mode === "edit";
    },
    drawerVisible: {
      get() { return this.visible; },
      set(value) { this.$emit("update:visible", value); },
    },
    drawerTitle() {
      if (!this.editable) return "手动补充组合详情";
      return this.form.combinationId ? "编辑手动补充组合" : "新增手动补充组合";
    },
    drawerSubtitle() {
      return this.editable
        ? "从既有比赛倍率中挑选明细，并按方案口径维护预计与实际数据"
        : "查看组合明细、预计口径、实际执行数据与已购凭证";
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
    imageTotal() {
      return this.form.matches.reduce((total, item) => total + (item.images || []).length, 0);
    },
    isSavedCombination() {
      return Boolean(this.planId && this.form.combinationId);
    },
  },
  watch: {
    visible(value) {
      if (!value) return;
      this.resetForm();
      if (this.editable) {
        this.form.matches.forEach((item) => this.loadActiveOdds(item));
      }
    },
    combinedOdds() {
      this.syncExpectedFromLastField();
    },
  },
  methods: {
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
        uploading: false,
        images: Array.isArray(value.images) ? value.images.slice() : [],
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
    isSavedItem(item) {
      return Boolean(this.isSavedCombination && item.itemId);
    },
    canUploadImage(item) {
      return this.editable && this.isSavedItem(item) && (item.images || []).length < 3 && !item.uploading;
    },
    itemUploadAction(item) {
      return process.env.VUE_APP_BASE_API + "/dortmund/plan/" + this.planId
        + "/manual-combination/" + this.form.combinationId + "/item/" + item.itemId + "/image";
    },
    resolveImageUrl(objectKey) {
      return objectKey ? process.env.VUE_APP_BASE_API + objectKey : "";
    },
    beforeUploadImage(item, file) {
      const extension = String(file.name || "").split(".").pop().toLowerCase();
      if (!["bmp", "gif", "jpg", "jpeg", "png"].includes(extension)) {
        this.$modal.msgError("仅支持 JPG、JPEG、PNG、GIF、BMP 格式图片");
        return false;
      }
      if (file.size / 1024 / 1024 > DORTMUND_IMAGE_LIMITS.maxSizeMb) {
        this.$modal.msgError(`上传图片大小不能超过 ${DORTMUND_IMAGE_LIMITS.maxSizeMb}MB`);
        return false;
      }
      if ((item.images || []).length >= 3) {
        this.$modal.msgError("每条比赛倍率明细最多上传 3 张图片");
        return false;
      }
      item.uploading = true;
      return true;
    },
    handleUploadSuccess(item, response, file, fileList) {
      item.uploading = false;
      if (response && response.code === 200 && response.data && response.data.imageId) {
        item.images.push(response.data);
        this.$modal.msgSuccess("凭证图片已上传");
        this.$emit("image-changed", { combinationId: this.form.combinationId, itemId: item.itemId });
        return;
      }
      if (Array.isArray(fileList)) fileList.splice(0, fileList.length);
      this.$modal.msgError((response && response.msg) || "上传凭证图片失败");
    },
    handleUploadError(item, error, file, fileList) {
      item.uploading = false;
      if (Array.isArray(fileList)) fileList.splice(0, fileList.length);
      this.$modal.msgError((error && error.message) || "上传凭证图片失败，请重试");
    },
    handleDeleteImage(item, image) {
      if (!this.editable || !this.isSavedItem(item) || this.deletingImageId) return;
      this.$modal.confirm(`确认删除图片「${image.originalName || "凭证图片"}」？`).then(() => {
        this.deletingImageId = image.imageId;
        return removeManualCombinationImage(this.planId, this.form.combinationId, item.itemId, image.imageId);
      }).then(() => {
        item.images = item.images.filter((row) => row.imageId !== image.imageId);
        this.$modal.msgSuccess("凭证图片已删除");
        this.$emit("image-changed", { combinationId: this.form.combinationId, itemId: item.itemId });
      }).catch(() => {
      }).finally(() => {
        this.deletingImageId = null;
      });
    },
    validateForm() {
      if (!normalizeText(this.form.combinationTitle)) {
        this.$modal.msgWarning("请填写手动补充组合标题");
        return false;
      }
      if (!this.form.matches.length || this.form.matches.length > MATCH_LIMIT) {
        this.$modal.msgWarning(`请选择 1 至 ${MATCH_LIMIT} 场比赛倍率`);
        return false;
      }
      if (this.form.matches.some((item) => !item.selectionType || !item.oddsId)) {
        this.$modal.msgWarning("请为每条比赛明细选择倍率类型");
        return false;
      }
      if (this.combinedOdds === null) {
        this.$modal.msgWarning("组合倍率尚未计算完成，请检查比赛倍率明细");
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
      return true;
    },
    submitForm() {
      if (!this.validateForm()) return;
      const payload = {
        combinationId: this.form.combinationId,
        combinationTitle: normalizeText(this.form.combinationTitle),
        combinedOdds: Number(this.combinedOdds.toFixed(6)),
        estimatedReturn: parseNumber(this.form.estimatedReturn),
        deviationAmount: parseNumber(this.form.deviationAmount),
        actualPrincipal: parseNumber(this.form.actualPrincipal),
        actualOdds: parseNumber(this.form.actualOdds),
        actualReturn: parseNumber(this.form.actualReturn),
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
          images: item.images,
        })),
      };
      this.$emit("save", payload);
    },
  },
};
</script>

<style lang="scss" scoped>
.manual-title-field {
  display: grid;
  gap: 8px;
}

.manual-field-label {
  font-size: 12px;
  font-weight: 650;
  color: #365848;

  em {
    margin-left: 4px;
    font-size: 10px;
    font-style: normal;
    color: #d98548;
  }
}

.manual-view-title {
  margin-bottom: 4px;
  font-size: 18px;
  font-weight: 750;
  line-height: 1.45;
  color: #263d31;
}

.manual-overview-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 15px;
}

.manual-overview-card {
  min-width: 0;
  padding: 12px 13px;
  background: #f7fbf8;
  border: 1px solid #e2eee7;
  border-radius: 11px;

  &.is-primary {
    background: linear-gradient(145deg, #f1fbf5 0%, #eaf9f0 100%);
    border-color: #cdeedd;
  }

  &.is-image {
    background: #fbfaf5;
    border-color: #eee7d8;
  }

  span {
    display: flex;
    gap: 5px;
    align-items: center;
    font-size: 11px;
    color: #648071;
  }

  strong {
    display: block;
    margin-top: 6px;
    font-size: 20px;
    font-weight: 760;
    line-height: 1.25;
    color: #24533d;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    margin-top: 5px;
    font-size: 10px;
    line-height: 1.45;
    color: #8b9a92;
  }
}

.manual-match-list {
  display: grid;
  gap: 12px;
}

.manual-match-card {
  padding: 14px;
  background: linear-gradient(150deg, #fbfefc 0%, #f5fbf7 100%);
  border: 1px solid #dcece3;
  border-radius: 13px;
  transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;

  &:hover {
    border-color: #b8dfc8;
    box-shadow: 0 10px 24px rgba(46, 145, 96, .08);
  }
}

.manual-match-head {
  display: flex;
  gap: 10px;
  align-items: center;
}

.manual-match-index {
  display: grid;
  flex: 0 0 31px;
  width: 31px;
  height: 31px;
  font-size: 11px;
  font-weight: 750;
  color: #2a8b5d;
  background: #e7f8ef;
  border: 1px solid #ccebd9;
  border-radius: 9px;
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
  }

  small {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 4px;
    font-size: 10px;
    color: #879990;
  }
}

.manual-match-remove {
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

.manual-item-images {
  padding-top: 11px;
  margin-top: 12px;
  border-top: 1px dashed #dce9e1;
}

.manual-item-images-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 11px;
  color: #5e7469;

  span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
  }

  small {
    color: #8b9a92;
  }
}

.manual-image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.manual-image-tile,
.manual-image-uploader,
.manual-image-upload-tile {
  width: 68px;
  height: 68px;
  border-radius: 9px;
}

.manual-image-tile {
  position: relative;
  flex: 0 0 68px;
}

.manual-image-thumb {
  display: block;
  width: 68px;
  height: 68px;
  overflow: hidden;
  background: #f1f6f3;
  border: 1px solid #e0ebe5;
  border-radius: 9px;
}

.manual-image-uploader {
  display: block;
}

.manual-image-upload-tile {
  display: grid;
  place-items: center;
  align-content: center;
  gap: 3px;
  color: #5b8d70;
  cursor: pointer;
  background: #f7fcf9;
  border: 1px dashed #a9d7bc;
  transition: background-color .18s ease, border-color .18s ease;

  &:hover {
    background: #edfaf2;
    border-color: #63c98c;
  }

  &.is-busy {
    color: #8c9d94;
    cursor: wait;
  }

  small {
    font-size: 9px;
  }
}

.manual-image-delete {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
  display: grid;
  width: 19px;
  height: 19px;
  padding: 0;
  font-size: 10px;
  color: #fff;
  cursor: pointer;
  background: rgba(55, 74, 63, .64);
  border: 0;
  border-radius: 50%;
  opacity: 0;
  transition: opacity .18s ease, background-color .18s ease, transform .18s ease;
  place-items: center;

  .manual-image-tile:hover & {
    opacity: 1;
  }

  &:hover {
    background: #d46f5f;
    transform: scale(1.08);
  }

  &.is-busy {
    opacity: 1;
  }
}

.manual-image-tip {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  margin: 8px 0 0;
  font-size: 10px;
  line-height: 1.5;
  color: #8b9b92;
}

.manual-metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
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
    background: #f8fbf9;
  }

  &.is-auto {
    border-color: #7bd29e;
    background: linear-gradient(145deg, #f2fcf6 0%, #e8f8ef 100%);
    animation: manualMetricGlow .55s ease both;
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

@media screen and (max-width: 980px) {
  .manual-overview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .manual-odds-options {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media screen and (max-width: 680px) {

  .manual-metric-grid,
  .manual-overview-grid {
    grid-template-columns: 1fr;
  }
}
</style>
