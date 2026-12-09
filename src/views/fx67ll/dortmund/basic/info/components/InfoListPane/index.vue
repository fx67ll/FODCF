<template>
  <!-- 信息点列表视图（总览列表的另一种展示形式，数据与操作均来自父页面） -->
  <div class="info-list-pane">
    <el-table v-loading="loading" :data="rows" @selection-change="handleSelectionChange">
      <el-table-column type="selection" width="46" align="center" />
      <el-table-column label="信息点类型" align="center" prop="infoPointType" width="120" fixed="left">
        <template slot-scope="scope">
          <span class="info-type-badge" :class="scope.row.infoPointType === 'T' ? 'is-season' : 'is-match'"
            :title="infoTypeHint(scope.row.infoPointType)">
            <span class="info-type-icon">
              <i :class="scope.row.infoPointType === 'T' ? 'el-icon-date' : 'el-icon-football'"></i>
            </span>
            <span class="info-type-copy">
              <b>{{ infoTypeLabel(scope.row.infoPointType) }}</b>
              <small>{{ scope.row.infoPointType === 'T' ? '赛季维度' : '比赛维度' }}</small>
            </span>
          </span>
        </template>
      </el-table-column>
      <el-table-column label="所属赛季" align="center" prop="seasonName" width="100">
        <template slot-scope="scope">
          <span>{{ scope.row.seasonName || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="所属比赛" align="left" prop="matchId" width="330" :show-overflow-tooltip="true"
        class-name="dortmund-long-text-cell">
        <template slot-scope="scope">
          <button v-if="hasMatchId(scope.row)" type="button" class="info-match-summary-link"
            :title="`查看 ${formatMatchColumnText(scope.row) || '比赛'} 的详情`" @click.stop="handleMatchDetail(scope.row)">
            <i class="el-icon-football"></i>
            <span>{{ formatMatchColumnText(scope.row) }}</span>
            <i class="el-icon-arrow-right info-match-summary-arrow"></i>
          </button>
          <span v-else>{{ formatMatchColumnText(scope.row) || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="关联球队" align="left" prop="teamRels" min-width="180" :show-overflow-tooltip="true"
        class-name="dortmund-long-text-cell">
        <template slot-scope="scope">
          <span>{{ formatTeamRelsText(scope.row) || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="信息点标题" align="left" prop="pointTitle" min-width="160" :show-overflow-tooltip="true"
        class-name="dortmund-long-text-cell">
        <template slot-scope="scope">
          <span>{{ scope.row.pointTitle || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="信息点内容" align="left" prop="pointContent" min-width="200" :show-overflow-tooltip="true"
        class-name="dortmund-long-text-cell">
        <template slot-scope="scope">
          <span>{{ scope.row.pointContent || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="信息来源" align="left" prop="sourceName" width="130" :show-overflow-tooltip="true"
        class-name="dortmund-long-text-cell">
        <template slot-scope="scope">
          <span>{{ scope.row.sourceName || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="来源发布时间" align="center" prop="sourcePublishTime" width="150"
        class-name="dortmund-nowrap-cell">
        <template slot-scope="scope">
          <span>{{ parseTime(scope.row.sourcePublishTime, "{y}-{m}-{d} {h}:{i}:{s}") || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="信息点状态" align="center" prop="pointStatus" width="100">
        <template slot-scope="scope">
          <dict-tag :options="dict.type.sys_normal_disable" :value="scope.row.pointStatus" />
        </template>
      </el-table-column>
      <el-table-column label="是否可公开" align="center" prop="allowPublic" width="104">
        <template slot-scope="scope">
          <dict-tag :options="dict.type.fx67ll_dortmund_allow_public" :value="scope.row.allowPublic" />
        </template>
      </el-table-column>
      <el-table-column label="记录创建者" align="center" prop="createBy" min-width="100" show-overflow-tooltip>
        <template slot-scope="scope">{{ formatAuditActor(scope.row.createBy) }}</template>
      </el-table-column>
      <el-table-column label="记录创建时间" align="center" prop="createTime" width="150" fixed="right" sortable
        class-name="dortmund-nowrap-cell">
        <template slot-scope="scope">{{ parseTime(scope.row.createTime, "{y}-{m}-{d} {h}:{i}:{s}") || "-" }}</template>
      </el-table-column>
      <el-table-column label="记录更新者" align="center" prop="updateBy" min-width="100" show-overflow-tooltip>
        <template slot-scope="scope">{{ formatAuditActor(scope.row.updateBy) }}</template>
      </el-table-column>
      <el-table-column label="记录更新时间" align="center" prop="updateTime" width="150" class-name="dortmund-nowrap-cell"
        sortable>
        <template slot-scope="scope">{{ parseTime(scope.row.updateTime, "{y}-{m}-{d} {h}:{i}:{s}") || "-" }}</template>
      </el-table-column>
      <el-table-column label="操作" align="center" class-name="small-padding fixed-width dortmund-action-column"
        fixed="right" width="122">
        <template slot-scope="scope">
          <dortmund-action-button label="详情" icon="el-icon-document" action="detail" @click="$emit('detail', scope.row)"
            v-hasPermi="['dortmund:info:point:query']" />
          <dortmund-action-button label="修改" icon="el-icon-edit" action="edit" @click="$emit('update', scope.row)"
            v-hasPermi="['dortmund:info:point:edit']" />
          <dortmund-action-button :label="scope.row.pointStatus === '0' ? '停用' : '启用'"
            :icon="scope.row.pointStatus === '0' ? 'el-icon-turn-off' : 'el-icon-video-play'"
            :action="scope.row.pointStatus === '0' ? 'disable' : 'enable'" @click="$emit('changeStatus', scope.row)"
            v-hasPermi="['dortmund:info:point:changeStatus']" />
        </template>
      </el-table-column>
    </el-table>
    <dortmund-match-detail-drawer :visible.sync="matchDetailVisible" :match-id="matchDetailId"
      :snapshot="matchDetailSnapshot" />
  </div>
</template>

<script>
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import DortmundMatchDetailDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundMatchDetailDrawer/index";

import { formatAuditActor } from "@/views/fx67ll/dortmund/other/utils/audit";
export default {
  name: "InfoListPane",
  dicts: ["sys_normal_disable", "fx67ll_dortmund_info_point_type", "fx67ll_dortmund_allow_public"],
  components: { DortmundActionButton, DortmundMatchDetailDrawer },
  props: {
    // 信息点列表数据（与卡片视图同一份，父页面持有）
    rows: {
      type: Array,
      default: () => [],
    },
    // 列表加载状态
    loading: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      matchDetailVisible: false,
      matchDetailId: null,
      matchDetailSnapshot: {},
    };
  },
  methods: {
    hasMatchId(row) {
      return Boolean(row && row.infoPointType === "M" && row.matchId !== null
        && row.matchId !== undefined && row.matchId !== "");
    },
    // 与倍率记录列表共用同一比赛详情抽屉，信息点列表点击所属比赛即可直接下钻。
    handleMatchDetail(row) {
      if (!this.hasMatchId(row)) {
        return;
      }
      this.matchDetailSnapshot = { ...(row || {}) };
      this.matchDetailId = row.matchId;
      this.matchDetailVisible = true;
    },
    // 类型列使用图标、主标签和维度提示三层信息，避免仅靠字典色块区分。
    infoTypeLabel(value) {
      return value === "T" ? "赛季球队" : value === "M" ? "比赛临时" : "未分类";
    },
    infoTypeHint(value) {
      return value === "T" ? "赛季球队信息点" : value === "M" ? "比赛临时信息点" : "未知信息点类型";
    },
    // 空用户名来自第三方导入或历史数据，统一标注来源，避免列表审计列为空。
    formatAuditActor(value) {
      return formatAuditActor(value);
    },
    // 多选框选中数据（透传给父页面维护选中数组）
    handleSelectionChange(selection) {
      this.$emit("selection-change", selection);
    },
    // 比赛对阵展示文案：主队 vs 客队 + 开赛时间（时间为空时只展示对阵）
    formatMatchVsTimeText(match) {
      const matchTime = this.parseTime(match.matchTime, "{y}-{m}-{d} {h}:{i}:{s}");
      const vsText = `${match.homeTeamName || ""} vs ${match.awayTeamName || ""}`;
      return matchTime ? `${vsText}（${matchTime}）` : vsText;
    },
    // 比赛列展示文案：主队 vs 客队 + 开赛时间
    formatMatchColumnText(row) {
      if (row.infoPointType !== "M" || !row.matchId) {
        return "";
      }
      return this.formatMatchVsTimeText(row);
    },
    // 关联球队摘要：当前有效关系在前，停用历史在后
    formatTeamRelsText(row) {
      const teamRels = Array.isArray(row.teamRels) ? row.teamRels : [];
      if (row.infoPointType !== "T" || !teamRels.length) {
        return "";
      }
      return teamRels.filter(Boolean)
        .map(rel => rel.teamName || (rel.teamId ? `球队 #${rel.teamId}` : '球队信息缺失'))
        .join("、");
    },
  },
};
</script>

<style lang="scss" scoped>
.info-match-summary-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 3px 9px;
  margin: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: #27ad60;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 999px;
  outline: none;
  transition: color .18s ease, background-color .18s ease, border-color .18s ease, transform .18s ease;

  >span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  >i:first-child {
    flex: 0 0 auto;
    font-size: 13px;
  }

  .info-match-summary-arrow {
    flex: 0 0 auto;
    font-size: 12px;
    opacity: .45;
    transition: opacity .18s ease, transform .18s ease;
  }

  &:hover,
  &:focus-visible {
    color: #1f8d50;
    background: #effaf3;
    border-color: #d7eddf;

    .info-match-summary-arrow {
      opacity: 1;
      transform: translateX(2px);
    }
  }

  &:active {
    transform: scale(.985);
  }
}

.info-type-badge {
  --type-color: #24845f;
  --type-soft: #eaf8f0;
  --type-border: #cfe9dc;

  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px 4px 5px;
  text-align: left;
  background: linear-gradient(135deg, var(--type-soft) 0%, #fff 100%);
  border: 1px solid var(--type-border);
  border-radius: 999px;
  transition: transform .24s cubic-bezier(.22, .8, .32, 1.15), box-shadow .24s ease;
  cursor: pointer;

  &.is-match {
    --type-color: #9a6418;
    --type-soft: #fff8e8;
    --type-border: #eddabb;
  }

  &:hover {
    box-shadow: 0 5px 13px rgba(56, 87, 73, .12);
    transform: translateY(-1px);
  }
}

.info-type-icon {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  color: #fff;
  font-size: 13px;
  background: var(--type-color);
  border-radius: 50%;
  box-shadow: 0 3px 8px rgba(40, 105, 78, .18);
}

.info-type-copy {
  display: grid;
  gap: 0;
  line-height: 1.15;

  b {
    font-size: 12px;
    font-weight: 700;
    color: var(--type-color);
  }

  small {
    font-size: 10px;
    color: #8b9992;
  }
}
</style>
