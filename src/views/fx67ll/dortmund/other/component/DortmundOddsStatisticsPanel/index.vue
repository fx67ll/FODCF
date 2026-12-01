<template>
  <dortmund-detail-card :title="title" icon="el-icon-data-analysis" tone="blue" :subtitle="subtitle">
    <template slot="extra">
      <div class="odds-stat-summary">
        <span><b>{{ rows.length }}</b> 条选择</span>
        <span><b>{{ matchCount }}</b> 场覆盖</span>
        <span v-if="showCombination"><b>{{ combinationCount }}</b> 个组合</span>
      </div>
    </template>

    <div class="odds-stat-panel">
      <div v-if="!rows.length" class="odds-stat-empty">
        <i class="el-icon-data-line"></i>
        <span>暂无已选择的倍率赛果记录</span>
      </div>
      <el-table v-else :data="rows" size="mini" border class="odds-stat-table" max-height="360"
        :row-class-name="rowClassName">
        <el-table-column v-if="showCombination" label="回报组合" min-width="168" show-overflow-tooltip>
          <template slot-scope="scope">
            <span class="odds-stat-combination">{{ scope.row.combinationTitle || scope.row.combinationCode }}</span>
          </template>
        </el-table-column>
        <el-table-column label="比赛" min-width="190" show-overflow-tooltip>
          <template slot-scope="scope">
            <span>{{ matchLabel(scope.row) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="比赛时间" width="142" align="center">
          <template slot-scope="scope">{{ formatTime(scope.row.matchTime) }}</template>
        </el-table-column>
        <el-table-column label="选择项" width="94" align="center">
          <template slot-scope="scope">
            <el-tag size="mini" type="success" effect="plain">{{ selectionLabel(scope.row.selectionType) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="倍率快照" width="92" align="center">
          <template slot-scope="scope">{{ formatOdds(scope.row.oddsValueSnapshot) }}</template>
        </el-table-column>
        <el-table-column label="常规赛果" width="92" align="center">
          <template slot-scope="scope">{{ matchResultLabel(scope.row.matchResult) }}</template>
        </el-table-column>
        <el-table-column label="倍率赛果" width="130" align="center">
          <template slot-scope="scope">{{ oddsResultLabel(scope.row.oddsResult) }}</template>
        </el-table-column>
      </el-table>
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
const MATCH_RESULT_LABELS = Object.freeze({ "0": "主胜", "1": "平局", "2": "客胜" });

export default {
  name: "DortmundOddsStatisticsPanel",
  components: { DortmundDetailCard },
  props: {
    rows: {
      type: Array,
      default: () => [],
    },
    showCombination: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      default: "倍率选择统计",
    },
    subtitle: {
      type: String,
      default: " SQL 聚合组合内逐场倍率选择与赛果，不新增统计字段",
    },
  },
  computed: {
    matchCount() {
      return new Set(this.rows.map((row) => row.matchId).filter((id) => id !== null && id !== undefined)).size;
    },
    combinationCount() {
      return new Set(this.rows.map((row) => row.combinationId)
        .filter((id) => id !== null && id !== undefined)).size;
    },
  },
  methods: {
    selectionLabel(value) {
      return SELECTION_LABELS[String(value || "").toUpperCase()] || value || "-";
    },
    matchResultLabel(value) {
      return MATCH_RESULT_LABELS[String(value || "")] || "未登记";
    },
    oddsResultLabel(value) {
      const values = String(value || "").split(",").map((item) => item.trim()).filter(Boolean);
      return values.length ? values.map((item) => SELECTION_LABELS[item] || item).join("、") : "未登记";
    },
    matchLabel(row) {
      const teams = [row.homeTeamName, row.awayTeamName].filter(Boolean).join(" vs ");
      return teams || row.matchCode || `比赛 ${row.matchId || "-"}`;
    },
    formatTime(value) {
      return this.parseTime(value, "{y}-{m}-{d} {h}:{i}") || "-";
    },
    formatOdds(value) {
      const number = Number(value);
      return Number.isFinite(number) ? number.toFixed(4) : "-";
    },
    rowClassName({ row }) {
      return row.matchResult !== null && row.matchResult !== undefined && row.matchResult !== ""
        ? "is-result-ready" : "";
    },
  },
};
</script>

<style lang="scss" scoped>
.odds-stat-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.odds-stat-summary span {
  padding: 3px 8px;
  font-size: 11px;
  color: #426575;
  background: #eff8fc;
  border: 1px solid #d7eaf2;
  border-radius: 999px;
}

.odds-stat-summary b {
  margin-right: 2px;
  color: #23617b;
}

.odds-stat-panel {
  animation: oddsStatisticsIn .28s ease both;
}

.odds-stat-table {
  overflow: hidden;
  border-radius: 10px;

  &::before {
    display: none;
  }

  ::v-deep th {
    font-weight: 650;
    color: #426054;
    background: #f2faf6;
  }

  ::v-deep tr.is-result-ready td {
    background: #fcfffd;
  }
}

.odds-stat-combination {
  font-weight: 600;
  color: #315b48;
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
</style>
