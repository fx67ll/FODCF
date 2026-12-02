<template>
  <!-- 自由发电机计划功能总览页：聚合模块全部页面入口与核心数据，一页直达各项操作 -->
  <div class="dortmund-overview">
    <!-- 顶部欢迎横幅：问候语 + 今日日期 + 全流程图入口 -->
    <div class="overview-hero">
      <div class="overview-hero-left">
        <div class="overview-hero-icon">
          <i class="el-icon-menu"></i>
        </div>
        <div class="overview-hero-text">
          <h2>{{ greetingText }}，这里是自由发电机计划功能总览</h2>
          <p>{{ heroDateText }} · 聚合行动全部页面入口，从基础资料、回报组合AI到盈亏模拟，一页直达</p>
        </div>
      </div>
      <el-button type="success" plain icon="el-icon-share" @click="workflowVisible = true">
        查看全流程图
      </el-button>
    </div>

    <!-- 核心数据总览（真实接口统计，无权限或异常时显示占位符） -->
    <overview-stat-cards :cards="statCards" @jump="handleJump" />

    <!-- 盈亏速览卡：从最近盈亏记录派生累计盈亏/胜率/近十次走势条形 -->
    <overview-extra-brief @action="handleCardAction" />

    <!-- 功能分区快捷操作 -->
    <div :class="['overview-section', section.layout === 'two' ? 'overview-section-two' : '']"
      v-for="(section, sectionIndex) in sections" :key="section.title">
      <div class="overview-section-header">
        <span class="overview-section-title">
          <i :class="section.icon"></i> {{ section.title }}
        </span>
        <span class="overview-section-desc">{{ section.desc }}</span>
      </div>
      <div class="overview-cards">
        <div class="action-card" v-for="card in section.cards" :key="card.title"
          :style="{ animationDelay: sectionIndex * 0.08 + 's' }" @click="handleCardAction(card.action)">
          <div class="action-card-head">
            <div class="action-card-icon">
              <i :class="card.icon"></i>
            </div>
            <div class="action-card-title">{{ card.title }}</div>
            <i class="el-icon-arrow-right action-card-go"></i>
          </div>
          <div class="action-card-desc">{{ card.desc }}</div>
          <div class="action-card-features">
            <span class="feature-tag" v-for="feature in card.features" :key="feature">{{ feature }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 标准操作流指引：编号节点 + 虚线连接，按顺序完成一轮完整业务闭环 -->
    <div class="overview-flow">
      <div class="overview-section-header">
        <span class="overview-section-title">
          <i class="el-icon-guide"></i> 标准操作流
        </span>
        <span class="overview-section-desc">按此顺序完成一轮完整业务闭环</span>
      </div>
      <div class="flow-steps">
        <div class="flow-step-item" v-for="(step, index) in flowSteps" :key="index">
          <el-tooltip :content="step.tip" placement="top">
            <div class="flow-step" @click="handleCardAction(step)">
              <span class="flow-step-no">{{ index + 1 }}</span>
              <span class="flow-step-text">{{ step.text }}</span>
            </div>
          </el-tooltip>
          <span class="flow-step-arrow" v-if="index < flowSteps.length - 1"></span>
        </div>
      </div>
    </div>

    <!-- 全流程图改为共享详情侧弹窗，复用统一头部、遮罩与关闭动画 -->
    <dortmund-detail-drawer :visible.sync="workflowVisible" title="自由发电机计划 · 全流程" subtitle="从数据基石到运行观测，点击已上线节点可直达对应业务页面"
      icon="el-icon-share" tone="green" size="1180px" feature="workflow">
      <div class="workflow-drawer-panel">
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
import OverviewExtraBrief from "./components/OverviewExtraBrief/index.vue";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import WorkflowTimeline from "@/views/fx67ll/dortmund/other/component/WorkflowTimeline/index";
import {
  DORTMUND_EXTRA_PAGE_MODE_KEY as EXTRA_PAGE_MODE_KEY,
  DORTMUND_WORKFLOW_PAGE_COMPONENTS as PAGE_COMPONENTS,
  DORTMUND_WORKFLOW_STAGES,
} from "@/views/fx67ll/dortmund/other/config/workflow";

export default {
  name: "DortmundOverview",
  components: { OverviewStatCards, OverviewExtraBrief, DortmundDetailDrawer, WorkflowTimeline },
  data() {
    return {
      // 页面组件常量（模板内使用）
      pageComponents: PAGE_COMPONENTS,
      workflowVisible: false,
      workflowStages: [...DORTMUND_WORKFLOW_STAGES],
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
  computed: {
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
  background: radial-gradient(circle at 92% 0%, rgba(46, 204, 113, 0.12), transparent 22%),
    radial-gradient(circle at 0% 12%, rgba(46, 204, 113, 0.06), transparent 26%), #f3faf6;
}

/* ===== 顶部欢迎横幅 ===== */
.overview-hero {
  position: relative;
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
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
  background: linear-gradient(135deg, var(--ov-primary) 0%, var(--ov-primary-dark) 100%);
  border-radius: 14px;
  box-shadow: 0 6px 16px rgba(46, 204, 113, 0.3);
  transition: transform 0.25s ease;

  &:hover {
    transform: rotate(-6deg) scale(1.05);
  }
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
  margin-top: 22px;
}

.overview-section-header {
  display: flex;
  gap: 8px 12px;
  flex-wrap: wrap;
  align-items: baseline;
  margin-bottom: 14px;
}

.overview-section-title {
  font-size: 16px;
  font-weight: 600;

  i {
    margin-right: 6px;
    color: var(--ov-primary);
  }
}

.overview-section-desc {
  min-width: 0;
  font-size: 12px;
  color: var(--ov-muted);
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
  padding: 18px;
  background: #fff;
  border: 1px solid var(--ov-border);
  border-radius: 14px;
  box-shadow: var(--ov-shadow);
  cursor: pointer;
  min-width: 0;
  transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
  animation: overviewFadeUp 0.35s ease both;

  &:hover {
    transform: translateY(-3px);
    border-color: var(--ov-primary);
    box-shadow: var(--ov-shadow-hover);

    .action-card-go {
      transform: translateX(3px);
      color: var(--ov-primary);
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

      background: var(--ov-primary-soft);
      color: var(--ov-primary-dark);
    }
  }
}

.action-card-head {
  display: flex;
  align-items: center;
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
  background: linear-gradient(135deg, var(--ov-primary) 0%, var(--ov-primary-dark) 100%);
  border-radius: 10px;
  transition: transform 0.25s ease;
}

.action-card-title {
  flex: 1;
  font-size: 15px;
  font-weight: 600;
}

.action-card-go {
  flex-shrink: 0;
  font-size: 14px;
  color: var(--ov-muted);
  transition: transform 0.25s ease, color 0.25s ease;
}

.action-card-desc {
  min-height: 36px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ov-ink-soft);
  overflow-wrap: anywhere;
}

.action-card-features {
  display: flex;
  flex-wrap: wrap;
  margin-top: 10px;
}

.feature-tag {
  margin-right: 6px;
  margin-bottom: 6px;
  padding: 2px 10px;
  font-size: 12px;
  color: var(--ov-ink-soft);
  background: var(--ov-primary-softer);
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
}

.flow-step {
  display: flex;
  min-width: 0;
  align-items: center;
  padding: 8px 14px;
  margin-bottom: 8px;
  background: var(--ov-primary-softer);
  border: 1px solid var(--ov-border);
  border-radius: 999px;
  cursor: pointer;
  animation: overviewFadeUp 0.32s ease both;
  transition: all 0.25s ease;

  &:hover {
    background: var(--ov-primary-soft);
    border-color: var(--ov-primary);
    transform: translateY(-2px);

    .flow-step-no {
      background: var(--ov-primary-dark);
      transform: scale(1.08);
    }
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
  background: var(--ov-primary);
  border-radius: 50%;
  transition: transform 0.25s ease, background 0.25s ease;
}

.flow-step-text {
  font-size: 13px;
  color: var(--ov-ink-soft);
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

/* ===== 响应式：窄屏降列 ===== */
@media screen and (max-width: 1180px) {
  .overview-hero-left {
    flex-basis: 100%;
  }
}

@media screen and (max-width: 1000px) {

  .overview-hero {
    flex-direction: column;
    align-items: flex-start;

    .el-button {
      margin-top: 14px;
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

  .overview-hero-icon {
    margin-right: 11px;
  }

  .overview-hero-text h2 {
    font-size: 18px;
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
  .workflow-drawer-panel,
  .workflow-drawer-hero,
  .workflow-drawer-legend,
  .workflow-drawer-canvas,
  .workflow-drawer-orb {
    animation: none;
  }
}
</style>
