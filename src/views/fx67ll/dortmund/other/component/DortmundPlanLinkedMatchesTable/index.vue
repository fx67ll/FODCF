<template>
  <!-- 方案关联比赛统一列表：详情面板与列表页侧边弹窗共用同一套列、空态和下钻行为。 -->
  <div class="plan-linked-match-table-wrap">
    <el-table :data="matches || []" size="small" :empty-text="emptyText" class="plan-linked-table">
      <el-table-column label="比赛时间" align="center" prop="matchTime" width="150" class-name="dortmund-nowrap-cell">
        <template slot-scope="scope">
          <span>{{ parseTime(scope.row.matchTime, '{y}-{m}-{d} {h}:{i}:{s}') || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="主队" align="center" prop="homeTeamName" min-width="150" show-overflow-tooltip>
        <template slot-scope="scope">
          <span class="linked-team-name home is-clickable" :class="teamLeagueClass(scope.row, 'home')" role="button"
            tabindex="0" @click.stop="openTeamDetail(scope.row, 'home')"
            @keyup.enter.stop="openTeamDetail(scope.row, 'home')">
            {{ scope.row.homeTeamName || '-' }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="客队" align="center" prop="awayTeamName" min-width="150" show-overflow-tooltip>
        <template slot-scope="scope">
          <span class="linked-team-name away is-clickable" :class="teamLeagueClass(scope.row, 'away')" role="button"
            tabindex="0" @click.stop="openTeamDetail(scope.row, 'away')"
            @keyup.enter.stop="openTeamDetail(scope.row, 'away')">
            {{ scope.row.awayTeamName || '-' }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="比赛结果" align="center" prop="matchResult" width="80">
        <template slot-scope="scope">
          <dict-tag v-if="hasMatchResult(scope.row.matchResult)" :options="dict.type.fx67ll_match_result"
            :value="scope.row.matchResult" />
          <dortmund-result-empty-tag v-else />
        </template>
      </el-table-column>
      <el-table-column label="倍率赛果" align="center" prop="oddsResult" width="120">
        <template slot-scope="scope">
          <dortmund-odds-result-tags :value="scope.row.oddsResult" empty-text="未登记" />
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" class-name="dortmund-action-column" width="120" fixed="right">
        <template slot-scope="scope">
          <dortmund-action-button label="录入赛果" icon="el-icon-edit-outline" action="edit"
            @click="openQuickResult(scope.row)" v-hasPermi="['dortmund:match:edit']" />
          <dortmund-action-button label="详情" icon="el-icon-document" action="detail"
            @click="openMatchDetail(scope.row)" />
        </template>
      </el-table-column>
    </el-table>

    <dortmund-match-detail-drawer :visible.sync="matchDetailVisible" :match-id="selectedMatchId"
      :snapshot="selectedMatch" :level="nestedLevel" />
    <dortmund-quick-match-result-drawer :visible.sync="quickResultVisible" :match-id="quickResultMatchId"
      :snapshot="quickResultMatch" :level="nestedLevel" @saved="handleQuickResultSaved" />
    <dortmund-team-detail-drawer :visible.sync="teamDetailVisible" :team-id="selectedTeamId"
      :snapshot="selectedTeamSnapshot" :level="nestedLevel" />
  </div>
</template>

<script>
import {
  DORTMUND_DRAWER_LAYOUT,
  resolveDortmundLeagueTheme,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import DortmundOddsResultTags from "@/views/fx67ll/dortmund/other/component/DortmundOddsResultTags/index";
import DortmundMatchDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundMatchDetailDrawer/index";
import DortmundQuickMatchResultDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundQuickMatchResultDrawer/index";
import DortmundResultEmptyTag from "@/views/fx67ll/dortmund/other/component/DortmundResultEmptyTag/index";
import DortmundTeamDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundTeamDetailDrawer/index";

export default {
  name: "DortmundPlanLinkedMatchesTable",
  dicts: ["fx67ll_match_result"],
  components: {
    DortmundActionButton, DortmundOddsResultTags, DortmundMatchDetailDrawer, DortmundResultEmptyTag,
    DortmundTeamDetailDrawer, DortmundQuickMatchResultDrawer,
  },
  props: {
    // 方案详情或列表快照中的关联比赛集合。
    matches: {
      type: Array,
      default: () => [],
    },
    // 当前宿主抽屉层级；比赛详情下钻固定加一级。
    level: {
      type: [Number, String],
      default: 1,
    },
    emptyText: {
      type: String,
      default: "暂无关联比赛",
    },
  },
  data() {
    return {
      matchDetailVisible: false,
      selectedMatchId: null,
      selectedMatch: null,
      quickResultVisible: false,
      quickResultMatchId: null,
      quickResultMatch: {},
      teamDetailVisible: false,
      selectedTeamId: null,
      selectedTeamSnapshot: {},
    };
  },
  computed: {
    nestedLevel() {
      const current = Number.parseInt(this.level, 10);
      const normalized = Number.isFinite(current) ? current : 1;
      return Math.min(DORTMUND_DRAWER_LAYOUT.maxLevel, Math.max(1, normalized) + 1);
    },
    nestedDetailVisible() {
      return this.matchDetailVisible || this.quickResultVisible || this.teamDetailVisible;
    },
  },
  watch: {
    // 比赛或球队详情任一打开时通知宿主抽屉左移，避免多级侧弹窗互相遮挡。
    nestedDetailVisible(value) {
      this.$emit("detail-change", value);
    },
  },
  methods: {
    // 历史导入数据可能以 "-" 表示未产生赛果，展示层与空值统一处理。
    hasMatchResult(value) {
      if (!this.hasValue(value)) {
        return false;
      }
      return String(value).trim() !== "-";
    },
    hasValue(value) {
      return value !== null && value !== undefined && value !== "";
    },
    openMatchDetail(row) {
      if (!row || row.matchId === null || row.matchId === undefined) {
        return;
      }
      this.selectedMatch = { ...row };
      this.selectedMatchId = row.matchId;
      this.matchDetailVisible = true;
    },
    // 方案关联比赛直接打开共用赛果弹窗，不离开方案详情。
    openQuickResult(row) {
      if (!row || row.matchId === null || row.matchId === undefined) {
        return;
      }
      this.quickResultMatch = { ...row };
      this.quickResultMatchId = row.matchId;
      this.quickResultVisible = true;
    },
    handleQuickResultSaved(payload) {
      const row = (this.matches || []).find((item) => String(item.matchId) === String(payload.matchId));
      if (row) {
        row.matchResult = payload.matchResult;
        row.oddsResult = payload.oddsResult;
      }
      this.$emit("match-updated", payload);
    },
    // 主客队名称沿用比赛记录的点击反馈，直接查看对应球队详情。
    openTeamDetail(row, side) {
      const prefix = side === "away" ? "away" : "home";
      const teamId = row && row[`${prefix}TeamId`];
      if (!teamId) {
        return;
      }
      this.selectedTeamSnapshot = {
        teamId,
        teamName: row[`${prefix}TeamName`],
        teamCountry: row[`${prefix}TeamCountry`],
        teamCode: row[`${prefix}TeamCode`],
      };
      this.selectedTeamId = teamId;
      this.teamDetailVisible = true;
    },
    // 主客队按球队“地区/联赛”复用比赛记录页主题；缺少该字段时仍保留主客队基础配色。
    teamLeagueClass(row, side) {
      const prefix = side === "away" ? "away" : "home";
      const league = resolveDortmundLeagueTheme(row && row[`${prefix}TeamCountry`]);
      return league ? `league-${league}` : "";
    },
  },
};
</script>

<style lang="scss" scoped>
.plan-linked-match-table-wrap {
  width: 100%;
}

.plan-linked-table {
  overflow: hidden;
  border: 1px solid #e3eee8;
  border-radius: 10px;

  &::before {
    display: none;
  }

  ::v-deep .el-table__header-wrapper th,
  ::v-deep .el-table__fixed-header-wrapper th {
    font-weight: 600;
    color: #44604f;
    background-color: #f3f9f5;
    border-bottom: 1px solid #e3eee8;
  }

  ::v-deep .el-table__body td.el-table__cell {
    border-bottom: 1px solid #f0f5f2;
  }

  ::v-deep .el-table__body tr {
    transition: background-color .18s ease;
  }

  ::v-deep .el-table__body tr:hover>td.el-table__cell {
    background-color: #f0faf4;
  }

  ::v-deep .el-table__body td.el-table__cell .cell {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ::v-deep .dortmund-action-column .cell {
    display: flex;
    justify-content: center;
  }
}

/* 关联比赛列表沿用比赛记录页的主客队胶囊、联赛配色与悬停反馈。 */
.linked-team-name {
  display: inline-block;
  max-width: 170px;
  padding: 2px 10px;
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
  border-radius: 999px;

  &.home {
    color: #27ad60;
    background: #e7f8ee;
  }

  &.away {
    color: #8a6b3d;
    background: #faf3e6;
  }

  &.is-clickable {
    position: relative;
    isolation: isolate;
    cursor: pointer;
    transition:
      color .2s ease,
      background-color .2s ease,
      border-color .2s ease,
      box-shadow .28s cubic-bezier(.22, .61, .36, 1),
      filter .2s ease,
      transform .12s ease;
  }

  &.is-clickable::after {
    position: absolute;
    bottom: 3px;
    left: 50%;
    width: calc(100% - 20px);
    height: 2px;
    content: "";
    pointer-events: none;
    background: currentColor;
    border-radius: 999px;
    opacity: 0;
    transform: translateX(-50%) scaleX(.2);
    transform-origin: center;
    transition: opacity .2s ease, transform .28s cubic-bezier(.22, .61, .36, 1);
  }

  &.is-clickable:hover,
  &.is-clickable:focus-visible {
    z-index: 1;
    outline: none;
    box-shadow:
      0 0 0 2px rgba(255, 255, 255, .92),
      0 0 0 4px rgba(39, 173, 96, .14),
      0 7px 18px rgba(39, 173, 96, .18);
    filter: saturate(1.14) brightness(1.03);
  }

  &.is-clickable:hover::after,
  &.is-clickable:focus-visible::after {
    opacity: .72;
    transform: translateX(-50%) scaleX(1);
  }

  &.is-clickable:active {
    box-shadow: 0 0 0 2px rgba(39, 173, 96, .2), 0 2px 6px rgba(39, 173, 96, .12);
    filter: saturate(1.08) brightness(.98);
    transform: scale(.97);
    transition-duration: .08s;
  }
}

.linked-team-name.home.league-bundesliga {
  color: #2f7d5a;
  background: #e9f8ef;
  border: 1px solid #cfeedd;
}

.linked-team-name.away.league-bundesliga {
  color: #5d8f78;
  background: #f5fbf7;
  border: 1px dashed #dbece3;
}

.linked-team-name.home.league-premier-league {
  color: #346fa8;
  background: #eaf4ff;
  border: 1px solid #cfe4fa;
}

.linked-team-name.away.league-premier-league {
  color: #6389b0;
  background: #f5f9ff;
  border: 1px dashed #dce8f6;
}

.linked-team-name.home.league-la-liga {
  color: #a96535;
  background: #fff3e8;
  border: 1px solid #f4d9bf;
}

.linked-team-name.away.league-la-liga {
  color: #b98862;
  background: #fff9f4;
  border: 1px dashed #f0e2d5;
}

.linked-team-name.home.league-serie-a {
  color: #6e56a5;
  background: #f3efff;
  border: 1px solid #ded3fa;
}

.linked-team-name.away.league-serie-a {
  color: #9180b8;
  background: #faf8ff;
  border: 1px dashed #e7e0f5;
}

.linked-team-name.home.league-ligue-1 {
  color: #ad5876;
  background: #fff0f5;
  border: 1px solid #f4d3df;
}

.linked-team-name.away.league-ligue-1 {
  color: #c5869b;
  background: #fff8fa;
  border: 1px dashed #f1e0e6;
}

.linked-team-name.home.league-j1 {
  color: #2c8584;
  background: #e9f9f8;
  border: 1px solid #ccebea;
}

.linked-team-name.away.league-j1 {
  color: #689f9e;
  background: #f4fcfc;
  border: 1px dashed #dcefee;
}

.linked-team-name.home.league-j2 {
  color: #927534;
  background: #fbf7e8;
  border: 1px solid #ecdfb9;
}

.linked-team-name.away.league-j2 {
  color: #ab9665;
  background: #fdfbf4;
  border: 1px dashed #eee5d2;
}

@media (prefers-reduced-motion: reduce) {

  .linked-team-name.is-clickable,
  .linked-team-name.is-clickable::after {
    transition: none;
  }

  .linked-team-name.is-clickable:hover,
  .linked-team-name.is-clickable:focus-visible,
  .linked-team-name.is-clickable:active {
    box-shadow: none;
    filter: none;
    transform: none;
  }
}
</style>
