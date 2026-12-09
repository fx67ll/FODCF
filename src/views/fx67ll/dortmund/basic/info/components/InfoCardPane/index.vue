<template>
  <!-- 信息点卡片视图：按赛季球队/比赛临时两种业务类型区分视觉层级。 -->
  <div class="info-card-pane" v-loading="loading">
    <transition-group v-if="rows.length > 0" name="info-card-list" tag="div" class="info-card-grid">
      <article v-for="(point, index) in rows" :key="point.infoPointId" class="info-card-item"
        :class="point.infoPointType === 'T' ? 'is-season' : 'is-match'"
        :style="{ animationDelay: (index % 12) * 0.045 + 's' }">
        <span class="info-card-accent" aria-hidden="true"></span>
        <header class="info-card-head">
          <span class="info-card-type" :class="point.infoPointType === 'T' ? 'type-t' : 'type-m'"
            :title="infoTypeHint(point.infoPointType)">
            <span class="info-card-type-icon">
              <i :class="point.infoPointType === 'T' ? 'el-icon-date' : 'el-icon-football'"></i>
            </span>
            <span class="info-card-type-copy">
              <b>{{ infoTypeLabel(point.infoPointType) }}</b>
              <small>{{ point.infoPointType === 'T' ? '赛季维度' : '比赛维度' }}</small>
            </span>
          </span>
          <span class="info-card-title" :title="point.pointTitle || '-'">{{ point.pointTitle || '未命名信息点' }}</span>
          <dict-tag class="info-card-status" :options="dict.type.sys_normal_disable" :value="point.pointStatus" />
        </header>

        <div class="info-card-content">
          <i class="el-icon-chat-line-square info-card-content-icon" aria-hidden="true"></i>
          <p>{{ point.pointContent || '暂无正文内容' }}</p>
        </div>

        <div class="info-card-tags"
          v-if="point.infoPointType === 'T' && (point.seasonName || visibleTeamRels(point).length)">
          <el-tag v-if="point.seasonName" size="mini" effect="plain" class="info-card-season-tag">
            <i class="el-icon-collection"></i>{{ point.seasonName }}
          </el-tag>
          <el-tag v-for="team in visibleTeamRels(point).slice(0, 3)" :key="team.teamId || team.teamName" size="mini"
            effect="plain" class="info-card-team-tag">
            <i class="el-icon-user"></i>{{ team.teamName || (team.teamId ? '球队 #' + team.teamId : '球队信息缺失') }}
          </el-tag>
          <span class="info-card-team-more" v-if="visibleTeamRels(point).length > 3">
            +{{ visibleTeamRels(point).length - 3 }} 支
          </span>
        </div>

        <div class="info-card-meta">
          <span v-if="point.infoPointType === 'M' && formatMatchText(point)" class="info-card-meta-item">
            <i class="el-icon-football"></i>{{ formatMatchText(point) }}
          </span>
          <span v-if="point.sourceName" class="info-card-meta-item">
            <i class="el-icon-document"></i>{{ point.sourceName }}
          </span>
          <span v-if="point.sourcePublishTime" class="info-card-meta-item">
            <i class="el-icon-time"></i>{{ parseTime(point.sourcePublishTime, "{y}-{m}-{d} {h}:{i}") }}
          </span>
          <span class="info-card-meta-item is-public">
            <i class="el-icon-view"></i>
            <dict-tag :options="dict.type.fx67ll_dortmund_allow_public" :value="point.allowPublic" />
          </span>
        </div>

        <footer class="info-card-footer">
          <span class="info-card-footnote">
            <i class="el-icon-refresh"></i>{{ formatCardTime(point.updateTime || point.createTime) }}
          </span>
          <span class="info-card-actions">
            <dortmund-action-button label="详情" icon="el-icon-document" action="detail" @click="$emit('detail', point)"
              v-hasPermi="['dortmund:info:point:query']" />
            <dortmund-action-button label="修改" icon="el-icon-edit" action="edit" @click="$emit('update', point)"
              v-hasPermi="['dortmund:info:point:edit']" />
            <dortmund-action-button :label="point.pointStatus === '0' ? '停用' : '启用'"
              :icon="point.pointStatus === '0' ? 'el-icon-turn-off' : 'el-icon-video-play'"
              :action="point.pointStatus === '0' ? 'disable' : 'enable'" @click="$emit('changeStatus', point)"
              v-hasPermi="['dortmund:info:point:changeStatus']" />
          </span>
        </footer>
      </article>
    </transition-group>
    <div class="info-card-empty" v-else-if="!loading">
      <span class="info-card-empty-icon"><i class="el-icon-document"></i></span>
      <strong>暂无信息点数据</strong>
      <p>调整筛选条件后再试，或从工具栏新增赛季球队、比赛临时信息点。</p>
    </div>
  </div>
</template>

<script>
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";

export default {
  name: "InfoCardPane",
  dicts: ["sys_normal_disable", "fx67ll_dortmund_allow_public"],
  components: { DortmundActionButton },
  props: {
    rows: { type: Array, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  methods: {
    infoTypeLabel(value) {
      return value === "T" ? "赛季球队" : value === "M" ? "比赛临时" : "未分类";
    },
    infoTypeHint(value) {
      return value === "T" ? "赛季球队信息点" : value === "M" ? "比赛临时信息点" : "未知信息点类型";
    },
    visibleTeamRels(point) {
      return point.infoPointType === "T" && Array.isArray(point.teamRels)
        ? point.teamRels.filter(Boolean) : [];
    },
    formatMatchText(point) {
      const homeText = point.homeTeamName || (point.matchId ? "主队" : "");
      const awayText = point.awayTeamName || (point.matchId ? "客队" : "");
      return homeText || awayText ? `${homeText} vs ${awayText}` : "";
    },
    formatCardTime(value) {
      const formatted = this.parseTime(value, "{y}-{m}-{d} {h}:{i}");
      return formatted ? `更新于 ${formatted}` : "暂无更新记录";
    },
  },
};
</script>

<style lang="scss" scoped>
.info-card-pane {
  min-height: 120px;
}

.info-card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.info-card-item {
  --card-accent: #2ecc71;
  --card-accent-dark: #238b5c;
  --card-accent-soft: #edf9f2;
  --card-border: #dcece3;
  --card-glow: rgba(46, 204, 113, .16);

  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 17px 18px 14px;
  overflow: hidden;
  background: radial-gradient(circle at 100% 0, var(--card-glow) 0, transparent 38%),
    linear-gradient(145deg, #fff 0%, #fbfefc 100%);
  border: 1px solid var(--card-border);
  border-radius: 16px;
  box-shadow: 0 11px 28px rgba(41, 86, 67, .09);
  animation: infoCardFadeUp .34s ease both;
  transition: transform .28s cubic-bezier(.22, .8, .32, 1), border-color .28s ease,
    box-shadow .28s ease;

  &.is-match {
    --card-accent: #f0a33a;
    --card-accent-dark: #9a6418;
    --card-accent-soft: #fff8e9;
    --card-border: #eeddc2;
    --card-glow: rgba(240, 163, 58, .18);
  }
}

.info-card-item:hover,
.info-card-item:focus-within {
  border-color: var(--card-accent);
  box-shadow: 0 18px 38px rgba(41, 86, 67, .14), 0 0 0 3px var(--card-glow);
  transform: translateY(-4px);
}

.info-card-accent {
  position: absolute;
  top: 17px;
  bottom: 17px;
  left: 0;
  width: 3px;
  background: linear-gradient(180deg, var(--card-accent), transparent);
  border-radius: 0 4px 4px 0;
  opacity: .72;
  transform: scaleY(.78);
  transform-origin: top;
  transition: opacity .28s ease, transform .36s cubic-bezier(.22, .8, .32, 1);
}

.info-card-item:hover .info-card-accent,
.info-card-item:focus-within .info-card-accent {
  opacity: 1;
  transform: scaleY(1);
}

.info-card-head {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.info-card-type {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 7px;
  align-items: center;
  min-width: 0;
  padding: 4px 10px 4px 5px;
  border: 1px solid transparent;
  border-radius: 999px;
  transition: background-color .24s ease, border-color .24s ease, box-shadow .28s ease,
    transform .28s cubic-bezier(.22, .8, .32, 1);
  cursor: pointer;

  &.type-t {
    color: #238b5c;
    background: linear-gradient(135deg, #e9f9f0, #dff6e9);
    border-color: #ccebd9;
  }

  &.type-m {
    color: #8d5c16;
    background: linear-gradient(135deg, #fff8e9, #fff1d6);
    border-color: #f1dfbc;
  }
}

.info-card-item:hover .info-card-type {
  box-shadow: 0 5px 14px var(--card-glow);
  transform: translateX(1px);
}

.info-card-type-icon {
  display: grid;
  width: 24px;
  height: 24px;
  color: #fff;
  font-size: 13px;
  background: linear-gradient(135deg, var(--card-accent), var(--card-accent-dark));
  border-radius: 8px;
  box-shadow: 0 3px 8px var(--card-glow);
  place-items: center;
  transition: transform .32s cubic-bezier(.22, 1.35, .36, 1);
}

.info-card-item:hover .info-card-type-icon {
  transform: rotate(-6deg) scale(1.08);
}

.info-card-type-copy {
  display: grid;
  gap: 1px;
  min-width: 0;
  line-height: 1.15;

  b {
    font-size: 12px;
    font-weight: 750;
    white-space: nowrap;
  }

  small {
    font-size: 9px;
    font-weight: 600;
    color: var(--card-accent-dark);
    letter-spacing: .05em;
    opacity: .72;
    white-space: nowrap;
  }
}

.info-card-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 720;
  line-height: 1.45;
  color: #263a30;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-card-status {
  flex: 0 0 auto;
  margin-left: auto;
}

.info-card-content {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 11px 12px;
  margin-top: 12px;
  color: #4f6359;
  background: linear-gradient(135deg, rgba(247, 251, 248, .92), rgba(255, 255, 255, .72));
  border: 1px solid rgba(222, 235, 227, .8);
  border-radius: 10px;
  transition: background-color .24s ease, border-color .24s ease, box-shadow .28s ease;

  p {
    display: -webkit-box;
    flex: 1;
    min-width: 0;
    margin: 0;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.65;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
}

.info-card-item:hover .info-card-content {
  background: #fff;
  border-color: var(--card-border);
  box-shadow: 0 5px 14px rgba(41, 86, 67, .055);
}

.info-card-content-icon {
  flex: 0 0 auto;
  margin-top: 3px;
  color: var(--card-accent);
  font-size: 13px;
}

.info-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
  margin-top: 10px;
}

.info-card-season-tag,
.info-card-team-tag {
  height: auto;
  padding: 3px 8px;
  margin: 0;
  font-size: 11px;
  line-height: 1.45;
  border-radius: 999px;

  i {
    margin-right: 4px;
  }
}

.info-card-season-tag {
  color: #2b7d59;
  background: #edf9f2;
  border-color: #d3eddf;
}

.info-card-team-tag {
  color: #55695f;
  background: #f7faf8;
  border-color: #e4eee8;
}

.info-card-team-more {
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 650;
  color: var(--card-accent-dark);
  background: var(--card-accent-soft);
  border-radius: 999px;
}

.info-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: 9px;
}

.info-card-meta-item {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  max-width: 100%;
  padding: 3px 7px;
  overflow: hidden;
  font-size: 10px;
  line-height: 1.45;
  color: #7b8a83;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: #fafcfb;
  border: 1px solid #edf2ef;
  border-radius: 6px;

  i {
    flex: 0 0 auto;
    color: #95a69d;
    font-size: 11px;
  }

  &.is-public {
    padding-left: 8px;
    background: transparent;
    border: 0;
  }
}

.info-card-footer {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: space-between;
  padding-top: 11px;
  margin-top: auto;
  border-top: 1px dashed #e4eee8;
}

.info-card-footnote {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 10px;
  color: #9aa8a1;
  text-overflow: ellipsis;
  white-space: nowrap;

  i {
    color: #b1beb7;
  }
}

.info-card-actions {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 3px;
  align-items: center;
  white-space: nowrap;
}

.info-card-empty {
  display: grid;
  min-height: 260px;
  place-items: center;
  padding: 48px 16px;
  text-align: center;
  background: linear-gradient(145deg, #fff, #fbfefc);
  border: 1px dashed #dbe9e1;
  border-radius: 16px;

  strong {
    display: block;
    margin-top: 12px;
    font-size: 15px;
    color: #5e7168;
  }

  p {
    margin: 5px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: #96a49d;
  }
}

.info-card-empty-icon {
  display: grid;
  width: 58px;
  height: 58px;
  margin: 0 auto;
  color: #8fc9aa;
  font-size: 27px;
  background: #edf9f2;
  border: 1px solid #dcefe4;
  border-radius: 18px;
  box-shadow: 0 10px 24px rgba(41, 86, 67, .07);
  place-items: center;
}

.info-card-list-enter-active,
.info-card-list-leave-active {
  transition: opacity .25s ease, transform .3s cubic-bezier(.22, .8, .32, 1);
}

.info-card-list-enter,
.info-card-list-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(.985);
}

.info-card-list-move {
  transition: transform .32s cubic-bezier(.22, .8, .32, 1);
}

@keyframes infoCardFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media screen and (max-width: 1099px) {
  .info-card-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media screen and (max-width: 620px) {
  .info-card-item {
    padding: 15px 14px 12px;
    border-radius: 13px;
  }

  .info-card-type-copy small {
    display: none;
  }

  .info-card-title {
    font-size: 14px;
  }

  .info-card-footer {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .info-card-actions {
    width: 100%;
    justify-content: flex-end;
  }
}

@media (prefers-reduced-motion: reduce) {

  .info-card-item,
  .info-card-accent,
  .info-card-type,
  .info-card-type-icon,
  .info-card-content,
  .info-card-list-enter-active,
  .info-card-list-leave-active,
  .info-card-list-move {
    animation: none;
    transition: none;
  }

  .info-card-item:hover,
  .info-card-item:focus-within,
  .info-card-item:hover .info-card-accent,
  .info-card-item:hover .info-card-type,
  .info-card-item:hover .info-card-type-icon {
    transform: none;
  }
}
</style>
