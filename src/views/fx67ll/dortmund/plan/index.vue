<template>
  <div class="app-container dl-page">
    <!-- 场景切换：总览列表 / 编写 / 回顾 -->
    <transition name="scene-switch" mode="out-in">

      <!-- 总览列表场景 -->
      <div key="list" v-if="pageScene === 'list'">
        <transition name="dl-filter">
          <el-form class="dl-filter" :model="queryParams" ref="queryForm" size="small" :inline="true"
            v-show="showSearch" label-width="84px">
            <el-form-item v-if="isMoreQuery" label="方案计划" prop="planContent">
              <el-input v-model="queryParams.planContent" placeholder="请输入方案计划关键字" clearable @input="handleFilterInput"
                @keyup.enter.native="handleQuery" />
            </el-form-item>
            <el-form-item v-if="isMoreQuery" label="回报组合" prop="combinationId">
              <el-input :value="formatSelectedCombination(selectedCombination)" class="dortmund-clickable-input"
                readonly placeholder="请选择关联回报组合" @click.native="combinationSelectorVisible = true" />
            </el-form-item>
            <el-form-item v-if="isMoreQuery" label="关联比赛" prop="matchId">
              <el-input :value="formatSelectedMatch(selectedMatch)" class="dortmund-clickable-input" readonly
                placeholder="请选择关联比赛" @click.native="matchSelectorVisible = true" />
            </el-form-item>
            <el-form-item label="创建时间">
              <el-date-picker v-model="daterangeCreateTime" style="width: 360px" value-format="yyyy-MM-dd HH:mm:ss"
                popper-class="dortmund-theme-popper" type="datetimerange" range-separator="-" start-placeholder="开始时间"
                end-placeholder="结束时间" clearable @change="handleFilterChange"></el-date-picker>
            </el-form-item>
            <el-form-item label="更新时间" v-if="isMoreQuery">
              <el-date-picker v-model="daterangeUpdateTime" style="width: 360px" value-format="yyyy-MM-dd HH:mm:ss"
                popper-class="dortmund-theme-popper" type="datetimerange" range-separator="-" start-placeholder="开始时间"
                end-placeholder="结束时间" clearable @change="handleFilterChange"></el-date-picker>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
              <el-button type="success" icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
              <el-button v-if="isResetStatus" type="warning" icon="el-icon-scissors" size="mini"
                @click="handleViewValidData">只看有效数据</el-button>
              <el-button type="success" class="dl-more-btn" :icon="isMoreQuery ? 'el-icon-zoom-out' : 'el-icon-zoom-in'"
                size="mini" @click="handleMoreQuery">
                {{ isMoreQuery ? "关闭高级搜索" : "使用高级搜索" }}
              </el-button>
            </el-form-item>
          </el-form>
        </transition>

        <div class="dl-toolbar">
          <div class="dl-toolbar-actions">
            <el-button type="primary" plain icon="el-icon-plus" size="mini" @click="handleAdd"
              v-hasPermi="['dortmund:plan:add']">编写方案计划</el-button>
            <el-button type="success" plain icon="el-icon-edit" size="mini" :disabled="single" @click="handleUpdate"
              v-hasPermi="['dortmund:plan:edit']">修改</el-button>
            <el-button type="danger" plain icon="el-icon-delete" size="mini" :disabled="multiple" @click="handleDelete"
              v-hasPermi="['dortmund:plan:remove']">删除</el-button>
            <dortmund-export-menu title="方案计划" endpoint="/dortmund/plan/export" :params="queryParams"
              permission="dortmund:plan:export" file-prefix="dortmund-plan" />
            <transition name="dl-chip">
              <span class="dl-selected-chip" v-if="ids.length > 0"><i class="el-icon-circle-check"></i>已选 {{ ids.length
              }} 项</span>
            </transition>
          </div>
          <div class="dl-toolbar-side">
            <!-- 展示视图切换：卡片视图为默认，偏好持久化到本地缓存 -->
            <view-switch v-model="viewMode" @change="handleViewModeChange" />
            <right-toolbar :showSearch.sync="showSearch" @queryTable="getList"></right-toolbar>
          </div>
        </div>

        <!-- 卡片视图（默认）/ 列表视图（原总览列表），切换带过渡 -->
        <transition name="dl-view" mode="out-in">
          <plan-card-pane v-if="viewMode === 'card'" key="card" :rows="planList" :loading="loading"
            @review="handleReview" @update="handleUpdate" @delete="handleDelete" />
          <div v-else key="list" class="dl-list-card">
            <plan-list-pane :rows="planList" :loading="loading" @selection-change="handleSelectionChange"
              @review="handleReview" @update="handleUpdate" @delete="handleDelete" @view-matches="handleViewPlanMatches"
              @view-combinations="handleViewPlanCombinations" />
          </div>
        </transition>

        <pagination v-show="total > 0" :total="total" popper-class="dortmund-theme-popper"
          :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" :page-sizes="pageSizes"
          @pagination="getList" />
      </div>

      <!-- 编写场景：创建/修改共用整页（组件内持有表单副本与当场新建面板） -->
      <plan-edit-scene key="edit" v-else-if="pageScene === 'edit'" :edit-mode="editMode" :initial-form="editForm"
        :readonly-matches="readonlyMatchList" :edit-loading="editLoading" :submitting="submitting"
        @back="handleSceneBack" @save="handleSceneSave" />

    </transition>

    <plan-detail-drawer :visible.sync="detailVisible" :detail-model="detailModel" :review-loading="reviewLoading"
      :has-summary-permission="hasSummaryPermission" :summary-loading="summaryLoading"
      @copy-summary="handleCopySummary" />

    <dortmund-combination-selector-modal :visible.sync="combinationSelectorVisible"
      :selected-items="[selectedCombination]" @confirm="handleCombinationSelectorConfirm" />
    <dortmund-match-selector-modal :visible.sync="matchSelectorVisible" :selected-items="[selectedMatch]"
      @confirm="handleMatchSelectorConfirm" />

    <!-- 列表数量列复用方案详情中的比赛与回报组合下钻视图。 -->
    <dortmund-plan-matches-drawer :visible.sync="planMatchesVisible" :matches="planMatches"
      :plan-label="planDrawerLabel" />
    <dortmund-adopted-combinations-drawer :visible.sync="planCombinationsVisible" :combination-ids="planCombinationIds"
      :plan-label="planDrawerLabel" />
  </div>
</template>

<script>
import { listPlan, getPlan, addPlan, updatePlan, delPlan } from "@/api/fx67ll/dortmund/plan";
import { refreshPlanSummary } from "@/api/fx67ll/dortmund/plan";
import { checkPermi } from "@/utils/common/permission";
import { resolveRoutePathByComponent, resolveRoutePathByMenuComponent } from "@/utils/fx67ll/utils";

import DortmundCombinationSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundCombinationSelectorModal/index";
import DortmundMatchSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundMatchSelectorModal/index";
import DortmundPlanMatchesDrawer from "@/views/fx67ll/dortmund/other/component/DortmundPlanMatchesDrawer/index";
import DortmundAdoptedCombinationsDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundAdoptedCombinationsDrawer/index";
import DortmundExportMenu from "@/views/fx67ll/dortmund/other/component/DortmundExportMenu/index";
import ViewSwitch from "@/components/ViewSwitch/index.vue";
import PlanCardPane from "./components/PlanCardPane/index.vue";
import PlanListPane from "./components/PlanListPane/index.vue";
import PlanEditScene from "./components/PlanEditScene/index.vue";
import PlanDetailDrawer from "./components/PlanDetailDrawer/index.vue";
import { DORTMUND_PAGINATION, DORTMUND_PLAN_QUERY_CONFIG } from "@/views/fx67ll/dortmund/other/config/moduleConfig";
import filterAutoQuery from "@/views/fx67ll/dortmund/other/utils/filterAutoQuery";

// 总览列表展示视图偏好本地持久缓存的key（card卡片视图 list列表视图）
const VIEW_MODE_KEY = "dortmund-plan-view-mode";
const PLAN_CREATE_ROUTE_PATH = "/dortmund/plan-create/index";
const PLAN_EDIT_ROUTE_PATH = "/dortmund/plan-edit/index";
const PLAN_LIST_PATH = "/ai/solution/plan";
// 独立修改标签页保存后写刷新标记，原总览标签页重新激活时读取并刷新。
const PLAN_EDIT_REFRESH_KEY = "dortmund-plan-edit-refresh-required";

export default {
  name: "Plan",
  components: {
    ViewSwitch, PlanCardPane, PlanListPane, PlanEditScene, PlanDetailDrawer, DortmundCombinationSelectorModal,
    DortmundMatchSelectorModal, DortmundPlanMatchesDrawer, DortmundAdoptedCombinationsDrawer, DortmundExportMenu
  },
  mixins: [filterAutoQuery],
  data() {
    return {
      // 页面场景（list总览列表 edit编写；详情改为侧边抽屉）
      pageScene: "list",
      // 总览列表展示视图（card卡片视图默认 list列表视图），偏好持久化到本地缓存
      viewMode: "card",
      // 编写场景模式（add新增 update修改）
      editMode: "add",
      // 遮罩层
      loading: true,
      // 编写场景表单遮罩层
      editLoading: false,
      // 编写场景提交中状态
      submitting: false,
      // 详情抽屉加载状态
      reviewLoading: false,
      // 详情抽屉开关
      detailVisible: false,
      // 选中数组
      ids: [],
      // 非单个禁用
      single: true,
      // 非多个禁用
      multiple: true,
      // 显示搜索条件
      showSearch: true,
      // 总条数
      total: 0,
      // 方案计划表格数据
      planList: [],
      // 创建时间范围
      daterangeCreateTime: [],
      // 更新时间范围
      daterangeUpdateTime: [],
      selectedCombination: null,
      combinationSelectorVisible: false,
      selectedMatch: null,
      matchSelectorVisible: false,
      // 列表数量列打开的下钻抽屉数据，直接采用后端列表批量回填结果。
      planMatchesVisible: false,
      planMatches: [],
      planCombinationsVisible: false,
      planCombinationIds: [],
      planDrawerLabel: "",
      // 是否使用高级搜索
      isMoreQuery: false,
      // 重置后显示“只看有效数据”快捷入口；点击恢复最近7天创建窗口后隐藏。
      isResetStatus: false,
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: DORTMUND_PAGINATION.defaultPageSize,
        planContent: null,
        combinationId: null,
        matchId: null,
        beginCreateTime: null,
        endCreateTime: null,
        beginUpdateTime: null,
        endUpdateTime: null,
      },
      pageSizes: DORTMUND_PAGINATION.pageSizes,
      // 完整只读详情（侧边抽屉展示）
      detailModel: {},
      // 编写场景初始表单（进入编写场景前由父页面构建，场景组件复制出可编辑副本）
      editForm: {},
      // 修改时已关联、后来被关闭的比赛（只读展示传入编写场景，后端保持原关联不动）
      readonlyMatchList: [],
      summaryLoading: false,
    };
  },
  computed: {
    // 方案计划摘要仅对授权用户开放
    hasSummaryPermission() {
      return checkPermi(["dortmund:plan:summary"]);
    },
  },
  created() {
    // 读取本地缓存的展示视图偏好（非法值兜底为卡片视图）
    this.viewMode = localStorage.getItem(VIEW_MODE_KEY) === "list" ? "list" : "card";
    // 初始口径与“只看有效数据”一致：展示最近7天创建的方案计划。
    this.daterangeCreateTime = this.buildValidCreateTimeRange();
    this.initializePlanSceneFromRoute();
  },
  activated() {
    // 路由缓存复用时同步本地缓存的展示视图偏好，保持切换即时生效
    const cachedMode = localStorage.getItem(VIEW_MODE_KEY) === "list" ? "list" : "card";
    if (cachedMode !== this.viewMode) {
      this.viewMode = cachedMode;
    }
    // 独立编写标签页只承载当前表单，不消费总览列表的刷新标记。
    if (this.isStandaloneSceneRoute()) {
      return;
    }
    if (this.consumeEditRefreshFlag()) {
      this.getList();
    }
  },
  methods: {
    isStandaloneSceneRoute() {
      return this.$route.path === PLAN_CREATE_ROUTE_PATH || this.$route.path === PLAN_EDIT_ROUTE_PATH;
    },
    // 独立新建/修改标签页直接进入编写场景，普通入口继续加载总览列表。
    initializePlanSceneFromRoute() {
      if (this.$route.path === PLAN_CREATE_ROUTE_PATH) {
        this.editMode = "add";
        this.resetEditScene();
        this.pageScene = "edit";
        return;
      }
      const planId = this.$route.query.planId;
      if (planId == null || planId === "") {
        this.getList();
        return;
      }
      this.editMode = "update";
      this.resetEditScene();
      this.pageScene = "edit";
      this.loadPlanForEdit(planId);
    },
    consumeEditRefreshFlag() {
      if (sessionStorage.getItem(PLAN_EDIT_REFRESH_KEY) !== "1") {
        return false;
      }
      sessionStorage.removeItem(PLAN_EDIT_REFRESH_KEY);
      return true;
    },
    // 返回地址优先按菜单组件解析，避免部署环境调整菜单 path 后跳转失效。
    resolvePlanListPath() {
      const componentPath = "fx67ll/dortmund/plan/index";
      let path = resolveRoutePathByMenuComponent(
        this.$store.state.permission.menuRouters,
        componentPath
      );
      if (!path) {
        path = resolveRoutePathByComponent(this.$router, componentPath);
      }
      return path || PLAN_LIST_PATH;
    },
    // 展示视图切换：偏好写入本地缓存，仅切换展示不重新拉取数据
    handleViewModeChange(mode) {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    },
    // 重置时间段查询
    clearDateQueryParams() {
      this.queryParams.beginCreateTime = null;
      this.queryParams.endCreateTime = null;
      this.queryParams.beginUpdateTime = null;
      this.queryParams.endUpdateTime = null;
    },
    // 有效数据窗口固定回看7天，天数集中维护在模块公共配置中。
    buildValidCreateTimeRange() {
      const end = new Date();
      const start = new Date(end.getTime()
        - DORTMUND_PLAN_QUERY_CONFIG.validDataWindowDays * 24 * 60 * 60 * 1000);
      return [
        this.parseTime(start, "{y}-{m}-{d} {h}:{i}:{s}"),
        this.parseTime(end, "{y}-{m}-{d} {h}:{i}:{s}"),
      ];
    },
    /** 查询方案计划列表 */
    getList() {
      this.loading = true;
      this.clearDateQueryParams();
      if (null != this.daterangeCreateTime && "" != this.daterangeCreateTime) {
        this.queryParams.beginCreateTime = this.daterangeCreateTime[0];
        this.queryParams.endCreateTime = this.daterangeCreateTime[1];
      }
      if (null != this.daterangeUpdateTime && "" != this.daterangeUpdateTime) {
        this.queryParams.beginUpdateTime = this.daterangeUpdateTime[0];
        this.queryParams.endUpdateTime = this.daterangeUpdateTime[1];
      }
      listPlan(this.queryParams).then(response => {
        this.planList = this.formatObjectArrayNullProperty(response.rows || []);
        this.total = response.total || 0;
      }).catch(() => {
        // 列表加载失败时清空旧数据，避免筛选条件与残留结果不一致
        this.planList = [];
        this.total = 0;
      }).finally(() => {
        this.loading = false;
      });
    },
    /** 高级搜索按钮操作 */
    handleMoreQuery() {
      this.isMoreQuery = !this.isMoreQuery;
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 重置按钮操作 */
    resetQuery() {
      this.resetPlanQueryFilters();
      this.isResetStatus = true;
      this.handleQuery();
    },
    // 高级搜索字段可能已卸载，显式清空查询模型与选择器回显，确保重置始终完整生效。
    resetPlanQueryFilters() {
      this.queryParams.planContent = null;
      this.queryParams.combinationId = null;
      this.queryParams.matchId = null;
      this.clearDateQueryParams();
      this.daterangeCreateTime = [];
      this.daterangeUpdateTime = [];
      this.selectedCombination = null;
      this.selectedMatch = null;
      if (this.$refs.queryForm) {
        this.$refs.queryForm.clearValidate();
      }
    },
    // 重置后可通过剪刀快捷恢复初始有效窗口，并清空其他高级条件。
    handleViewValidData() {
      this.resetPlanQueryFilters();
      this.daterangeCreateTime = this.buildValidCreateTimeRange();
      this.isResetStatus = false;
      this.handleQuery();
    },
    formatSelectedCombination(combination) {
      if (!combination) return "";
      return combination.combinationTitle || combination.combinationCode || "未命名组合";
    },
    handleCombinationSelectorConfirm(combinationList) {
      // 兼容单选组件直接回传对象和回传数组两种事件形态。
      const combination = Array.isArray(combinationList) ? combinationList[0] || null : combinationList || null;
      this.selectedCombination = combination;
      this.queryParams.combinationId = combination ? combination.combinationId : null;
      this.handleQuery();
    },
    formatSelectedMatch(match) {
      const matchTime = this.parseTime(match?.matchTime, "{y}-{m}-{d} {h}:{i}:{s}");
      const teams = [match?.homeTeamName, match?.awayTeamName].filter(Boolean).join(" vs ");
      return teams ? `${teams}${matchTime ? `（${matchTime}）` : ""}` : (match?.matchCode || "");
    },
    handleMatchSelectorConfirm(match) {
      this.selectedMatch = match || null;
      this.queryParams.matchId = match ? match.matchId : null;
      this.handleQuery();
    },
    // 关联比赛数量列：复用方案详情的比赛列表抽屉，不重复请求详情。
    handleViewPlanMatches(row) {
      this.planMatches = (row && row.matches) || [];
      this.planDrawerLabel = (row && row.planContent) || "";
      this.planMatchesVisible = true;
    },
    // 关联组合数量列：复用比赛记录中的已采用组合抽屉的按主键查询模式。
    handleViewPlanCombinations(row) {
      this.planCombinationIds = (row && row.combinationIds) || [];
      this.planDrawerLabel = (row && row.planContent) || "";
      this.planCombinationsVisible = true;
    },
    // 多选框选中数据
    handleSelectionChange(selection) {
      this.ids = selection.map(item => item.planId)
      this.single = selection.length !== 1
      this.multiple = !selection.length
    },
    /** 新增按钮操作：每次打开独立标签页，支持并行编写多个方案计划。 */
    handleAdd() {
      const instance = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      this.$router.push({ path: PLAN_CREATE_ROUTE_PATH, query: { instance } });
    },
    /** 修改按钮操作：每次打开独立标签页，支持并行编辑多个方案计划。 */
    handleUpdate(row) {
      const planId = row.planId || this.ids[0];
      if (!planId) return;
      const instance = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      this.$router.push({ path: PLAN_EDIT_ROUTE_PATH, query: { planId: String(planId), instance } });
    },
    // 独立标签页内拉取详情并填充编写场景，复用与列表修改一致的数据映射。
    loadPlanForEdit(planId) {
      this.editMode = "update";
      this.resetEditScene();
      this.editLoading = true;
      getPlan(planId).then(response => {
        const detail = response.data || {};
        this.readonlyMatchList = detail.matches || [];
        // 从详情中挑选允许修改的字段构建初始表单，后台字段不进入可编辑控件
        this.editForm = {
          planId: detail.planId,
          planContent: detail.planContent,
          planExpectedPrincipal: detail.planExpectedPrincipal,
          planExpectedOdds: detail.planExpectedOdds,
          planExpectedReturn: detail.planExpectedReturn,
          planActualPrincipal: detail.planActualPrincipal,
          planActualOdds: detail.planActualOdds,
          planActualReturn: detail.planActualReturn,
          planRemark: detail.planRemark,
          combinationIds: detail.combinationIds || [],
          manualCombinations: detail.manualCombinations || [],
          summaryUpdateFlag: detail.summaryUpdateFlag || "Y",
          summaryContent: detail.summaryContent || null,
        };
        this.pageScene = "edit";
      }).catch(() => {
        this.$modal.msgWarning("方案计划加载失败，请返回总览后重试");
      }).finally(() => {
        this.editLoading = false;
      });
    },
    /** 详情按钮操作：打开只读侧边抽屉并拉取完整详情 */
    handleReview(row) {
      const snapshot = { ...(row || {}) };
      this.reviewLoading = true;
      this.detailModel = snapshot;
      this.detailVisible = true;
      getPlan(row.planId).then(response => {
        this.detailModel = { ...snapshot, ...((response && response.data) || {}) };
      }).catch(() => {
        // 接口异常由请求拦截器统一提示，保留列表快照避免详情抽屉空白
      }).finally(() => {
        this.reviewLoading = false;
      });
    },
    // 先刷新保存摘要，再把服务端最新文本写入剪贴板
    handleCopySummary() {
      const planId = this.detailModel.planId;
      if (!planId) {
        return;
      }
      this.summaryLoading = true;
      refreshPlanSummary(planId).then((response) => {
        const content = (response.data && response.data.content) || "";
        if (!content) {
          this.$modal.msgWarning("暂无可复制的方案摘要");
          return;
        }
        this.copyText(content, () => {
          this.$modal.msgSuccess("摘要已复制");
        });
      }).catch(() => {
      }).finally(() => {
        this.summaryLoading = false;
      });
    },
    // 优先使用异步剪贴板，非安全上下文降级为临时输入框
    copyText(text, done) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopyText(text, done));
        return;
      }
      this.fallbackCopyText(text, done);
    },
    fallbackCopyText(text, done) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        if (document.execCommand("copy")) {
          done();
        } else {
          throw new Error("copy failed");
        }
      } finally {
        document.body.removeChild(textarea);
      }
    },
    // 重置编写场景初始表单与历史派生比赛列表
    resetEditScene() {
      this.editForm = {
        planId: null,
        planContent: null,
        planExpectedPrincipal: null,
        planExpectedOdds: null,
        planExpectedReturn: null,
        planActualPrincipal: null,
        planActualOdds: null,
        planActualReturn: null,
        planRemark: null,
        combinationIds: [],
        manualCombinations: [],
        summaryUpdateFlag: "Y",
        summaryContent: null,
      };
      this.readonlyMatchList = [];
    },
    // 场景返回总览并刷新列表
    handleSceneBack() {
      if (this.isStandaloneSceneRoute()) {
        // 关闭当前独立编写标签页并回到总览，保留其他并行编辑标签页。
        this.$tab.closeOpenPage({ path: this.resolvePlanListPath() });
        return;
      }
      this.pageScene = "list";
      this.getList();
    },
    // 场景保存：编写场景校验并构建请求体后回传，父页面负责提交
    handleSceneSave(data) {
      const isAdd = this.editMode === "add";
      this.submitting = true;
      const request = isAdd ? addPlan(data) : updatePlan(data);
      request.then(() => {
        this.$modal.msgSuccess(isAdd ? "新增成功" : "修改成功");
        // 独立新建/修改标签页需要通知已被缓存的方案总览刷新；页内编写由返回逻辑直接刷新。
        if (this.isStandaloneSceneRoute()) {
          sessionStorage.setItem(PLAN_EDIT_REFRESH_KEY, "1");
        }
        this.handleSceneBack();
      }).catch(() => {
        // 保存失败时保留场景已填文字、选择与图片，可直接重试
      }).finally(() => {
        this.submitting = false;
      });
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const planIds = row.planId || this.ids;
      this.$modal.confirm('是否确认删除方案计划编号为"' + planIds + '"的数据项？').then(function () {
        return delPlan(planIds);
      }).then(() => {
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => { });
    }
  }
};
</script>

<style lang="scss" scoped>
/* 场景切换过渡动画 */
.scene-switch-enter-active,
.scene-switch-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.scene-switch-enter,
.scene-switch-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
</style>
