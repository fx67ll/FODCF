<template>
  <!-- 自由发电机计划功能总览页：聚合模块全部页面入口与核心数据，一页直达各项操作 -->
  <div class="dortmund-overview" :class="isDarkTheme ? 'theme-dark' : 'theme-light'">
    <!-- 顶部欢迎横幅：问候语 + 今日日期 + 全流程图入口 -->
    <div class="overview-hero">
      <div class="overview-hero-top">
        <div class="overview-hero-left">
          <div class="overview-hero-icon">
            <i class="el-icon-menu"></i>
          </div>
          <div class="overview-hero-text">
            <h2>{{ greetingText }}，这里是自由发电机计划功能总览</h2>
            <p>{{ heroDateText }} · 聚合行动全部页面入口，从基础资料、回报组合AI到盈亏模拟，一页直达</p>
          </div>
        </div>
        <div class="overview-hero-actions">
          <button type="button" class="overview-theme-toggle" :class="{ 'is-light': !isDarkTheme }" role="switch"
            :aria-checked="isDarkTheme" :aria-label="themeToggleText" :title="themeToggleText" @click="toggleTheme">
            <span class="theme-toggle-icon" aria-hidden="true">
              <i :class="isDarkTheme ? 'el-icon-moon' : 'el-icon-sunny'"></i>
            </span>
            <span class="theme-toggle-copy">{{ isDarkTheme ? '深色模式' : '浅色模式' }}</span>
            <span class="theme-toggle-track" aria-hidden="true"><i></i></span>
          </button>
          <el-button class="overview-workflow-trigger" icon="el-icon-share" @click="workflowVisible = true">
            查看全流程图
          </el-button>
        </div>
      </div>
      <!-- 实时态势条：由洞察组件共享最近一次成功快照，避免重复请求。 -->
      <div class="overview-live-bar" :class="{ 'is-loading': !insightSnapshot }">
        <div class="live-brief">
          <span class="live-orbit"><i></i></span>
          <div>
            <strong>{{ liveHeadline }}</strong>
            <small>{{ liveSubline }}</small>
          </div>
        </div>
        <div class="live-metrics">
          <div v-for="metric in liveMetrics" :key="metric.key" class="live-metric" :class="metric.tone">
            <span class="live-metric-icon"><i :class="metric.icon"></i></span>
            <span class="live-metric-copy">
              <strong>{{ metric.value }}</strong>
              <small>{{ metric.label }}</small>
            </span>
          </div>
        </div>
        <span class="live-clock"><i class="el-icon-time"></i>{{ liveClockText }}</span>
      </div>
    </div>

    <!-- 核心数据总览（真实接口统计，无权限或异常时显示占位符） -->
    <overview-stat-cards :cards="statCards" :dark="isDarkTheme" @jump="handleJump" />

    <!-- 模块数据洞察：采用组合质量、方案实际执行、数据就绪度与批次运行态势 -->
    <overview-dortmund-insights :dark="isDarkTheme" @loaded="handleInsightLoaded" />

    <!-- 盈亏速览卡：从最近盈亏记录派生累计盈亏/胜率/近十次走势条形 -->
    <overview-extra-brief :dark="isDarkTheme" @action="handleCardAction" />

    <!-- 功能分区快捷操作 -->
    <div :class="['overview-section', section.layout === 'two' ? 'overview-section-two' : '', section.tone]"
      v-for="(section, sectionIndex) in sections" :key="section.title">
      <div class="overview-section-header">
        <span class="overview-section-title" :title="section.title">
          <i :class="section.icon"></i> {{ section.title }}
        </span>
        <span class="overview-section-desc" :title="section.desc">{{ section.desc }}</span>
      </div>
      <div class="overview-cards">
        <div class="action-card" v-for="card in section.cards" :key="card.title"
          :style="{ animationDelay: sectionIndex * 0.08 + 's' }" @click="handleCardAction(card.action)">
          <div class="action-card-head">
            <div class="action-card-icon">
              <i :class="card.icon"></i>
            </div>
            <div class="action-card-title" :title="card.title">{{ card.title }}</div>
            <i class="el-icon-arrow-right action-card-go"></i>
          </div>
          <div class="action-card-desc" :title="card.desc">{{ card.desc }}</div>
          <div class="action-card-features">
            <span class="feature-tag" v-for="feature in card.features" :key="feature" :title="feature">{{ feature
            }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 标准操作流指引：编号节点 + 虚线连接，按顺序完成一轮完整业务闭环 -->
    <div class="overview-flow">
      <div class="overview-section-header">
        <span class="overview-section-title" title="标准操作流">
          <i class="el-icon-guide"></i> 标准操作流
        </span>
        <span class="overview-section-desc">按此顺序完成一轮完整业务闭环</span>
      </div>
      <div class="flow-steps">
        <div class="flow-step-item" v-for="(step, index) in flowSteps" :key="index">
          <el-tooltip :content="step.tip" placement="top">
            <div class="flow-step" :class="'is-tone-' + (index % 5)" @click="handleCardAction(step)">
              <span class="flow-step-no">{{ index + 1 }}</span>
              <span class="flow-step-text" :title="step.text">{{ step.text }}</span>
            </div>
          </el-tooltip>
          <span class="flow-step-arrow" v-if="index < flowSteps.length - 1"></span>
        </div>
      </div>
    </div>

    <!-- 全流程图改为共享详情侧弹窗，复用统一头部、遮罩与关闭动画 -->
    <dortmund-detail-drawer :visible.sync="workflowVisible" title="自由发电机计划 · 全流程" subtitle="从数据基石到运行观测，点击已上线节点可直达对应业务页面"
      icon="el-icon-share" tone="green" size="1180px" feature="workflow" :theme="isDarkTheme ? 'dark' : 'light'">
      <div class="workflow-drawer-panel" :class="{ 'is-dark-theme': isDarkTheme }">
        <span class="workflow-drawer-orb is-first" aria-hidden="true"></span>
        <span class="workflow-drawer-orb is-second" aria-hidden="true"></span>
        <div class="workflow-drawer-hero">
          <span class="workflow-drawer-mark"><i class="el-icon-share"></i></span>
          <div class="workflow-drawer-copy">
            <strong>全流程交付图谱</strong>
            <p>{{ workflowProgressHint }}</p>
          </div>
          <div class="workflow-drawer-progress">
            <span>{{ doneNodeCount }} / {{ totalNodeCount }}</span>
            <small>节点已上线</small>
            <i :style="{ width: progressPercent + '%' }"></i>
          </div>
        </div>
        <div class="workflow-drawer-legend">
          <span><i class="workflow-legend-dot is-done"></i>已上线 {{ doneNodeCount }} 个</span>
          <span><i class="workflow-legend-dot is-todo"></i>后续阶段 {{ todoNodeCount }} 个</span>
          <span class="workflow-drawer-tip"><i class="el-icon-info"></i>点击已上线节点，侧弹窗会保留为可返回的上下文</span>
        </div>
        <div class="workflow-drawer-canvas">
          <div class="workflow-drawer-canvas-head">
            <span><i class="el-icon-guide"></i>阶段交付时间轴</span>
            <small>已上线节点可点击直达，未上线节点继续按阶段推进</small>
          </div>
          <workflow-timeline :stages="workflowStages" :progress-percent="progressPercent"
            @navigate="handleWorkflowNavigate" />
        </div>
      </div>
    </dortmund-detail-drawer>
  </div>
</template>

<script>
import { listSeason } from "@/api/fx67ll/dortmund/season";
import { listTeam } from "@/api/fx67ll/dortmund/team";
import { listMatch } from "@/api/fx67ll/dortmund/match";
import { listPlan } from "@/api/fx67ll/dortmund/plan";
import { listInfoPoint } from "@/api/fx67ll/dortmund/infoPoint";
import { listExtra } from "@/api/fx67ll/dortmund/extra";

import { resolveRoutePathByComponent, resolveRoutePathByMenuComponent } from "@/utils/fx67ll/utils";

import OverviewStatCards from "./components/OverviewStatCards/index.vue";
import OverviewDortmundInsights from "./components/OverviewDortmundInsights/index.vue";
import OverviewExtraBrief from "./components/OverviewExtraBrief/index.vue";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import WorkflowTimeline from "@/views/fx67ll/dortmund/other/component/WorkflowTimeline/index";
import {
  DORTMUND_EXTRA_PAGE_MODE_KEY as EXTRA_PAGE_MODE_KEY,
  DORTMUND_WORKFLOW_PAGE_COMPONENTS as PAGE_COMPONENTS,
  DORTMUND_WORKFLOW_STAGES,
} from "@/views/fx67ll/dortmund/other/config/workflow";

// 总览主题按浏览器保存；只有明确保存 light 时才进入浅色模式，其余情况均默认深色。
const OVERVIEW_THEME_KEY = "dortmund-overview-theme";

function readOverviewTheme() {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    return window.localStorage.getItem(OVERVIEW_THEME_KEY) !== "light";
  } catch (error) {
    return true;
  }
}

export default {
  name: "DortmundOverview",
  components: { OverviewStatCards, OverviewDortmundInsights, OverviewExtraBrief, DortmundDetailDrawer, WorkflowTimeline },
  data() {
    return {
      // 页面组件常量（模板内使用）
      pageComponents: PAGE_COMPONENTS,
      // 深色是总览页默认主题，浅色主题完整保留并由同一开关切换。
      isDarkTheme: readOverviewTheme(),
      workflowVisible: false,
      workflowStages: [...DORTMUND_WORKFLOW_STAGES],
      // 洞察组件共享的最近一次成功快照；首屏只消费数据，不重复调用统计接口。
      insightSnapshot: null,
      insightUpdatedAt: null,
      liveClock: new Date(),
      liveClockTimer: null,
      // 数据卡片配置（subText 为副标题取值函数，从同一次接口返回的 rows[0] 派生；统计加载由卡片组件自理）
      statCards: [
        { key: "season", label: "赛季总数", icon: "el-icon-trophy", componentPath: PAGE_COMPONENTS.season, apiFunc: listSeason },
        { key: "team", label: "球队总数", icon: "el-icon-s-flag", componentPath: PAGE_COMPONENTS.team, apiFunc: listTeam },
        { key: "match", label: "比赛总数", icon: "el-icon-football", componentPath: PAGE_COMPONENTS.match, apiFunc: listMatch },
        { key: "plan", label: "方案计划", icon: "el-icon-notebook-2", componentPath: PAGE_COMPONENTS.plan, apiFunc: listPlan },
        { key: "info", label: "信息点", icon: "el-icon-document", componentPath: PAGE_COMPONENTS.info, apiFunc: listInfoPoint },
        { key: "extra", label: "盈亏记录", icon: "el-icon-coin", componentPath: PAGE_COMPONENTS.extra, apiFunc: listExtra },
      ],
      // 功能分区快捷操作配置
      sections: [
        {
          title: "基础资料",
          icon: "el-icon-files",
          desc: "赛季、球队、比赛是全部业务的数据底座",
          tone: "tone-foundation",
          layout: "three",
          cards: [
            {
              title: "赛季管理",
              icon: "el-icon-trophy",
              desc: "维护赛季编码、名称与起止日期，受引用时结束赛季而非删除",
              features: ["新增赛季", "修改启停", "编码只读"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.season },
            },
            {
              title: "球队管理",
              icon: "el-icon-s-flag",
              desc: "维护球队中英文名、Logo与主场资料，受引用时停用而非删除",
              features: ["新增球队", "资料维护", "标签展示"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.team },
            },
            {
              title: "比赛管理",
              icon: "el-icon-football",
              desc: "总览加编排双场景，当场新建赛季球队与比赛同一事务保存",
              features: ["总览编排", "当场新建", "赛果维护"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.match },
            },
          ],
        },
        {
          title: "版本与回报",
          icon: "el-icon-magic-stick",
          desc: "有效倍率冻结本次输入，可走自动AI异步分析或人工AI任务处理",
          tone: "tone-return",
          layout: "three",
          cards: [
            {
              title: "倍率版本",
              icon: "el-icon-odometer",
              desc: "维护主胜、平局、客胜及让分六类倍率，按比赛切换唯一有效版本",
              features: ["版本留痕", "有效切换", "权重维护"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.odds },
            },
            {
              title: "回报组合",
              icon: "el-icon-magic-stick",
              desc: "提交基础与目标金额后异步生成候选，后端统一校验、复算、去重并留痕",
              features: ["异步生成", "候选复核", "采用审核"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
            },
            {
              title: "人工AI任务",
              icon: "el-icon-upload2",
              desc: "创建独立人工任务并导出固定快照，交由第三方AI后按标准化契约回填",
              features: ["独立任务", "标准化导入", "结果来源"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
            },
          ],
        },
        {
          title: "方案与信息",
          icon: "el-icon-notebook-2",
          desc: "围绕比赛沉淀方案计划与信息点，为后续分析供数",
          tone: "tone-plan",
          layout: "two",
          cards: [
            {
              title: "方案计划",
              icon: "el-icon-notebook-2",
              desc: "三场景编写方案计划，关联已采用回报组合并自动派生比赛与金额",
              features: ["编写回顾", "组合关联", "自动回报"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.plan },
            },
            {
              title: "信息点",
              icon: "el-icon-document",
              desc: "赛季球队与比赛临时两类信息点统一管理，支持按比赛查询有效性",
              features: ["双类录入", "启停管理", "有效性查询"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.info },
            },
          ],
        },
        {
          title: "盈亏中心",
          icon: "el-icon-coin",
          desc: "真实盈亏台账与策略数值模拟，均可选关联方案计划",
          tone: "tone-profit",
          layout: "two",
          cards: [
            {
              title: "外快盈亏记录",
              icon: "el-icon-coin",
              desc: "真实盈亏台账，支持合并连续历史、走势图与方案计划关联",
              features: ["记录台账", "合并历史", "关联方案"],
              action: { type: "extra", extraMode: "extra" },
            },
            {
              title: "数值模拟",
              icon: "el-icon-cpu",
              desc: "版本化策略数值模拟，轮次记录可关联方案计划并只读回看",
              features: ["版本管理", "轮次记录", "关联方案"],
              action: { type: "extra", extraMode: "simulate" },
            },
          ],
        },
        {
          title: "运行复核与结果沉淀",
          icon: "el-icon-data-analysis",
          desc: "异步任务治理、多模型复核、实际执行数据与倍率选择统计形成完整闭环",
          tone: "tone-review",
          layout: "three",
          cards: [
            {
              title: "异步任务监控",
              icon: "el-icon-monitor",
              desc: "查看租约、尝试次数和异常批次，管理员可停止运行中任务并清理失效记录",
              features: ["运行观测", "受控停止", "异常清理"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
            },
            {
              title: "多模型交叉复核",
              icon: "el-icon-connection",
              desc: "同一分析批次分别规划与分析，再由后端统一校验、复算和去重，减少单模型偏置",
              features: ["模型池", "证据合并", "整批闭环"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
            },
            {
              title: "实际执行与统计",
              icon: "el-icon-data-analysis",
              desc: "组合维护实际本金、倍率与回报；详情按 SQL 聚合逐场选择，方案可汇总全部关联组合",
              features: ["自动推算", "方案锁定", "跨组合统计"],
              action: { type: "jump", componentPath: PAGE_COMPONENTS.plan },
            },
          ],
        },
      ],
      // 标准操作流指引步骤（tip 为悬停提示文案）
      flowSteps: [
        { text: "维护赛季", tip: "录入赛季编码与起止日期", type: "jump", componentPath: PAGE_COMPONENTS.season },
        { text: "维护球队", tip: "录入球队资料与标签", type: "jump", componentPath: PAGE_COMPONENTS.team },
        { text: "编排比赛", tip: "建立对阵与开赛时间", type: "jump", componentPath: PAGE_COMPONENTS.match },
        { text: "维护有效倍率", tip: "按比赛冻结六类倍率与权重", type: "jump", componentPath: PAGE_COMPONENTS.odds },
        { text: "生成回报组合", tip: "可选择自动AI异步分析，或创建人工AI任务导出并回填", type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
        { text: "采用回报组合", tip: "采用后方可进入方案计划与图片管理", type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
        { text: "登记实际执行", tip: "填写任意两项实际口径后自动推算第三项", type: "jump", componentPath: PAGE_COMPONENTS.returnCombination },
        { text: "编写方案计划", tip: "围绕比赛沉淀方案并关联", type: "jump", componentPath: PAGE_COMPONENTS.plan },
        { text: "复核倍率统计", tip: "在组合或方案详情查看逐场倍率选择与赛果", type: "jump", componentPath: PAGE_COMPONENTS.plan },
        { text: "录入信息点", tip: "沉淀客观信息供后续分析", type: "jump", componentPath: PAGE_COMPONENTS.info },
        { text: "记录外快盈亏", tip: "真实盈亏入账并关联方案", type: "extra", extraMode: "extra" },
        { text: "数值模拟验证", tip: "版本化模拟验证策略", type: "extra", extraMode: "simulate" },
      ],
    };
  },
  created() {
    this.liveClockTimer = setInterval(() => {
      this.liveClock = new Date();
    }, 30000);
  },
  beforeDestroy() {
    if (this.liveClockTimer) {
      clearInterval(this.liveClockTimer);
      this.liveClockTimer = null;
    }
  },
  computed: {
    themeToggleText() {
      return this.isDarkTheme ? "当前为深色模式，点击切换浅色模式" : "当前为浅色模式，点击切换深色模式";
    },
    // 顶部问候语：按当前小时段返回
    greetingText() {
      const hour = new Date().getHours();
      if (hour < 6) {
        return "夜深了";
      }
      if (hour < 12) {
        return "早上好";
      }
      if (hour < 18) {
        return "下午好";
      }
      return "晚上好";
    },
    // 顶部今日日期文案
    heroDateText() {
      const weekTexts = ["日", "一", "二", "三", "四", "五", "六"];
      const now = new Date();
      return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 星期${weekTexts[now.getDay()]}`;
    },
    liveClockText() {
      const pad = value => String(value).padStart(2, "0");
      return `${pad(this.liveClock.getHours())}:${pad(this.liveClock.getMinutes())} 实时`;
    },
    liveHeadline() {
      if (!this.insightSnapshot) {
        return "正在连接业务实时态势";
      }
      const processing = Number(this.insightSnapshot.processingBatchTotal) || 0;
      const pending = Number(this.insightSnapshot.pendingMatchResultTotal) || 0;
      if (processing > 0) {
        return `回报组合分析正在运行 · ${processing} 个批次处理中`;
      }
      if (pending > 0) {
        return `数据链路整体平稳 · ${pending} 场比赛等待赛果补录`;
      }
      return "数据链路整体平稳 · 当前没有待处理批次";
    },
    liveSubline() {
      if (!this.insightSnapshot) {
        return "数据就绪后将在此展示批次、赛果与方案执行动态";
      }
      const latestBatch = (this.insightSnapshot.recentBatches || [])[0];
      const latestText = latestBatch && latestBatch.generationCode
        ? `最近批次 ${latestBatch.generationCode}`
        : "暂无最近批次";
      const timeText = this.insightUpdatedAt
        ? `更新于 ${this.formatLiveClock(this.insightUpdatedAt)}`
        : "等待首次同步";
      return `${latestText} · ${timeText}`;
    },
    liveMetrics() {
      const statistics = this.insightSnapshot || {};
      const profit = Number(statistics.planActualProfitTotal) || 0;
      return [
        {
          key: "processing",
          icon: "el-icon-loading",
          tone: "is-amber",
          value: this.formatLiveCount(statistics.processingBatchTotal),
          label: "处理中批次",
        },
        {
          key: "pending",
          icon: "el-icon-warning-outline",
          tone: "is-coral",
          value: this.formatLiveCount(statistics.pendingMatchResultTotal),
          label: "待补赛果",
        },
        {
          key: "accuracy",
          icon: "el-icon-aim",
          tone: "is-blue",
          value: this.formatLiveRate(statistics.exactHitRate),
          label: "AI 整组命中",
        },
        {
          key: "profit",
          icon: "el-icon-wallet",
          tone: profit < 0 ? "is-coral" : "is-mint",
          value: this.formatLiveMoney(profit),
          label: "方案实际收益",
        },
      ];
    },
    totalNodeCount() {
      return this.workflowStages.reduce((sum, stage) => sum + stage.nodes.length, 0);
    },
    doneNodeCount() {
      return this.workflowStages.reduce(
        (sum, stage) => sum + stage.nodes.filter((node) => node.done).length, 0);
    },
    todoNodeCount() {
      return this.totalNodeCount - this.doneNodeCount;
    },
    progressPercent() {
      return this.totalNodeCount ? Math.round((this.doneNodeCount / this.totalNodeCount) * 100) : 0;
    },
    workflowProgressHint() {
      const frontier = this.workflowStages.find((stage) => !stage.nodes.every((node) => node.done));
      if (!frontier) return `全部 ${this.totalNodeCount} 个节点已上线，全流程交付完成`;
      return `已上线 ${this.doneNodeCount}/${this.totalNodeCount} · 当前推进至「${frontier.title}」`;
    },
  },
  methods: {
    // 切换并持久化总览主题，只影响当前页面，不修改其他业务页面的全局主题。
    toggleTheme() {
      this.isDarkTheme = !this.isDarkTheme;
      try {
        window.localStorage.setItem(OVERVIEW_THEME_KEY, this.isDarkTheme ? "dark" : "light");
      } catch (error) {
        // 浏览器禁用本地存储时仍保留本次会话内的主题切换。
      }
    },
    // 洞察组件完成一次成功同步后更新首屏态势，失败时保留最近快照。
    handleInsightLoaded(payload) {
      if (!payload || !payload.statistics) {
        return;
      }
      this.insightSnapshot = payload.statistics;
      this.insightUpdatedAt = payload.updatedAt || new Date();
    },
    formatLiveClock(value) {
      if (!(value instanceof Date)) {
        return "--:--";
      }
      const pad = number => String(number).padStart(2, "0");
      return `${pad(value.getHours())}:${pad(value.getMinutes())}`;
    },
    formatLiveCount(value) {
      const number = Number(value);
      return isFinite(number) ? number.toLocaleString("zh-CN") : "0";
    },
    formatLiveRate(value) {
      const number = Number(value);
      return isFinite(number) ? `${number.toFixed(1)}%` : "0.0%";
    },
    formatLiveMoney(value) {
      const number = Number(value);
      if (!isFinite(number)) {
        return "0.00";
      }
      const text = Math.abs(number).toLocaleString("zh-CN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return `${number > 0 ? "+" : number < 0 ? "-" : ""}${text}`;
    },
    // 卡片动作分发：页面跳转或外快盈亏模式预置跳转
    handleCardAction(action) {
      if (!action) {
        return;
      }
      if (action.type === "extra") {
        // 预置外快盈亏页模式（extra盈亏记录 simulate数值模拟），落地即为目标页签
        localStorage.setItem(EXTRA_PAGE_MODE_KEY, action.extraMode || "extra");
        this.handleJump(PAGE_COMPONENTS.extra);
        return;
      }
      this.handleJump(action.componentPath);
    },
    // 跳转目标页面：优先按后端原始菜单路由数据匹配 component，未配置时提示不硬跳
    handleJump(componentPath) {
      // 优先按后端原始菜单路由数据匹配 component，未命中回退已注册路由尾段匹配
      let path = resolveRoutePathByMenuComponent(this.$store.state.permission.menuRouters, componentPath);
      if (!path) {
        path = resolveRoutePathByComponent(this.$router, componentPath);
      }
      if (!path) {
        this.$modal.msgWarning("目标页面菜单未配置，请联系负责人维护菜单后重试");
        return;
      }
      this.$router.push(path).catch(() => { });
    },
    // 侧弹窗内节点跳转与外快盈亏模式预置复用总览页统一跳转逻辑。
    handleWorkflowNavigate(node) {
      if (!node || !node.done || !node.componentPath) return;
      if (node.extraMode) {
        localStorage.setItem(EXTRA_PAGE_MODE_KEY, node.extraMode);
      }
      this.workflowVisible = false;
      this.handleJump(node.componentPath);
    },
  },
};
</script>

<style lang="scss" scoped>
/* 主题色板：与首页一致的主色 #2ecc71 清新风格 */
.dortmund-overview {
  --ov-primary: #2ecc71;
  --ov-primary-dark: #27ad60;
  --ov-primary-soft: #e7f8ee;
  --ov-primary-softer: #f2fbf6;
  --ov-teal: #19a89a;
  --ov-indigo: #6673df;
  --ov-amber: #e89a2f;
  --ov-coral: #e96f5c;
  --ov-blue: #4f8fdf;
  --ov-ink: #2b3a36;
  --ov-ink-soft: #44604f;
  --ov-muted: #7c8b84;
  --ov-border: #e2eee7;
  --ov-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  --ov-shadow-hover: 0 16px 34px rgba(46, 204, 113, 0.16);

  min-height: calc(100vh - 84px);
  width: 100%;
  max-width: 100%;
  padding: 22px;
  overflow-x: clip;
  cursor: default;
  color: var(--ov-ink);
  background:
    radial-gradient(circle at 92% 0%, rgba(102, 115, 223, 0.09), transparent 23%),
    radial-gradient(circle at 8% 8%, rgba(25, 168, 154, 0.08), transparent 24%),
    linear-gradient(180deg, #f5fbf7 0%, #f7f8fc 58%, #f4faf8 100%);
}

/* 深色主题沿用同一套语义色，仅替换表面、文本与阴影层级。 */
.dortmund-overview.theme-dark {
  --ov-primary: #4bdd8b;
  --ov-primary-dark: #35c975;
  --ov-primary-soft: rgba(75, 221, 139, 0.13);
  --ov-primary-softer: rgba(75, 221, 139, 0.07);
  --ov-teal: #3fd2c0;
  --ov-indigo: #8c96ff;
  --ov-amber: #f4b75c;
  --ov-coral: #ff8b77;
  --ov-blue: #77b3ff;
  --ov-ink: #e9f7ef;
  --ov-ink-soft: #bed5c7;
  --ov-muted: #8fa99b;
  --ov-border: rgba(132, 183, 156, 0.2);
  --ov-shadow: 0 12px 30px rgba(0, 0, 0, 0.24);
  --ov-shadow-hover: 0 18px 38px rgba(0, 0, 0, 0.34);

  color-scheme: dark;
  background:
    radial-gradient(circle at 92% 0%, rgba(112, 124, 237, 0.15), transparent 26%),
    radial-gradient(circle at 8% 8%, rgba(48, 200, 164, 0.12), transparent 27%),
    linear-gradient(180deg, #0b1512 0%, #0d1218 58%, #0b1512 100%);
}

/* ===== 顶部欢迎横幅 ===== */
.overview-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  padding: 22px;
  overflow: hidden;
  background: linear-gradient(135deg, #ffffff 0%, #f2fbf6 100%);
  border: 1px solid var(--ov-border);
  border-radius: 18px;
  box-shadow: var(--ov-shadow);
  animation: overviewFadeUp 0.35s ease both;

  &::after {
    position: absolute;
    top: -55%;
    left: -12%;
    width: 34%;
    height: 210%;
    pointer-events: none;
    content: "";
    background: linear-gradient(105deg, transparent 0%, rgba(255, 255, 255, .7) 48%, transparent 100%);
    transform: rotate(12deg) translateX(-180%);
    animation: overviewSheen 7s ease-in-out 1.2s infinite;
  }
}

.overview-hero-actions {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 9px;
  align-items: center;
  justify-content: flex-end;
}

/* 主题开关：轨道与图标同步表达当前状态，保留键盘焦点和减少动效能力。 */
.overview-theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 4px 8px 4px 5px;
  color: #dff6e9;
  cursor: pointer;
  background: linear-gradient(135deg, rgba(18, 38, 31, 0.94), rgba(24, 38, 55, 0.94));
  border: 1px solid rgba(126, 204, 160, 0.28);
  border-radius: 999px;
  box-shadow: 0 6px 16px rgba(13, 31, 23, 0.2);
  transition: color 0.22s ease, background-color 0.22s ease, border-color 0.22s ease,
    box-shadow 0.25s ease, transform 0.22s ease;

  &:hover,
  &:focus-visible {
    border-color: rgba(112, 231, 162, 0.56);
    outline: none;
    box-shadow: 0 9px 22px rgba(19, 57, 38, 0.28);
    transform: translateY(-2px);

    .theme-toggle-icon {
      transform: rotate(-8deg) scale(1.06);
    }
  }

  &:active {
    transform: translateY(0) scale(0.98);
  }
}

.theme-toggle-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  font-size: 14px;
  color: #ffe39b;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 50%;
  transition: color 0.24s ease, background-color 0.24s ease, transform 0.24s ease;

  .is-light & {
    color: #e59e31;
    background: #fff5df;
  }
}

.theme-toggle-copy {
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
}

.theme-toggle-track {
  position: relative;
  width: 30px;
  height: 16px;
  background: rgba(255, 255, 255, 0.13);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 999px;
  transition: background-color 0.24s ease, border-color 0.24s ease;

  i {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 10px;
    height: 10px;
    background: #f3fff8;
    border-radius: 50%;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
    transition: transform 0.26s cubic-bezier(0.22, 0.75, 0.3, 1), background-color 0.24s ease;
  }
}

.overview-theme-toggle:not(.is-light) .theme-toggle-track {
  background: rgba(75, 221, 139, 0.24);
  border-color: rgba(75, 221, 139, 0.38);

  i {
    background: #76efa8;
    transform: translateX(14px);
  }
}

.overview-theme-toggle.is-light {
  color: #355247;
  background: rgba(255, 255, 255, 0.88);
  border-color: #d8e9df;
  box-shadow: 0 5px 14px rgba(45, 92, 64, 0.08);
}

.overview-hero-top {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
}

.overview-hero-left {
  display: flex;
  flex: 1 1 520px;
  min-width: 0;
  align-items: center;
}

.overview-hero-text {
  min-width: 0;

  h2,
  p {
    overflow-wrap: anywhere;
  }
}

.overview-hero-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-right: 16px;
  font-size: 26px;
  color: #fff;
  background: linear-gradient(135deg, #2ecc71 0%, #1ab1a8 58%, #6673df 100%);
  border-radius: 14px;
  box-shadow: 0 6px 16px rgba(46, 204, 113, 0.3);
  transition: transform 0.25s ease;

  &:hover {
    transform: rotate(-6deg) scale(1.05);
  }
}

.overview-workflow-trigger.el-button {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  padding: 10px 17px;
  overflow: hidden;
  color: #fff;
  background: linear-gradient(135deg, #5866df 0%, #3d4dbf 100%);
  border-color: transparent;
  border-radius: 10px;
  box-shadow: 0 7px 18px rgba(73, 87, 197, 0.24);
  transition: transform 0.25s ease, box-shadow 0.25s ease, filter 0.25s ease;

  &:hover,
  &:focus {
    color: #fff;
    background: linear-gradient(135deg, #6573eb 0%, #4657cd 100%);
    border-color: transparent;
    box-shadow: 0 10px 24px rgba(73, 87, 197, 0.3);
    filter: saturate(1.08);
    transform: translateY(-2px);
  }

  &:active {
    transform: translateY(0) scale(0.98);
  }
}

/* ===== 首屏实时态势 ===== */
.overview-live-bar {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(220px, 1.15fr) minmax(0, 2.4fr) auto;
  gap: 14px 22px;
  align-items: center;
  padding: 13px 16px;
  overflow: hidden;
  color: #eefbf4;
  background:
    radial-gradient(circle at 0 0, rgba(46, 204, 113, 0.2), transparent 32%),
    radial-gradient(circle at 88% 120%, rgba(96, 111, 224, 0.24), transparent 34%),
    linear-gradient(115deg, #1d2d32 0%, #203d36 52%, #252f4a 100%);
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 13px;
  box-shadow: 0 10px 24px rgba(25, 45, 39, 0.16);

  &::after {
    position: absolute;
    top: -90%;
    left: 34%;
    width: 26%;
    height: 240%;
    pointer-events: none;
    content: "";
    background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.07), transparent);
    transform: rotate(11deg);
    animation: liveScan 8s ease-in-out 1.2s infinite;
  }

  &.is-loading .live-orbit i {
    background: #8aa29a;
    box-shadow: 0 0 0 4px rgba(138, 162, 154, 0.12);
    animation: none;
  }
}

.live-brief {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;

  >div {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 3px;
  }

  strong,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 12px;
    font-weight: 700;
    color: #f4fff8;
  }

  small {
    font-size: 10px;
    color: rgba(223, 244, 232, 0.62);
  }
}

.live-orbit {
  position: relative;
  display: inline-flex;
  flex: 0 0 28px;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid rgba(95, 231, 151, 0.25);
  border-radius: 50%;

  &::before {
    position: absolute;
    inset: 5px;
    content: "";
    border: 1px dashed rgba(95, 231, 151, 0.35);
    border-radius: 50%;
    animation: liveOrbit 8s linear infinite;
  }

  i {
    width: 7px;
    height: 7px;
    background: #52dd8b;
    border-radius: 50%;
    box-shadow: 0 0 0 4px rgba(82, 221, 139, 0.13), 0 0 12px rgba(82, 221, 139, 0.72);
    animation: livePulse 1.8s ease-in-out infinite;
  }
}

.live-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  min-width: 0;
}

.live-metric {
  --live-accent: #52dd8b;
  --live-soft: rgba(82, 221, 139, 0.12);

  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 7px 9px;
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 9px;
  transition: background-color 0.22s ease, border-color 0.22s ease, transform 0.22s ease;

  &.is-amber {
    --live-accent: #f0b653;
    --live-soft: rgba(240, 182, 83, 0.13);
  }

  &.is-coral {
    --live-accent: #f18d7d;
    --live-soft: rgba(241, 141, 125, 0.13);
  }

  &.is-blue {
    --live-accent: #78b5ff;
    --live-soft: rgba(120, 181, 255, 0.13);
  }

  &:hover {
    background: rgba(255, 255, 255, 0.09);
    border-color: rgba(255, 255, 255, 0.15);
    transform: translateY(-1px);
  }
}

.live-metric-icon {
  display: inline-flex;
  flex: 0 0 26px;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  font-size: 13px;
  color: var(--live-accent);
  background: var(--live-soft);
  border-radius: 8px;
}

.live-metric-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;

  strong {
    overflow: hidden;
    font-size: 13px;
    font-weight: 750;
    color: var(--live-accent);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    overflow: hidden;
    font-size: 9px;
    color: rgba(227, 243, 235, 0.58);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.live-clock {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: rgba(226, 244, 234, 0.62);
  white-space: nowrap;
}

.overview-hero-text h2 {
  margin: 0 0 6px;
  font-size: 20px;
  font-weight: 600;
}

.overview-hero-text p {
  margin: 0;
  font-size: 13px;
  color: var(--ov-muted);
}

/* ===== 功能分区 ===== */
.overview-section {
  --section-accent: #2ecc71;
  --section-accent-dark: #27ad60;
  --section-soft: #e7f8ee;
  --section-softer: #f2fbf6;

  margin-top: 22px;
}

.overview-section.tone-foundation {
  --section-accent: #1fa99b;
  --section-accent-dark: #13877c;
  --section-soft: #e4f8f4;
  --section-softer: #f4fcfa;
}

.overview-section.tone-return {
  --section-accent: #756be2;
  --section-accent-dark: #5d52ca;
  --section-soft: #eeebff;
  --section-softer: #f8f6ff;
}

.overview-section.tone-plan {
  --section-accent: #e19a35;
  --section-accent-dark: #bd7b1f;
  --section-soft: #fff2df;
  --section-softer: #fff9f0;
}

.overview-section.tone-profit {
  --section-accent: #e4765d;
  --section-accent-dark: #c75c45;
  --section-soft: #ffece7;
  --section-softer: #fff7f4;
}

.overview-section.tone-review {
  --section-accent: #4f8fdf;
  --section-accent-dark: #3472c0;
  --section-soft: #eaf2ff;
  --section-softer: #f5f9ff;
}

.overview-section-header {
  display: flex;
  gap: 8px 12px;
  flex-wrap: wrap;
  align-items: baseline;
  min-width: 0;
  max-width: 100%;
  margin-bottom: 14px;
}

.overview-section-title {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;

  i {
    margin-right: 6px;
    color: var(--section-accent);
  }
}

.overview-section-desc {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 12px;
  color: var(--ov-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overview-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 14px;
}

.overview-section-two .overview-cards {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
}

.action-card {
  position: relative;
  min-width: 0;
  max-width: 100%;
  padding: 18px;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--ov-border);
  border-radius: 14px;
  box-shadow: var(--ov-shadow);
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
  animation: overviewFadeUp 0.35s ease both;

  &::before {
    position: absolute;
    top: 0;
    left: 16px;
    width: 42px;
    height: 3px;
    content: "";
    background: linear-gradient(90deg, var(--section-accent), transparent);
    border-radius: 0 0 4px 4px;
    opacity: 0.75;
    transition: width 0.28s ease, opacity 0.28s ease;
  }

  &:hover {
    transform: translateY(-3px);
    border-color: var(--section-accent);
    box-shadow: 0 16px 34px rgba(40, 72, 56, 0.15);

    &::before {
      width: calc(100% - 32px);
      opacity: 1;
    }

    .action-card-go {
      transform: translateX(3px);
      color: var(--section-accent);
    }

    .action-card-icon {
      transform: rotate(-6deg) scale(1.06);
    }

    .feature-tag {
      &:nth-child(1) {
        transition-delay: 0s;
      }

      &:nth-child(2) {
        transition-delay: 0.04s;
      }

      &:nth-child(3) {
        transition-delay: 0.08s;
      }

      background: var(--section-soft);
      color: var(--section-accent-dark);
    }
  }
}

.action-card-head {
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
  margin-bottom: 10px;
}

.action-card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  margin-right: 10px;
  font-size: 18px;
  color: #fff;
  background: linear-gradient(135deg, var(--section-accent) 0%, var(--section-accent-dark) 100%);
  border-radius: 10px;
  box-shadow: 0 5px 12px rgba(40, 72, 56, 0.16);
  transition: transform 0.25s ease;
}

.action-card-title {
  flex: 1;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-card-go {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--ov-muted);
  transition: transform 0.25s ease, color 0.25s ease;
}

.action-card-desc {
  display: -webkit-box;
  min-width: 0;
  min-height: 36px;
  max-width: 100%;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ov-ink-soft);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.action-card-features {
  display: flex;
  flex-wrap: wrap;
  min-width: 0;
  max-width: 100%;
  margin-top: 10px;
  overflow: hidden;
}

.feature-tag {
  min-width: 0;
  max-width: 100%;
  margin-right: 6px;
  margin-bottom: 6px;
  padding: 2px 10px;
  overflow: hidden;
  font-size: 12px;
  color: var(--ov-ink-soft);
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--section-softer);
  border-radius: 999px;
  transition: background 0.25s ease, color 0.25s ease;
}

/* ===== 标准操作流 ===== */
.overview-flow {
  margin-top: 22px;
  padding: 18px 22px 22px;
  background: #fff;
  border: 1px solid var(--ov-border);
  border-radius: 18px;
  box-shadow: var(--ov-shadow);
  animation: overviewFadeUp 0.35s ease both;
}

.flow-steps {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  row-gap: 8px;
}

.flow-step-item {
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;
}

.flow-step {
  --flow-accent: #2ecc71;
  --flow-accent-dark: #27ad60;
  --flow-soft: #e7f8ee;
  --flow-softer: #f2fbf6;

  display: flex;
  min-width: 0;
  align-items: center;
  padding: 8px 14px;
  margin-bottom: 8px;
  background: var(--flow-softer);
  border: 1px solid var(--ov-border);
  border-radius: 999px;
  cursor: pointer;
  animation: overviewFadeUp 0.32s ease both;
  transition: all 0.25s ease;

  &:hover {
    background: var(--flow-soft);
    border-color: var(--flow-accent);
    transform: translateY(-2px);

    .flow-step-no {
      background: var(--flow-accent-dark);
      transform: scale(1.08);
    }
  }

  &.is-tone-1 {
    --flow-accent: #1fa99b;
    --flow-accent-dark: #13877c;
    --flow-soft: #e4f8f4;
    --flow-softer: #f4fcfa;
  }

  &.is-tone-2 {
    --flow-accent: #756be2;
    --flow-accent-dark: #5d52ca;
    --flow-soft: #eeebff;
    --flow-softer: #f8f6ff;
  }

  &.is-tone-3 {
    --flow-accent: #e19a35;
    --flow-accent-dark: #bd7b1f;
    --flow-soft: #fff2df;
    --flow-softer: #fff9f0;
  }

  &.is-tone-4 {
    --flow-accent: #e4765d;
    --flow-accent-dark: #c75c45;
    --flow-soft: #ffece7;
    --flow-softer: #fff7f4;
  }
}

.flow-step-no {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-right: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: var(--flow-accent);
  border-radius: 50%;
  transition: transform 0.25s ease, background 0.25s ease;
}

.flow-step-text {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 13px;
  color: var(--ov-ink-soft);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 步骤间虚线连接箭头 */
.flow-step-arrow {
  position: relative;
  width: 22px;
  height: 2px;
  margin: 0 4px 8px;
  background-image: linear-gradient(to right, var(--ov-primary) 55%, transparent 45%);
  background-size: 8px 2px;
  background-repeat: repeat-x;
  opacity: 0.55;
}

/* ===== 全流程侧弹窗 ===== */
.workflow-drawer-panel {
  /* 时间轴组件使用 --wf-* 变量；抽屉挂载到 body 后需在面板根节点重新注入。 */
  --wf-primary: #2ecc71;
  --wf-primary-dark: #27ad60;
  --wf-primary-soft: #e7f8ee;
  --wf-primary-softer: #f2fbf6;
  --wf-ink: #2b3a36;
  --wf-ink-soft: #44604f;
  --wf-muted: #7c8b84;
  --wf-border: #e2eee7;
  --wf-shadow: 0 8px 22px rgba(46, 204, 113, .08);
  --wf-shadow-hover: 0 14px 30px rgba(46, 204, 113, .16);

  position: relative;
  display: grid;
  gap: 14px;
  padding: 16px;
  margin-top: 12px;
  overflow: hidden;
  isolation: isolate;
  background:
    radial-gradient(circle at 100% 0, rgba(46, 204, 113, .12), transparent 30%),
    linear-gradient(145deg, #fbfefc 0%, #f3faf6 54%, #eef8f3 100%);
  border: 1px solid #dfeee6;
  border-radius: 18px;
  animation: workflowDrawerIn .36s cubic-bezier(.22, .75, .3, 1) both;
}

.workflow-drawer-orb {
  position: absolute;
  z-index: 0;
  width: 190px;
  height: 190px;
  pointer-events: none;
  background: radial-gradient(circle, rgba(46, 204, 113, .17), rgba(46, 204, 113, 0) 68%);
  border-radius: 50%;
  animation: workflowAuraDrift 8s ease-in-out infinite;

  &.is-first {
    top: -82px;
    right: -48px;
  }

  &.is-second {
    bottom: -105px;
    left: -58px;
    animation-delay: -3.5s;
  }
}

.workflow-drawer-hero,
.workflow-drawer-legend,
.workflow-drawer-canvas {
  position: relative;
  z-index: 1;
}

.workflow-drawer-hero {
  display: flex;
  gap: 13px;
  align-items: center;
  padding: 16px;
  overflow: hidden;
  background: linear-gradient(135deg, #f6fdf9 0%, #ecf9f1 100%);
  border: 1px solid #d7ece0;
  border-radius: 14px;
  box-shadow: 0 7px 18px rgba(46, 204, 113, .08);
  animation: workflowPanelRise .34s ease .04s both;
}

.workflow-drawer-mark {
  display: grid;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  color: #fff;
  background: linear-gradient(135deg, #2ecc71, #56c983);
  border-radius: 11px;
  box-shadow: 0 7px 16px rgba(46, 204, 113, .22);
  place-items: center;
}

.workflow-drawer-copy {
  flex: 1;
  min-width: 0;

  strong {
    font-size: 14px;
    color: #2d5040;
  }

  p {
    margin: 4px 0 0;
    font-size: 11px;
    line-height: 1.5;
    color: #7e9287;
  }
}

.workflow-drawer-progress {
  position: relative;
  flex: 0 0 150px;
  padding: 9px 11px 13px;
  overflow: hidden;
  background: rgba(255, 255, 255, .78);
  border: 1px solid #dcece4;
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(46, 204, 113, .06);

  span {
    display: block;
    font-size: 14px;
    font-weight: 700;
    color: #2a6f4c;
  }

  small {
    font-size: 10px;
    color: #8a9a91;
  }

  &::after {
    position: absolute;
    bottom: 6px;
    left: 11px;
    width: calc(100% - 22px);
    height: 3px;
    content: "";
    background: #deeee6;
    border-radius: 999px;
  }

  i {
    position: absolute;
    bottom: 6px;
    left: 11px;
    max-width: calc(100% - 22px);
    height: 3px;
    background: linear-gradient(90deg, #2ecc71, #7bd49c);
    border-radius: 999px;
    transition: width .5s ease;
  }
}

.workflow-drawer-legend {
  display: flex;
  gap: 8px 14px;
  flex-wrap: wrap;
  align-items: center;
  padding: 9px 12px;
  font-size: 11px;
  color: #6d7f76;
  background: #fafdfb;
  border: 1px solid #e4f0e9;
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(31, 75, 51, .035);
  animation: workflowPanelRise .34s ease .08s both;
}

/* 抽屉内的流程画布：单独承载时间轴，避免主页面背景与侧弹窗尺寸互相影响。 */
.workflow-drawer-canvas {
  padding: 14px 10px 4px;
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 0, rgba(46, 204, 113, .055), transparent 34%),
    rgba(255, 255, 255, .95);
  border: 1px solid #e1eee7;
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(38, 84, 57, .06);
  animation: workflowCanvasIn .4s cubic-bezier(.22, .75, .3, 1) .1s both;

  &::before {
    position: absolute;
    inset: 0;
    pointer-events: none;
    content: "";
    background-image: radial-gradient(rgba(46, 204, 113, .13) .7px, transparent .7px);
    background-size: 18px 18px;
    mask-image: linear-gradient(to bottom, rgba(0, 0, 0, .55), transparent 34%);
  }

  ::v-deep .workflow-timeline {
    position: relative;
    z-index: 1;
  }
}

.workflow-drawer-canvas-head {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 8px 14px;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 8px 11px;
  margin: 0 4px 4px;
  border-bottom: 1px dashed #dcebe3;

  span {
    font-size: 12px;
    font-weight: 700;
    color: #315444;

    i {
      margin-right: 6px;
      color: #2ecc71;
    }
  }

  small {
    font-size: 10px;
    line-height: 1.5;
    color: #8b9c92;
    text-align: right;
  }
}

.workflow-legend-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-right: 5px;
  border-radius: 50%;
}

.workflow-legend-dot.is-done {
  background: #2ecc71;
  box-shadow: 0 0 0 3px rgba(46, 204, 113, .14);
}

.workflow-legend-dot.is-todo {
  background: #c8d4cd;
}

.workflow-drawer-tip {
  margin-left: auto;
  color: #8b9a92;
}

/* ===== 深色主题表面 ===== */
.theme-dark .overview-hero {
  background:
    radial-gradient(circle at 84% -12%, rgba(75, 221, 139, 0.12), transparent 34%),
    linear-gradient(135deg, rgba(17, 31, 26, 0.98) 0%, rgba(14, 27, 23, 0.96) 100%);
  border-color: var(--ov-border);
  box-shadow: var(--ov-shadow);

  &::after {
    background: linear-gradient(105deg, transparent 0%, rgba(133, 231, 175, 0.09) 48%, transparent 100%);
  }
}

.theme-dark .overview-section {
  --section-soft: rgba(75, 221, 139, 0.15);
  --section-softer: rgba(255, 255, 255, 0.055);
}

.theme-dark .overview-section.tone-foundation {
  --section-soft: rgba(63, 210, 192, 0.15);
  --section-softer: rgba(63, 210, 192, 0.055);
}

.theme-dark .overview-section.tone-return {
  --section-soft: rgba(140, 150, 255, 0.16);
  --section-softer: rgba(140, 150, 255, 0.06);
}

.theme-dark .overview-section.tone-plan {
  --section-soft: rgba(244, 183, 92, 0.16);
  --section-softer: rgba(244, 183, 92, 0.06);
}

.theme-dark .overview-section.tone-profit {
  --section-soft: rgba(255, 139, 119, 0.15);
  --section-softer: rgba(255, 139, 119, 0.055);
}

.theme-dark .overview-section.tone-review {
  --section-soft: rgba(119, 179, 255, 0.15);
  --section-softer: rgba(119, 179, 255, 0.055);
}

.theme-dark .action-card {
  background:
    radial-gradient(circle at 100% 0, var(--section-softer), transparent 42%),
    rgba(16, 29, 24, 0.92);
  border-color: var(--ov-border);
  box-shadow: var(--ov-shadow);
}

.theme-dark .action-card:hover {
  box-shadow: var(--ov-shadow-hover);
}

.theme-dark .action-card-icon {
  box-shadow: 0 7px 18px rgba(0, 0, 0, 0.24);
}

.theme-dark .overview-flow {
  background: rgba(16, 29, 24, 0.92);
  border-color: var(--ov-border);
  box-shadow: var(--ov-shadow);
}

.theme-dark .flow-step {
  --flow-soft: rgba(75, 221, 139, 0.16);
  --flow-softer: rgba(75, 221, 139, 0.06);

  border-color: var(--ov-border);

  &.is-tone-1 {
    --flow-soft: rgba(63, 210, 192, 0.16);
    --flow-softer: rgba(63, 210, 192, 0.06);
  }

  &.is-tone-2 {
    --flow-soft: rgba(140, 150, 255, 0.17);
    --flow-softer: rgba(140, 150, 255, 0.065);
  }

  &.is-tone-3 {
    --flow-soft: rgba(244, 183, 92, 0.17);
    --flow-softer: rgba(244, 183, 92, 0.065);
  }

  &.is-tone-4 {
    --flow-soft: rgba(255, 139, 119, 0.16);
    --flow-softer: rgba(255, 139, 119, 0.06);
  }
}

.workflow-drawer-panel.is-dark-theme {
  --wf-primary: #4bdd8b;
  --wf-primary-dark: #35c975;
  --wf-primary-soft: rgba(75, 221, 139, 0.14);
  --wf-primary-softer: rgba(75, 221, 139, 0.07);
  --wf-ink: #e9f7ef;
  --wf-ink-soft: #bed5c7;
  --wf-muted: #8fa99b;
  --wf-border: rgba(132, 183, 156, 0.22);
  --wf-shadow: 0 10px 24px rgba(0, 0, 0, 0.25);
  --wf-shadow-hover: 0 16px 34px rgba(0, 0, 0, 0.34);

  color: var(--ov-ink);
  background:
    radial-gradient(circle at 100% 0, rgba(75, 221, 139, 0.13), transparent 31%),
    linear-gradient(145deg, #0d1915 0%, #101d19 54%, #0d1817 100%);
  border-color: rgba(127, 186, 152, 0.2);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.32);
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-orb {
  background: radial-gradient(circle, rgba(75, 221, 139, 0.18), rgba(75, 221, 139, 0) 68%);
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-hero {
  background: linear-gradient(135deg, rgba(21, 42, 33, 0.96) 0%, rgba(16, 34, 29, 0.96) 100%);
  border-color: rgba(127, 196, 155, 0.22);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-copy {
  strong {
    color: #e9f7ef;
  }

  p {
    color: #91a99c;
  }
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-progress {
  background: rgba(255, 255, 255, 0.045);
  border-color: rgba(129, 184, 153, 0.2);
  box-shadow: none;

  span {
    color: #79e3a8;
  }

  small {
    color: #8fa69a;
  }

  &::after {
    background: rgba(255, 255, 255, 0.08);
  }
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-legend {
  color: #a5b9ad;
  background: rgba(255, 255, 255, 0.035);
  border-color: rgba(129, 184, 153, 0.18);
  box-shadow: none;
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-canvas {
  background:
    radial-gradient(circle at 50% 0, rgba(75, 221, 139, 0.06), transparent 34%),
    rgba(9, 19, 15, 0.84);
  border-color: rgba(129, 184, 153, 0.18);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.22);

  &::before {
    background-image: radial-gradient(rgba(87, 205, 132, 0.18) 0.7px, transparent 0.7px);
  }
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-canvas-head {
  border-bottom-color: rgba(129, 184, 153, 0.18);

  span {
    color: #d9ecdf;
  }

  small {
    color: #849b8f;
  }
}

.workflow-drawer-panel.is-dark-theme .workflow-legend-dot.is-todo {
  background: #52635a;
}

.workflow-drawer-panel.is-dark-theme .workflow-drawer-tip {
  color: #81978b;
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-banner,
.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node-card {
  color: #e9f7ef;
  background: rgba(17, 33, 27, 0.97);
  border-color: var(--wf-border);
  box-shadow: var(--wf-shadow);
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node-card.todo {
  background: rgba(255, 255, 255, 0.025);
  border-color: rgba(137, 158, 147, 0.25);

  .stage-node-icon {
    color: #8fa69a;
    background: rgba(255, 255, 255, 0.055);
  }

  .stage-node-tail {
    color: #71867a;
  }
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-banner-count,
.workflow-drawer-panel.is-dark-theme ::v-deep .stage-banner-status {
  color: #94ab9f;
  background: rgba(255, 255, 255, 0.06);

  &.done {
    color: #7ce4aa;
    background: rgba(75, 221, 139, 0.13);
  }
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node-corner {
  color: #8fa69a;
  background: rgba(255, 255, 255, 0.055);
  border-color: rgba(137, 158, 147, 0.2);
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node {
  &::before {
    background: #102019;
  }
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node-badge,
.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node-lock {
  border-color: #102019;
}

.workflow-drawer-panel.is-dark-theme ::v-deep .stage-node-desc {
  color: var(--wf-muted);
}

/* ===== 入场动画 ===== */
@keyframes workflowDrawerIn {
  from {
    opacity: 0;
    transform: translateY(8px) scale(.992);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes workflowPanelRise {
  from {
    opacity: 0;
    transform: translateY(7px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes workflowCanvasIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes workflowAuraDrift {

  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }

  50% {
    transform: translate3d(-10px, 9px, 0) scale(1.08);
  }
}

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

@keyframes overviewSheen {

  0%,
  72% {
    transform: rotate(12deg) translateX(-180%);
  }

  100% {
    transform: rotate(12deg) translateX(620%);
  }
}

@keyframes livePulse {

  0%,
  100% {
    opacity: 0.78;
    transform: scale(0.86);
  }

  50% {
    opacity: 1;
    transform: scale(1.12);
  }
}

@keyframes liveOrbit {
  to {
    transform: rotate(360deg);
  }
}

@keyframes liveScan {

  0%,
  68% {
    left: -32%;
    opacity: 0;
  }

  78% {
    opacity: 0.8;
  }

  100% {
    left: 112%;
    opacity: 0;
  }
}

/* ===== 响应式：窄屏降列 ===== */
@media screen and (max-width: 1180px) {
  .overview-hero-left {
    flex-basis: 100%;
  }

  .overview-live-bar {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .live-metrics {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}

@media screen and (max-width: 1000px) {

  .overview-hero-top {
    flex-direction: column;
    align-items: flex-start;

    .overview-hero-actions {
      width: 100%;
      justify-content: flex-start;
      margin-top: 14px;
    }

    .overview-workflow-trigger {
      margin-top: 0;
    }
  }

  .workflow-drawer-hero {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .workflow-drawer-progress {
    flex-basis: 100%;
  }

  .workflow-drawer-canvas-head {
    align-items: flex-start;
    flex-direction: column;

    small {
      text-align: left;
    }
  }
}

@media screen and (max-width: 720px) {
  .dortmund-overview {
    padding: 14px;
  }

  .overview-hero {
    padding: 16px;
  }

  .overview-live-bar {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .live-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-row: auto;
    grid-column: auto;
  }

  .live-clock {
    justify-self: flex-end;
  }

  .overview-hero-icon {
    margin-right: 11px;
  }

  .overview-hero-text h2 {
    font-size: 18px;
  }

  .overview-hero-actions {
    gap: 7px;
  }

  .theme-toggle-copy {
    display: none;
  }

  .overview-section-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .flow-step-item,
  .flow-step {
    max-width: 100%;
  }

  .flow-step-text {
    overflow-wrap: anywhere;
  }

  .workflow-drawer-tip {
    margin-left: 0;
  }

  .workflow-drawer-panel {
    padding: 10px;
    border-radius: 14px;
  }

  .workflow-drawer-hero {
    padding: 13px;
  }

  .workflow-drawer-canvas {
    padding: 12px 4px 2px;
  }

  .workflow-drawer-canvas-head {
    padding-right: 4px;
    padding-left: 4px;
  }
}

@media (prefers-reduced-motion: reduce) {

  .overview-live-bar::after,
  .live-orbit::before,
  .live-orbit i {
    animation: none;
  }

  .workflow-drawer-panel,
  .workflow-drawer-hero,
  .workflow-drawer-legend,
  .workflow-drawer-canvas,
  .workflow-drawer-orb,
  .overview-theme-toggle,
  .theme-toggle-icon,
  .theme-toggle-track,
  .theme-toggle-track i {
    animation: none;
    transition: none;
  }
}
</style>
