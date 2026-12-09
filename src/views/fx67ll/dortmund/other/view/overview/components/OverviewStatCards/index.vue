<template>
  <!-- 核心数据总览（真实接口统计，无权限或异常时显示占位符；卡片配置由父页面传入） -->
  <div class="overview-stats" :class="{ 'is-dark-theme': dark }">
    <div class="stat-card" :class="'is-' + item.key" v-for="(item, index) in cards" :key="item.key"
      :style="{ animationDelay: index * 0.06 + 's' }" @click="$emit('jump', item.componentPath)">
      <div class="stat-card-icon">
        <i :class="item.icon"></i>
      </div>
      <div class="stat-card-info">
        <div class="stat-card-value">{{ formatStatValue(item.key) }}</div>
        <div class="stat-card-label" :title="item.label">{{ item.label }}</div>
        <div class="stat-card-sub" :title="formatStatSubText(item)">{{ formatStatSub(item) }}</div>
      </div>
      <i class="el-icon-arrow-right stat-card-go"></i>
    </div>
  </div>
</template>

<script>
import {
  DORTMUND_PAGINATION,
  DORTMUND_TIMINGS,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";

export default {
  name: "OverviewStatCards",
  props: {
    // 数据卡片配置（页面级配置，含各卡片统计接口与跳转目标）
    cards: {
      type: Array,
      default: () => [],
    },
    // 总览页深色主题开关；子组件不自行读取存储，始终保持单一主题来源。
    dark: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    return {
      // 核心数据总览（异步填充，undefined加载中、'-'无权限或异常）
      statTotals: {},
      // 核心数据副标题（每张卡最新一条记录的摘要，空表示加载中）
      statSubs: {},
    };
  },
  created() {
    this.loadStatTotals();
  },
  methods: {
    // 加载核心数据总览：每个接口只取第一条记录派生总数与副标题，失败时该卡片占位不影响其他卡片
    loadStatTotals() {
      this.cards.forEach((item) => {
        item
          .apiFunc({ pageNum: 1, pageSize: DORTMUND_PAGINATION.existenceCheckPageSize })
          .then((response) => {
            this.animateStatValue(item.key, response.total || 0);
            this.$set(this.statSubs, item.key, this.deriveStatSub(item.key, response.rows));
          })
          .catch(() => {
            // 无权限或接口异常时占位展示，避免单个失败拖垮整排卡片
            this.$set(this.statTotals, item.key, "-");
            this.$set(this.statSubs, item.key, "");
          });
      });
    },
    // 数值滚动动画：requestAnimationFrame 约600毫秒从0滚到目标值（缓出曲线收尾）
    animateStatValue(key, targetValue) {
      if (typeof targetValue !== "number" || targetValue <= 0) {
        this.$set(this.statTotals, key, targetValue);
        return;
      }
      const duration = DORTMUND_TIMINGS.statCountUpMs;
      const startTime = performance.now();
      const step = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        this.$set(this.statTotals, key, Math.round(targetValue * eased));
        if (progress < 1) {
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    },
    // 从第一条记录派生卡片副标题（无记录时返回占位文案）
    deriveStatSub(key, rows) {
      const firstRow = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
      if (!firstRow) {
        return "暂无记录";
      }
      switch (key) {
        case "season":
          return `最新：${firstRow.seasonName || firstRow.seasonCode || "-"}`;
        case "team":
          return `最新：${firstRow.teamName || firstRow.teamNameShort || "-"}`;
        case "match":
          return `最新：${this.formatMatchBrief(firstRow)}`;
        case "plan":
          return `最新：${this.formatPlanBrief(firstRow)}`;
        case "info":
          return `最新：${firstRow.pointTitle || "-"}`;
        case "extra":
          return `最新盈亏：${this.formatSignedMoney(firstRow.winMoney)}`;
        default:
          return "";
      }
    },
    // 比赛摘要文案：主队 vs 客队（取不到球队名时兜底占位）
    formatMatchBrief(row) {
      const homeText = row.homeTeamName || "主队";
      const awayText = row.awayTeamName || "客队";
      return `${homeText} vs ${awayText}`;
    },
    // 方案摘要文案：保留完整文本，超长部分由卡片样式省略并通过悬浮提示查看
    formatPlanBrief(row) {
      return row.planContent || "-";
    },
    // 带符号金额文案：正数带加号，非法值返回占位符
    formatSignedMoney(value) {
      const money = parseFloat(value);
      if (isNaN(money)) {
        return "-";
      }
      return money > 0 ? `+${money}` : `${money}`;
    },
    // 数据卡片数值展示：未返回时显示加载占位
    formatStatValue(key) {
      const value = this.statTotals[key];
      return value === undefined ? "…" : value;
    },
    // 数据卡片副标题展示：未返回时显示加载占位
    formatStatSub(item) {
      const value = this.statSubs[item.key];
      return value === undefined ? "…" : value;
    },
    // 数据卡片副标题完整文案（悬浮提示用）
    formatStatSubText(item) {
      return this.formatStatSub(item);
    },
  },
};
</script>

<style lang="scss" scoped>
/* ===== 核心数据总览 ===== */
.overview-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 14px;
  min-width: 0;
  margin-top: 16px;
}

.stat-card {
  --stat-accent: #2ecc71;
  --stat-accent-dark: #27ad60;
  --stat-soft: #e7f8ee;

  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  padding: 16px;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--ov-border);
  border-radius: 14px;
  box-shadow: var(--ov-shadow);
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  animation: overviewFadeUp 0.35s ease both;

  &::before {
    position: absolute;
    top: 0;
    right: 18px;
    left: 18px;
    height: 2px;
    content: "";
    background: linear-gradient(90deg, transparent, var(--stat-accent), transparent);
    opacity: 0.7;
  }

  &:hover {
    transform: translateY(-3px);
    box-shadow: var(--ov-shadow-hover);

    .stat-card-go {
      transform: translateX(3px);
      color: var(--stat-accent);
    }

    .stat-card-icon {
      transform: scale(1.06);
    }
  }
}

.stat-card.is-season {
  --stat-accent: #e0a03c;
  --stat-accent-dark: #b77c20;
  --stat-soft: #fff4e2;
}

.stat-card.is-team {
  --stat-accent: #1fa99b;
  --stat-accent-dark: #13877c;
  --stat-soft: #e5f9f5;
}

.stat-card.is-match {
  --stat-accent: #4f8fdf;
  --stat-accent-dark: #3472c0;
  --stat-soft: #eaf2ff;
}

.stat-card.is-plan {
  --stat-accent: #756be2;
  --stat-accent-dark: #5d52ca;
  --stat-soft: #eeebff;
}

.stat-card.is-info {
  --stat-accent: #2ecc71;
  --stat-accent-dark: #27ad60;
  --stat-soft: #e7f8ee;
}

.stat-card.is-extra {
  --stat-accent: #e4765d;
  --stat-accent-dark: #c75c45;
  --stat-soft: #ffece7;
}

.stat-card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  margin-right: 12px;
  font-size: 20px;
  color: var(--stat-accent);
  background: var(--stat-soft);
  border-radius: 10px;
  transition: transform 0.25s ease;
}

.stat-card-info {
  flex: 1;
  min-width: 0;
}

.stat-card-value {
  overflow: hidden;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--ov-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat-card-label {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12px;
  color: var(--ov-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stat-card-sub {
  margin-top: 4px;
  font-size: 11px;
  color: #9aa8a1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-card-go {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--ov-muted);
  transition: transform 0.25s ease, color 0.25s ease;
}

.overview-stats.is-dark-theme {
  .stat-card {
    background:
      radial-gradient(circle at 100% 0, var(--stat-soft), transparent 42%),
      rgba(16, 29, 24, 0.94);
    border-color: var(--ov-border);
    box-shadow: var(--ov-shadow);
  }

  .stat-card:hover {
    border-color: var(--stat-accent);
    box-shadow: var(--ov-shadow-hover);
  }

  .stat-card-value {
    color: var(--ov-ink);
  }

  .stat-card-label {
    color: var(--ov-muted);
  }

  .stat-card-sub {
    color: #82998d;
  }

  .stat-card-go {
    color: #789184;
  }

  .stat-card.is-season {
    --stat-soft: rgba(224, 160, 60, 0.11);
  }

  .stat-card.is-team {
    --stat-soft: rgba(63, 210, 192, 0.1);
  }

  .stat-card.is-match {
    --stat-soft: rgba(79, 143, 223, 0.11);
  }

  .stat-card.is-plan {
    --stat-soft: rgba(140, 150, 255, 0.12);
  }

  .stat-card.is-info {
    --stat-soft: rgba(75, 221, 139, 0.1);
  }

  .stat-card.is-extra {
    --stat-soft: rgba(255, 139, 119, 0.11);
  }

  .stat-card.is-season .stat-card-icon {
    background: rgba(224, 160, 60, 0.15);
  }

  .stat-card.is-team .stat-card-icon {
    background: rgba(63, 210, 192, 0.14);
  }

  .stat-card.is-match .stat-card-icon {
    background: rgba(79, 143, 223, 0.16);
  }

  .stat-card.is-plan .stat-card-icon {
    background: rgba(140, 150, 255, 0.16);
  }

  .stat-card.is-info .stat-card-icon {
    background: rgba(75, 221, 139, 0.14);
  }

  .stat-card.is-extra .stat-card-icon {
    background: rgba(255, 139, 119, 0.15);
  }
}

/* 卡片入场动画 */
@keyframes overviewFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ===== 响应式：窄屏降列 ===== */
@media screen and (max-width: 1400px) {
  .overview-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media screen and (max-width: 640px) {
  .overview-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
