<template>
  <!-- 比赛赛果快捷录入抽屉：详情页、方案关联比赛和移动端使用同一套结果口径。 -->
  <dortmund-detail-drawer :visible.sync="drawerVisible" title="快捷录入赛果"
    :subtitle="matchupText || '补录比赛结果与倍率赛果'" icon="el-icon-edit-outline" tone="green" size="560px"
    feature="match" :loading="loading" :level="level" :shifted="shifted">
    <dortmund-detail-card title="比赛对阵" icon="el-icon-football" tone="green">
      <div class="quick-result-versus">
        <div class="quick-result-team is-home">
          <span>主队</span>
          <strong>{{ detail.homeTeamName || snapshot.homeTeamName || '未知主队' }}</strong>
        </div>
        <span class="quick-result-vs">VS</span>
        <div class="quick-result-team is-away">
          <span>客队</span>
          <strong>{{ detail.awayTeamName || snapshot.awayTeamName || '未知客队' }}</strong>
        </div>
      </div>
      <div class="quick-result-meta">
        <span><i class="el-icon-time"></i>{{ matchTimeText }}</span>
        <span v-if="detail.matchCode"><i class="el-icon-collection-tag"></i>{{ detail.matchCode }}</span>
      </div>
    </dortmund-detail-card>

    <dortmund-detail-card title="有效倍率版本" icon="el-icon-odometer" tone="green">
      <div v-if="oddsLoading" class="quick-result-loading">
        <i class="el-icon-loading"></i>
        正在读取有效倍率…
      </div>
      <div v-else-if="activeOdds" class="quick-result-odds">
        <div>
          <span>当前版本</span>
          <strong>{{ activeOdds.oddsCode || '未命名版本' }}</strong>
        </div>
        <div class="quick-result-handicap">
          <span>让分值</span>
          <strong :class="handicapClass">{{ formatHandicap(activeOdds.handicapValue) }}</strong>
        </div>
      </div>
      <div v-else class="quick-result-odds-empty">
        <i class="el-icon-info"></i>
        暂无有效倍率版本，仍可先登记本场赛果。
      </div>
    </dortmund-detail-card>

    <dortmund-detail-card title="比赛结果" subtitle="单选，可再次点击取消" icon="el-icon-trophy" tone="green">
      <div class="quick-result-option-grid is-result">
        <button v-for="option in resultOptions" :key="option.value" type="button" class="quick-result-option"
          :class="{ 'is-active': matchResult === option.value }" @click="selectMatchResult(option.value)">
          <i :class="option.icon"></i>
          <span>{{ option.label }}</span>
        </button>
      </div>
    </dortmund-detail-card>

    <dortmund-detail-card title="倍率赛果" :subtitle="`已选 ${oddsResultList.length} 项`" icon="el-icon-data-line"
      tone="green">
      <div class="quick-result-option-grid is-odds">
        <button v-for="option in oddsOptions" :key="option.value" type="button" class="quick-result-option"
          :class="{ 'is-active': isOddsSelected(option.value), 'is-disabled': isOddsDisabled(option.value) }"
          :disabled="isOddsDisabled(option.value)" :aria-label="`${option.value} ${option.label}`"
          @click="toggleOddsResult(option.value)">
          <span class="quick-result-code">{{ option.value }}</span>
          <span>{{ option.label }}</span>
          <i v-if="isOddsSelected(option.value)" class="el-icon-check"></i>
        </button>
      </div>
      <p class="quick-result-tip">{{ handicapSelectionTip }}</p>
    </dortmund-detail-card>

    <template slot="footer">
      <span class="quick-result-footer-tip">保存后关联回报组合将重置为未核验。</span>
      <el-button class="dortmund-theme-cancel" :disabled="saving" @click="drawerVisible = false">取消</el-button>
      <el-button type="success" class="dortmund-theme-confirm" icon="el-icon-check" :loading="saving"
        @click="saveResult">保存赛果</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import { getActiveOdds } from "@/api/fx67ll/dortmund/odds";
import { getMatch, updateMatchResult } from "@/api/fx67ll/dortmund/match";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import {
  HANDICAP_ODDS,
  buildOddsResultValue,
  getAvailableHandicapOdds,
  normalizeMatchResultDraft,
  selectMatchResultDraft,
  toggleOddsResultDraft,
} from "@/views/fx67ll/dortmund/other/utils/matchResult";

export default {
  name: "DortmundQuickMatchResultDrawer",
  dicts: ["fx67ll_match_result", "fx67ll_dortmund_odds_type"],
  components: { DortmundDetailCard, DortmundDetailDrawer },
  props: {
    visible: { type: Boolean, default: false },
    matchId: { type: [Number, String], default: null },
    snapshot: { type: Object, default: () => ({}) },
    level: { type: [Number, String], default: 1 },
    shifted: { type: Boolean, default: false },
  },
  data() {
    return {
      loading: false,
      oddsLoading: false,
      saving: false,
      detail: {},
      activeOdds: null,
      matchResult: "",
      oddsResultList: [],
      resultOptions: [
        { value: "0", label: "主队胜", icon: "el-icon-house" },
        { value: "1", label: "平局", icon: "el-icon-remove-outline" },
        { value: "2", label: "客队胜", icon: "el-icon-s-promotion" },
      ],
    };
  },
  computed: {
    drawerVisible: {
      get() { return this.visible; },
      set(value) { this.$emit("update:visible", value); },
    },
    matchupText() {
      const home = this.detail.homeTeamName || this.snapshot.homeTeamName;
      const away = this.detail.awayTeamName || this.snapshot.awayTeamName;
      return home || away ? `${home || "未知主队"} VS ${away || "未知客队"}` : "";
    },
    matchTimeText() {
      return this.parseTime(this.detail.matchTime || this.snapshot.matchTime, "{y}-{m}-{d} {h}:{i}:{s}") || "时间未记录";
    },
    oddsOptions() {
      return (this.dict.type.fx67ll_dortmund_odds_type || []).map((item) => ({
        value: item.value,
        label: item.label,
      }));
    },
    handicapClass() {
      const value = Number(this.activeOdds && this.activeOdds.handicapValue);
      if (!Number.isFinite(value) || value === 0) return "is-zero";
      return value > 0 ? "is-positive" : "is-negative";
    },
    availableHandicapOdds() {
      return getAvailableHandicapOdds(
        this.matchResult,
        this.activeOdds && this.activeOdds.handicapValue,
      );
    },
    handicapSelectionTip() {
      if (!this.activeOdds) {
        return "让分赛果可手动选择；暂无有效让分值，可按实际命中项勾选。";
      }
      const available = this.availableHandicapOdds.join("、") || "暂无可选项";
      const scope = this.matchResult ? "当前比赛结果下可选" : "当前可手动选择";
      return `让分赛果可手动选择；按当前让分值 ${this.formatHandicap(this.activeOdds.handicapValue)}，${scope} ${available}。`;
    },
  },
  watch: {
    visible(value) {
      if (value) this.loadData();
    },
  },
  methods: {
    loadData() {
      const matchId = this.normalizeId(this.matchId);
      if (!matchId) return;
      const snapshot = { ...(this.snapshot || {}) };
      this.detail = snapshot;
      this.syncDraft(snapshot);
      this.activeOdds = null;
      this.loading = true;
      this.oddsLoading = true;
      getMatch(matchId).then((response) => {
        const value = (response && response.data) || {};
        this.detail = { ...snapshot, ...value };
        this.syncDraft(this.detail);
      }).catch(() => {
        // 保留列表快照，网络异常不阻塞已加载数据展示。
      }).finally(() => {
        this.loading = false;
      });
      getActiveOdds(matchId).then((response) => {
        this.activeOdds = (response && response.data) || null;
        this.applyDraftNormalization();
      }).catch(() => {
        this.activeOdds = null;
      }).finally(() => {
        this.oddsLoading = false;
      });
    },
    syncDraft(source) {
      const result = String((source && source.matchResult) || "");
      this.matchResult = ["0", "1", "2"].includes(result) ? result : "";
      this.oddsResultList = this.parseOddsResult(source && source.oddsResult);
      this.applyDraftNormalization();
    },
    // 让分项与当前让分值、常规赛果共同收敛；让分项本身由用户手动选择。
    applyDraftNormalization() {
      const normalized = normalizeMatchResultDraft(
        this.matchResult,
        this.oddsResultList,
        this.activeOdds && this.activeOdds.handicapValue,
      );
      this.matchResult = normalized.matchResult;
      this.oddsResultList = normalized.oddsResultList;
    },
    parseOddsResult(value) {
      const tokens = String(value || "").split(/[,，;；、\s]+/).map((item) => item.trim().toUpperCase());
      return (this.dict.type.fx67ll_dortmund_odds_type || [])
        .map((item) => item.value)
        .filter((token) => tokens.includes(token));
    },
    selectMatchResult(value) {
      const normalized = selectMatchResultDraft(
        this.matchResult,
        this.oddsResultList,
        value,
        this.activeOdds && this.activeOdds.handicapValue,
      );
      this.matchResult = normalized.matchResult;
      this.oddsResultList = normalized.oddsResultList;
    },
    toggleOddsResult(value) {
      const normalized = toggleOddsResultDraft(
        this.matchResult,
        this.oddsResultList,
        value,
        this.activeOdds && this.activeOdds.handicapValue,
      );
      this.matchResult = normalized.matchResult;
      this.oddsResultList = normalized.oddsResultList;
    },
    isOddsDisabled(value) {
      return HANDICAP_ODDS.includes(value) && !this.availableHandicapOdds.includes(value);
    },
    isOddsSelected(value) {
      return this.oddsResultList.includes(value);
    },
    formatHandicap(value) {
      if (value === null || value === undefined || value === "") return "未设置";
      const number = Number(value);
      if (!Number.isFinite(number)) return String(value);
      return `${number > 0 ? "+" : ""}${number}`;
    },
    normalizeId(value) {
      const id = Number(value);
      return Number.isInteger(id) && id > 0 ? id : null;
    },
    saveResult() {
      const matchId = this.normalizeId(this.detail.matchId || this.matchId);
      if (!matchId || this.saving) return;
      if (!this.matchResult && !this.oddsResultList.length) {
        this.$modal.msgWarning("请至少录入一项赛果");
        return;
      }
      const payload = {
        matchId,
        matchResult: this.matchResult || null,
        oddsResult: buildOddsResultValue(this.oddsResultList) || null,
      };
      this.saving = true;
      updateMatchResult(payload).then(() => {
        this.$modal.msgSuccess("赛果已保存");
        this.drawerVisible = false;
        this.$emit("saved", payload);
      }).catch(() => {
        // 请求拦截器统一提示业务错误，抽屉保持打开便于修正。
      }).finally(() => {
        this.saving = false;
      });
    },
  },
};
</script>

<style lang="scss" scoped>
.quick-result-versus {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 12px;
  align-items: center;
}

.quick-result-team {
  padding: 14px;
  text-align: center;
  border: 1px solid #e2eee7;
  border-radius: 12px;

  span {
    display: block;
    margin-bottom: 5px;
    font-size: 11px;
    color: #87958e;
  }

  strong {
    display: block;
    color: #283c31;
    font-size: 15px;
    overflow-wrap: anywhere;
  }

  &.is-home { background: #f2fbf6; }
  &.is-away { background: #fffaf2; border-color: #f1e5d4; }
}

.quick-result-vs {
  color: #2ecc71;
  font-size: 12px;
  font-weight: 800;
}

.quick-result-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 12px;
  color: #7e8d85;
  font-size: 12px;

  i { margin-right: 5px; color: #2ecc71; }
}

.quick-result-odds {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px;
  background: #f7fbf8;
  border: 1px solid #e2eee7;
  border-radius: 12px;

  span { display: block; margin-bottom: 4px; color: #87958e; font-size: 11px; }
  strong { color: #2c6f50; font-size: 14px; }
}

.quick-result-handicap {
  min-width: 90px;
  text-align: right;

  strong { font-size: 22px; font-weight: 800; }
  .is-positive { color: #27ad60; }
  .is-negative { color: #e45656; }
  .is-zero { color: #8a9791; }
}

.quick-result-odds-empty,
.quick-result-loading {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 12px 14px;
  color: #8a9791;
  font-size: 12px;
  background: #fafcfb;
  border: 1px dashed #dfeae4;
  border-radius: 10px;
}

.quick-result-option-grid {
  display: grid;
  gap: 9px;

  &.is-result { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  &.is-odds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.quick-result-option {
  display: flex;
  gap: 7px;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 8px 10px;
  color: #5f7067;
  cursor: pointer;
  background: #f8fbf9;
  border: 1px solid #e1ece6;
  border-radius: 10px;
  transition: color .18s ease, border-color .18s ease, background .18s ease, transform .18s ease;

  &:hover {
    color: #238c52;
    background: #f0fbf5;
    border-color: #b9e6ca;
    transform: translateY(-1px);
  }

  &.is-active {
    color: #fff;
    background: linear-gradient(135deg, #2ecc71, #27ad60);
    border-color: #27ad60;
    box-shadow: 0 6px 14px rgba(46, 204, 113, .22);
  }

  &.is-disabled,
  &:disabled {
    color: #a7b2ac;
    cursor: not-allowed;
    background: #f1f5f2;
    border-color: #e4ebe7;
    box-shadow: none;
    opacity: .68;
    transform: none;
  }

  &.is-disabled:hover,
  &:disabled:hover {
    color: #a7b2ac;
    background: #f1f5f2;
    border-color: #e4ebe7;
    transform: none;
  }

  i { font-size: 15px; }
}

.quick-result-code {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  height: 24px;
  font-size: 11px;
  font-weight: 800;
  background: rgba(46, 204, 113, .12);
  border-radius: 7px;
}

.quick-result-option.is-active .quick-result-code {
  background: rgba(255, 255, 255, .22);
}

.quick-result-tip {
  padding: 10px 12px;
  margin: 12px 0 0;
  color: #7f8f86;
  font-size: 11px;
  line-height: 1.6;
  background: #f6fbf8;
  border-left: 3px solid #2ecc71;
  border-radius: 8px;
}

.quick-result-footer-tip {
  flex: 1;
  min-width: 180px;
  color: #8a9791;
  font-size: 11px;
  text-align: left;
}

@media (max-width: 640px) {
  .quick-result-option-grid.is-result,
  .quick-result-option-grid.is-odds { grid-template-columns: 1fr; }
}
</style>
