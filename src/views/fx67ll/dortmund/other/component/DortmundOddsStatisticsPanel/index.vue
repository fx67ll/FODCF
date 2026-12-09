<template>
  <dortmund-detail-card :title="title" icon="el-icon-data-analysis" tone="blue" :subtitle="subtitle">
    <template slot="extra">
      <div class="odds-stat-summary" aria-label="倍率选择统计概览">
        <span class="odds-stat-summary-item is-selection">
          <span class="odds-stat-summary-icon" aria-hidden="true"><span class="odds-stat-summary-emoji">🎯</span></span>
          <span class="odds-stat-summary-copy"><strong>{{ selectionCount }}</strong><em>条选择</em></span>
        </span>
        <span class="odds-stat-summary-item is-match">
          <span class="odds-stat-summary-icon" aria-hidden="true"><span class="odds-stat-summary-emoji">⚽</span></span>
          <span class="odds-stat-summary-copy"><strong>{{ matchCount }}</strong><em>场覆盖</em></span>
        </span>
        <span v-if="showCombination" class="odds-stat-summary-item is-combination">
          <span class="odds-stat-summary-icon" aria-hidden="true"><span class="odds-stat-summary-emoji">🔗</span></span>
          <span class="odds-stat-summary-copy"><strong>{{ combinationCount }}</strong><em>个组合</em></span>
        </span>
      </div>
    </template>

    <div class="odds-stat-panel">
      <div v-if="!statisticsGroups.length" class="odds-stat-empty">
        <i class="el-icon-data-line"></i>
        <span>暂无已选择的倍率赛果记录</span>
      </div>
      <div v-else class="odds-stat-grid">
        <article v-for="group in statisticsGroups" :key="group.key" class="odds-stat-tile">
          <header class="odds-stat-tile-head">
            <span class="odds-stat-date">
              <i class="el-icon-time"></i>
              {{ formatTime(group.matchTime) }}
            </span>
            <span class="odds-stat-item-count">{{ group.selections.length }} 项</span>
          </header>

          <div class="odds-stat-match" :class="{ 'is-clickable': interactive }" :role="interactive ? 'button' : null"
            :tabindex="interactive ? 0 : null" :title="interactive ? '查看比赛详情' : null" @click="handleMatchClick(group)"
            @keyup.enter="handleMatchClick(group)" @keydown.space.prevent="handleMatchClick(group)">
            <span class="odds-stat-team is-home">{{ group.homeTeamName || "主队" }}</span>
            <span class="odds-stat-versus">VS</span>
            <span class="odds-stat-team is-away">{{ group.awayTeamName || "客队" }}</span>
            <i class="el-icon-arrow-right odds-stat-match-arrow"></i>
          </div>
          <p v-if="!group.homeTeamName && !group.awayTeamName" class="odds-stat-match-code">
            {{ group.matchCode || `比赛 ${group.matchId || "-"}` }}
          </p>

          <div class="odds-stat-selections">
            <el-tooltip v-for="selection in group.selections" :key="selection.key"
              :content="selectionTooltip(selection)" placement="top">
              <span class="odds-stat-selection" :class="selectionClass(selection.selectionType)">
                <span class="odds-stat-selection-label">{{ selectionLabel(selection.selectionType) }}</span>
                <span class="odds-stat-selection-odds">{{ formatOdds(selection.oddsValues[0]) }}</span>
                <span v-if="selection.oddsValues.length > 1" class="odds-stat-selection-more">
                  +{{ selection.oddsValues.length - 1 }}
                </span>
              </span>
            </el-tooltip>
          </div>

          <footer v-if="showCombination && group.combinations.length" class="odds-stat-sources">
            <span class="odds-stat-sources-label">来源组合</span>
            <span v-for="combination in visibleCombinations(group)" :key="combination.key" class="odds-stat-source"
              :class="{ 'is-clickable': interactive }" :role="interactive ? 'button' : null"
              :tabindex="interactive ? 0 : null" :title="interactive ? `查看组合：${combination.title}` : combination.title"
              @click.stop="handleCombinationClick(combination)" @keyup.enter.stop="handleCombinationClick(combination)"
              @keydown.space.prevent.stop="handleCombinationClick(combination)">
              {{ combination.title }}
            </span>
            <button v-if="group.combinations.length > sourcePreviewLimit" type="button" class="odds-stat-source-toggle"
              :class="{ 'is-expanded': isGroupExpanded(group.key) }" :aria-expanded="isGroupExpanded(group.key)"
              @click.stop="toggleGroupSources(group.key)">
              <span>{{ isGroupExpanded(group.key) ? "收起" : `展开其余 ${group.combinations.length - sourcePreviewLimit} 个`
                }}</span>
              <i class="el-icon-arrow-down"></i>
            </button>
          </footer>
        </article>
      </div>
    </div>
  </dortmund-detail-card>
</template>

<script>
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";

const SELECTION_LABELS = Object.freeze({
  HW: "主胜",
  DR: "平局",
  AW: "客胜",
  HH: "让分主胜",
  HD: "让分平",
  HA: "让分客胜",
});

const SELECTION_ORDER = Object.freeze(["HW", "DR", "AW", "HH", "HD", "HA"]);

function normalizeSelectionType(value) {
  return String(value || "").trim().toUpperCase();
}

function normalizeOddsResult(value) {
  return String(value || "")
    .split(",")
    .map((item) => normalizeSelectionType(item))
    .filter(Boolean)
    .sort()
    .join(",");
}

function resolveMatchKey(row) {
  if (row.matchId !== null && row.matchId !== undefined) {
    return `id:${row.matchId}`;
  }
  if (row.matchCode) {
    return `code:${row.matchCode}`;
  }
  return [
    row.homeTeamName || "",
    row.awayTeamName || "",
    row.matchTime || "",
  ].join("|");
}

export default {
  name: "DortmundOddsStatisticsPanel",
  components: { DortmundDetailCard },
  props: {
    rows: {
      // 列表快照历史版本曾把空集合格式化为短横线，组件侧同时兼容字符串并归一为空集合。
      type: [Array, String],
      default: () => [],
    },
    showCombination: {
      type: Boolean,
      default: false,
    },
    // 方案详情传入手动补充组合主键，来源标签据此打开对应的手动组合详情。
    manualCombinationIds: {
      type: Array,
      default: () => [],
    },
    // 方案详情中开启比赛与来源组合下钻；其他只读场景保持纯展示。
    interactive: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      default: "倍率选择统计",
    },
    subtitle: {
      type: String,
      default: "按比赛与倍率赛果合并逐场选择，展示倍率快照及来源组合",
    },
  },
  data() {
    return {
      sourcePreviewLimit: 3,
      expandedGroupKeys: [],
    };
  },
  computed: {
    // 同一比赛且倍率赛果相同的数据合并为一张卡片，选择项与来源组合按去重后的明细展示。
    statisticsGroups() {
      const groupMap = new Map();
      const rows = Array.isArray(this.rows) ? this.rows : [];
      const manualCombinationKeys = new Set(
        (Array.isArray(this.manualCombinationIds) ? this.manualCombinationIds : [])
          .filter((combinationId) => combinationId !== null && combinationId !== undefined)
          .map((combinationId) => String(combinationId))
      );
      rows.forEach((row) => {
        if (!row) {
          return;
        }
        const resultKey = normalizeOddsResult(row.oddsResult);
        const key = `${resolveMatchKey(row)}|${resultKey}`;
        let group = groupMap.get(key);
        if (!group) {
          group = {
            key,
            matchId: row.matchId,
            matchCode: row.matchCode,
            homeTeamName: row.homeTeamName,
            awayTeamName: row.awayTeamName,
            matchTime: row.matchTime,
            selections: [],
            selectionMap: new Map(),
            combinations: [],
            combinationMap: new Map(),
          };
          groupMap.set(key, group);
        }

        const selectionType = normalizeSelectionType(row.selectionType) || "-";
        let selection = group.selectionMap.get(selectionType);
        if (!selection) {
          selection = {
            key: selectionType,
            selectionType,
            oddsValues: [],
            oddsValueSet: new Set(),
            sourceCombinations: [],
          };
          group.selectionMap.set(selectionType, selection);
        }
        const oddsValue = Number(row.oddsValueSnapshot);
        if (Number.isFinite(oddsValue)) {
          const oddsKey = oddsValue.toFixed(4);
          if (!selection.oddsValueSet.has(oddsKey)) {
            selection.oddsValueSet.add(oddsKey);
            selection.oddsValues.push(oddsValue);
          }
        }

        if (this.showCombination) {
          const combinationKey = row.combinationId ?? row.combinationCode ?? row.combinationTitle;
          const combinationTitle = row.combinationTitle || row.combinationCode || "未命名组合";
          if (combinationKey !== null && combinationKey !== undefined && !group.combinationMap.has(combinationKey)) {
            group.combinationMap.set(combinationKey, {
              key: combinationKey,
              title: combinationTitle,
              combinationId: row.combinationId,
              combinationCode: row.combinationCode,
              isManual: row.combinationId !== null && row.combinationId !== undefined
                && manualCombinationKeys.has(String(row.combinationId)),
            });
          }
          if (!selection.sourceCombinations.includes(combinationTitle)) {
            selection.sourceCombinations.push(combinationTitle);
          }
        }
      });

      return Array.from(groupMap.values())
        .map((group) => ({
          ...group,
          selections: Array.from(group.selectionMap.values())
            .sort((left, right) => {
              const leftIndex = SELECTION_ORDER.indexOf(left.selectionType);
              const rightIndex = SELECTION_ORDER.indexOf(right.selectionType);
              return (leftIndex < 0 ? 99 : leftIndex) - (rightIndex < 0 ? 99 : rightIndex);
            }),
          combinations: Array.from(group.combinationMap.values()),
        }))
        .sort((left, right) => {
          const leftTime = new Date(left.matchTime || 0).getTime();
          const rightTime = new Date(right.matchTime || 0).getTime();
          if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) {
            return leftTime - rightTime;
          }
          return String(left.homeTeamName || "").localeCompare(String(right.homeTeamName || ""), "zh-CN");
        });
    },
    selectionCount() {
      return this.statisticsGroups.reduce((total, group) => total + group.selections.length, 0);
    },
    matchCount() {
      return new Set(this.statisticsGroups.map((group) => group.matchId)
        .filter((id) => id !== null && id !== undefined)).size
        || this.statisticsGroups.length;
    },
    combinationCount() {
      const combinationKeys = new Set();
      this.statisticsGroups.forEach((group) => {
        group.combinations.forEach((item) => combinationKeys.add(item.key));
      });
      return combinationKeys.size;
    },
  },
  methods: {
    // 默认只展示三组来源，避免同一场比赛关联组合过多时把卡片无限拉高。
    isGroupExpanded(groupKey) {
      return this.expandedGroupKeys.includes(groupKey);
    },
    visibleCombinations(group) {
      if (!group || !Array.isArray(group.combinations)) {
        return [];
      }
      return this.isGroupExpanded(group.key)
        ? group.combinations
        : group.combinations.slice(0, this.sourcePreviewLimit);
    },
    toggleGroupSources(groupKey) {
      const index = this.expandedGroupKeys.indexOf(groupKey);
      if (index >= 0) {
        this.expandedGroupKeys.splice(index, 1);
        return;
      }
      this.expandedGroupKeys.push(groupKey);
    },
    handleMatchClick(group) {
      if (!group || group.matchId === null || group.matchId === undefined) {
        return;
      }
      this.$emit("match-click", {
        matchId: group.matchId,
        matchCode: group.matchCode,
        homeTeamName: group.homeTeamName,
        awayTeamName: group.awayTeamName,
        matchTime: group.matchTime,
      });
    },
    handleCombinationClick(combination) {
      if (!combination || combination.combinationId === null || combination.combinationId === undefined) {
        return;
      }
      const payload = {
        combinationId: combination.combinationId,
        combinationCode: combination.combinationCode,
        combinationTitle: combination.title,
      };
      this.$emit(combination.isManual ? "manual-combination-click" : "combination-click", payload);
    },
    selectionLabel(value) {
      return SELECTION_LABELS[normalizeSelectionType(value)] || value || "-";
    },
    selectionClass(value) {
      const type = normalizeSelectionType(value);
      return SELECTION_LABELS[type] ? `is-${type.toLowerCase()}` : "is-unknown";
    },
    selectionTooltip(selection) {
      const oddsText = selection.oddsValues.length
        ? selection.oddsValues.map((value) => this.formatOdds(value)).join("、")
        : "未登记倍率快照";
      const sourceText = selection.sourceCombinations.length
        ? `；来源：${selection.sourceCombinations.join("、")}`
        : "";
      return `倍率快照 ${oddsText}${sourceText}`;
    },
    formatTime(value) {
      return this.parseTime(value, "{y}-{m}-{d} {h}:{i}") || "时间待补充";
    },
    formatOdds(value) {
      const number = Number(value);
      return Number.isFinite(number) ? number.toFixed(4) : "-";
    },
  },
};
</script>

<style lang="scss" scoped>
.odds-stat-summary {
  display: flex;
  flex-wrap: wrap;
  flex: 0 0 auto;
  gap: 6px;
  min-width: 0;
}

.odds-stat-summary-item {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 88px;
  padding: 6px 10px;
  overflow: visible;
  color: #47635a;
  background: linear-gradient(135deg, #f8fcfa 0%, #eef8f3 100%);
  border: 1px solid #dcece4;
  border-radius: 11px;
  box-shadow: 0 3px 10px rgba(55, 111, 84, .05);
  cursor: default;
  user-select: none;
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease, background-color .22s ease;

  &::after {
    position: absolute;
    inset: 0;
    content: "";
    pointer-events: none;
    background: linear-gradient(115deg, transparent 20%, rgba(255, 255, 255, .78) 48%, transparent 72%);
    opacity: 0;
    transform: translateX(-85%);
    transition: opacity .2s ease, transform .45s ease;
  }

  &:hover {
    z-index: 1;
    border-color: #b9dec9;
    box-shadow: 0 8px 18px rgba(39, 127, 86, .12);
    transform: translateY(-2px);

    &::after {
      opacity: .75;
      transform: translateX(85%);
    }
  }

  &.is-selection {
    color: #267451;
    background: linear-gradient(135deg, #f5fcf8 0%, #e4f7ec 100%);
  }

  &.is-match {
    color: #2d7088;
    background: linear-gradient(135deg, #f5fbfd 0%, #e8f6fa 100%);
    border-color: #d5eaf0;
  }

  &.is-combination {
    color: #8b6728;
    background: linear-gradient(135deg, #fffdf7 0%, #fcf5e6 100%);
    border-color: #efe3c8;
  }
}

.odds-stat-summary-icon {
  display: inline-flex;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  overflow: visible;
  background: rgba(255, 255, 255, .82);
  border: 1px solid currentColor;
  border-radius: 8px;
}

.odds-stat-summary-emoji {
  display: inline-flex;
  width: 20px;
  height: 20px;
  align-items: center;
  justify-content: center;
  overflow: visible;
  font-family: "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif;
  font-size: 15px;
  line-height: 20px;
}

.odds-stat-summary-copy {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  white-space: nowrap;

  strong {
    font-family: "Bahnschrift", "DIN Alternate", "Arial Narrow", sans-serif;
    font-size: 18px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -.03em;
    position: relative;
    top: 2px;
  }

  em {
    font-size: 11px;
    font-style: normal;
    font-weight: 600;
    opacity: .84;
  }
}

.odds-stat-panel {
  animation: oddsStatisticsIn .28s ease both;
}

.odds-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(272px, 1fr));
  gap: 12px;
  align-items: stretch;
}

.odds-stat-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 13px 14px 12px;
  overflow: hidden;
  background: linear-gradient(150deg, #ffffff 0%, #fbfefc 60%, #f4fbf7 100%);
  border: 1px solid #e2eee7;
  border-radius: 13px;
  box-shadow: 0 6px 18px rgba(49, 110, 82, .055);
  transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;

  &::before {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 3px;
    content: "";
    background: linear-gradient(180deg, #58bf88, #a6d9bd 58%, #d9eee3);
  }

  &:hover {
    border-color: #cce5d7;
    box-shadow: 0 11px 24px rgba(39, 112, 78, .1);
    transform: translateY(-2px);
  }
}

.odds-stat-tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.odds-stat-date {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #7a8d84;
}

.odds-stat-item-count {
  flex-shrink: 0;
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 700;
  color: #4d8c6a;
  background: #eef8f2;
  border: 1px solid #dceee4;
  border-radius: 999px;
}

.odds-stat-match {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 4px 5px;
  margin: 0 -5px 3px;
  border-radius: 8px;
  transition: background-color .2s ease, box-shadow .2s ease;

  &.is-clickable {
    cursor: pointer;

    &:hover,
    &:focus-visible {
      background: #edf8f2;
      box-shadow: inset 0 0 0 1px #d5ecdf;
      outline: none;

      .odds-stat-match-arrow {
        color: #218f5a;
        opacity: 1;
        transform: translateX(2px);
      }
    }
  }
}

.odds-stat-match-arrow {
  flex-shrink: 0;
  margin-left: auto;
  font-size: 11px;
  color: #93a99d;
  opacity: .42;
  transition: color .2s ease, opacity .2s ease, transform .2s ease;
}

.odds-stat-team {
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  color: #294839;
  white-space: nowrap;
  text-overflow: ellipsis;

  &.is-home {
    color: #23744d;
  }

  &.is-away {
    color: #8c6a31;
  }
}

.odds-stat-versus {
  flex-shrink: 0;
  font-family: "Bahnschrift", "Arial Narrow", sans-serif;
  font-size: 9px;
  font-weight: 800;
  color: #a8b8b0;
  letter-spacing: .05em;
}

.odds-stat-match-code {
  margin: 0 0 6px;
  overflow: hidden;
  font-size: 11px;
  color: #7f9088;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.odds-stat-selections {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 7px;
}

.odds-stat-selection {
  --selection-border: #b8c8c0;
  --selection-shadow: rgba(48, 81, 65, .18);
  --selection-start: #5e7a6c;
  --selection-end: #3f5e4e;

  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 5px 10px;
  font-size: 11px;
  color: #fff;
  background: linear-gradient(135deg, var(--selection-start) 0%, var(--selection-end) 100%);
  border: 1px solid var(--selection-border);
  border-radius: 8px;
  box-shadow: inset 0 -2px 0 rgba(0, 0, 0, .14), 0 0 0 2px rgba(255, 255, 255, .9),
    0 4px 12px var(--selection-shadow);
  text-shadow: 0 1px 1px rgba(0, 0, 0, .12);
  transition: transform .18s ease, box-shadow .18s ease, filter .18s ease;

  &:hover {
    filter: saturate(1.12) brightness(1.04);
    box-shadow: inset 0 -2px 0 rgba(0, 0, 0, .14), 0 0 0 2px rgba(255, 255, 255, .98),
      0 7px 16px var(--selection-shadow);
    transform: translateY(-2px);
  }

  &.is-hw {
    --selection-start: #18a95d;
    --selection-end: #08733c;
    --selection-border: #066532;
    --selection-shadow: rgba(8, 115, 60, .28);
  }

  &.is-dr {
    --selection-start: #438fc4;
    --selection-end: #225b8c;
    --selection-border: #1d527f;
    --selection-shadow: rgba(34, 91, 140, .28);
  }

  &.is-aw {
    --selection-start: #df6b52;
    --selection-end: #b93e2b;
    --selection-border: #a43524;
    --selection-shadow: rgba(185, 62, 43, .28);
  }

  &.is-hh {
    --selection-start: #906bd8;
    --selection-end: #6843ad;
    --selection-border: #5b399d;
    --selection-shadow: rgba(104, 67, 173, .3);
  }

  &.is-hd {
    --selection-start: #d89a22;
    --selection-end: #a66a00;
    --selection-border: #915d00;
    --selection-shadow: rgba(166, 106, 0, .28);
  }

  &.is-ha {
    --selection-start: #229bad;
    --selection-end: #087081;
    --selection-border: #066273;
    --selection-shadow: rgba(8, 112, 129, .28);
  }

  &.is-unknown {
    --selection-start: #829189;
    --selection-end: #65746c;
    --selection-border: #56645c;
    --selection-shadow: rgba(73, 89, 80, .24);
  }
}

.odds-stat-selection-label {
  padding-right: 5px;
  font-weight: 700;
  border-right: 1px solid rgba(255, 255, 255, .42);
}

.odds-stat-selection-odds {
  font-family: "Bahnschrift", "DIN Alternate", sans-serif;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: -.02em;
}

.odds-stat-selection-more {
  padding-left: 4px;
  font-size: 9px;
  font-weight: 700;
  border-left: 1px solid rgba(255, 255, 255, .46);
  opacity: .9;
}

.odds-stat-sources {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  padding-top: 8px;
  margin-top: auto;
  border-top: 1px dashed #e2eee7;
}

.odds-stat-sources-label {
  font-size: 10px;
  font-weight: 700;
  color: #93a29b;
  letter-spacing: .04em;
}

.odds-stat-source {
  max-width: 100%;
  padding: 2px 7px;
  overflow: hidden;
  font-size: 10px;
  color: #63786e;
  white-space: nowrap;
  text-overflow: ellipsis;
  background: #f5f8f6;
  border: 1px solid #e7eeea;
  border-radius: 999px;
  transition: color .18s ease, background-color .18s ease, border-color .18s ease, transform .18s ease;

  &.is-clickable {
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: rgba(36, 107, 75, .32);
    text-underline-offset: 2px;

    &:hover,
    &:focus-visible {
      color: #246b4b;
      background: #eaf8f0;
      border-color: #b8dfc8;
      outline: none;
      text-decoration-color: currentColor;
      transform: translateY(-1px);
    }
  }
}

.odds-stat-source-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  font-size: 10px;
  font-weight: 700;
  color: #2d7c57;
  cursor: pointer;
  background: #eef9f3;
  border: 1px solid #cfe9da;
  border-radius: 999px;
  transition: color .18s ease, background-color .18s ease, border-color .18s ease,
    box-shadow .18s ease, transform .18s ease;

  i {
    font-size: 10px;
    transition: transform .24s cubic-bezier(.22, .8, .32, 1);
  }

  &:hover,
  &:focus-visible {
    color: #216d4a;
    background: #e4f7ec;
    border-color: #b7dec7;
    outline: none;
    box-shadow: 0 4px 10px rgba(39, 127, 86, .12);
    transform: translateY(-1px);
  }

  &.is-expanded i {
    transform: rotate(180deg);
  }
}

.odds-stat-empty {
  display: grid;
  gap: 8px;
  justify-items: center;
  padding: 30px 16px;
  color: #8a9991;
  background: #f8fcfa;
  border: 1px dashed #dbeae2;
  border-radius: 11px;

  i {
    font-size: 24px;
    color: #8bc9a4;
  }
}

@keyframes oddsStatisticsIn {
  from {
    opacity: 0;
    transform: translateY(5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 640px) {
  .odds-stat-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .odds-stat-summary-item {
    min-width: 0;
  }
}

@media (prefers-reduced-motion: reduce) {

  .odds-stat-panel,
  .odds-stat-summary-item,
  .odds-stat-summary-item::after,
  .odds-stat-tile,
  .odds-stat-selection,
  .odds-stat-source-toggle {
    animation: none;
    transition: none;
  }
}
</style>
