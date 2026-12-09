<template>
  <!-- 总览数据洞察：AI采用质量、方案实际执行、数据就绪度与回报组合批次实时态势 -->
  <section class="overview-insights" :class="{ 'is-dark-theme': dark }">
    <div class="insights-head">
      <div class="insights-head-copy">
        <span class="insights-kicker"><i class="el-icon-data-analysis"></i> Dortmund Insights</span>
        <h3>自由发电机计划 · 数据洞察</h3>
        <p>聚合采用组合命中率、方案实际执行、比赛数据就绪度与回报组合批次运行状态</p>
      </div>
      <div class="insights-head-actions">
        <span class="insights-updated"><i class="el-icon-time"></i>{{ updatedText }}</span>
        <span class="insights-auto-tip">{{ refreshIntervalLabel }}</span>
        <el-popover placement="bottom-end" width="286" trigger="click" :popper-class="refreshPopperClass">
          <div class="insights-refresh-config" :class="{ 'is-dark-theme': dark }">
            <div class="insights-refresh-config-title">
              <i class="el-icon-time"></i>
              洞察定时刷新设置
            </div>
            <div class="insights-refresh-config-row">
              <span>刷新间隔</span>
              <el-select :value="refreshIntervalSeconds" size="small" style="width: 150px;"
                :popper-class="refreshSelectPopperClass" @change="handleRefreshIntervalChange">
                <el-option v-for="option in refreshIntervalOptions" :key="option.value" :label="option.label"
                  :value="option.value" />
              </el-select>
            </div>
            <div class="insights-refresh-config-status" :class="{ 'is-off': refreshIntervalSeconds === 0 }">
              <span class="insights-refresh-dot"></span>
              {{ refreshIntervalLabel }}
            </div>
            <div class="insights-refresh-config-desc">
              <i class="el-icon-info"></i>
              设置保存在当前浏览器，关闭后仍可随时手动刷新。
            </div>
          </div>
          <el-button slot="reference" size="mini" circle icon="el-icon-setting" class="insights-setting-btn"
            title="设置定时刷新间隔" />
        </el-popover>
        <el-button size="mini" type="success" plain icon="el-icon-refresh" :loading="refreshing"
          @click="loadStatistics">刷新</el-button>
      </div>
    </div>

    <div v-if="initialLoading" class="insights-skeleton">
      <span v-for="item in 4" :key="item" class="skeleton-card">
        <i></i><i></i><i></i>
      </span>
    </div>

    <div v-else-if="!statistics" class="insights-empty">
      <span class="insights-empty-icon"><i class="el-icon-cloudy"></i></span>
      <div>
        <strong>暂时无法加载数据洞察</strong>
        <p>请确认当前账号具备回报组合、方案计划或比赛读取权限，稍后点击刷新重试。</p>
      </div>
      <el-button size="mini" type="success" plain icon="el-icon-refresh-right" @click="loadStatistics">重新加载</el-button>
    </div>

    <div v-else class="insights-grid">
      <article class="insight-card insight-ai">
        <div class="insight-card-head">
          <span class="insight-card-icon is-ai"><i class="el-icon-cpu"></i></span>
          <div class="insight-card-title">
            <strong>采用组合质量</strong>
            <span>按已登记比赛倍率结果回看 AI 采用组合</span>
          </div>
          <span class="insight-sample">样本 {{ formatCount(statistics.evaluatedCombinationTotal) }}</span>
        </div>

        <div class="ai-quality-body">
          <div class="accuracy-ring" :style="accuracyRingStyle">
            <div class="accuracy-ring-inner">
              <strong>{{ formatRate(statistics.exactHitRate) }}</strong>
              <span>整组命中率</span>
            </div>
          </div>
          <div class="quality-metrics">
            <div class="quality-metric">
              <span>已采用 AI 组合</span>
              <strong>{{ formatCount(statistics.adoptedAiTotal) }}</strong>
              <small>自动 AI + 人工 AI</small>
            </div>
            <div class="quality-metric">
              <span>整组命中</span>
              <strong>{{ formatCount(statistics.exactHitCombinationTotal) }}</strong>
              <small>全部选择均命中</small>
            </div>
            <div class="quality-metric">
              <span>单场命中率</span>
              <strong>{{ formatRate(statistics.selectionHitRate) }}</strong>
              <small>{{ formatCount(statistics.hitSelectionTotal) }} / {{
                formatCount(statistics.evaluatedSelectionTotal) }} 场</small>
            </div>
          </div>
        </div>

        <div class="quality-footer">
          <div class="verification-pills">
            <span class="verification-pill is-pass"><i class="el-icon-circle-check"></i>达成 {{
              formatCount(statistics.verifiedAiTotal) }}</span>
            <span class="verification-pill is-fail"><i class="el-icon-circle-close"></i>未达成 {{
              formatCount(statistics.failedVerificationAiTotal) }}</span>
            <span class="verification-pill is-pending"><i class="el-icon-time"></i>待核验 {{
              formatCount(statistics.unverifiedAiTotal) }}</span>
          </div>
          <p class="quality-note" v-if="statistics.evaluatedCombinationTotal > 0">
            命中率仅统计全部关联比赛均已登记倍率结果的组合，未登记赛果的组合不计入分母。
          </p>
          <p class="quality-note is-empty" v-else>
            暂无完整赛果样本。完成比赛赛果登记后，将自动生成采用组合的命中率分析。
          </p>
        </div>
      </article>

      <article class="insight-card insight-batch">
        <div class="insight-card-head">
          <span class="insight-card-icon is-batch"><i class="el-icon-monitor"></i></span>
          <div class="insight-card-title">
            <strong>回报组合批次</strong>
            <span>最近受理与运行状态，隐藏手动补充批次已排除</span>
          </div>
          <span :class="['live-pill', statistics.processingBatchTotal > 0 ? 'is-running' : 'is-idle']">
            <i class="live-dot"></i>{{ statistics.processingBatchTotal > 0 ? '运行中' : '空闲' }}
          </span>
        </div>

        <div class="batch-summary">
          <div class="batch-summary-item">
            <strong>{{ formatCount(statistics.batchTotal) }}</strong><span>全部批次</span>
          </div>
          <div class="batch-summary-item is-running">
            <strong>{{ formatCount(statistics.processingBatchTotal) }}</strong><span>处理中</span>
          </div>
          <div class="batch-summary-item is-success">
            <strong>{{ formatCount(statistics.successBatchTotal) }}</strong><span>成功</span>
          </div>
          <div class="batch-summary-item is-failed">
            <strong>{{ formatCount(statistics.failedBatchTotal) }}</strong><span>失败</span>
          </div>
        </div>

        <div class="batch-live-meta">
          <span><i class="el-icon-s-promotion"></i>近 24 小时 {{ formatCount(statistics.recent24hBatchTotal) }} 批</span>
          <span><i class="el-icon-timer"></i>平均耗时 {{ formatDuration(statistics.averageBatchDurationSeconds) }}</span>
          <span><i class="el-icon-edit-outline"></i>待人工导入 {{ formatCount(statistics.manualPendingBatchTotal) }}</span>
        </div>

        <div class="batch-recent">
          <div class="batch-recent-head"><span>最近批次</span><small>状态、产出与耗时</small></div>
          <div class="batch-recent-list" v-if="statistics.recentBatches && statistics.recentBatches.length">
            <div class="batch-row" v-for="batch in statistics.recentBatches" :key="batch.generationId">
              <span :class="['batch-status-dot', batchStatusClass(batch.generationStatus)]"></span>
              <div class="batch-row-main">
                <strong :title="batch.generationCode">{{ batch.generationCode }}</strong>
                <span>{{ batchModeText(batch.generationMode) }} · {{ batchSourceText(batch.resultSource) }}</span>
              </div>
              <div class="batch-row-meta">
                <strong>{{ formatCount(batch.generatedCount) }} 组</strong>
                <span>{{ formatDuration(batch.durationSeconds) }} · {{ formatBatchTime(batch.finishedTime ||
                  batch.startedTime) }}</span>
              </div>
            </div>
          </div>
          <div class="batch-empty" v-else>暂无回报组合批次，生成后将在此实时展示。</div>
        </div>
      </article>

      <article class="insight-card insight-plan">
        <div class="insight-card-head">
          <span class="insight-card-icon is-plan"><i class="el-icon-notebook-2"></i></span>
          <div class="insight-card-title">
            <strong>方案实际执行</strong>
            <span>按已保存方案的实际本金与实际回报汇总</span>
          </div>
          <span :class="['profit-pill', profitClass]">{{ formatRate(statistics.planActualProfitRate) }} 收益率</span>
        </div>

        <div class="plan-profit">
          <span>累计实际收益</span>
          <strong :class="profitClass">{{ formatSignedMoney(statistics.planActualProfitTotal) }}</strong>
          <small>{{ formatCount(statistics.actualRecordedPlanTotal) }} / {{ formatCount(statistics.planTotal) }}
            个方案已登记实际本金</small>
        </div>

        <div class="plan-metric-grid">
          <div class="plan-metric"><span>实际本金</span><strong>{{ formatMoney(statistics.planActualPrincipalTotal)
              }}</strong></div>
          <div class="plan-metric"><span>实际回报</span><strong>{{ formatMoney(statistics.planActualReturnTotal) }}</strong>
          </div>
          <div class="plan-metric"><span>关联组合</span><strong>{{ formatCount(statistics.linkedCombinationTotal)
              }}</strong></div>
        </div>

        <div class="plan-progress">
          <div class="plan-progress-label"><span>实际口径登记覆盖</span><strong>{{ formatRate(planCoverage) }}</strong></div>
          <div class="insight-progress-track"><i :style="{ width: planCoverage + '%' }"></i></div>
          <small v-if="statistics.summaryPendingPlanTotal > 0">
            {{ formatCount(statistics.summaryPendingPlanTotal) }} 个方案摘要待刷新，进入方案后刷新即可同步最新组合内容。
          </small>
          <small v-else>全部方案摘要均已同步，实际执行数据可直接用于复盘。</small>
        </div>
      </article>

      <article class="insight-card insight-data">
        <div class="insight-card-head">
          <span class="insight-card-icon is-data"><i class="el-icon-s-check"></i></span>
          <div class="insight-card-title">
            <strong>比赛数据就绪度</strong>
            <span>赛果登记与有效倍率决定命中率分析是否可用</span>
          </div>
          <span class="insight-sample">{{ formatCount(statistics.matchTotal) }} 场比赛</span>
        </div>

        <div class="readiness-list">
          <div class="readiness-row">
            <div class="readiness-copy">
              <span class="readiness-mark is-result"><i class="el-icon-finished"></i></span>
              <div>
                <strong>倍率赛果登记</strong>
                <small>{{ formatCount(statistics.evaluatedMatchTotal) }} 场已登记 · {{
                  formatCount(statistics.pendingMatchResultTotal) }} 场待补录</small>
              </div>
              <b>{{ formatRate(resultCoverage) }}</b>
            </div>
            <div class="insight-progress-track is-blue"><i :style="{ width: resultCoverage + '%' }"></i></div>
          </div>

          <div class="readiness-row">
            <div class="readiness-copy">
              <span class="readiness-mark is-odds"><i class="el-icon-odometer"></i></span>
              <div>
                <strong>有效倍率覆盖</strong>
                <small>{{ formatCount(statistics.activeOddsMatchTotal) }} 场比赛具备当前有效倍率版本</small>
              </div>
              <b>{{ formatRate(oddsCoverage) }}</b>
            </div>
            <div class="insight-progress-track is-amber"><i :style="{ width: oddsCoverage + '%' }"></i></div>
          </div>
        </div>

        <div class="readiness-callout" :class="readinessTone">
          <i :class="readinessIcon"></i>
          <p>{{ readinessHint }}</p>
        </div>
      </article>
    </div>
  </section>
</template>
<script>
import { getDortmundOverviewStatistics } from "@/api/fx67ll/dortmund/overview";
import { DORTMUND_TIMINGS } from "@/views/fx67ll/dortmund/other/config/moduleConfig";

// 定时刷新间隔按浏览器保存；0 表示关闭自动刷新，与 Fail2ban 页面交互保持一致。
const INSIGHTS_REFRESH_KEY = "dortmund-overview-insight-refresh-interval";
const DEFAULT_INSIGHTS_REFRESH_SECONDS = Math.round(DORTMUND_TIMINGS.overviewInsightRefreshMs / 1000);
const INSIGHTS_REFRESH_OPTIONS = [
  { label: "10 秒", value: 10 },
  { label: "30 秒（默认）", value: 30 },
  { label: "1 分钟", value: 60 },
  { label: "2 分钟", value: 120 },
  { label: "5 分钟", value: 300 },
  { label: "10 分钟", value: 600 },
  { label: "关闭", value: 0 },
];

export default {
  name: "OverviewDortmundInsights",
  props: {
    // 总览页深色主题开关；刷新弹层通过动态 popper 类同步表面配色。
    dark: {
      type: Boolean,
      default: true,
    },
  },
  data() {
    return {
      statistics: null,
      initialLoading: true,
      refreshing: false,
      updatedAt: null,
      pollTimer: null,
      requestSequence: 0,
      refreshIntervalSeconds: DEFAULT_INSIGHTS_REFRESH_SECONDS,
      refreshIntervalOptions: INSIGHTS_REFRESH_OPTIONS,
    };
  },
  computed: {
    refreshPopperClass() {
      return `insights-refresh-popper${this.dark ? " is-dark-theme" : ""}`;
    },
    // 选择器下拉独立挂载到 body，需同时承接主题绿选中态与当前深色表面。
    refreshSelectPopperClass() {
      return `dortmund-theme-popper insights-refresh-select-popper${this.dark ? " is-dark-theme" : ""}`;
    },
    updatedText() {
      if (!this.updatedAt) {
        return this.initialLoading ? "正在载入洞察数据" : "尚未获取数据";
      }
      return `更新于 ${this.formatClock(this.updatedAt)}`;
    },
    refreshIntervalLabel() {
      if (this.refreshIntervalSeconds <= 0) {
        return "自动刷新已关闭";
      }
      return `每 ${this.formatRefreshInterval(this.refreshIntervalSeconds)}自动刷新`;
    },
    accuracyRingStyle() {
      const rate = this.safePercent(this.statistics && this.statistics.exactHitRate);
      return {
        background: `conic-gradient(#2ecc71 0% ${rate}%, ${this.dark ? "rgba(255, 255, 255, 0.1)" : "#e4f5eb"} ${rate}% 100%)`,
      };
    },
    planCoverage() {
      return this.coverage(
        this.statistics && this.statistics.actualRecordedPlanTotal,
        this.statistics && this.statistics.planTotal
      );
    },
    resultCoverage() {
      return this.coverage(
        this.statistics && this.statistics.evaluatedMatchTotal,
        this.statistics && this.statistics.matchTotal
      );
    },
    oddsCoverage() {
      return this.coverage(
        this.statistics && this.statistics.activeOddsMatchTotal,
        this.statistics && this.statistics.matchTotal
      );
    },
    profitClass() {
      const profit = Number((this.statistics && this.statistics.planActualProfitTotal) || 0);
      if (profit > 0) return "is-win";
      if (profit < 0) return "is-lose";
      return "is-zero";
    },
    readinessTone() {
      const pending = Number((this.statistics && this.statistics.pendingMatchResultTotal) || 0);
      return pending > 0 ? "is-warning" : "is-ready";
    },
    readinessIcon() {
      return this.readinessTone === "is-ready" ? "el-icon-success" : "el-icon-warning-outline";
    },
    readinessHint() {
      if (!this.statistics || this.statistics.matchTotal === 0) {
        return "尚未录入比赛。先完善比赛资料，再登记倍率版本与赛果，即可形成可分析的数据闭环。";
      }
      if (this.statistics.pendingMatchResultTotal > 0) {
        return `还有 ${this.formatCount(this.statistics.pendingMatchResultTotal)} 场比赛未登记倍率赛果，补齐后命中率样本会自动更新。`;
      }
      return "比赛赛果登记完整，采用组合命中率与方案实际执行数据均可正常复盘。";
    },
  },
  created() {
    this.initRefreshInterval();
    this.loadStatistics();
    this.startAutoRefresh();
  },
  beforeDestroy() {
    this.stopAutoRefresh();
  },
  methods: {
    // 恢复当前浏览器保存的刷新间隔；异常值回退默认值。
    initRefreshInterval() {
      const stored = localStorage.getItem(INSIGHTS_REFRESH_KEY);
      const parsed = stored === null ? DEFAULT_INSIGHTS_REFRESH_SECONDS : Number(stored);
      const valid = INSIGHTS_REFRESH_OPTIONS.some(option => option.value === parsed);
      this.refreshIntervalSeconds = valid ? parsed : DEFAULT_INSIGHTS_REFRESH_SECONDS;
    },
    // 关闭旧定时器后按最新间隔重建，避免连续修改产生多个轮询。
    startAutoRefresh() {
      this.stopAutoRefresh();
      if (this.refreshIntervalSeconds <= 0) {
        return;
      }
      this.pollTimer = setInterval(() => {
        if (!document.hidden) {
          this.loadStatistics();
        }
      }, this.refreshIntervalSeconds * 1000);
    },
    stopAutoRefresh() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    },
    handleRefreshIntervalChange(value) {
      this.refreshIntervalSeconds = Number(value) || 0;
      localStorage.setItem(INSIGHTS_REFRESH_KEY, String(this.refreshIntervalSeconds));
      this.startAutoRefresh();
    },
    formatRefreshInterval(seconds) {
      const value = Number(seconds) || 0;
      if (value < 60) {
        return `${value} 秒`;
      }
      return `${Math.round(value / 60)} 分钟`;
    },
    // 加载总览洞察：首次显示骨架，轮询刷新保留已有数据并避免请求重叠。
    loadStatistics() {
      if (this.refreshing) {
        return;
      }
      this.refreshing = true;
      if (!this.statistics) {
        this.initialLoading = true;
      }
      const currentSequence = ++this.requestSequence;
      getDortmundOverviewStatistics().then((response) => {
        if (currentSequence !== this.requestSequence) {
          return;
        }
        const data = (response && response.data) || null;
        if (data) {
          this.statistics = {
            ...data,
            recentBatches: Array.isArray(data.recentBatches) ? data.recentBatches : [],
          };
          this.updatedAt = new Date();
          // 将最近一次成功快照共享给总览首屏态势条，避免父页面重复请求统计接口。
          this.$emit("loaded", {
            statistics: this.statistics,
            updatedAt: this.updatedAt,
          });
        }
      }).catch(() => {
        // 静默失败时保留上一次成功快照，首次失败展示可重试空态。
      }).finally(() => {
        if (currentSequence === this.requestSequence) {
          this.refreshing = false;
          this.initialLoading = false;
        }
      });
    },
    safePercent(value) {
      const number = Number(value);
      if (!isFinite(number)) return 0;
      return Math.max(0, Math.min(100, number));
    },
    coverage(done, total) {
      const totalNumber = Number(total) || 0;
      if (totalNumber <= 0) return 0;
      return this.safePercent((Number(done) || 0) * 100 / totalNumber);
    },
    formatCount(value) {
      const number = Number(value);
      if (!isFinite(number)) return "0";
      return number.toLocaleString("zh-CN");
    },
    formatRate(value) {
      const number = Number(value);
      if (!isFinite(number)) return "0.0%";
      return `${number.toFixed(1)}%`;
    },
    formatMoney(value) {
      const number = Number(value);
      if (!isFinite(number)) return "0.00";
      return number.toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    },
    formatSignedMoney(value) {
      const number = Number(value);
      if (!isFinite(number)) return "0.00";
      const text = this.formatMoney(Math.abs(number));
      if (number > 0) return `+${text}`;
      if (number < 0) return `-${text}`;
      return text;
    },
    formatDuration(seconds) {
      const value = Number(seconds);
      if (!isFinite(value) || value < 0) return "0 秒";
      if (value < 60) return `${Math.round(value)} 秒`;
      if (value < 3600) return `${(value / 60).toFixed(1)} 分`;
      return `${(value / 3600).toFixed(1)} 小时`;
    },
    formatBatchTime(value) {
      if (!value) return "进行中";
      return String(value).slice(5, 16);
    },
    formatClock(date) {
      const pad = (value) => (value < 10 ? `0${value}` : `${value}`);
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    },
    batchStatusClass(status) {
      switch (String(status)) {
        case "0":
          return "is-running";
        case "1":
          return "is-success";
        case "2":
          return "is-failed";
        case "3":
          return "is-manual";
        default:
          return "is-idle";
      }
    },
    batchModeText(mode) {
      switch (String(mode)) {
        case "S":
          return "主观模式";
        case "A":
          return "AI辅助模式";
        case "M":
          return "手动补充模式";
        default:
          return "未标注模式";
      }
    },
    batchSourceText(source) {
      switch (String(source)) {
        case "A":
          return "自动AI";
        case "M":
          return "人工AI";
        case "L":
          return "方案手动补充";
        default:
          return "未标注来源";
      }
    },
  },
};
</script>
<style lang="scss" scoped>
/* ===== 总览洞察容器 ===== */
.overview-insights {
  margin-top: 18px;
  padding: 20px;
  background:
    radial-gradient(circle at 0 0, rgba(46, 204, 113, .09), transparent 27%),
    linear-gradient(135deg, #ffffff 0%, #fbfefc 58%, #f5fbf7 100%);
  border: 1px solid var(--ov-border);
  border-radius: 20px;
  box-shadow: 0 12px 30px rgba(39, 85, 58, .07);
  animation: insightsRise .42s cubic-bezier(.22, .75, .3, 1) both;
}

.insights-head {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  justify-content: space-between;
  min-width: 0;
  margin-bottom: 16px;
}

.insights-head-copy {
  min-width: 0;
}

.insights-kicker {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 3px 9px;
  font-size: 10px;
  font-weight: 700;
  color: var(--ov-primary-dark);
  letter-spacing: .06em;
  text-transform: uppercase;
  background: var(--ov-primary-soft);
  border-radius: 999px;

  i {
    font-size: 12px;
  }
}

.insights-head-copy h3 {
  margin: 7px 0 4px;
  overflow: hidden;
  font-size: 18px;
  color: var(--ov-ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.insights-head-copy p {
  margin: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--ov-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.insights-head-actions {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 7px 10px;
  align-items: center;
  justify-content: flex-end;
}

.insights-updated,
.insights-auto-tip {
  font-size: 11px;
  color: #8a9b92;
  white-space: nowrap;
}

.insights-updated i {
  margin-right: 4px;
  color: var(--ov-primary);
}

.insights-auto-tip {
  padding: 2px 7px;
  background: #f2faf5;
  border: 1px solid #e3f1e9;
  border-radius: 999px;
}

.insights-setting-btn.el-button {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  padding: 0;
  color: #668174;
  background: #f7fbf8;
  border-color: #dcebe2;
  transition: color 0.22s ease, background-color 0.22s ease, border-color 0.22s ease,
    transform 0.22s ease;

  &:hover,
  &:focus {
    color: #247d50;
    background: #edf9f2;
    border-color: #9cd5b7;
    transform: rotate(18deg);
  }
}

.insights-refresh-config {
  padding: 2px;
}

.insights-refresh-config-title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 9px;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 700;
  color: #294c38;
  border-bottom: 1px solid #edf3ef;

  i {
    color: #2ecc71;
  }
}

.insights-refresh-config-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: #5d7367;
}

.insights-refresh-config-status {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 9px;
  margin-top: 10px;
  font-size: 11px;
  color: #2a8252;
  background: #f1fbf5;
  border: 1px solid #dff1e7;
  border-radius: 8px;

  &.is-off {
    color: #8b7a67;
    background: #faf8f5;
    border-color: #eee7dd;
  }
}

.insights-refresh-dot {
  width: 7px;
  height: 7px;
  background: #2ecc71;
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(46, 204, 113, 0.12);
}

.insights-refresh-config-status.is-off .insights-refresh-dot {
  background: #b7ae9f;
  box-shadow: 0 0 0 3px rgba(183, 174, 159, 0.12);
}

.insights-refresh-config-desc {
  display: flex;
  gap: 5px;
  align-items: flex-start;
  margin-top: 9px;
  font-size: 10px;
  line-height: 1.45;
  color: #93a198;

  i {
    margin-top: 1px;
    color: #7ba88f;
  }
}

/* ===== 卡片布局 ===== */
.insights-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 14px;
  min-width: 0;
}

.insight-card {
  min-width: 0;
  max-width: 100%;
  padding: 16px;
  overflow: hidden;
  background: rgba(255, 255, 255, .94);
  border: 1px solid #e5f0e9;
  border-radius: 16px;
  box-shadow: 0 5px 16px rgba(36, 82, 55, .045);
  transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease;
  animation: cardRise .4s cubic-bezier(.22, .75, .3, 1) both;

  &:hover {
    border-color: #cbe8d7;
    transform: translateY(-2px);
    box-shadow: 0 12px 24px rgba(36, 82, 55, .08);
  }
}

.insight-ai {
  grid-column: span 7;
  animation-delay: .03s;
}

.insight-batch {
  grid-column: span 5;
  animation-delay: .08s;
}

.insight-plan {
  grid-column: span 5;
  animation-delay: .13s;
}

.insight-data {
  grid-column: span 7;
  animation-delay: .18s;
}

.insight-card-head {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  margin-bottom: 14px;
}

.insight-card-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  font-size: 17px;
  color: #fff;
  border-radius: 10px;

  &.is-ai {
    background: linear-gradient(135deg, #2ecc71, #1e9d55);
    box-shadow: 0 5px 12px rgba(46, 204, 113, .24);
  }

  &.is-batch {
    background: linear-gradient(135deg, #57c7a4, #268c74);
    box-shadow: 0 5px 12px rgba(38, 140, 116, .2);
  }

  &.is-plan {
    background: linear-gradient(135deg, #70c98d, #3d9b63);
    box-shadow: 0 5px 12px rgba(61, 155, 99, .2);
  }

  &.is-data {
    background: linear-gradient(135deg, #4db6ac, #2a827a);
    box-shadow: 0 5px 12px rgba(42, 130, 122, .2);
  }
}

.insight-card-title {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  strong,
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 14px;
    color: #29453a;
  }

  span {
    margin-top: 2px;
    font-size: 10px;
    color: #91a097;
  }
}

.insight-sample,
.live-pill,
.profit-pill {
  display: inline-flex;
  flex-shrink: 0;
  gap: 5px;
  align-items: center;
  padding: 3px 8px;
  font-size: 10px;
  font-weight: 600;
  border-radius: 999px;
}

.insight-sample {
  color: #688077;
  background: #f4faf6;
  border: 1px solid #e3efe8;
}

.live-pill {
  color: #7d8e85;
  background: #f5f8f6;

  &.is-running {
    color: #1e8f54;
    background: #e8f9ef;
  }
}

.live-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  background: currentColor;
  border-radius: 50%;
}

.live-pill.is-running .live-dot {
  animation: livePulse 1.6s ease-in-out infinite;
}

/* ===== AI 质量 ===== */
.ai-quality-body {
  display: flex;
  gap: 18px;
  align-items: center;
  min-width: 0;
}

.accuracy-ring {
  position: relative;
  flex-shrink: 0;
  width: 118px;
  height: 118px;
  padding: 9px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(46, 204, 113, .08);
  animation: ringPop .48s cubic-bezier(.22, .75, .3, 1) .12s both;

  &::after {
    position: absolute;
    inset: 7px;
    pointer-events: none;
    content: "";
    border: 1px solid rgba(255, 255, 255, .95);
    border-radius: 50%;
  }
}

.accuracy-ring-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: linear-gradient(145deg, #fff 0%, #f7fdf9 100%);
  border-radius: 50%;

  strong {
    font-size: 24px;
    line-height: 1.1;
    color: #237d4c;
  }

  span {
    margin-top: 3px;
    font-size: 10px;
    color: #8b9d93;
  }
}

.quality-metrics {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  min-width: 0;
}

.quality-metric {
  min-width: 0;
  padding: 10px 9px;
  background: #f7fcf8;
  border: 1px solid #e8f3ec;
  border-radius: 11px;

  span,
  small,
  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    font-size: 10px;
    color: #83958b;
  }

  strong {
    margin: 3px 0 2px;
    font-size: 19px;
    color: #2b4c3e;
  }

  small {
    font-size: 9px;
    color: #a1afa7;
  }
}

.quality-footer {
  padding-top: 10px;
  margin-top: 12px;
  border-top: 1px dashed #e1ede6;
}

.verification-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.verification-pill {
  display: inline-flex;
  gap: 3px;
  align-items: center;
  padding: 3px 8px;
  font-size: 10px;
  border-radius: 999px;

  &.is-pass {
    color: #238a54;
    background: #e9f8f0;
  }

  &.is-fail {
    color: #c05a60;
    background: #fff0f0;
  }

  &.is-pending {
    color: #8b7a47;
    background: #fff9e9;
  }
}

.quality-note {
  margin: 8px 0 0;
  font-size: 10px;
  line-height: 1.55;
  color: #9aa89f;

  &.is-empty {
    color: #9b9881;
  }
}

/* ===== 批次 ===== */
.batch-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.batch-summary-item {
  min-width: 0;
  padding: 8px 6px;
  text-align: center;
  background: #f8fbf9;
  border: 1px solid #e8f1eb;
  border-radius: 10px;

  strong,
  span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 17px;
    color: #314e40;
  }

  span {
    margin-top: 2px;
    font-size: 9px;
    color: #96a49c;
  }

  &.is-running strong {
    color: #2b9c62;
  }

  &.is-success strong {
    color: #2a8b55;
  }

  &.is-failed strong {
    color: #cf676c;
  }
}

.batch-live-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 12px;
  margin: 9px 0 8px;
  font-size: 9px;
  color: #8c9d93;

  i {
    margin-right: 3px;
    color: #58b984;
  }
}

.batch-recent {
  padding-top: 8px;
  border-top: 1px dashed #e2eee7;
}

.batch-recent-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 5px;

  span {
    font-size: 10px;
    font-weight: 700;
    color: #587265;
  }

  small {
    font-size: 9px;
    color: #a4b0a9;
  }
}

.batch-row {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding: 6px 5px;
  border-radius: 8px;
  transition: background .2s ease, transform .2s ease;

  &:hover {
    background: #f4fbf6;
    transform: translateX(2px);
  }
}

.batch-status-dot {
  flex-shrink: 0;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(46, 204, 113, .09);

  &.is-running {
    background: #2ecc71;
    animation: livePulse 1.6s ease-in-out infinite;
  }

  &.is-success {
    background: #44b977;
  }

  &.is-failed {
    background: #ef777c;
  }

  &.is-manual {
    background: #e3b449;
  }

  &.is-idle {
    background: #b7c4bd;
  }
}

.batch-row-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  strong,
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 10px;
    color: #3d5a4c;
  }

  span {
    margin-top: 1px;
    font-size: 8px;
    color: #9aa9a0;
  }
}

.batch-row-meta {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: flex-end;
  min-width: 0;

  strong {
    font-size: 9px;
    color: #5c796a;
  }

  span {
    margin-top: 1px;
    font-size: 8px;
    color: #a4b0a9;
  }
}

.batch-empty {
  padding: 12px 8px;
  font-size: 10px;
  color: #9aa89f;
  text-align: center;
  background: #fafcfb;
  border-radius: 8px;
}

/* ===== 方案 ===== */
.profit-pill {
  color: #72847a;
  background: #f3f8f5;

  &.is-win {
    color: #258653;
    background: #e9f8ef;
  }

  &.is-lose {
    color: #c25c61;
    background: #fff0f0;
  }
}

.plan-profit {
  padding: 12px 14px;
  background:
    radial-gradient(circle at 100% 0, rgba(46, 204, 113, .12), transparent 48%),
    #f7fcf8;
  border: 1px solid #e4f1e9;
  border-radius: 12px;

  span,
  small,
  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    font-size: 10px;
    color: #82938a;
  }

  strong {
    margin: 3px 0;
    font-size: 26px;
    line-height: 1.15;

    &.is-win {
      color: #23814e;
    }

    &.is-lose {
      color: #d0575d;
    }

    &.is-zero {
      color: #465c51;
    }
  }

  small {
    font-size: 9px;
    color: #9ba9a1;
  }
}

.plan-metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
  margin: 9px 0;
}

.plan-metric {
  min-width: 0;
  padding: 8px;
  background: #fbfdfc;
  border: 1px solid #eaf1ec;
  border-radius: 9px;

  span,
  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    font-size: 9px;
    color: #94a299;
  }

  strong {
    margin-top: 2px;
    font-size: 13px;
    color: #3d594b;
  }
}

.plan-progress-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 5px;
  font-size: 9px;
  color: #85968c;

  strong {
    color: #328c5b;
  }
}

.plan-progress small {
  display: block;
  margin-top: 6px;
  overflow: hidden;
  font-size: 9px;
  line-height: 1.5;
  color: #9aa9a0;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ===== 数据就绪度 ===== */
.readiness-list {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.readiness-row {
  min-width: 0;
}

.readiness-copy {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  margin-bottom: 6px;

  >div {
    flex: 1;
    min-width: 0;
  }

  strong,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 11px;
    color: #405d4e;
  }

  small {
    margin-top: 2px;
    font-size: 9px;
    color: #9ba9a1;
  }

  b {
    flex-shrink: 0;
    font-size: 13px;
    color: #3e8a5c;
  }
}

.readiness-mark {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  font-size: 14px;
  border-radius: 8px;

  &.is-result {
    color: #2b8c59;
    background: #eaf8f0;
  }

  &.is-odds {
    color: #a17b29;
    background: #fff8e8;
  }
}

.insight-progress-track {
  position: relative;
  height: 6px;
  overflow: hidden;
  background: #edf4f0;
  border-radius: 999px;

  i {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #32ca75, #7cdea5);
    border-radius: inherit;
    transition: width .7s cubic-bezier(.22, .75, .3, 1);
  }

  &.is-blue i {
    background: linear-gradient(90deg, #37b9a0, #7cdac8);
  }

  &.is-amber i {
    background: linear-gradient(90deg, #e2b558, #f1d593);
  }
}

.readiness-callout {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 9px 10px;
  margin-top: 13px;
  font-size: 10px;
  line-height: 1.55;
  border-radius: 10px;

  i {
    flex-shrink: 0;
    margin-top: 1px;
    font-size: 13px;
  }

  p {
    margin: 0;
    overflow-wrap: anywhere;
  }

  &.is-ready {
    color: #337c54;
    background: #f0faf4;
    border: 1px solid #dff2e6;
  }

  &.is-warning {
    color: #8a7337;
    background: #fffaf0;
    border: 1px solid #f4eacb;
  }
}

/* ===== 骨架与空态 ===== */
.insights-skeleton {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 14px;
  min-height: 190px;
}

.skeleton-card {
  position: relative;
  grid-column: span 6;
  padding: 18px;
  overflow: hidden;
  background: #f5faf7;
  border: 1px solid #e6f0ea;
  border-radius: 16px;

  i {
    display: block;
    width: 72%;
    height: 12px;
    margin-bottom: 10px;
    background: linear-gradient(90deg, #eaf2ed 25%, #f8fbf9 37%, #eaf2ed 63%);
    background-size: 400% 100%;
    border-radius: 6px;
    animation: skeletonShimmer 1.4s ease infinite;

    &:nth-child(2) {
      width: 48%;
      height: 28px;
    }

    &:nth-child(3) {
      width: 88%;
    }
  }
}

.insights-empty {
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;
  padding: 18px;
  background: #fbfdfc;
  border: 1px dashed #dcebe3;
  border-radius: 14px;

  >div {
    flex: 1;
    min-width: 0;
  }

  strong {
    font-size: 13px;
    color: #466253;
  }

  p {
    margin: 3px 0 0;
    font-size: 11px;
    color: #95a49b;
  }
}

.insights-empty-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  font-size: 19px;
  color: #62b687;
  background: #eef9f2;
  border-radius: 11px;
}

/* ===== 深色主题 ===== */
.overview-insights.is-dark-theme {
  background:
    radial-gradient(circle at 0 0, rgba(75, 221, 139, 0.08), transparent 28%),
    linear-gradient(135deg, rgba(16, 30, 24, 0.96) 0%, rgba(13, 25, 21, 0.95) 100%);
  border-color: var(--ov-border);
  box-shadow: var(--ov-shadow);

  .insights-updated,
  .insights-auto-tip {
    color: #8fa99b;
  }

  .insights-auto-tip {
    background: rgba(255, 255, 255, 0.045);
    border-color: rgba(129, 184, 153, 0.18);
  }

  .insights-setting-btn.el-button {
    color: #a1b7aa;
    background: rgba(255, 255, 255, 0.045);
    border-color: rgba(129, 184, 153, 0.2);

    &:hover,
    &:focus {
      color: #77e5a7;
      background: rgba(75, 221, 139, 0.12);
      border-color: rgba(85, 219, 143, 0.42);
    }
  }

  ::v-deep .el-button--success.is-plain {
    color: #88e9b2;
    background: rgba(75, 221, 139, 0.08);
    border-color: rgba(75, 221, 139, 0.34);

    &:hover,
    &:focus {
      color: #d8ffe8;
      background: rgba(75, 221, 139, 0.16);
      border-color: rgba(75, 221, 139, 0.52);
    }
  }

  .insight-card {
    background:
      radial-gradient(circle at 100% 0, rgba(75, 221, 139, 0.055), transparent 42%),
      rgba(17, 31, 25, 0.92);
    border-color: rgba(129, 184, 153, 0.18);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18);

    &:hover {
      border-color: rgba(75, 221, 139, 0.36);
      box-shadow: 0 14px 28px rgba(0, 0, 0, 0.28);
    }
  }

  .insight-card-title {
    strong {
      color: #e2f2e9;
    }

    span {
      color: #879f92;
    }
  }

  .insight-sample {
    color: #9bb1a4;
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(129, 184, 153, 0.18);
  }

  .live-pill {
    color: #91a89b;
    background: rgba(255, 255, 255, 0.055);

    &.is-running {
      color: #77e0a4;
      background: rgba(75, 221, 139, 0.13);
    }
  }

  .accuracy-ring {
    box-shadow: inset 0 0 0 1px rgba(75, 221, 139, 0.12);

    &::after {
      border-color: rgba(17, 31, 25, 0.95);
    }
  }

  .accuracy-ring-inner {
    background: linear-gradient(145deg, #14251e 0%, #0f1d18 100%);

    strong {
      color: #71e4a3;
    }

    span {
      color: #829b8e;
    }
  }

  .quality-metric {
    background: rgba(255, 255, 255, 0.035);
    border-color: rgba(129, 184, 153, 0.16);

    span {
      color: #8ca397;
    }

    strong {
      color: #d9ece1;
    }

    small {
      color: #71877b;
    }
  }

  .quality-footer {
    border-top-color: rgba(129, 184, 153, 0.17);
  }

  .verification-pill {
    &.is-pass {
      color: #7be4aa;
      background: rgba(75, 221, 139, 0.13);
    }

    &.is-fail {
      color: #ff9a9d;
      background: rgba(255, 95, 101, 0.12);
    }

    &.is-pending {
      color: #e2be71;
      background: rgba(226, 181, 88, 0.12);
    }
  }

  .quality-note {
    color: #859a8f;

    &.is-empty {
      color: #a39d7f;
    }
  }

  .batch-summary-item,
  .plan-metric {
    background: rgba(255, 255, 255, 0.035);
    border-color: rgba(129, 184, 153, 0.16);

    strong {
      color: #d8ebe0;
    }

    span {
      color: #81978b;
    }
  }

  .batch-summary-item.is-running strong {
    color: #78e2a6;
  }

  .batch-summary-item.is-success strong {
    color: #6ed79b;
  }

  .batch-summary-item.is-failed strong {
    color: #ff9ba0;
  }

  .batch-live-meta {
    color: #8aa195;
  }

  .batch-recent {
    border-top-color: rgba(129, 184, 153, 0.17);
  }

  .batch-recent-head {
    span {
      color: #b9cec1;
    }

    small {
      color: #71877b;
    }
  }

  .batch-row {
    &:hover {
      background: rgba(75, 221, 139, 0.07);
    }
  }

  .batch-row-main {
    strong {
      color: #cfdfd6;
    }

    span {
      color: #7f9489;
    }
  }

  .batch-row-meta {
    strong {
      color: #a7bdaf;
    }

    span {
      color: #71877b;
    }
  }

  .batch-empty {
    color: #7d9287;
    background: rgba(255, 255, 255, 0.03);
  }

  .profit-pill {
    color: #99ad9f;
    background: rgba(255, 255, 255, 0.05);

    &.is-win {
      color: #7be3a8;
      background: rgba(75, 221, 139, 0.13);
    }

    &.is-lose {
      color: #ffa0a3;
      background: rgba(255, 95, 101, 0.12);
    }
  }

  .plan-profit {
    background:
      radial-gradient(circle at 100% 0, rgba(75, 221, 139, 0.1), transparent 48%),
      rgba(255, 255, 255, 0.035);
    border-color: rgba(129, 184, 153, 0.16);

    span {
      color: #8ca397;
    }

    strong.is-zero {
      color: #cfdfd6;
    }

    small {
      color: #788e82;
    }
  }

  .plan-metric span {
    color: #81978b;
  }

  .plan-progress-label,
  .plan-progress small {
    color: #81978b;
  }

  .readiness-copy {
    strong {
      color: #d2e3d9;
    }

    small {
      color: #7f9589;
    }

    b {
      color: #71d49b;
    }
  }

  .readiness-mark {
    &.is-result {
      color: #7be3a8;
      background: rgba(75, 221, 139, 0.13);
    }

    &.is-odds {
      color: #e6be6a;
      background: rgba(226, 181, 88, 0.12);
    }
  }

  .insight-progress-track {
    background: rgba(255, 255, 255, 0.08);
  }

  .readiness-callout {
    &.is-ready {
      color: #8bdcae;
      background: rgba(75, 221, 139, 0.08);
      border-color: rgba(75, 221, 139, 0.2);
    }

    &.is-warning {
      color: #e0bf78;
      background: rgba(226, 181, 88, 0.08);
      border-color: rgba(226, 181, 88, 0.2);
    }
  }

  .skeleton-card {
    background: rgba(255, 255, 255, 0.03);
    border-color: rgba(129, 184, 153, 0.16);

    i {
      background: linear-gradient(90deg, #25362e 25%, #32483d 37%, #25362e 63%);
      background-size: 400% 100%;
    }
  }

  .insights-empty {
    background: rgba(255, 255, 255, 0.03);
    border-color: rgba(129, 184, 153, 0.22);

    strong {
      color: #d0e1d7;
    }

    p {
      color: #81968a;
    }
  }

  .insights-empty-icon {
    color: #7be3a8;
    background: rgba(75, 221, 139, 0.11);
  }
}

.insights-refresh-config.is-dark-theme {
  color: #d8e9de;

  .insights-refresh-config-title {
    color: #e4f3ea;
    border-bottom-color: rgba(129, 184, 153, 0.18);
  }

  .insights-refresh-config-row {
    color: #a1b7aa;
  }

  .insights-refresh-config-status {
    color: #82e6ad;
    background: rgba(75, 221, 139, 0.09);
    border-color: rgba(75, 221, 139, 0.2);

    &.is-off {
      color: #c5b494;
      background: rgba(229, 190, 124, 0.08);
      border-color: rgba(229, 190, 124, 0.2);
    }
  }

  .insights-refresh-config-desc {
    color: #81998c;

    i {
      color: #73b994;
    }
  }
}

/* ===== 动效 ===== */
@keyframes insightsRise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes cardRise {
  from {
    opacity: 0;
    transform: translateY(9px) scale(.995);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes ringPop {
  from {
    opacity: 0;
    transform: scale(.9) rotate(-8deg);
  }

  to {
    opacity: 1;
    transform: scale(1) rotate(0);
  }
}

@keyframes livePulse {

  0%,
  100% {
    opacity: 1;
    box-shadow: 0 0 0 0 rgba(46, 204, 113, .3);
  }

  50% {
    opacity: .78;
    box-shadow: 0 0 0 4px rgba(46, 204, 113, 0);
  }
}

@keyframes skeletonShimmer {
  0% {
    background-position: 100% 50%;
  }

  100% {
    background-position: 0 50%;
  }
}

/* ===== 响应式 ===== */
@media screen and (max-width: 1180px) {

  .insight-ai,
  .insight-batch,
  .insight-plan,
  .insight-data {
    grid-column: span 6;
  }

  .quality-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .quality-metric:last-child {
    grid-column: span 2;
  }
}

@media screen and (max-width: 900px) {
  .insights-head {
    flex-direction: column;
  }

  .insights-head-actions {
    justify-content: flex-start;
  }

  .insight-ai,
  .insight-batch,
  .insight-plan,
  .insight-data {
    grid-column: span 12;
  }

  .ai-quality-body {
    align-items: flex-start;
  }

  .skeleton-card {
    grid-column: span 12;
  }
}

@media screen and (max-width: 640px) {
  .overview-insights {
    padding: 14px;
  }

  .insights-head-copy h3,
  .insights-head-copy p {
    overflow-wrap: anywhere;
    white-space: normal;
  }

  .insights-auto-tip {
    display: none;
  }

  .ai-quality-body {
    flex-direction: column;
    align-items: center;
  }

  .quality-metrics {
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .batch-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .plan-metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .plan-metric:last-child {
    grid-column: span 2;
  }

  .insights-empty {
    align-items: flex-start;
    flex-wrap: wrap;
  }
}

@media (prefers-reduced-motion: reduce) {

  .overview-insights,
  .insight-card,
  .accuracy-ring,
  .live-pill.is-running .live-dot,
  .batch-status-dot.is-running,
  .skeleton-card i {
    animation: none;
  }
}
</style>
<style lang="scss">
/* 刷新设置弹层由 Element UI 挂载到 body，需使用独立 popper 类承接深色表面。 */
.insights-refresh-popper.is-dark-theme {
  color: #d8e9de;
  background: #102019;
  border-color: rgba(129, 184, 153, 0.24);
  box-shadow: 0 16px 38px rgba(0, 0, 0, 0.38);

  .el-input__inner {
    color: #d8e9de;
    background: rgba(255, 255, 255, 0.055);
    border-color: rgba(129, 184, 153, 0.22);
  }

  .el-select .el-input.is-focus .el-input__inner,
  .el-select .el-input__inner:focus {
    border-color: rgba(75, 221, 139, 0.52);
  }

  .popper__arrow {
    border-bottom-color: rgba(129, 184, 153, 0.24) !important;
  }

  .popper__arrow::after {
    border-bottom-color: #102019 !important;
  }
}

/* 刷新间隔下拉独立挂载，选中态与悬停态统一使用主题绿，深色模式沿用洞察卡表面。 */
.insights-refresh-select-popper {
  .el-select-dropdown__item {
    transition: color 0.18s ease, background-color 0.18s ease;
  }

  .el-select-dropdown__item.selected {
    color: #2ecc71;
    font-weight: 700;
  }

  .el-select-dropdown__item.hover,
  .el-select-dropdown__item:hover {
    background-color: rgba(46, 204, 113, 0.08);
  }

  &.is-dark-theme {
    background: #102019;
    border-color: rgba(129, 184, 153, 0.24);
    box-shadow: 0 16px 38px rgba(0, 0, 0, 0.38);

    .el-select-dropdown__item {
      color: #b9cec1;
    }

    .el-select-dropdown__item.selected {
      color: #7be3a8;
    }

    .el-select-dropdown__item.hover,
    .el-select-dropdown__item:hover {
      background-color: rgba(75, 221, 139, 0.1);
    }

    .popper__arrow {
      border-bottom-color: rgba(129, 184, 153, 0.24) !important;
    }

    .popper__arrow::after {
      border-bottom-color: #102019 !important;
    }
  }
}
</style>
