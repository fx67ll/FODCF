// 全流程总览与侧弹窗共用同一份菜单入口配置，避免总览页和流程图再次出现路径漂移。
export const DORTMUND_WORKFLOW_PAGE_COMPONENTS = Object.freeze({
  season: "fx67ll/dortmund/basic/season/index",
  team: "fx67ll/dortmund/basic/team/index",
  match: "fx67ll/dortmund/basic/match/index",
  odds: "fx67ll/dortmund/basic/odds/index",
  returnCombination: "fx67ll/dortmund/return/index",
  plan: "fx67ll/dortmund/plan/index",
  info: "fx67ll/dortmund/basic/info/index",
  extra: "fx67ll/dortmund/extra/index",
});

// 外快盈亏页模式本地持久缓存的key（与 extra/index.vue 保持一致）
export const DORTMUND_EXTRA_PAGE_MODE_KEY = "dortmund-extra-page-mode";

const PAGE_COMPONENTS = DORTMUND_WORKFLOW_PAGE_COMPONENTS;

// 定时节点状态只表达当前已交付范围；未交付节点保留为后续阶段说明。
export const DORTMUND_WORKFLOW_STAGES = Object.freeze([
  {
    title: "阶段一 · 数据基石",
    nodes: [
      {
        key: "season",
        title: "赛季管理",
        desc: "赛季编码、名称与起止日期维护",
        icon: "el-icon-trophy",
        done: true,
        componentPath: PAGE_COMPONENTS.season,
      },
      {
        key: "team",
        title: "球队管理",
        desc: "球队中英文名、Logo与主场资料",
        icon: "el-icon-s-flag",
        done: true,
        componentPath: PAGE_COMPONENTS.team,
      },
      {
        key: "match",
        title: "比赛管理",
        desc: "总览加编排双场景，当场新建同事务",
        icon: "el-icon-football",
        done: true,
        componentPath: PAGE_COMPONENTS.match,
      },
    ],
  },
  {
    title: "阶段 1.5 · 版本、生成与复核",
    nodes: [
      {
        key: "odds",
        title: "倍率版本",
        desc: "六类倍率版本、有效切换与当场创建",
        icon: "el-icon-odometer",
        done: true,
        componentPath: PAGE_COMPONENTS.odds,
      },
      {
        key: "returnCombination",
        title: "回报组合",
        desc: "异步AI生成、批次复核与采用审核",
        icon: "el-icon-magic-stick",
        done: true,
        componentPath: PAGE_COMPONENTS.returnCombination,
      },
      {
        key: "manualAiTask",
        title: "人工AI任务",
        desc: "创建独立任务并导出，第三方结果按契约回填",
        icon: "el-icon-upload2",
        done: true,
        componentPath: PAGE_COMPONENTS.returnCombination,
      },
      {
        key: "asyncMonitor",
        title: "异步任务监控",
        desc: "查看租约、尝试次数与异常任务并受控停止",
        icon: "el-icon-monitor",
        done: true,
        componentPath: PAGE_COMPONENTS.returnCombination,
      },
      {
        key: "crossVerification",
        title: "多模型交叉复核",
        desc: "同一批次多模型独立规划与分析，统一后端校验",
        icon: "el-icon-connection",
        done: true,
        componentPath: PAGE_COMPONENTS.returnCombination,
      },
      {
        key: "actualMetrics",
        title: "实际执行数据",
        desc: "维护实际本金、实际倍率与实际回报",
        icon: "el-icon-coin",
        done: true,
        componentPath: PAGE_COMPONENTS.returnCombination,
      },
      {
        key: "oddsStatistics",
        title: "倍率选择统计",
        desc: "SQL聚合组合与方案的逐场倍率选择及赛果",
        icon: "el-icon-data-analysis",
        done: true,
        componentPath: PAGE_COMPONENTS.plan,
      },
    ],
  },
  {
    title: "阶段二 · 计划与信息",
    nodes: [
      {
        key: "plan",
        title: "方案计划",
        desc: "组合驱动编写，自动派生去重比赛",
        icon: "el-icon-notebook-2",
        done: true,
        componentPath: PAGE_COMPONENTS.plan,
      },
      {
        key: "info",
        title: "信息点",
        desc: "两类信息点统一管理与有效性查询",
        icon: "el-icon-document",
        done: true,
        componentPath: PAGE_COMPONENTS.info,
      },
    ],
  },
  {
    title: "阶段三 · 盈亏与模拟",
    nodes: [
      {
        key: "extra",
        title: "外快盈亏记录",
        desc: "真实盈亏台账，合并历史与走势图",
        icon: "el-icon-coin",
        done: true,
        componentPath: PAGE_COMPONENTS.extra,
        extraMode: "extra",
      },
      {
        key: "simulate",
        title: "数值模拟",
        desc: "版本化策略数值模拟与轮次记录",
        icon: "el-icon-cpu",
        done: true,
        componentPath: PAGE_COMPONENTS.extra,
        extraMode: "simulate",
      },
    ],
  },
  {
    title: "阶段四 · AI能力底座",
    nodes: [
      {
        key: "generalAi",
        title: "通用AI模块",
        desc: "模型、Prompt、流控、日志与费用统一编排",
        icon: "el-icon-connection",
        done: false,
      },
      {
        key: "promptGroup",
        title: "Prompt分组",
        desc: "提示词分组管理",
        icon: "el-icon-collection",
        done: false,
      },
      {
        key: "promptScene",
        title: "Prompt场景",
        desc: "提示词场景编排",
        icon: "el-icon-chat-dot-square",
        done: false,
      },
      {
        key: "promptTemplate",
        title: "Prompt模板",
        desc: "提示词模板维护",
        icon: "el-icon-tickets",
        done: false,
      },
      {
        key: "modelConfig",
        title: "模型配置",
        desc: "AI模型接入与参数配置",
        icon: "el-icon-setting",
        done: false,
      },
      {
        key: "requestRule",
        title: "限流熔断规则",
        desc: "请求限流与熔断保护规则",
        icon: "el-icon-odometer",
        done: false,
      },
    ],
  },
  {
    title: "阶段五 · 分析与产出",
    nodes: [
      {
        key: "innerAnalysis",
        title: "内部分析",
        desc: "基于信息点的内部AI分析",
        icon: "el-icon-data-analysis",
        done: false,
      },
      {
        key: "matchScore",
        title: "比赛评分",
        desc: "比赛维度AI评分产出",
        icon: "el-icon-star-off",
        done: false,
      },
      {
        key: "publicText",
        title: "公开客观文本",
        desc: "对外公开的客观文本生成",
        icon: "el-icon-reading",
        done: false,
      },
    ],
  },
  {
    title: "阶段六 · 运行观测",
    nodes: [
      {
        key: "requestLog",
        title: "AI请求日志",
        desc: "请求明细日志查询",
        icon: "el-icon-document-copy",
        done: false,
      },
      {
        key: "aiStat",
        title: "日月年统计",
        desc: "AI调用量日月年维度统计",
        icon: "el-icon-pie-chart",
        done: false,
      },
    ],
  },
]);
