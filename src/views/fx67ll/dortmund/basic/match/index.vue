<template>
  <div class="app-container dl-page">
    <!-- 场景切换：总览列表 / 比赛编排 -->
    <transition name="scene-switch" mode="out-in">

      <!-- 总览列表场景 -->
      <div key="list" v-if="pageScene === 'list'">
        <!-- 比赛时间不再使用日期范围控件，改由按天、按周和开赛状态组合的快捷标签筛选。 -->
        <transition name="filter-mode-switch" mode="out-in">
          <section v-if="!isMoreQuery && showSearch" key="quick" class="match-quick-filter"
            :class="{ 'is-collapsed': quickFilterCollapsed }" aria-label="比赛快捷筛选">
            <div class="quick-filter-head">
              <div class="quick-filter-title">
                <span class="quick-filter-icon"><i class="el-icon-football"></i></span>
                <span class="quick-filter-copy">
                  <strong>快捷筛选</strong>
                  <small>赛程窗口取交集，开赛状态与窗口同时生效</small>
                </span>
              </div>
              <div class="quick-filter-actions">
                <transition name="quick-count">
                  <span v-if="selectedQuickFilterCount" class="quick-filter-count">
                    已选 <strong>{{ selectedQuickFilterCount }}</strong> 项
                  </span>
                </transition>
                <button type="button" class="quick-filter-collapse" :aria-expanded="!quickFilterCollapsed"
                  :title="quickFilterCollapsed ? '展开快捷筛选' : '收起快捷筛选'"
                  @click="quickFilterCollapsed = !quickFilterCollapsed">
                  <i :class="quickFilterCollapsed ? 'el-icon-arrow-down' : 'el-icon-arrow-up'"></i>
                  <span>{{ quickFilterCollapsed ? '展开' : '收起' }}</span>
                </button>
              </div>
            </div>
            <el-collapse-transition>
              <div v-show="!quickFilterCollapsed" class="quick-filter-content">
                <div class="quick-filter-groups">
                  <div v-for="group in quickFilterGroups" :key="group.key" class="quick-filter-group">
                    <span class="quick-filter-group-label">{{ group.label }}</span>
                    <div class="quick-filter-tags">
                      <button v-for="tag in group.tags" :key="tag.key" type="button" class="quick-filter-tag"
                        :class="{ 'is-active': isQuickFilterActive(tag.key) }"
                        :aria-pressed="isQuickFilterActive(tag.key)" :title="tag.title"
                        @click="toggleQuickFilter(tag.key)">
                        <i :class="tag.icon"></i>
                        <span class="quick-filter-tag-label">{{ tag.label }}</span>
                        <em>{{ tag.hint }}</em>
                        <i class="el-icon-check quick-filter-check"></i>
                      </button>
                    </div>
                  </div>
                  <!-- 赛果范围改为单选快捷标签，与赛程窗口、开赛状态共同组成默认快捷筛选。 -->
                  <div class="quick-filter-group quick-result-group">
                    <span class="quick-filter-group-label">赛果范围</span>
                    <div class="quick-filter-tags">
                      <button v-for="option in resultScopeOptions" :key="option.value || 'ALL'" type="button"
                        class="quick-filter-tag quick-result-tag" :class="{ 'is-active': resultScope === option.value }"
                        :aria-pressed="resultScope === option.value" :title="option.title"
                        @click="handleResultScopeChange(option.value)">
                        <i :class="option.icon"></i>
                        <span class="quick-filter-tag-label">{{ option.label }}</span>
                        <em>{{ option.hint }}</em>
                        <i class="el-icon-check quick-filter-check"></i>
                      </button>
                    </div>
                  </div>
                </div>
                <transition name="quick-range">
                  <div class="quick-filter-range" :class="{ 'is-conflict': quickFilterRange.impossible }">
                    <i :class="quickFilterRange.impossible ? 'el-icon-warning-outline' : 'el-icon-time'"></i>
                    <span v-if="quickFilterRange.impossible">所选赛程窗口与开赛状态没有交集，列表将保持为空</span>
                    <template v-else-if="selectedQuickFilters.length">
                      <span>生效区间</span>
                      <strong>{{ quickFilterWindowText }}</strong>
                    </template>
                    <span v-else>未选择快捷标签，将按其余筛选条件查询全部比赛时间</span>
                  </div>
                </transition>
              </div>
            </el-collapse-transition>
            <!-- 快捷模式的搜索与重置固定在面板内，避免与高级筛选控件混用。 -->
            <div class="quick-filter-footer">
              <div class="quick-filter-footer-actions">
                <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
                <el-button type="success" icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
                <el-button v-if="isResetStatus" type="warning" icon="el-icon-scissors" size="mini"
                  @click="handleViewValidData">只看有效数据</el-button>
                <el-button type="success" class="dl-more-btn" icon="el-icon-zoom-in" size="mini"
                  @click="handleAdvancedQuery">使用高级搜索</el-button>
              </div>
              <span class="quick-filter-footer-hint">
                <i class="el-icon-info"></i>
                快捷条件之间按交集生效，切换高级筛选不会带入当前快捷条件
              </span>
            </div>
          </section>

          <el-form v-else-if="showSearch" key="advanced" class="dl-filter match-advanced-filter" :model="queryParams"
            ref="queryForm" size="small" :inline="true" label-width="68px">
            <el-form-item label="比赛球队" prop="teamName">
              <el-input v-model="queryParams.teamName" placeholder="请输入主队或客队名称" clearable @input="handleFilterInput"
                @keyup.enter.native="handleQuery" />
            </el-form-item>
            <el-form-item label="主队名称" prop="homeTeamName">
              <el-input v-model="queryParams.homeTeamName" placeholder="请输入主队名称" clearable @input="handleFilterInput"
                @keyup.enter.native="handleQuery" />
            </el-form-item>
            <el-form-item label="球队主场" prop="matchVenue">
              <dortmund-team-option-selector v-model="queryParams.matchVenue" option-type="venue" :multiple="false"
                :allow-create="false" clearable size="small" width="220px" placeholder="请选择球队主场"
                @change="handleFilterChange" />
            </el-form-item>
            <el-form-item label="客队名称" prop="awayTeamName">
              <el-input v-model="queryParams.awayTeamName" placeholder="请输入客队名称" clearable @input="handleFilterInput"
                @keyup.enter.native="handleQuery" />
            </el-form-item>
            <el-form-item label="比赛编码" prop="matchCode">
              <el-input v-model="queryParams.matchCode" placeholder="请输入比赛编码" clearable @input="handleFilterInput"
                @keyup.enter.native="handleQuery" />
            </el-form-item>
            <el-form-item label="比赛结果" prop="matchResult">
              <el-select v-model="queryParams.matchResult" style="width: 100%" placeholder="请选择比赛结果" clearable
                popper-class="dortmund-theme-popper" @change="handleAdvancedResultFilterChange">
                <el-option v-for="dict in dict.type.fx67ll_match_result" :key="dict.value" :label="dict.label"
                  :value="dict.value" />
                <el-option label="未登记" :value="DORTMUND_FILTER_UNREGISTERED_VALUE" />
              </el-select>
            </el-form-item>
            <el-form-item label="倍率赛果" prop="oddsResultFilters">
              <el-select v-model="queryParams.oddsResultFilters" multiple collapse-tags clearable style="width: 100%"
                placeholder="请选择倍率赛果" popper-class="dortmund-theme-popper" @change="handleAdvancedResultFilterChange">
                <el-option v-for="dict in dict.type.fx67ll_dortmund_odds_type" :key="dict.value" :label="dict.label"
                  :value="dict.value" />
                <el-option label="未登记" :value="DORTMUND_FILTER_UNREGISTERED_VALUE" />
              </el-select>
            </el-form-item>
            <el-form-item label="比赛状态" prop="matchStatus">
              <el-select v-model="queryParams.matchStatus" style="width: 100%" placeholder="请选择比赛状态" clearable
                popper-class="dortmund-theme-popper" @change="handleFilterChange" @keyup.enter.native="handleQuery">
                <el-option v-for="dict in dict.type.sys_notice_status" :key="dict.value" :label="dict.label"
                  :value="dict.value"></el-option>
              </el-select>
            </el-form-item>
            <el-form-item label="所属赛季" prop="seasonId">
              <dortmund-season-select ref="seasonSelect" v-model="queryParams.seasonId" clearable
                :enter-callback="handleQuery" @change="handleFilterChange" />
            </el-form-item>
            <el-form-item label="创建时间">
              <el-date-picker v-model="daterangeCreateTime" style="width: 360px" value-format="yyyy-MM-dd HH:mm:ss"
                popper-class="dortmund-theme-popper" type="datetimerange" range-separator="-" start-placeholder="开始时间"
                end-placeholder="结束时间" clearable @change="handleFilterChange"></el-date-picker>
            </el-form-item>
            <el-form-item label="更新时间">
              <el-date-picker v-model="daterangeUpdateTime" style="width: 360px" value-format="yyyy-MM-dd HH:mm:ss"
                popper-class="dortmund-theme-popper" type="datetimerange" range-separator="-" start-placeholder="开始时间"
                end-placeholder="结束时间" clearable @change="handleFilterChange"></el-date-picker>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
              <el-button type="success" icon="el-icon-refresh" size="mini" @click="resetAdvancedQuery">重置</el-button>
              <el-button type="success" class="dl-more-btn" icon="el-icon-zoom-out" size="mini"
                @click="handleQuickQuery">
                关闭高级搜索
              </el-button>
            </el-form-item>
          </el-form>
        </transition>

        <div class="dl-toolbar">
          <div class="dl-toolbar-actions">
            <el-button type="primary" plain icon="el-icon-plus" size="mini" @click="handleAdd"
              v-hasPermi="['dortmund:match:add']">新增</el-button>
            <el-button type="success" plain icon="el-icon-edit" size="mini" :disabled="single" @click="handleUpdate"
              v-hasPermi="['dortmund:match:edit']">修改</el-button>
            <el-button type="danger" plain icon="el-icon-delete" size="mini" :disabled="multiple" @click="handleDelete"
              v-hasPermi="['dortmund:match:remove']">删除</el-button>
            <!-- 导出支持 Excel/JSON/插入 SQL；导入改为 JSON 预览勾选，模板与提示词共用模块配置。 -->
            <dortmund-export-menu title="比赛记录" permission="dortmund:match:export" endpoint="/dortmund/match/export"
              :params="matchRequestParams" file-prefix="dortmund-match" />
            <el-button v-if="canImportMatchRecord || canImportMatchResult" type="primary" plain size="mini"
              icon="el-icon-upload2" @click="matchImportVisible = true">导入 JSON</el-button>
            <transition name="dl-chip">
              <span class="dl-selected-chip" v-if="ids.length > 0"><i class="el-icon-circle-check"></i>已选 {{ ids.length
              }} 项</span>
            </transition>
          </div>
          <div class="dl-toolbar-side">
            <right-toolbar :showSearch.sync="showSearch" @queryTable="getList">
              <template slot="after-refresh">
                <el-tooltip v-if="canImportMatchResult" :content="ids.length > 1 ? '复制赛果导入 AI 提示词' : '请至少选择两条比赛记录'"
                  placement="top">
                  <span class="dl-toolbar-copy">
                    <el-button size="mini" circle icon="el-icon-copy-document" :disabled="ids.length < 2"
                      :class="{ 'is-ready': ids.length > 1 }" @click="copyMatchResultPrompt" />
                  </span>
                </el-tooltip>
              </template>
            </right-toolbar>
          </div>
        </div>

        <div class="dl-list-card">
          <el-table v-loading="loading" :data="matchList" @selection-change="handleSelectionChange">
            <el-table-column type="selection" width="46" align="center" />
            <!-- <el-table-column label="比赛编号" align="center" prop="matchId" width="96" fixed="left" /> -->
            <el-table-column label="主队名称" align="center" prop="homeTeamName" min-width="180" fixed="left"
              show-overflow-tooltip>
              <template slot-scope="scope">
                <span class="match-team-name home is-clickable" :class="teamLeagueClass(scope.row, 'home')"
                  role="button" tabindex="0" @click.stop="openTeamDetail(scope.row, 'home')"
                  @keyup.enter.stop="openTeamDetail(scope.row, 'home')">{{ scope.row.homeTeamName
                    || "-" }}</span>
              </template>
            </el-table-column>
            <el-table-column label="客队名称" align="center" prop="awayTeamName" min-width="180" fixed="left"
              show-overflow-tooltip>
              <template slot-scope="scope">
                <span class="match-team-name away is-clickable" :class="teamLeagueClass(scope.row, 'away')"
                  role="button" tabindex="0" @click.stop="openTeamDetail(scope.row, 'away')"
                  @keyup.enter.stop="openTeamDetail(scope.row, 'away')">{{ scope.row.awayTeamName
                    || "-" }}</span>
              </template>
            </el-table-column>
            <!-- 分析次数为后台统计字段，本页只读展示，不接受录入 -->
            <el-table-column label="分析次数" align="center" prop="analysisCount" width="100">
              <template slot-scope="scope">
                <dortmund-usage-heat-badge :value="scope.row.analysisCount" label="分析次数" tone="red" />
              </template>
            </el-table-column>
            <el-table-column label="已采用组合" align="center" prop="adoptedCombinationCount" width="120">
              <template slot-scope="scope">
                <dortmund-usage-heat-badge :value="scope.row.adoptedCombinationCount"
                  :interactive="Number(scope.row.adoptedCombinationCount) > 0" label="已采用组合" tone="green"
                  @click="handleAdoptedCombinations(scope.row)" />
              </template>
            </el-table-column>
            <el-table-column label="比赛结果" align="center" prop="matchResult" width="100">
              <template slot-scope="scope">
                <dict-tag v-if="hasMatchResult(scope.row.matchResult)" :options="dict.type.fx67ll_match_result"
                  :value="scope.row.matchResult" />
                <dortmund-result-empty-tag v-else />
              </template>
            </el-table-column>
            <el-table-column label="倍率赛果" align="center" prop="oddsResult" width="150">
              <template slot-scope="scope">
                <dortmund-odds-result-tags :value="scope.row.oddsResult" empty-text="未登记" />
              </template>
            </el-table-column>
            <el-table-column label="所属赛季" align="center" prop="seasonName" min-width="80" show-overflow-tooltip />
            <el-table-column label="球队主场" align="center" prop="matchVenue" min-width="180" show-overflow-tooltip />
            <el-table-column label="比赛编码" align="center" prop="matchCode" min-width="200" show-overflow-tooltip />
            <el-table-column label="比赛状态" align="center" prop="matchStatus" width="100">
              <template slot-scope="scope">
                <dict-tag :options="dict.type.sys_notice_status" :value="scope.row.matchStatus" />
              </template>
            </el-table-column>
            <el-table-column label="比赛备注" align="left" prop="matchRemark" min-width="200" :show-overflow-tooltip="true"
              class-name="dortmund-long-text-cell" />
            <el-table-column label="记录创建者" align="center" prop="createBy" min-width="100" show-overflow-tooltip>
              <template slot-scope="scope">{{ formatAuditActor(scope.row.createBy) }}</template>
            </el-table-column>
            <el-table-column label="记录创建时间" align="center" prop="createTime" width="150" sortable
              class-name="dortmund-nowrap-cell">
              <template slot-scope="scope">
                <span>{{ parseTime(scope.row.createTime, "{y}-{m}-{d} {h}:{i}:{s}") }}</span>
              </template>
            </el-table-column>
            <el-table-column label="记录更新者" align="center" prop="updateBy" min-width="100" show-overflow-tooltip>
              <template slot-scope="scope">{{ formatAuditActor(scope.row.updateBy) }}</template>
            </el-table-column>
            <el-table-column label="记录更新时间" align="center" prop="updateTime" width="150" sortable
              class-name="dortmund-nowrap-cell">
              <template slot-scope="scope">
                <span>{{ parseTime(scope.row.updateTime, "{y}-{m}-{d} {h}:{i}:{s}") }}</span>
              </template>
            </el-table-column>
            <el-table-column label="比赛时间" align="center" prop="matchTime" width="150" fixed="right" sortable
              class-name="dortmund-nowrap-cell">
              <template slot-scope="scope">
                <span>{{ parseTime(scope.row.matchTime, '{y}-{m}-{d} {h}:{i}:{s}') }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" align="center" class-name="small-padding fixed-width dortmund-action-column"
              fixed="right" width="186">
              <template slot-scope="scope">
                <dortmund-action-button label="详情" icon="el-icon-document" action="detail"
                  @click="handleDetail(scope.row)" v-hasPermi="['dortmund:match:query']" />
                <dortmund-action-button label="修改" icon="el-icon-edit" action="edit" @click="handleUpdate(scope.row)"
                  v-hasPermi="['dortmund:match:edit']" />
                <dortmund-action-button label="关联倍率" icon="el-icon-data-line" action="relation"
                  @click="handleOdds(scope.row)" v-hasPermi="['dortmund:odds:list']" />
                <dortmund-action-button label="关联信息点" icon="el-icon-notebook-2" action="info"
                  @click="handleInfoPoints(scope.row)" v-hasPermi="['dortmund:info:point:list']" />
                <dortmund-action-button label="删除" icon="el-icon-delete" action="delete"
                  @click="handleDelete(scope.row)" v-hasPermi="['dortmund:match:remove']" />
              </template>
            </el-table-column>
          </el-table>
        </div>

        <pagination v-show="total > 0" :total="total" popper-class="dortmund-theme-popper"
          :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" :page-sizes="pageSizes"
          @pagination="getList" />
      </div>

      <!-- 比赛编排场景：新增/修改共用整页，按填写顺序铺开 -->
      <match-edit-scene key="edit" v-else ref="editScene" :edit-mode="editMode" :initial-form="editForm"
        :edit-loading="editLoading" :submitting="submitting" @back="handleSceneBack" @save="handleSceneSave"
        @saved="getList" />
    </transition>

    <dortmund-detail-drawer :visible.sync="matchDetailVisible"
      :shifted="adoptedCombinationVisible || quickResultVisible" title="比赛详情"
      :subtitle="matchDetailData.matchCode ? `比赛编码 · ${matchDetailData.matchCode}` : '查看对阵、状态与审计信息'"
      icon="el-icon-football" tone="green" size="840px" feature="match" :loading="matchDetailLoading">
      <dortmund-detail-card v-if='hasMatchStage' title='对阵舞台' icon='el-icon-football' tone='green'>
        <dortmund-detail-block variant='versus' tone='green' :home='matchDetailData.homeTeamName'
          :away='matchDetailData.awayTeamName' :items='matchVersusFields' />
      </dortmund-detail-card>

      <dortmund-detail-card v-if='hasMatchSchedule' title='赛程资料' icon='el-icon-date' tone='green'>
        <div class='match-detail-schedule'>
          <dortmund-detail-block variant='metric' tone='green' :items='matchScheduleItems' />
        </div>
      </dortmund-detail-card>

      <dortmund-detail-card v-if='hasMatchStats' title='业务统计' icon='el-icon-data-analysis' tone='green'>
        <div class='match-detail-stats'>
          <dortmund-detail-block variant='metric' tone='green' :items='matchMetricItems'
            @item-click="handleMatchMetricClick" />
        </div>
      </dortmund-detail-card>

      <dortmund-detail-card title='归属与关联' icon='el-icon-connection' tone='green'>
        <div class='match-detail-field-grid match-detail-field-grid--quad'>
          <div class='match-detail-field'>
            <span>比赛编码</span>
            <strong>{{ displayValue(matchDetailData.matchCode) }}</strong>
          </div>
          <div v-for='item in matchAssociationFields' :key='item.label' class='match-detail-field'>
            <span>{{ item.label }}</span>
            <strong>{{ displayValue(item.value) }}</strong>
          </div>
        </div>
      </dortmund-detail-card>

      <dortmund-detail-card title='比赛备注' icon='el-icon-document' tone='green'>
        <div class="dortmund-detail-text-block">{{ displayValue(matchDetailData.matchRemark, '暂无比赛备注') }}</div>
      </dortmund-detail-card>

      <dortmund-detail-card title='记录轨迹' subtitle='归属、创建与最近更新' icon='el-icon-time' tone='green'>
        <dortmund-record-trail :items='matchRecordTrail' empty-text='暂无比赛记录轨迹' />
      </dortmund-detail-card>
      <template slot="footer">
        <el-button type="success" plain icon="el-icon-edit-outline" v-hasPermi="['dortmund:match:edit']"
          @click="quickResultVisible = true">录入赛果</el-button>
        <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="matchDetailVisible = false">关闭</el-button>
      </template>
    </dortmund-detail-drawer>

    <dortmund-quick-match-result-drawer :visible.sync="quickResultVisible" :match-id="matchDetailData.matchId"
      :snapshot="matchDetailData" @saved="handleQuickMatchResultSaved" />

    <dortmund-adopted-combinations-drawer :visible.sync="adoptedCombinationVisible"
      :match-id="adoptedCombinationMatch.matchId" :match-label="adoptedCombinationLabel" />

    <dortmund-team-detail-drawer :visible.sync="teamDetailVisible" :team-id="teamDetailId"
      :snapshot="teamDetailSnapshot" level="1" />

    <match-odds-drawer :visible.sync="oddsDrawerVisible" :match="oddsDrawerMatch" @refresh="getList" />
    <match-info-drawer :visible.sync="infoDrawerVisible" :match="infoDrawerMatch" @refresh="getList" />
    <dortmund-match-import-drawer ref="matchImportDrawer" :visible.sync="matchImportVisible"
      @imported="handleMatchImported" />

  </div>
</template>

<script>
import { listMatch, getMatch, delMatch, addMatch, updateMatch } from "@/api/fx67ll/dortmund/match";

import DortmundSeasonSelect from "@/views/fx67ll/dortmund/other/component/DortmundSeasonSelect/index";
import DortmundTeamOptionSelector from "@/views/fx67ll/dortmund/other/component/DortmundTeamOptionSelector/index";
import MatchEditScene from "./components/MatchEditScene/index";
import MatchOddsDrawer from "./components/MatchOddsDrawer/index";
import MatchInfoDrawer from "./components/MatchInfoDrawer/index";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import DortmundDetailBlock from "@/views/fx67ll/dortmund/other/component/DortmundDetailBlock/index";
import DortmundRecordTrail from "@/views/fx67ll/dortmund/other/component/DortmundRecordTrail/index";
import DortmundAdoptedCombinationsDrawer from "@/views/fx67ll/dortmund/other/component/DortmundAdoptedCombinationsDrawer/index";
import DortmundTeamDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundTeamDetailDrawer/index";
import DortmundOddsResultTags from "@/views/fx67ll/dortmund/other/component/DortmundOddsResultTags/index";
import DortmundUsageHeatBadge from "@/views/fx67ll/dortmund/other/component/DortmundUsageHeatBadge/index";
import DortmundResultEmptyTag from "@/views/fx67ll/dortmund/other/component/DortmundResultEmptyTag/index";
import DortmundExportMenu from "@/views/fx67ll/dortmund/other/component/DortmundExportMenu/index";
import DortmundMatchImportDrawer from "@/views/fx67ll/dortmund/other/component/DortmundMatchImportDrawer/index";
import DortmundQuickMatchResultDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundQuickMatchResultDrawer/index";
import {
  DORTMUND_PAGINATION,
  DORTMUND_FILTER_UNREGISTERED_VALUE,
  resolveDortmundLeagueTheme,
  splitDortmundOddsResult,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";

import { formatAuditActor } from "@/views/fx67ll/dortmund/other/utils/audit";
import filterAutoQuery from "@/views/fx67ll/dortmund/other/utils/filterAutoQuery";
import { checkPermi } from "@/utils/common/permission";
export default {
  name: "Match",
  dicts: ["sys_notice_status", "fx67ll_match_result", "fx67ll_dortmund_odds_type"],
  components: {
    MatchEditScene, DortmundTeamOptionSelector, DortmundSeasonSelect, MatchOddsDrawer, MatchInfoDrawer,
    DortmundDetailDrawer, DortmundDetailCard, DortmundActionButton, DortmundDetailBlock, DortmundRecordTrail,
    DortmundAdoptedCombinationsDrawer, DortmundTeamDetailDrawer, DortmundOddsResultTags, DortmundUsageHeatBadge,
    DortmundResultEmptyTag, DortmundExportMenu, DortmundMatchImportDrawer, DortmundQuickMatchResultDrawer
  },
  mixins: [filterAutoQuery],
  computed: {
    canImportMatchRecord() {
      return checkPermi(["dortmund:match:add"]);
    },
    canImportMatchResult() {
      return checkPermi(["dortmund:match:edit"]);
    },
    matchVersusFields() {
      return [
        { label: '所属赛季', value: this.matchDetailData.seasonName, emptyText: '未关联赛季' },
        { label: '比赛时间', value: this.parseTime(this.matchDetailData.matchTime, '{y}-{m}-{d} {h}:{i}:{s}'), emptyText: '未记录' },
        { label: '球队主场', value: this.matchDetailData.matchVenue, emptyText: '未记录' },
      ];
    },
    matchScheduleItems() {
      return [
        { label: '所属赛季', value: this.matchDetailData.seasonName, emptyText: '未关联赛季', icon: 'el-icon-collection-tag' },
        { label: '比赛时间', value: this.parseTime(this.matchDetailData.matchTime, '{y}-{m}-{d} {h}:{i}:{s}'), emptyText: '未记录', icon: 'el-icon-time' },
        { label: '球队主场', value: this.matchDetailData.matchVenue, emptyText: '未记录', icon: 'el-icon-location-outline' },
        { label: '资料状态', value: this.displayDict(this.dict.type.sys_notice_status, this.matchDetailData.matchStatus, '未设置'), emptyText: '未设置', icon: 'el-icon-data-analysis' },
      ];
    },
    matchMetricItems() {
      return [
        { label: '比赛结果', value: this.displayDict(this.dict.type.fx67ll_match_result, this.matchDetailData.matchResult, '未产生赛果'), emptyText: '未产生赛果', icon: 'el-icon-trophy' },
        { label: '倍率赛果', value: this.formatOddsResultLabels(this.matchDetailData.oddsResult), emptyText: '未登记', icon: 'el-icon-data-line' },
        {
          label: '分析次数',
          value: Number(this.matchDetailData.analysisCount) || 0,
          emptyText: '暂无分析',
          icon: 'el-icon-search',
        },
        {
          label: '已采用组合',
          value: Number(this.matchDetailData.adoptedCombinationCount) || 0,
          emptyText: '暂无采用',
          icon: 'el-icon-collection-tag',
          clickable: Number(this.matchDetailData.adoptedCombinationCount) > 0,
          action: 'adopted',
          hint: Number(this.matchDetailData.adoptedCombinationCount) > 0 ? '点击查看已采用回报组合' : '',
        },
      ];
    },
    // 三个资料区只在详情数据确有内容时展示，避免接口缺字段时出现空白卡片
    hasMatchStage() {
      return [
        this.matchDetailData.homeTeamName,
        this.matchDetailData.awayTeamName,
        this.matchDetailData.seasonName,
        this.matchDetailData.matchTime,
        this.matchDetailData.matchVenue,
      ].some((value) => this.hasDisplayValue(value));
    },
    hasMatchSchedule() {
      return [
        this.matchDetailData.seasonName,
        this.matchDetailData.matchTime,
        this.matchDetailData.matchVenue,
        this.matchDetailData.matchStatus,
      ].some((value) => this.hasDisplayValue(value));
    },
    hasMatchStats() {
      return [
        this.matchDetailData.matchResult,
        this.matchDetailData.oddsResult,
        this.matchDetailData.analysisCount,
        this.matchDetailData.adoptedCombinationCount,
      ].some((value) => this.hasDisplayValue(value));
    },
    matchAssociationFields() {
      // 详情只返回可读业务主体，不暴露数据库主键和归属用户 ID。
      return [
        { label: '所属赛季', value: this.matchDetailData.seasonName },
        { label: '主队', value: this.matchDetailData.homeTeamName },
        { label: '客队', value: this.matchDetailData.awayTeamName },
      ];
    },
    matchRecordTrail() {
      const createTime = this.parseTime(this.matchDetailData.createTime, '{y}-{m}-{d} {h}:{i}:{s}');
      const updateTime = this.parseTime(this.matchDetailData.updateTime, '{y}-{m}-{d} {h}:{i}:{s}');
      return [
        { key: 'create', label: '创建记录', value: this.formatAuditActor(this.matchDetailData.createBy), hint: createTime ? `创建时间 · ${createTime}` : '', icon: 'el-icon-edit-outline', state: 'success' },
        { key: 'update', label: '最近更新', value: this.formatAuditActor(this.matchDetailData.updateBy), hint: updateTime ? `更新时间 · ${updateTime}` : '', icon: 'el-icon-refresh', state: 'warning' },
      ];
    },
    // 已采用组合抽屉使用主客队名称作为上下文标题。
    adoptedCombinationLabel() {
      return [this.adoptedCombinationMatch.homeTeamName, this.adoptedCombinationMatch.awayTeamName]
        .filter(Boolean).join(" vs ");
    },
    // 快捷标签统一按 AND 取交集；同组窗口取最大起点、最小终点，开赛状态再收窄边界。
    quickFilterRange() {
      return this.resolveQuickFilterRange(new Date(this.quickFilterNow));
    },
    // 已选统计同时覆盖赛程窗口、开赛状态与单选赛果范围，避免范围条件被漏计。
    selectedQuickFilterCount() {
      return this.selectedQuickFilters.length + (this.resultScope ? 1 : 0);
    },
    quickFilterWindowText() {
      if (this.quickFilterRange.impossible) {
        return "当前选择没有可查询的交集";
      }
      if (!this.selectedQuickFilters.length) {
        return "全部比赛时间";
      }
      return `${this.quickFilterRange.displayStart || "不限起点"} → ${this.quickFilterRange.displayEnd || "不限终点"}`;
    },
    // 快捷与高级筛选使用各自独立的条件口径；导出复用当前模式参数，避免导出结果和列表不一致。
    matchRequestParams() {
      const params = {
        ...this.queryParams,
        oddsResultFilters: [...(this.queryParams.oddsResultFilters || [])],
        pendingRegistration: null,
        registeredOnly: null,
      };
      if (this.isMoreQuery) {
        // 高级筛选只提交表单内可见条件，不夹带隐藏的快捷时间窗口与快捷赛果范围。
        params.beginMatchTime = this.queryParams.beginMatchTime || null;
        params.endMatchTime = this.queryParams.endMatchTime || null;
        return params;
      }
      // 快捷筛选只提交快捷标签条件，清空高级表单中当前不可见的字段。
      [
        "matchCode",
        "teamName",
        "homeTeamName",
        "awayTeamName",
        "matchVenue",
        "matchStatus",
        "seasonId",
      ].forEach(field => {
        params[field] = null;
      });
      params.beginCreateTime = null;
      params.endCreateTime = null;
      params.beginUpdateTime = null;
      params.endUpdateTime = null;
      // 快捷标签的生效区间由当前选择实时计算，并统一用于列表与导出。
      params.beginMatchTime = this.quickFilterRange.impossible
        ? "1970-01-01 00:00:00"
        : this.quickFilterRange.start;
      params.endMatchTime = this.quickFilterRange.impossible
        ? "1970-01-01 00:00:00"
        : this.quickFilterRange.end;
      params.matchResult = null;
      params.oddsResultFilters = [];
      if (this.resultScope === "PENDING") {
        params.pendingRegistration = true;
      } else if (this.resultScope === "REGISTERED") {
        params.registeredOnly = true;
      } else if (this.resultScope === "MATCH_U") {
        params.matchResult = DORTMUND_FILTER_UNREGISTERED_VALUE;
      } else if (this.resultScope === "ODDS_U") {
        params.oddsResultFilters = [DORTMUND_FILTER_UNREGISTERED_VALUE];
      }
      return params;
    },
  },
  data() {
    return {
      // 页面场景（list总览列表 edit比赛编排）
      pageScene: "list",
      // 编排场景模式（add新增 update修改）
      editMode: "add",
      // 遮罩层
      loading: true,
      // 编排场景表单遮罩层
      editLoading: false,
      // 编排场景提交中状态
      submitting: false,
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
      // 比赛记录表格数据
      matchList: [],
      // 创建时间范围
      daterangeCreateTime: [],
      // 更新时间范围
      daterangeUpdateTime: [],
      // 比赛时间快捷标签；同一组内按 AND 交集计算查询窗口。
      selectedQuickFilters: ["TODAY"],
      // 快捷筛选内容区可收起，保留标题、已选计数与操作按钮，给列表让出垂直空间。
      quickFilterCollapsed: false,
      // 查询发起时刷新时间基准，避免页面长时间停留后开赛状态边界过期。
      quickFilterNow: Date.now(),
      quickFilterGroups: [
        {
          key: "window",
          label: "赛程窗口",
          tags: [
            { key: "TODAY", label: "今天", hint: "10:23 起", icon: "el-icon-sunny", title: "今天 10:23 至次日 06:00 前" },
            { key: "TOMORROW", label: "明天", hint: "10:23 起", icon: "el-icon-sunrise", title: "明天 10:23 至后天 06:00 前" },
            { key: "AFTER_TOMORROW", label: "后天", hint: "10:23 起", icon: "el-icon-d-arrow-right", title: "后天 10:23 至大后天 06:00 前" },
            { key: "WEEKEND", label: "本周末", hint: "周六 00:00 起", icon: "el-icon-star-off", title: "本周六 00:00 至下周一 06:00 前" },
            { key: "WEEK", label: "本周", hint: "周一 00:00 起", icon: "el-icon-date", title: "本周一 00:00 至下周一 06:00 前" },
          ],
        },
        {
          key: "state",
          label: "开赛状态",
          tags: [
            { key: "NOT_STARTED", label: "未开赛", hint: "当前时间之后", icon: "el-icon-timer", title: "比赛时间晚于当前时间" },
            { key: "STARTED", label: "已开赛", hint: "当前时间之前", icon: "el-icon-video-play", title: "比赛时间早于当前时间" },
            { key: "BEFORE_ONE_HOUR", label: "开赛一小时之前", hint: "距开赛超过 1 小时", icon: "el-icon-alarm-clock", title: "比赛时间晚于当前时间一小时，仍在开赛前一小时以上" },
          ],
        },
      ],
      // 是否使用高级搜索
      isMoreQuery: false,
      // 基础搜索的快捷赛果范围，默认与移动端保持一致，只展示待补录记录。
      resultScope: "PENDING",
      resultScopeOptions: [
        { label: "不限赛果", value: "", hint: "全部记录", icon: "el-icon-collection", title: "不限制比赛结果与倍率赛果" },
        { label: "已登记", value: "REGISTERED", hint: "任一结果已登记", icon: "el-icon-circle-check", title: "比赛结果或倍率赛果至少一项已登记" },
        { label: "待补录", value: "PENDING", hint: "任一结果缺失", icon: "el-icon-edit-outline", title: "比赛结果或倍率赛果任一未登记" },
        { label: "比赛结果未登记", value: "MATCH_U", hint: "仅比赛结果", icon: "el-icon-warning-outline", title: "仅筛选比赛结果未登记的比赛" },
        { label: "倍率赛果未登记", value: "ODDS_U", hint: "仅倍率赛果", icon: "el-icon-s-operation", title: "仅筛选倍率赛果未登记的比赛" },
      ],
      // 重置后显示“只看有效数据”快捷入口；点击恢复默认未来赛程后隐藏。
      isResetStatus: false,
      // 高级搜索未登记筛选哨兵，供模板复用，避免散落魔法字符串。
      DORTMUND_FILTER_UNREGISTERED_VALUE,
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: DORTMUND_PAGINATION.defaultPageSize,
        matchId: null,
        matchCode: null,
        seasonId: null,
        teamName: null,
        homeTeamName: null,
        awayTeamName: null,
        beginMatchTime: null,
        endMatchTime: null,
        matchVenue: null,
        matchStatus: null,
        matchResult: null,
        oddsResultFilters: [],
        beginCreateTime: null,
        endCreateTime: null,
        beginUpdateTime: null,
        endUpdateTime: null,
      },
      pageSizes: DORTMUND_PAGINATION.pageSizes,
      // 编排场景初始表单（进入编排场景前由父页面构建，场景组件复制出可编辑副本）
      editForm: {},
      // 比赛关联倍率抽屉
      oddsDrawerVisible: false,
      oddsDrawerMatch: null,
      // 比赛关联信息点抽屉
      infoDrawerVisible: false,
      infoDrawerMatch: null,
      // 比赛只读详情抽屉与当前列表快照
      matchDetailVisible: false,
      quickResultVisible: false,
      matchDetailLoading: false,
      matchDetailData: {},
      // 已采用组合抽屉：列表页与详情页共用同一个简化列表和组合详情入口。
      adoptedCombinationVisible: false,
      adoptedCombinationMatch: {},
      teamDetailVisible: false,
      teamDetailId: null,
      teamDetailSnapshot: {},
      // JSON 导入侧边抽屉：预览、勾选和后端整批校验均在共享组件内完成。
      matchImportVisible: false,
      // 保留当前勾选行快照，供刷新按钮右侧的赛果提示词复制按钮注入平台比赛编码。
      selectedMatches: [],
    };
  },
  created() {
    // 初次进入使用“今天”跨夜窗口，并保持默认待补录口径。
    this.getList();
  },
  methods: {
    // 空用户名来自第三方导入或历史数据，统一标注来源，避免列表审计列为空。
    formatAuditActor(value) {
      return formatAuditActor(value);
    },
    padQuickDatePart(value) {
      return String(value).padStart(2, "0");
    },
    formatQuickDateTime(date) {
      const datePart = [date.getFullYear(), this.padQuickDatePart(date.getMonth() + 1), this.padQuickDatePart(date.getDate())].join("-");
      const timePart = [this.padQuickDatePart(date.getHours()), this.padQuickDatePart(date.getMinutes()), this.padQuickDatePart(date.getSeconds())].join(":");
      return `${datePart} ${timePart}`;
    },
    buildQuickDate(now, dayOffset, hours, minutes, seconds) {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hours, minutes, seconds, 0);
    },
    // 将标签展开为半开感明确的闭区间：结束统一落在 05:59:59，表达“次日 06:00 前”。
    resolveQuickFilterRange(now) {
      const format = value => this.formatQuickDateTime(value);
      const weekday = now.getDay() || 7;
      const mondayOffset = 1 - weekday;
      const windows = {
        TODAY: [this.buildQuickDate(now, 0, 10, 23, 0), this.buildQuickDate(now, 1, 5, 59, 59)],
        TOMORROW: [this.buildQuickDate(now, 1, 10, 23, 0), this.buildQuickDate(now, 2, 5, 59, 59)],
        AFTER_TOMORROW: [this.buildQuickDate(now, 2, 10, 23, 0), this.buildQuickDate(now, 3, 5, 59, 59)],
        WEEKEND: [this.buildQuickDate(now, mondayOffset + 5, 0, 0, 0), this.buildQuickDate(now, mondayOffset + 7, 5, 59, 59)],
        WEEK: [this.buildQuickDate(now, mondayOffset, 0, 0, 0), this.buildQuickDate(now, mondayOffset + 7, 5, 59, 59)],
      };
      const selected = new Set(this.selectedQuickFilters);
      let start = null;
      let end = null;
      Object.keys(windows).forEach(key => {
        if (!selected.has(key)) {
          return;
        }
        const [windowStart, windowEnd] = windows[key].map(format);
        start = start === null || windowStart > start ? windowStart : start;
        end = end === null || windowEnd < end ? windowEnd : end;
      });

      const hasNotStarted = selected.has("NOT_STARTED");
      const hasStarted = selected.has("STARTED");
      const hasBeforeOneHour = selected.has("BEFORE_ONE_HOUR");
      let impossible = (hasNotStarted && hasStarted) || (hasBeforeOneHour && hasStarted);
      if (!impossible && hasNotStarted) {
        const nowText = format(now);
        start = start === null || nowText > start ? nowText : start;
      }
      if (!impossible && hasStarted) {
        // 起点仍然有效，终点回退一秒，确保“当前时间之后”和“当前时间之前”不重叠。
        const startedEnd = format(new Date(now.getTime() - 1000));
        end = end === null || startedEnd < end ? startedEnd : end;
      }
      if (!impossible && hasBeforeOneHour) {
        // 仅保留距开赛仍超过一小时的比赛，起点取当前时间向后一小时。
        const oneHourLater = format(new Date(now.getTime() + 60 * 60 * 1000));
        start = start === null || oneHourLater > start ? oneHourLater : start;
      }
      if (start !== null && end !== null && start > end) {
        impossible = true;
      }
      return { start, end, displayStart: start, displayEnd: end, impossible };
    },
    isQuickFilterActive(key) {
      return this.selectedQuickFilters.includes(key);
    },
    toggleQuickFilter(key) {
      this.selectedQuickFilters = this.isQuickFilterActive(key)
        ? this.selectedQuickFilters.filter(item => item !== key)
        : [...this.selectedQuickFilters, key];
      this.handleQuery();
    },
    // 快捷重置只清空快捷标签与快捷赛果范围，不影响再次进入高级筛选时保留的表单条件。
    resetQuickMatchQueryFilters() {
      this.selectedQuickFilters = [];
      this.resultScope = "";
      this.quickFilterNow = Date.now();
    },
    // 重置时间段查询
    clearDateQueryParams() {
      this.queryParams.beginCreateTime = null;
      this.queryParams.endCreateTime = null;
      this.queryParams.beginUpdateTime = null;
      this.queryParams.endUpdateTime = null;
      this.queryParams.beginMatchTime = null;
      this.queryParams.endMatchTime = null;
    },
    // 高级筛选使用 v-if 独立挂载，resetFields() 无法覆盖未挂载字段，因此显式重置查询模型。
    resetAdvancedMatchQueryFilters() {
      this.queryParams.matchId = null;
      this.queryParams.matchCode = null;
      this.queryParams.seasonId = null;
      this.queryParams.teamName = null;
      this.queryParams.homeTeamName = null;
      this.queryParams.awayTeamName = null;
      this.queryParams.matchVenue = null;
      this.queryParams.matchStatus = null;
      this.queryParams.matchResult = null;
      this.queryParams.oddsResultFilters = [];
      this.clearDateQueryParams();
      this.daterangeCreateTime = [];
      this.daterangeUpdateTime = [];
      if (this.$refs.queryForm) {
        this.$refs.queryForm.clearValidate();
      }
    },
    // 全量重置用于“只看有效数据”入口，同时恢复快捷与高级两套独立条件。
    resetMatchQueryFilters() {
      this.resetQuickMatchQueryFilters();
      this.resetAdvancedMatchQueryFilters();
    },
    /** 查询比赛记录列表 */
    getList(options = {}) {
      const scrollPosition = options.preserveScroll ? this.capturePageScroll() : null;
      this.quickFilterNow = Date.now();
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
      if (!this.isMoreQuery && this.quickFilterRange.impossible) {
        this.matchList = [];
        this.total = 0;
        this.loading = false;
        this.restorePageScroll(scrollPosition);
        return Promise.resolve();
      }
      return listMatch(this.matchRequestParams).then(response => {
        this.matchList = this.formatObjectArrayNullProperty(response.rows);
        this.total = response.total;
      }).catch(() => {
        this.matchList = [];
        this.total = 0;
      }).finally(() => {
        this.loading = false;
        this.restorePageScroll(scrollPosition);
      });
    },
    // 快捷录入赛果后页面滚动位置可能因行状态变化而跳动，刷新前后保持原视口高度。
    capturePageScroll() {
      if (typeof window === "undefined") {
        return null;
      }
      return {
        left: window.pageXOffset || document.documentElement.scrollLeft || document.body.scrollLeft || 0,
        top: window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0,
      };
    },
    restorePageScroll(position) {
      if (!position || typeof window === "undefined") {
        return;
      }
      this.$nextTick(() => {
        window.scrollTo(position.left, position.top);
      });
    },
    // 进入高级筛选后完全隐藏快捷面板，并立即按高级表单自身条件查询。
    handleAdvancedQuery() {
      this.isMoreQuery = true;
      this.isResetStatus = false;
      this.handleQuery();
    },
    // 点击“关闭高级搜索”后完全隐藏高级表单，并恢复最近一次快捷条件。
    handleQuickQuery() {
      this.isMoreQuery = false;
      this.handleQuery();
    },
    // 快捷赛果为单选标签，仅更新快捷状态，不修改高级表单中的赛果条件。
    handleResultScopeChange(value) {
      this.resultScope = value;
      this.handleQuery();
    },
    // 高级赛果条件变化只刷新高级查询，保持快捷赛果范围不变。
    handleAdvancedResultFilterChange() {
      this.handleQuery();
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 快捷筛选重置 */
    resetQuery() {
      this.resetQuickMatchQueryFilters();
      this.isResetStatus = true;
      this.handleQuery();
    },
    /** 高级筛选重置 */
    resetAdvancedQuery() {
      this.resetAdvancedMatchQueryFilters();
      this.isResetStatus = false;
      this.handleQuery();
    },
    // 有效数据状态统一恢复待补录口径、今天的跨夜窗口并关闭高级搜索。
    applyValidDataState() {
      this.resetMatchQueryFilters();
      this.isMoreQuery = false;
      this.selectedQuickFilters = ["TODAY"];
      this.resultScope = "PENDING";
      this.isResetStatus = false;
      this.handleQuery();
    },
    // 重置后点击剪刀恢复有效数据口径，同时收起高级搜索面板。
    handleViewValidData() {
      this.applyValidDataState();
    },
    // 多选框选中数据
    handleSelectionChange(selection) {
      this.ids = selection.map(item => item.matchId)
      this.selectedMatches = [...selection]
      this.single = selection.length !== 1
      this.multiple = !selection.length
    },
    // 已选比赛直接复制赛果导入提示词，不打开抽屉；内容与导入 JSON 内的赛果提示词完全一致。
    copyMatchResultPrompt() {
      if (this.selectedMatches.length < 2) {
        this.$modal.msgWarning("请至少选择两条比赛记录");
        return;
      }
      const drawer = this.$refs.matchImportDrawer;
      if (drawer) {
        drawer.copyResultImportPrompt(this.selectedMatches);
      }
    },
    /** 新增按钮操作：进入编排场景 */
    handleAdd() {
      this.editMode = "add";
      this.resetEditScene();
      this.pageScene = "edit";
    },
    /** 修改按钮操作：拉取详情后进入编排场景 */
    handleUpdate(row) {
      const matchId = row.matchId || this.ids;
      this.editLoading = true;
      getMatch(matchId).then(response => {
        const detail = response.data || {};
        this.editMode = "update";
        // 从详情中挑选允许修改的字段构建初始表单，后台字段不进入可编辑控件
        this.editForm = {
          matchId: detail.matchId,
          matchCode: detail.matchCode,
          seasonId: detail.seasonId,
          seasonName: detail.seasonName,
          homeTeamId: detail.homeTeamId,
          homeTeamName: detail.homeTeamName,
          awayTeamId: detail.awayTeamId,
          awayTeamName: detail.awayTeamName,
          matchTime: detail.matchTime,
          matchVenue: detail.matchVenue,
          matchStatus: detail.matchStatus,
          matchResult: detail.matchResult,
          oddsResult: detail.oddsResult,
          matchRemark: detail.matchRemark,
        };
        this.pageScene = "edit";
      }).catch(() => {
      }).finally(() => {
        this.editLoading = false;
      });
    },
    // 重置编排场景初始表单（场景组件每次进入重新挂载，自带当场新增面板与表单重置）
    resetEditScene() {
      this.editForm = {
        matchId: null,
        matchCode: null,
        seasonId: null,
        seasonName: null,
        homeTeamId: null,
        homeTeamName: null,
        awayTeamId: null,
        awayTeamName: null,
        matchTime: null,
        matchVenue: null,
        matchStatus: null,
        matchResult: null,
        oddsResult: null,
        matchRemark: null,
      };
    },
    // 场景返回总览并刷新列表
    handleSceneBack() {
      this.pageScene = "list";
      this.getList();
    },
    handleOdds(row) {
      this.oddsDrawerMatch = row;
      this.oddsDrawerVisible = true;
    },
    // 详情按钮操作：先展示列表快照，再拉取详情补齐球队、赛季与统计字段
    handleDetail(row) {
      const snapshot = { ...(row || {}) };
      this.matchDetailData = snapshot;
      this.matchDetailLoading = true;
      this.matchDetailVisible = true;
      getMatch(snapshot.matchId).then(response => {
        const detail = response.data || {};
        if (detail.matchId == null) {
          this.$modal.msgWarning("比赛不存在或已删除，请刷新后重试");
          return;
        }
        this.matchDetailData = { ...snapshot, ...detail };
      }).catch(() => {
        // 接口异常时保留列表快照，避免详情抽屉空白
      }).finally(() => {
        this.matchDetailLoading = false;
      });
    },
    // 快捷录入成功后同步详情快照并刷新当前列表，保留分页、筛选条件与刷新前滚动位置。
    handleQuickMatchResultSaved(payload) {
      this.matchDetailData = {
        ...this.matchDetailData,
        matchResult: payload.matchResult,
        oddsResult: payload.oddsResult,
      };
      this.getList({ preserveScroll: true });
    },
    // 在侧边面板查看并维护当前比赛关联的信息点，避免跳转页面
    handleInfoPoints(row) {
      this.infoDrawerMatch = row;
      this.infoDrawerVisible = true;
    },
    // 主客队名称与球队列表保持同一交互：点击或键盘确认后打开共享球队详情。
    openTeamDetail(row, side) {
      const prefix = side === "away" ? "away" : "home";
      const teamId = row ? row[prefix + "TeamId"] : null;
      if ([null, undefined, ""].includes(teamId)) {
        return;
      }
      this.teamDetailSnapshot = {
        teamId,
        teamName: row[prefix + "TeamName"],
        teamCode: row[prefix + "TeamCode"],
        teamCountry: row[prefix + "TeamCountry"],
      };
      this.teamDetailId = teamId;
      this.teamDetailVisible = true;
    },
    handleAdoptedCombinations(row) {
      if (!row.adoptedCombinationCount) {
        return;
      }
      this.adoptedCombinationMatch = { ...(row || {}) };
      this.adoptedCombinationVisible = true;
    },
    // 详情统计中的“已采用组合”数值与列表使用同一交互，点击直接打开共享侧边抽屉。
    handleMatchMetricClick(item) {
      if (item && item.action === "adopted") {
        this.handleAdoptedCombinations(this.matchDetailData);
      }
    },
    // 空值处理：仅 null、undefined 和空白字符串视为缺失，保留数字 0
    displayValue(value, fallback = "-") {
      if (value === null || value === undefined) {
        return fallback;
      }
      const normalized = String(value).trim();
      return normalized === "" ? fallback : normalized;
    },
    // 字典值转标签；字典尚未加载时回退到原始值，避免误显示为未设置
    displayDict(options, value, fallback = "-") {
      if (value === null || value === undefined || value === "") {
        return fallback;
      }
      return this.selectDictLabel(options || [], value) || String(value);
    },
    // 倍率赛果以逗号串落库，详情页按字典逐项转成可读标签。
    formatOddsResultLabels(value) {
      const options = (this.dict && this.dict.type && this.dict.type.fx67ll_dortmund_odds_type) || [];
      return splitDortmundOddsResult(value)
        .map((token) => this.selectDictLabel(options, token) || token)
        .join('、');
    },
    // 主客队按球队“地区/联赛”解析七类联赛主题；无法确认的球队沿用原配色。
    teamLeagueClass(row, side) {
      const prefix = side === 'away' ? 'away' : 'home';
      const league = resolveDortmundLeagueTheme(row[`${prefix}TeamCountry`]);
      return league ? `league-${league}` : '';
    },
    // 历史导入数据可能以 "-" 表示未产生赛果，展示层与空值统一处理。
    hasMatchResult(value) {
      if (!this.hasDisplayValue(value)) {
        return false;
      }
      return String(value).trim() !== "-";
    },
    // 统计值 0 属于有效数据，仅缺失值参与空值判断
    hasDisplayValue(value) {
      if (value === null || value === undefined) {
        return false;
      }
      return String(value).trim() !== "";
    },
    // 场景保存：编排场景校验并构建请求体后回传，父页面负责提交
    handleSceneSave(data) {
      const isAdd = this.editMode === "add";
      this.submitting = true;
      const request = isAdd ? addMatch(data) : updateMatch(data);
      request.then(() => {
        this.$modal.msgSuccess(isAdd ? "新增成功" : "修改成功");
        this.handleSceneBack();
      }).catch(() => {
        // 保存失败时留在编排场景并保留已填内容，重新拉取选项后可直接重试
        this.$refs["editScene"] && this.$refs["editScene"].refreshSelectOptions();
      }).finally(() => {
        this.submitting = false;
      });
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const matchIds = row.matchId || this.ids;
      this.$modal.confirm('是否确认删除比赛记录编号为"' + matchIds + '"的数据项？').then(function () {
        return delMatch(matchIds);
      }).then(() => {
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => { });
    },
    /** JSON 导入完成后刷新当前筛选列表，保留分页与筛选条件。 */
    handleMatchImported() {
      this.getList();
    },
  }
};
</script>

<style lang="scss" scoped>
/* 比赛时间快捷筛选：标签保持可多选并按交集计算，视觉上明确区分赛程窗口与开赛状态。 */
.match-quick-filter {
  position: relative;
  padding: 16px 18px 14px;
  margin-bottom: 12px;
  overflow: hidden;
  background:
    radial-gradient(circle at 96% -20%, rgba(46, 204, 113, 0.16), transparent 34%),
    linear-gradient(135deg, #fbfffc 0%, #f4fbf7 52%, #fbfefc 100%);
  border: 1px solid #d9eee1;
  border-radius: 16px;
  box-shadow: 0 10px 28px rgba(36, 112, 72, 0.07);

  &::before {
    position: absolute;
    top: -46px;
    right: 18%;
    width: 150px;
    height: 150px;
    pointer-events: none;
    content: "";
    background: rgba(46, 204, 113, 0.055);
    border-radius: 50%;
    filter: blur(2px);
  }
}

.quick-filter-head {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 13px;
}

.quick-filter-title,
.quick-filter-actions {
  display: flex;
  align-items: center;
}

.quick-filter-title {
  min-width: 0;
  gap: 10px;

  .quick-filter-copy {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 3px;
  }

  strong {
    font-size: 14px;
    font-weight: 750;
    color: #234c37;
    letter-spacing: 0.02em;
  }

  small {
    overflow: hidden;
    font-size: 11px;
    line-height: 1.35;
    color: #779082;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.quick-filter-icon {
  display: inline-flex;
  flex: 0 0 36px;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: #fff;
  background: linear-gradient(135deg, #39d981 0%, #20a95d 100%);
  border-radius: 12px;
  box-shadow: 0 6px 14px rgba(32, 169, 93, 0.22);

  i {
    font-size: 18px;
  }
}

.quick-filter-actions {
  flex: 0 0 auto;
  gap: 8px;
}

.quick-filter-count {
  padding: 5px 9px;
  font-size: 11px;
  color: #2a7650;
  background: rgba(46, 204, 113, 0.1);
  border: 1px solid rgba(46, 204, 113, 0.18);
  border-radius: 999px;

  strong {
    font-size: 12px;
    font-weight: 800;
  }
}

.quick-filter-collapse {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 11px;
  color: #608372;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid #dcebe2;
  border-radius: 999px;
  transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease,
    transform 0.2s ease;

  i {
    font-size: 11px;
    transition: transform 0.24s cubic-bezier(0.22, 0.8, 0.32, 1);
  }

  &:hover:not(:disabled) {
    color: #22794e;
    background: #edf9f2;
    border-color: #d3eddf;
    transform: translateY(-1px);
  }

  &:disabled {
    color: #b5c3bb;
    cursor: not-allowed;
    opacity: 0.7;
  }
}

.quick-filter-collapse:hover i {
  transform: translateY(-1px);
}

/* 快捷与高级筛选互斥切换：面板整体淡出上移，新面板自上而下接续出现。 */
.filter-mode-switch-enter-active,
.filter-mode-switch-leave-active {
  will-change: opacity, transform;
  transition: opacity 0.24s ease, transform 0.26s cubic-bezier(0.22, 0.8, 0.32, 1);
}

/* 快捷面板与高级表单自身带有入场动画，切换期间交给过渡类接管，保证进入和退出两个方向一致。 */
.filter-mode-switch-enter-active.match-quick-filter,
.filter-mode-switch-leave-active.match-quick-filter,
.filter-mode-switch-enter-active.dl-filter,
.filter-mode-switch-leave-active.dl-filter {
  animation: none !important;
}

/* 高级面板的入场动效统一交给 filter-mode-switch 过渡，避免过渡类移除后基础 dlRise 再次触发。 */
.match-advanced-filter {
  animation: none !important;
}

.filter-mode-switch-enter {
  opacity: 0;
  transform: translateY(-8px);
}

.filter-mode-switch-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.match-quick-filter.is-collapsed {
  padding-bottom: 12px;

  .quick-filter-footer {
    padding-top: 0;
    margin-top: 10px;
    border-top: 0;
  }
}

.quick-filter-groups {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.quick-filter-group {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

/* 赛果范围作为快捷标签组单独成行，与赛程窗口和开赛状态形成清晰的决策层级。 */
.quick-result-group {
  padding-top: 10px;
  margin-top: 1px;
  border-top: 1px dashed #e1eee7;
}

.quick-filter-group-label {
  flex: 0 0 62px;
  padding-top: 8px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  color: #7f9487;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.quick-filter-tags {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.quick-filter-tag {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 6px 10px;
  overflow: hidden;
  color: #4c6759;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid #dcebe2;
  border-radius: 10px;
  box-shadow: 0 2px 5px rgba(38, 93, 63, 0.035);
  transition: color 0.22s ease, background-color 0.22s ease, border-color 0.22s ease,
    box-shadow 0.28s ease, transform 0.22s cubic-bezier(0.22, 0.61, 0.36, 1);

  &::before {
    position: absolute;
    top: 0;
    left: -72%;
    width: 52%;
    height: 100%;
    content: "";
    pointer-events: none;
    background: linear-gradient(105deg, transparent, rgba(255, 255, 255, 0.7), transparent);
    transform: skewX(-18deg);
    transition: left 0.48s ease;
  }

  >i:first-child {
    font-size: 14px;
    color: #6aa582;
    transition: color 0.22s ease, transform 0.22s ease;
  }

  &:hover,
  &:focus-visible {
    color: #227649;
    background: #fff;
    border-color: #a9ddbf;
    box-shadow: 0 7px 16px rgba(38, 132, 82, 0.13);
    outline: none;
    transform: translateY(-2px);

    &::before {
      left: 125%;
    }

    >i:first-child {
      color: #2bb56a;
      transform: rotate(-6deg) scale(1.08);
    }
  }

  &:active {
    transform: translateY(0) scale(0.98);
    transition-duration: 0.08s;
  }

  &.is-active {
    color: #176a40;
    background: linear-gradient(135deg, #e9fbf1 0%, #dcf8e8 100%);
    border-color: #7dd5a2;
    box-shadow: 0 6px 16px rgba(40, 170, 94, 0.15), inset 0 0 0 1px rgba(255, 255, 255, 0.65);

    >i:first-child {
      color: #24a95f;
    }
  }
}

.quick-filter-tag-label {
  font-size: 12px;
  font-weight: 750;
  line-height: 1;
  white-space: nowrap;
}

.quick-filter-tag em {
  padding-left: 6px;
  font-size: 10px;
  font-style: normal;
  line-height: 1;
  color: #91a69a;
  border-left: 1px solid #e2ede7;
  white-space: nowrap;
}

.quick-filter-tag.is-active em {
  color: #64a37e;
  border-left-color: #bce8cd;
}

.quick-filter-check {
  width: 0;
  overflow: hidden;
  font-size: 12px;
  color: #1c9b57;
  opacity: 0;
  transform: scale(0.5) rotate(-35deg);
  transition: width 0.22s ease, opacity 0.2s ease, transform 0.24s ease;
}

.quick-filter-tag.is-active .quick-filter-check {
  width: 12px;
  opacity: 1;
  transform: scale(1) rotate(0);
}

.quick-filter-range {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 25px;
  padding-top: 10px;
  margin-top: 11px;
  overflow: hidden;
  font-size: 11px;
  color: #7b9183;
  border-top: 1px dashed #dfece5;

  >i {
    flex: 0 0 auto;
    color: #45b878;
  }

  strong {
    overflow: hidden;
    font-size: 11px;
    font-weight: 700;
    color: #347b56;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-conflict {
    color: #a56a32;

    >i {
      color: #e39b4b;
    }
  }
}

.quick-filter-footer {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 9px 16px;
  align-items: center;
  justify-content: space-between;
  padding-top: 11px;
  margin-top: 11px;
  border-top: 1px dashed #dfece5;
}

.quick-filter-footer-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;

  ::v-deep .el-button {
    min-height: 28px;
    padding: 6px 12px;
    border-radius: 8px;
  }

  /* 与 dort 其他列表页共用同一套“使用高级搜索”按钮视觉。 */
  ::v-deep .el-button.dl-more-btn {
    color: #7c8b84;
    background: transparent;
    border: 1px dashed #c9d8cf;

    &:hover,
    &:focus-visible {
      color: var(--current-color, #2ecc71);
      background: rgba(46, 204, 113, 0.08);
      border-color: var(--current-color, #2ecc71);
    }

    i {
      transition: transform 0.3s ease;
    }

    &:hover i,
    &:focus-visible i {
      transform: scale(1.2) rotate(8deg);
    }
  }
}

.quick-filter-footer-hint {
  display: inline-flex;
  min-width: 0;
  gap: 4px;
  align-items: center;
  font-size: 10px;
  line-height: 1.45;
  color: #8a9d92;

  i {
    flex: 0 0 auto;
    color: #56b982;
  }
}

.quick-count-enter-active,
.quick-count-leave-active,
.quick-range-enter-active,
.quick-range-leave-active {
  transition: opacity 0.2s ease, transform 0.22s ease;
}

.quick-count-enter,
.quick-count-leave-to,
.quick-range-enter,
.quick-range-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 900px) {
  .quick-filter-group {
    flex-direction: column;
    gap: 7px;
  }

  .quick-filter-group-label {
    padding-top: 0;
  }
}

@media (max-width: 640px) {
  .match-quick-filter {
    padding: 14px;
    border-radius: 14px;
  }

  .quick-filter-head {
    align-items: flex-start;
  }

  .quick-filter-title small {
    white-space: normal;
  }

  .quick-filter-actions {
    align-items: flex-end;
    flex-direction: column;
    gap: 4px;
  }

  .quick-filter-footer {
    align-items: flex-start;
    flex-direction: column;
  }

  .quick-filter-footer-actions {
    width: 100%;

    ::v-deep .el-button {
      flex: 1 1 auto;
    }
  }

  .quick-filter-tag {
    flex: 1 1 calc(50% - 8px);
    justify-content: center;
  }

  .quick-filter-tag em {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {

  .quick-filter-tag,
  .quick-filter-tag::before,
  .quick-filter-tag>i:first-child,
  .quick-filter-check,
  .quick-filter-collapse {
    transition: none;
  }

  .quick-filter-tag:hover,
  .quick-filter-tag:focus-visible,
  .quick-filter-tag:active {
    transform: none;
  }
}

/* 刷新按钮右侧的赛果提示词复制入口，保持公共工具栏按钮间距。 */
.dl-toolbar-copy {
  display: inline-flex;
  align-items: center;
  margin-left: 0;
  vertical-align: middle;

  .el-button {
    transition: color 0.24s ease, background-color 0.24s ease,
      border-color 0.24s ease, box-shadow 0.24s ease;
  }

  .el-button.is-disabled,
  .el-button.is-disabled:hover,
  .el-button.is-disabled:focus {
    color: #b4c1ba;
    cursor: not-allowed;
    background: #f5f8f6;
    border-color: #e1e8e4;
    box-shadow: none;
  }

  .el-button.is-ready {
    color: #fff;
    background: #2ecc71;
    border-color: #2ecc71;
    box-shadow: 0 4px 12px rgba(46, 204, 113, 0.22);
  }

  .el-button.is-ready:hover,
  .el-button.is-ready:focus {
    color: #fff;
    background: #27b964;
    border-color: #27b964;
    box-shadow: 0 6px 16px rgba(46, 204, 113, 0.3);
  }
}

/* 总览场景球队名称列：主客队双色胶囊，便于快速区分对阵双方 */
.match-team-name {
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
}

.match-team-name.is-clickable {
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

/* 底部主题色短线在悬停时从中心展开，增强可点击反馈，同时不改动顶部边框。 */
.match-team-name.is-clickable::after {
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

.match-team-name.is-clickable:hover,
.match-team-name.is-clickable:focus-visible {
  z-index: 1;
  outline: none;
  /* 双层光晕与轻微增饱和强化反馈，不使用向上位移，避免表格顶部边框被裁切。 */
  box-shadow:
    0 0 0 2px rgba(255, 255, 255, .92),
    0 0 0 4px rgba(39, 173, 96, .14),
    0 7px 18px rgba(39, 173, 96, .18);
  filter: saturate(1.14) brightness(1.03);
}

.match-team-name.is-clickable:hover::after,
.match-team-name.is-clickable:focus-visible::after {
  opacity: .72;
  transform: translateX(-50%) scaleX(1);
}

.match-team-name.is-clickable:active {
  box-shadow: 0 0 0 2px rgba(39, 173, 96, .2), 0 2px 6px rgba(39, 173, 96, .12);
  filter: saturate(1.08) brightness(.98);
  transform: scale(.97);
  transition-duration: .08s;
}

@media (prefers-reduced-motion: reduce) {
  .match-team-name.is-clickable {
    transition: none;
  }

  .match-team-name.is-clickable::after {
    transition: none;
  }

  .match-team-name.is-clickable:hover,
  .match-team-name.is-clickable:focus-visible,
  .match-team-name.is-clickable:active {
    box-shadow: none;
    filter: none;
    transform: none;
  }
}

.match-result-scope-select {
  width: 220px;
}

/* 七类联赛使用同一联赛内的柔和色系；主队偏实、客队偏轻，联赛外球队继续使用上面的原有配色。 */
.match-team-name.home.league-bundesliga {
  color: #2f7d5a;
  background: #e9f8ef;
  border: 1px solid #cfeedd;
}

.match-team-name.away.league-bundesliga {
  color: #5d8f78;
  background: #f5fbf7;
  border: 1px dashed #dbece3;
}

.match-team-name.home.league-premier-league {
  color: #346fa8;
  background: #eaf4ff;
  border: 1px solid #cfe4fa;
}

.match-team-name.away.league-premier-league {
  color: #6389b0;
  background: #f5f9ff;
  border: 1px dashed #dce8f6;
}

.match-team-name.home.league-la-liga {
  color: #a96535;
  background: #fff3e8;
  border: 1px solid #f4d9bf;
}

.match-team-name.away.league-la-liga {
  color: #b98862;
  background: #fff9f4;
  border: 1px dashed #f0e2d5;
}

.match-team-name.home.league-serie-a {
  color: #6e56a5;
  background: #f3efff;
  border: 1px solid #ded3fa;
}

.match-team-name.away.league-serie-a {
  color: #9180b8;
  background: #faf8ff;
  border: 1px dashed #e7e0f5;
}

.match-team-name.home.league-ligue-1 {
  color: #ad5876;
  background: #fff0f5;
  border: 1px solid #f4d3df;
}

.match-team-name.away.league-ligue-1 {
  color: #c5869b;
  background: #fff8fa;
  border: 1px dashed #f1e0e6;
}

.match-team-name.home.league-j1 {
  color: #2c8584;
  background: #e9f9f8;
  border: 1px solid #ccebea;
}

.match-team-name.away.league-j1 {
  color: #689f9e;
  background: #f4fcfc;
  border: 1px dashed #dcefee;
}

.match-team-name.home.league-j2 {
  color: #927534;
  background: #fbf7e8;
  border: 1px solid #ecdfb9;
}

.match-team-name.away.league-j2 {
  color: #ab9665;
  background: #fdfbf4;
  border: 1px dashed #eee5d2;
}

.match-detail-home {
  color: #218e50;
}

.match-detail-away {
  color: #5a8f73;
}

.match-detail-field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 16px 24px;
  padding: 2px 0;
}

.match-detail-field {
  min-width: 0;

  span {
    display: block;
    margin-bottom: 5px;
    font-size: 10px;
    font-weight: 700;
    color: #7c8b84;
    letter-spacing: .05em;
  }

  strong {
    display: block;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.55;
    color: #26362e;
    overflow-wrap: anywhere;
  }
}

.match-detail-field-grid--quad {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.match-detail-schedule ::v-deep .metric-grid,
.match-detail-stats ::v-deep .metric-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 980px) {

  .match-detail-field-grid--quad,
  .match-detail-schedule ::v-deep .metric-grid,
  .match-detail-stats ::v-deep .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {

  .match-detail-field-grid--quad,
  .match-detail-schedule ::v-deep .metric-grid,
  .match-detail-stats ::v-deep .metric-grid {
    grid-template-columns: 1fr;
  }
}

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
