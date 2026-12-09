<template>
  <!-- 比赛编排场景：新增/修改共用整页，按填写顺序铺开（进入场景时从父页面初始表单复制出可编辑副本） -->
  <div class="dortmund-secondary-page match-edit-scene">
    <div class="match-edit-hero">
      <div class="match-edit-hero-left">
        <div class="match-edit-hero-icon"><i class="el-icon-football"></i></div>
        <div class="match-edit-hero-text">
          <div class="match-edit-hero-title-row">
            <h2>{{ editMode === "add" ? "新增比赛" : "修改比赛" }}</h2>
            <span class="match-edit-hero-type">Match · 比赛编排</span>
          </div>
          <p>按基础信息、同步倍率和关联信息点分区维护比赛资料</p>
        </div>
      </div>
      <el-button type="text" class="dortmund-theme-text dortmund-back-button match-edit-hero-back" icon="el-icon-back"
        @click="handleBackToList">返回总览</el-button>
    </div>

    <el-form ref="editForm" :model="editForm" :rules="editRules" label-width="105px" class="match-edit-form"
      v-loading="editLoading">
      <div class="match-edit-card">
        <div class="match-edit-card-header">
          <span class="match-edit-card-chip"><i class="el-icon-document"></i></span>
          <span class="match-edit-card-title">基础信息</span>
          <span class="match-edit-card-tip">先确认赛季、对阵与开赛时间</span>
        </div>
        <el-row :gutter="20">
          <!-- 所属赛季：可选已有，也可当场新增（仅新增比赛时，修改时不支持当场新建） -->
          <el-col :xs="24" :md="12">
            <el-form-item prop="seasonId">
              <template slot="label">
                <dortmund-form-label label="所属赛季" tip="必填；选择已有赛季，或在下方当场新增赛季" />
              </template>
              <div class="match-edit-item">
                <dortmund-season-select ref="editSeasonSelect" v-model="editForm.seasonId"
                  :disabled="newSeasonVisible || editMode !== 'add'" @change="handleEditSeasonChange"
                  @loaded="handleSeasonLoaded" />
                <el-button type="text" class="dortmund-theme-text match-edit-inline-btn"
                  icon="el-icon-circle-plus-outline" v-if="editMode === 'add'" @click="toggleNewSeasonPanel">
                  {{ newSeasonVisible ? "收起当场新增" : "当场新增赛季" }}
                </el-button>
              </div>
            </el-form-item>
          </el-col>
          <!-- 比赛时间：带时分秒，与后台 datetime 列和唯一索引一致 -->
          <el-col :xs="24" :md="12">
            <el-form-item prop="matchTime">
              <template slot="label">
                <dortmund-form-label label="比赛时间" tip="必填；格式yyyy-MM-dd HH:mm:ss，需填写开赛时间" />
              </template>
              <dortmund-kickoff-time-picker v-model="editForm.matchTime" />
            </el-form-item>
          </el-col>

          <!-- 当场新增赛季滑出面板（面板组件v-if重新挂载自带表单重置） -->
          <el-col :span="24" v-if="newSeasonVisible">
            <transition name="slide-panel">
              <match-new-season-panel ref="newSeasonPanel" />
            </transition>
          </el-col>

          <!-- 主队 -->
          <el-col :xs="24" :md="12">
            <el-form-item prop="homeTeamId">
              <template slot="label">
                <dortmund-form-label label="主队名称" tip="必填；选择已有球队或当场新建；主队与客队不能相同" />
              </template>
              <div class="match-edit-item">
                <dortmund-binding-control entity-type="team" select-label="选择主队" create-label="当场新建主队"
                  :display-text="selectedHomeTeam ? selectedHomeTeam.teamName : ''"
                  :disabled="newHomeTeamVisible || editMode !== 'add'" :create-disabled="editMode !== 'add'"
                  @select="openTeamSelector('home')" @create="toggleNewTeamPanel('home')" />
                <el-button type="text" class="dortmund-theme-text match-edit-inline-btn"
                  icon="el-icon-circle-plus-outline" v-if="editMode === 'add'" @click="toggleNewTeamPanel('home')">
                  {{ newHomeTeamVisible ? "收起当场新增" : "当场新增主队" }}
                </el-button>
              </div>
            </el-form-item>
          </el-col>
          <!-- 客队 -->
          <el-col :xs="24" :md="12">
            <el-form-item prop="awayTeamId">
              <template slot="label">
                <dortmund-form-label label="客队名称" tip="必填；选择已有球队或当场新建；主队与客队不能相同" />
              </template>
              <div class="match-edit-item">
                <dortmund-binding-control entity-type="team" select-label="选择客队" create-label="当场新建客队"
                  :display-text="selectedAwayTeam ? selectedAwayTeam.teamName : ''"
                  :disabled="newAwayTeamVisible || editMode !== 'add'" :create-disabled="editMode !== 'add'"
                  @select="openTeamSelector('away')" @create="toggleNewTeamPanel('away')" />
                <el-button type="text" class="dortmund-theme-text match-edit-inline-btn"
                  icon="el-icon-circle-plus-outline" v-if="editMode === 'add'" @click="toggleNewTeamPanel('away')">
                  {{ newAwayTeamVisible ? "收起当场新增" : "当场新增客队" }}
                </el-button>
              </div>
            </el-form-item>
          </el-col>

          <!-- 当场新增主队面板 -->
          <el-col :span="24" v-if="newHomeTeamVisible">
            <transition name="slide-panel">
              <match-new-team-panel ref="newHomeTeamPanel" side="home" @venue-change="handleNewHomeTeamVenueChange" />
            </transition>
          </el-col>

          <!-- 当场新增客队面板 -->
          <el-col :span="24" v-if="newAwayTeamVisible">
            <transition name="slide-panel">
              <match-new-team-panel ref="newAwayTeamPanel" side="away" />
            </transition>
          </el-col>

          <el-col :xs="24" :md="12">
            <el-form-item prop="matchCode">
              <template slot="label">
                <dortmund-form-label label="比赛编码" tip="必填；1-23个字符，全局唯一；可自动生成 MATCH-YYYYMMDD-XXXXXX；创建后不可修改" />
              </template>
              <dortmund-code-input v-model="editForm.matchCode" code-kind="match" :date-value="editForm.matchTime"
                :maxlength="limits.matchCode" placeholder="必填，可自动生成比赛编码" :disabled="editMode !== 'add'" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item prop="matchVenue">
              <template slot="label">
                <dortmund-form-label label="球队主场" tip="选填；最多233个字符，可从已有球队主场中选择或直接输入" />
              </template>
              <dortmund-team-option-selector v-model="editForm.matchVenue" option-type="venue" placeholder="请选择或输入球队主场"
                clearable />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item prop="matchStatus">
              <template slot="label">
                <dortmund-form-label label="比赛状态" tip="必填；0=正常启用，1=关闭；关闭的比赛不能继续维护倍率" />
              </template>
              <el-select v-model="editForm.matchStatus" style="width: 100%" placeholder="请选择比赛状态"
                popper-class="dortmund-theme-popper">
                <el-option v-for="item in matchStatusOptions" :key="item.value" :label="item.label"
                  :value="item.value"></el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item prop="matchResult">
              <template slot="label">
                <dortmund-form-label label="比赛结果" tip="选填；按比赛胜平负登记，取值为0/1/2，含义以字典为准" />
              </template>
              <el-select v-model="editForm.matchResult" style="width: 100%" placeholder="请选择比赛结果（可空）" clearable
                popper-class="dortmund-theme-popper" @change="handleMatchResultChange">
                <el-option v-for="dict in dict.type.fx67ll_match_result" :key="dict.value" :label="dict.label"
                  :value="dict.value"></el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item prop="oddsResult">
              <template slot="label">
                <dortmund-form-label label="倍率赛果" tip="选填；完整展示最多两项实际命中的倍率类型，常规赛果自动同步基础项，让分项由用户手动选择" />
              </template>
              <el-select v-model="editForm.oddsResult" multiple clearable :multiple-limit="2" style="width: 100%"
                placeholder="请选择倍率赛果（最多两项）" popper-class="dortmund-theme-popper" @change="handleOddsResultChange">
                <el-option v-for="dict in dict.type.fx67ll_dortmund_odds_type" :key="dict.value" :label="dict.label"
                  :value="dict.value" :disabled="isOddsOptionDisabled(dict.value)"></el-option>
              </el-select>
              <p class="match-edit-odds-hint">{{ oddsResultHint }}</p>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item prop="matchRemark">
              <template slot="label">
                <dortmund-form-label label="比赛备注" tip="选填；最多1023个字符" />
              </template>
              <el-input v-model="editForm.matchRemark" type="textarea" :rows="3" :maxlength="limits.matchRemark"
                clearable show-word-limit placeholder="请输入比赛备注内容" />
            </el-form-item>
          </el-col>
        </el-row>
      </div>

      <div class="match-edit-card">
        <div class="match-edit-card-header">
          <span class="match-edit-card-chip"><i class="el-icon-odometer"></i></span>
          <span class="match-edit-card-title">同步倍率</span>
          <span class="match-edit-card-tip">{{ editMode === "add" ? "可随比赛同步创建首条有效倍率" : "维护当前有效倍率版本" }}</span>
        </div>
        <el-row :gutter="20">
          <el-col :span="24" v-if="editMode === 'update' && editForm.matchId">
            <dortmund-odds-inline-editor :match-id="editForm.matchId" @refresh="$emit('saved')" />
          </el-col>

          <el-col :span="24" v-if="editMode === 'add'">
            <el-form-item label="同步倍率">
              <div class="match-odds-toggle">
                <el-tag :type="newOddsVisible ? 'success' : 'info'" size="small">
                  {{ newOddsVisible ? "保存时同步创建有效倍率" : "关闭时不提交倍率" }}
                </el-tag>
                <el-button type="text" class="dortmund-theme-text" icon="el-icon-circle-plus-outline"
                  @click="toggleNewOdds">
                  {{ newOddsVisible ? "收起倍率表单" : "同时创建倍率" }}
                </el-button>
              </div>
            </el-form-item>
          </el-col>

          <el-col :span="24" v-if="editMode === 'add' && newOddsVisible">
            <dortmund-odds-form :form="editForm.newOdds" prefix="newOdds." />
          </el-col>
        </el-row>
      </div>

      <div class="match-edit-card">
        <div class="match-edit-card-header">
          <span class="match-edit-card-chip"><i class="el-icon-notebook-2"></i></span>
          <span class="match-edit-card-title">关联信息点</span>
          <span class="match-edit-card-tip">{{ editMode === "add" ? "草稿将随比赛同步创建" : "维护比赛临时信息" }}</span>
        </div>
        <el-row :gutter="20">
          <el-col :span="24" v-if="editMode === 'update' && editForm.matchId">
            <dortmund-info-point-inline-editor anchor-type="match" :match-id="editForm.matchId"
              @refresh="$emit('saved')" />
          </el-col>
          <el-col :span="24" v-if="editMode === 'add'">
            <div class="match-info-panel">
              <div class="match-draft-info-header">
                <span><i class="el-icon-notebook-2"></i>关联信息点（{{ newInfoPoints.length }} 条）</span>
                <el-button type="success" plain size="mini" icon="el-icon-plus" @click="openDraftInfo">新增</el-button>
              </div>
              <el-table :data="newInfoPoints" size="small" empty-text="暂无关联信息点">
                <el-table-column label="标题" prop="pointTitle" min-width="170" show-overflow-tooltip
                  class-name="dortmund-long-text-cell" align="left" />
                <el-table-column label="内容" prop="pointContent" min-width="200" show-overflow-tooltip
                  class-name="dortmund-long-text-cell" align="left" />
                <el-table-column label="来源" prop="sourceName" min-width="130" show-overflow-tooltip
                  class-name="dortmund-long-text-cell" align="left" />
                <el-table-column label="操作" align="center" class-name="dortmund-action-column" width="90" fixed="right">
                  <template slot-scope="scope">
                    <dortmund-action-button label="编辑" icon="el-icon-edit" action="edit"
                      @click="openDraftInfo(scope.row)" />
                    <dortmund-action-button label="删除" icon="el-icon-delete" action="delete"
                      @click="removeDraftInfo(scope.$index)" />
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-col>
        </el-row>
      </div>
    </el-form>

    <div class="match-edit-footer">
      <el-button type="success" class="dortmund-theme-confirm" :loading="submitting" @click="submitEditForm">保
        存</el-button>
      <el-button class="dortmund-theme-cancel dortmund-back-button" @click="handleBackToList">返回总览</el-button>
    </div>
    <dortmund-team-selector-modal :visible.sync="teamSelectorVisible"
      :selected-items="teamSelectorSide === 'home' ? [selectedHomeTeam] : [selectedAwayTeam]"
      @confirm="handleTeamSelectorConfirm" />

    <dortmund-info-point-form-dialog :visible.sync="draftInfoVisible" :value="draftInfoForm"
      :mode="draftInfoIndex >= 0 ? 'update' : 'add'" info-point-type="M" @save="saveDraftInfo" />
  </div>
</template>

<script>
import DortmundTeamSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundTeamSelectorModal/index";
import DortmundBindingControl from "@/views/fx67ll/dortmund/other/component/DortmundBindingControl/index";

import DortmundTeamOptionSelector from "@/views/fx67ll/dortmund/other/component/DortmundTeamOptionSelector/index";
import DortmundKickoffTimePicker from "@/views/fx67ll/dortmund/other/component/DortmundKickoffTimePicker/index";
import DortmundSeasonSelect from "@/views/fx67ll/dortmund/other/component/DortmundSeasonSelect/index";
import MatchNewSeasonPanel from "../MatchNewSeasonPanel/index";
import MatchNewTeamPanel from "../MatchNewTeamPanel/index";
import DortmundInfoPointFormDialog from "@/views/fx67ll/dortmund/other/component/DortmundInfoPointFormDialog/index";
import DortmundInfoPointInlineEditor from "@/views/fx67ll/dortmund/other/component/DortmundInfoPointInlineEditor/index";
import DortmundOddsInlineEditor from "@/views/fx67ll/dortmund/other/component/DortmundOddsInlineEditor/index.vue";
import DortmundOddsForm from "@/views/fx67ll/dortmund/other/component/DortmundOddsForm/index";
import DortmundFormLabel from "@/views/fx67ll/dortmund/other/component/DortmundFormLabel/index";
import DortmundCodeInput from "@/views/fx67ll/dortmund/other/component/DortmundCodeInput/index";
import DortmundActionButton from "@/views/fx67ll/dortmund/other/component/DortmundActionButton/index";
import { getActiveOdds } from "@/api/fx67ll/dortmund/odds";
import {
  HANDICAP_ODDS,
  getAvailableHandicapOdds,
  normalizeMatchResultDraft,
  toggleOddsResultDraft,
} from "@/views/fx67ll/dortmund/other/utils/matchResult";
import { buildEmptyOdds, buildNewOddsDraft, buildOddsRules, trimOddsFields }
  from "@/views/fx67ll/dortmund/other/utils/odds";
import { generateBusinessCode } from "@/views/fx67ll/dortmund/other/utils/codeGenerator";
import { joinDortmundOddsResult, splitDortmundOddsResult } from "@/views/fx67ll/dortmund/other/config/moduleConfig";
import {
  DORTMUND_LIMITS,
  DORTMUND_MATCH_RESULT_OPTIONS,
  DORTMUND_ODDS_RESULT_OPTIONS,
  DORTMUND_STATUS_OPTIONS,
  enumListRule,
  enumRule,
  optionalTextRule,
  requiredTextRule,
  trimText,
  trimTextFields,
} from "@/views/fx67ll/dortmund/other/utils/validation";

export default {
  name: "MatchEditScene",
  dicts: ["sys_notice_status", "fx67ll_match_result", "fx67ll_dortmund_odds_type"],
  components: {
    MatchNewSeasonPanel, MatchNewTeamPanel, DortmundTeamSelectorModal, DortmundBindingControl,
    DortmundFormLabel, DortmundInfoPointFormDialog, DortmundInfoPointInlineEditor, DortmundOddsForm,
    DortmundOddsInlineEditor, DortmundCodeInput, DortmundTeamOptionSelector, DortmundKickoffTimePicker,
    DortmundSeasonSelect, DortmundActionButton
  },
  props: {
    // 编排场景模式（add新增 update修改）
    editMode: {
      type: String,
      default: "add",
    },
    // 进入场景时的初始表单（父页面构建，本场景复制出可编辑副本）
    initialForm: {
      type: Object,
      default: () => ({}),
    },
    // 编排场景表单遮罩层
    editLoading: {
      type: Boolean,
      default: false,
    },
    // 编排场景提交中状态
    submitting: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    limits() {
      return DORTMUND_LIMITS;
    },
    matchStatusOptions() {
      const options = (this.dict && this.dict.type && this.dict.type.sys_notice_status) || [];
      return this.editMode === "add"
        ? options.filter((item) => String(item.value) === "0")
        : options;
    },
    // 新增比赛时优先采用当场填写的让分值；修改比赛时使用已加载的有效倍率版本。
    effectiveHandicapValue() {
      if (this.editMode === "add" && this.newOddsVisible && this.editForm.newOdds) {
        const raw = this.editForm.newOdds.handicapValue;
        if (raw !== null && raw !== undefined && raw !== "") {
          const numeric = Number(raw);
          if (Number.isFinite(numeric)) return numeric;
        }
      }
      return this.activeHandicapValue;
    },
    availableHandicapOdds() {
      return getAvailableHandicapOdds(this.editForm.matchResult, this.effectiveHandicapValue);
    },
    oddsResultHint() {
      const available = this.availableHandicapOdds.join("、") || "暂无可选项";
      if (this.effectiveHandicapValue === null) {
        return `让分赛果需手动选择；暂无有效让分值，当前可手动勾选 ${available}。`;
      }
      const scope = this.editForm.matchResult ? "当前比赛结果下可选" : "当前可手动选择";
      return `让分赛果需手动选择；按让分值 ${this.formatHandicap(this.effectiveHandicapValue)}，${scope} ${available}。`;
    },
  },
  data() {
    // 归属字段的校验：已选已有记录或已展开当场新增面板均视为已填写
    const checkSeasonFilled = (rule, value, callback) => {
      if ((value != null && value !== "") || this.newSeasonVisible) {
        callback();
      } else {
        callback(new Error("所属赛季不能为空"));
      }
    };
    const checkHomeTeamFilled = (rule, value, callback) => {
      if ((value != null && value !== "") || this.newHomeTeamVisible) {
        callback();
      } else {
        callback(new Error("主队名称不能为空"));
      }
    };
    const checkAwayTeamFilled = (rule, value, callback) => {
      if ((value != null && value !== "") || this.newAwayTeamVisible) {
        callback();
      } else {
        callback(new Error("客队名称不能为空"));
      }
    };
    return {
      // 编排场景表单参数（创建与修改共用，从父页面初始表单复制）
      editForm: this.buildEditForm(),
      // 编排场景表单校验
      editRules: {
        seasonId: [
          { required: true, validator: checkSeasonFilled, trigger: "change" }
        ],
        homeTeamId: [
          { required: true, validator: checkHomeTeamFilled, trigger: "change" }
        ],
        awayTeamId: [
          { required: true, validator: checkAwayTeamFilled, trigger: "change" }
        ],
        matchTime: [
          { required: true, message: "比赛时间不能为空", trigger: "change" }
        ],
        matchStatus: [enumRule("比赛状态", DORTMUND_STATUS_OPTIONS, true)],
        matchCode: [requiredTextRule("比赛编码", DORTMUND_LIMITS.matchCode)],
        matchVenue: [optionalTextRule("球队主场", DORTMUND_LIMITS.matchVenue)],
        matchResult: [enumRule("比赛结果", DORTMUND_MATCH_RESULT_OPTIONS, false)],
        oddsResult: [enumListRule("倍率赛果", DORTMUND_ODDS_RESULT_OPTIONS)],
        matchRemark: [optionalTextRule("比赛备注", DORTMUND_LIMITS.matchRemark)],
        ...buildOddsRules("newOdds."),
      },
      // 当场新增赛季面板开关
      newSeasonVisible: false,
      // 当场新增主队面板开关
      newHomeTeamVisible: false,
      // 当场新增客队面板开关
      newAwayTeamVisible: false,
      // 当场新增首条有效倍率面板开关
      newOddsVisible: false,
      // 修改比赛时加载的当前有效让分值；为空表示暂无有效倍率版本。
      activeHandicapValue: null,
      // 记录上一次倍率赛果选择，用于识别用户本次新增或取消的选项。
      lastOddsResult: [],
      selectedHomeTeam: this.buildSelectedTeam(this.initialForm, "home"),
      selectedAwayTeam: this.buildSelectedTeam(this.initialForm, "away"),
      teamSelectorVisible: false,
      teamSelectorSide: "home",
      // 随比赛一起创建的关联信息点
      newInfoPoints: [],
      draftInfoVisible: false,
      draftInfoIndex: -1,
      draftInfoForm: this.buildEmptyInfoPoint(),
    };
  },
  created() {
    this.lastOddsResult = [...this.editForm.oddsResult];
    this.loadActiveHandicap();
  },
  watch: {
    // 当场新增倍率时，让分值变化会实时收敛让分赛果的可选项。
    "editForm.newOdds.handicapValue"() {
      if (this.editMode === "add" && this.newOddsVisible) {
        this.normalizeOddsSelection();
      }
    },
  },
  methods: {
    // 从父页面传入的初始表单复制出本场景可编辑副本（避免直接改动父页面数据）
    buildEditForm() {
      const initial = this.initialForm || {};
      return {
        matchId: initial.matchId || null,
        matchCode: initial.matchCode || (this.editMode === "add" ? generateBusinessCode("match", initial.matchTime) : null),
        seasonId: initial.seasonId || null,
        homeTeamId: initial.homeTeamId || null,
        awayTeamId: initial.awayTeamId || null,
        matchTime: initial.matchTime || null,
        matchVenue: initial.matchVenue || null,
        matchStatus: initial.matchStatus || (this.editMode === "add" ? "0" : null),
        matchResult: initial.matchResult || null,
        oddsResult: splitDortmundOddsResult(initial.oddsResult),
        matchRemark: initial.matchRemark || null,
        newOdds: buildEmptyOdds(),
      };
    },
    // 修改比赛时读取当前有效倍率版本的让分值；无有效版本时保持手动选择能力。
    loadActiveHandicap() {
      const matchId = Number(this.editForm.matchId);
      if (this.editMode !== "update" || !Number.isInteger(matchId) || matchId <= 0) return;
      getActiveOdds(matchId).then((response) => {
        const odds = response && response.data;
        const handicap = odds ? Number(odds.handicapValue) : NaN;
        this.activeHandicapValue = Number.isFinite(handicap) ? handicap : null;
        this.normalizeOddsSelection();
      }).catch(() => {
        // 尚未创建有效倍率属于正常业务状态，不阻塞比赛资料编辑。
        this.activeHandicapValue = null;
      });
    },
    formatHandicap(value) {
      if (value === null || value === undefined || value === "") return "未设置";
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) return String(value);
      return `${numeric > 0 ? "+" : ""}${numeric}`;
    },
    isOddsOptionDisabled(token) {
      const value = String(token || "");
      return HANDICAP_ODDS.includes(value) && !this.availableHandicapOdds.includes(value);
    },
    // 统一收敛为“基础项最多一个 + 让分项最多一个”，避免两个同族结果同时落库。
    normalizeOddsSelection() {
      const normalized = normalizeMatchResultDraft(
        this.editForm.matchResult,
        this.editForm.oddsResult,
        this.effectiveHandicapValue,
      );
      this.editForm.matchResult = normalized.matchResult;
      this.editForm.oddsResult = normalized.oddsResultList;
      this.lastOddsResult = [...normalized.oddsResultList];
    },
    // 选择常规赛果时自动带出对应基础项，并保留当前让分值下仍然兼容的手动让分项。
    handleMatchResultChange(value) {
      const result = value === null || value === undefined ? "" : String(value);
      const remaining = (this.editForm.oddsResult || [])
        .filter((token) => !result || !["HW", "DR", "AW"].includes(String(token)));
      const normalized = normalizeMatchResultDraft(result, remaining, this.effectiveHandicapValue);
      this.editForm.matchResult = normalized.matchResult;
      this.editForm.oddsResult = normalized.oddsResultList;
      this.lastOddsResult = [...normalized.oddsResultList];
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate("oddsResult");
      });
    },
    // 倍率赛果由用户手动增删：通过前后差异识别本次操作，再复用统一冲突收敛规则。
    handleOddsResultChange(values) {
      const current = (Array.isArray(values) ? values : []).map((token) => String(token || ""));
      const previous = Array.isArray(this.lastOddsResult) ? this.lastOddsResult : [];
      const added = current.find((token) => !previous.includes(token));
      const removed = previous.find((token) => !current.includes(token));
      let normalized;
      if (added) {
        normalized = toggleOddsResultDraft(
          this.editForm.matchResult,
          previous,
          added,
          this.effectiveHandicapValue,
        );
      } else if (removed) {
        normalized = toggleOddsResultDraft(
          this.editForm.matchResult,
          previous,
          removed,
          this.effectiveHandicapValue,
        );
      } else {
        normalized = normalizeMatchResultDraft(
          this.editForm.matchResult,
          current,
          this.effectiveHandicapValue,
        );
      }
      this.editForm.matchResult = normalized.matchResult;
      this.editForm.oddsResult = normalized.oddsResultList;
      this.lastOddsResult = [...normalized.oddsResultList];
    },
    buildEmptyInfoPoint() {
      return {
        pointTitle: null,
        pointContent: null,
        sourceName: null,
        sourceUrl: null,
        collectTime: null,
      };
    },
    openDraftInfo(row) {
      if (row && row.pointTitle !== undefined) {
        this.draftInfoIndex = this.newInfoPoints.indexOf(row);
        this.draftInfoForm = { ...row };
      } else {
        this.draftInfoIndex = -1;
        this.draftInfoForm = this.buildEmptyInfoPoint();
      }
      this.draftInfoVisible = true;
    },
    saveDraftInfo(form) {
      const data = { ...form, infoPointType: "M" };
      if (this.draftInfoIndex >= 0) {
        this.newInfoPoints.splice(this.draftInfoIndex, 1, data);
      } else {
        this.newInfoPoints.push(data);
      }
      this.draftInfoVisible = false;
    },
    removeDraftInfo(index) {
      this.newInfoPoints.splice(index, 1);
    },
    // 展开/收起同步倍率表单；收起时清空草稿，保证关闭后请求不带 newOdds
    toggleNewOdds() {
      this.newOddsVisible = !this.newOddsVisible;
      // 展开时复用统一新增草稿：当前来源时间、自动编码和 0 让分值，减少重复录入。
      if (this.newOddsVisible) {
        this.editForm.newOdds = buildNewOddsDraft();
      }
      if (!this.newOddsVisible) {
        this.editForm.newOdds = buildEmptyOdds();
      }
      this.$nextTick(() => {
        this.$refs.editForm && this.$refs.editForm.clearValidate();
      });
    },
    // 展开/收起当场新增赛季面板（展开时清空已选赛季，收起时还原可选；面板v-if重新挂载自带表单重置）
    toggleNewSeasonPanel() {
      this.newSeasonVisible = !this.newSeasonVisible;
      if (this.newSeasonVisible) {
        this.editForm.seasonId = null;
      }
      this.$nextTick(() => {
        this.$refs["editForm"] && this.$refs["editForm"].clearValidate("seasonId");
      });
    },
    // 展开/收起当场新增主队/客队面板（面板v-if重新挂载自带表单重置）
    toggleNewTeamPanel(side) {
      if (side === "home") {
        this.newHomeTeamVisible = !this.newHomeTeamVisible;
        if (this.newHomeTeamVisible) {
          this.editForm.homeTeamId = null;
        }
        this.$nextTick(() => {
          this.$refs["editForm"] && this.$refs["editForm"].clearValidate("homeTeamId");
        });
      } else {
        this.newAwayTeamVisible = !this.newAwayTeamVisible;
        if (this.newAwayTeamVisible) {
          this.editForm.awayTeamId = null;
        }
        this.$nextTick(() => {
          this.$refs["editForm"] && this.$refs["editForm"].clearValidate("awayTeamId");
        });
      }
    },
    // 已选已有赛季时收起当场新增面板
    handleEditSeasonChange(val) {
      if (val != null && val !== "") {
        this.newSeasonVisible = false;
      }
    },
    // 新增比赛默认选中赛季下拉首项；修改比赛及已手动选择时不覆盖现有值。
    handleSeasonLoaded(options) {
      if (this.editMode !== "add" || this.newSeasonVisible) return;
      if (this.editForm.seasonId != null && this.editForm.seasonId !== "") return;
      const first = Array.isArray(options)
        ? options.find((item) => item && item.seasonId != null && item.seasonId !== "")
        : null;
      if (!first) return;
      this.editForm.seasonId = first.seasonId;
      this.$nextTick(() => {
        this.$refs["editForm"] && this.$refs["editForm"].clearValidate("seasonId");
      });
    },
    buildSelectedTeam(initial, side) {
      const source = initial || {};
      if (side === "home" && source.homeTeamId != null) {
        return { teamId: source.homeTeamId, teamName: source.homeTeamName };
      }
      if (side === "away" && source.awayTeamId != null) {
        return { teamId: source.awayTeamId, teamName: source.awayTeamName };
      }
      return null;
    },
    openTeamSelector(side) {
      this.teamSelectorSide = side;
      this.teamSelectorVisible = true;
    },
    handleTeamSelectorConfirm(team) {
      if (this.teamSelectorSide === "home") {
        this.selectedHomeTeam = team || null;
        this.editForm.homeTeamId = team ? team.teamId : null;
        if (team) {
          this.newHomeTeamVisible = false;
          this.editForm.matchVenue = team.teamVenue || null;
        }
      } else {
        this.selectedAwayTeam = team || null;
        this.editForm.awayTeamId = team ? team.teamId : null;
        if (team) {
          this.newAwayTeamVisible = false;
        }
      }
    },
    // 当场新建主队的主场变化时联动比赛主场；用户后续仍可在比赛表单中手动调整。
    handleNewHomeTeamVenueChange(value) {
      if (this.editMode !== "add" || !this.newHomeTeamVisible) return;
      this.editForm.matchVenue = value || null;
    },
    // 返回总览（交由父页面切回列表场景并刷新）
    handleBackToList() {
      this.$emit("back");
    },
    // 保存失败后由父页面回调：重新拉取下拉选项，便于直接重试
    refreshSelectOptions() {
      this.$refs["editSeasonSelect"] && this.$refs["editSeasonSelect"].refresh();
    },
    // 构建提交体：新增带可选 newSeason/newHomeTeam/newAwayTeam，修改不带当场新建字段
    buildSubmitData() {
      const isAdd = this.editMode === "add";
      const data = {
        matchCode: trimText(this.editForm.matchCode),
        matchTime: this.editForm.matchTime,
        matchVenue: trimText(this.editForm.matchVenue),
        matchStatus: this.editForm.matchStatus,
        matchResult: trimText(this.editForm.matchResult),
        oddsResult: joinDortmundOddsResult(this.editForm.oddsResult),
        matchRemark: trimText(this.editForm.matchRemark),
      };
      if (isAdd) {
        // 当场新增面板展开时提交新建体，否则提交已选记录ID
        if (this.newSeasonVisible) {
          data.newSeason = this.$refs["newSeasonPanel"].getSubmitData();
        } else {
          data.seasonId = this.editForm.seasonId;
        }
        if (this.newHomeTeamVisible) {
          data.newHomeTeam = this.$refs["newHomeTeamPanel"].getSubmitData();
        } else {
          data.homeTeamId = this.editForm.homeTeamId;
        }
        if (this.newAwayTeamVisible) {
          data.newAwayTeam = this.$refs["newAwayTeamPanel"].getSubmitData();
        } else {
          data.awayTeamId = this.editForm.awayTeamId;
        }
        if (this.newOddsVisible) {
          data.newOdds = trimOddsFields(this.editForm.newOdds);
        }
        data.newInfoPoints = this.newInfoPoints.map((item) => ({
          ...trimTextFields(item, [
            "pointTitle", "pointContent", "sourceName", "sourceUrl", "collectTime", "sourcePublishTime",
            "effectiveStartTime", "effectiveEndTime", "pointRemark",
          ]),
          allowPublic: "0",
        }));
      } else {
        data.matchId = this.editForm.matchId;
        data.seasonId = this.editForm.seasonId;
        data.homeTeamId = this.editForm.homeTeamId;
        data.awayTeamId = this.editForm.awayTeamId;
      }
      return data;
    },
    // 逐个校验编排表单与已展开的当场新增面板，全部通过后构建提交体交由父页面提交
    submitEditForm() {
      this.$refs["editForm"].validate(valid => {
        if (!valid) {
          return;
        }
        // 面板组件自带Promise化的validate，未展开的面板直接视为通过
        const validatePanel = (refName) => {
          const panel = this.$refs[refName];
          if (!panel) {
            return Promise.resolve(true);
          }
          return panel.validate();
        };
        Promise.all([
          validatePanel("newSeasonPanel"),
          validatePanel("newHomeTeamPanel"),
          validatePanel("newAwayTeamPanel"),
        ]).then(results => {
          if (results.some(item => !item)) {
            return;
          }
          // 主客队不能相同（当场新建的主客队由后台在创建后校验）
          if (this.editForm.homeTeamId != null && this.editForm.awayTeamId != null
            && this.editForm.homeTeamId === this.editForm.awayTeamId) {
            this.$modal.msgError("比赛主队和客队不能相同！");
            return;
          }
          this.$emit("save", this.buildSubmitData());
        });
      });
    },
  },
};
</script>

<style lang="scss" scoped>
.match-edit-scene {
  --match-accent: #2ecc71;
  --match-accent-dark: #27ad60;
  --match-accent-soft: #e7f8ee;
}

.match-edit-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px;
  margin-bottom: 18px;
  background: linear-gradient(135deg, #fff 0%, #f2fbf6 100%);
  border: 1px solid #e2eee7;
  border-radius: 16px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  animation: matchEditFadeUp 0.3s ease both;
}

.match-edit-hero-left,
.match-edit-hero-title-row {
  display: flex;
  align-items: center;
  min-width: 0;
}

.match-edit-hero-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  margin-right: 14px;
  font-size: 20px;
  color: #fff;
  background: linear-gradient(135deg, #2ecc71 0%, #27ad60 100%);
  border-radius: 13px;
  box-shadow: 0 6px 16px rgba(46, 204, 113, 0.3);
  transition: transform 0.25s ease;

  &:hover {
    transform: rotate(-6deg) scale(1.05);
  }
}

.match-edit-hero-text h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #2b3a36;
}

.match-edit-hero-text p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #7c8b84;
}

.match-edit-hero-type {
  flex-shrink: 0;
  padding: 2px 10px;
  margin-left: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--match-accent-dark);
  background: var(--match-accent-soft);
  border-radius: 999px;
}

.match-edit-hero-back {
  flex-shrink: 0;
}

.match-edit-form {
  padding: 0;
  background: none;
}

.match-edit-card {
  padding: 16px 20px 8px;
  margin-bottom: 16px;
  background: #fff;
  border: 1px solid #e2eee7;
  border-radius: 14px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  animation: matchEditFadeUp 0.3s ease both;

  &:nth-of-type(2) {
    animation-delay: 0.05s;
  }

  &:nth-of-type(3) {
    animation-delay: 0.1s;
  }
}

.match-edit-card-header {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.match-edit-card-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: 10px;
  font-size: 14px;
  color: var(--match-accent-dark);
  background: var(--match-accent-soft);
  border-radius: 8px;
}

.match-edit-card-title {
  font-size: 14px;
  font-weight: 700;
  color: #2b3a36;
}

.match-edit-card-tip {
  padding: 1px 8px;
  margin-left: 10px;
  font-size: 12px;
  color: #909399;
  background: #f0f4f2;
  border-radius: 999px;
}

/* 选择器与当场新增入口同行排布 */
.match-edit-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.match-edit-item .el-select,
.match-edit-item .el-input {
  flex: 1;
  min-width: 0;
}

.match-edit-inline-btn {
  flex-shrink: 0;
  padding: 0 4px;
}

.match-odds-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
}

/* 让分赛果提示：与快捷录入抽屉保持同一口径，说明自动同步与手动选择边界。 */
.match-edit-odds-hint {
  width: 100%;
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: #7c8b84;
}

.match-odds-panel {
  padding: 14px;
  margin: 4px 0 14px;
  background: linear-gradient(135deg, #f8fafc 0%, #f2fbf6 100%);
  border: 1px solid #dcebe3;
  border-left: 4px solid #2ecc71;
  border-radius: 12px;
  animation: oddsPanelRise 0.32s ease both;
}

.match-odds-panel-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 700;
  color: #2b3a36;

  i {
    color: #2ecc71;
  }
}

.match-odds-type {
  height: 32px;
  padding-top: 5px;
  font-size: 12px;
}

.match-info-panel {
  padding: 14px;
  margin-bottom: 10px;
  background: linear-gradient(135deg, #f8fafc 0%, #f2fbf6 100%);
  border: 1px solid #dcebe3;
  border-radius: 12px;
}

.match-draft-info-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  color: #2b3a36;
  font-size: 14px;
  font-weight: 700;

  i {
    margin-right: 5px;
    color: #27ad60;
  }
}

@keyframes oddsPanelRise {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 面板滑出过渡动画 */
.slide-panel-enter-active,
.slide-panel-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.slide-panel-enter,
.slide-panel-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* 编排场景底部按钮 */
.match-edit-footer {
  margin-top: 4px;
  padding: 14px 20px;
  text-align: center;
  background: #fff;
  border: 1px solid #e2eee7;
  border-radius: 14px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.09);
  animation: matchEditFadeUp 0.3s ease 0.15s both;
}

@keyframes matchEditFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 767px) {
  .match-edit-hero {
    align-items: flex-start;
  }

  .match-edit-hero-type,
  .match-edit-card-tip {
    display: none;
  }

  .match-edit-card {
    padding: 14px 12px 6px;
  }

  .match-edit-item {
    align-items: stretch;
    flex-direction: column;
  }

  .match-edit-inline-btn {
    align-self: flex-start;
  }
}
</style>

<style lang="scss">
@media (max-width: 800px) {
  .match-draft-info-dialog {
    width: calc(100% - 24px) !important;
    margin-top: 5vh !important;

    .el-dialog__body {
      padding: 18px 14px 8px;
    }
  }
}
</style>
