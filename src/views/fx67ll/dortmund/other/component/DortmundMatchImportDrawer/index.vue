<template>
  <div class="dortmund-match-import-entry">
    <dortmund-json-import-shell ref="importShell" :visible.sync="drawerVisible" :title="modeMeta.title"
      :subtitle="modeMeta.subtitle" :icon="modeMeta.icon" :entity-label="modeMeta.entityLabel"
      :intro-title="modeMeta.introTitle" :intro-description="modeMeta.introDescription"
      :source-hint="modeMeta.sourceHint" :placeholder="modeMeta.placeholder" :idle-tip="modeMeta.idleTip"
      :parsed-tip="modeMeta.parsedTip" :raw-json.sync="rawJson" :source-type.sync="sourceType" :file-name="fileName"
      :parsed="parsed" :parsing="parsing" :importing="importing" :parse-message="parseMessage"
      :total-count="parsedRows.length" :valid-count="validCount" :invalid-count="invalidCount"
      :selected-count="selectedCount" has-backend-validation :backend-validating="backendValidating"
      :backend-validated="backendValidated" @raw-input="markDirty" @source-type-change="handleSourceTypeChange"
      @file-change="handleFileChange" @clear="clearSource" @parse="parseJson" @backend-validate="validateOnBackend"
      @select-all="selectAllValid" @clear-selection="clearSelection" @import="submitImport" @closed="resetDrawer">
      <template slot="custom-actions">
        <div class="match-import-action-gate">
          <!-- 唯一类型入口：选定后三个动作统一跟随当前类型，不再为每个按钮单独维护类型。 -->
          <dortmund-prompt-type-menu title="选择导入类型" subtitle="先确定本次操作范围，再使用模板、提示词和字段说明"
            tip="切换类型会同步模板、字段说明、预览列与提交接口；已输入的内容需要按新类型重新导入。"
            :button-label="selectedImportType ? activeImportTypeLabel : '选择导入类型'" button-icon="el-icon-s-operation"
            button-type="danger" :options="promptTypeOptions" :disabled="importing" @select="handleImportTypeSelect" />
          <transition name="match-import-actions">
            <div v-if="selectedImportType" class="match-import-action-group">
              <el-button size="mini" class="json-import-tool-btn is-template" type="primary" plain
                icon="el-icon-download" :disabled="importing" @click="downloadTemplate">下载 JSON 模板</el-button>
              <el-button size="mini" class="json-import-tool-btn is-prompt" type="success" plain icon="el-icon-view"
                :disabled="importing" @click="handleShowPrompt">查看 AI 采集提示词</el-button>
              <el-button size="mini" class="json-import-tool-btn is-format" type="warning" plain icon="el-icon-tickets"
                :disabled="importing" @click="formatVisible = true">字段格式说明</el-button>
            </div>
          </transition>
        </div>
      </template>
      <template slot="preview">
        <div v-if="backendValidated" class="match-import-backend-result"
          :class="{ 'is-warning': backendInvalidRows.length, 'is-success': !backendInvalidRows.length }">
          <span class="match-import-backend-mark">
            <i :class="backendInvalidRows.length ? 'el-icon-warning-outline' : 'el-icon-circle-check'"></i>
          </span>
          <div class="match-import-backend-copy">
            <strong>{{ backendValidationTitle }}</strong>
            <p>{{ backendValidationSummary }}</p>
            <ul v-if="backendInvalidRows.length" class="match-import-invalid-list">
              <li v-for="invalidRow in backendInvalidRows" :key="invalidRow.rowKey">
                <b>第 {{ invalidRow.sequence }} 行</b>
                <span>{{ invalidRow.errors.join("；") }}</span>
              </li>
            </ul>
            <div v-if="backendInvalidRows.length" class="match-import-backend-actions">
              <el-button size="mini" plain icon="el-icon-edit" @click="fixInvalidRows">修正无效行并重试</el-button>
              <el-button v-if="validCount" size="mini" type="success" icon="el-icon-bottom"
                @click="skipInvalidAndImport">跳过无效行并导入 {{ validCount }} 条</el-button>
            </div>
          </div>
        </div>
        <el-table v-if="isResultMode" ref="previewTable" :data="parsedRows" size="mini" border max-height="430"
          row-key="rowKey" class="json-import-table json-import-match-table" :row-class-name="rowClassName"
          @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="46" align="center" :selectable="isRowSelectable" />
          <el-table-column label="#" prop="sequence" width="48" align="center" />
          <el-table-column label="比赛编码" prop="matchCode" min-width="200" show-overflow-tooltip align="center" />
          <el-table-column label="比赛结果" prop="matchResult" width="96" align="center">
            <template slot-scope="scope">{{ formatMatchResult(scope.row.matchResult) }}</template>
          </el-table-column>
          <el-table-column label="倍率结果" prop="multiplierResult" min-width="140" show-overflow-tooltip align="center">
            <template slot-scope="scope">{{ scope.row.multiplierResult || "未登记" }}</template>
          </el-table-column>
          <el-table-column label="倍率记录" width="96" align="center">
            <template slot-scope="scope">{{ scope.row.multipliers.length }} 条</template>
          </el-table-column>
          <el-table-column label="校验状态" width="100" align="center">
            <template slot-scope="scope">
              <el-tag v-if="scope.row.valid" size="mini" type="success" effect="plain">可导入</el-tag>
              <el-tooltip v-else :content="scope.row.errors.join('；')" placement="top">
                <el-tag size="mini" type="danger" effect="plain">需修正</el-tag>
              </el-tooltip>
            </template>
          </el-table-column>
        </el-table>
        <el-table v-else ref="previewTable" :data="parsedRows" size="mini" border max-height="430" row-key="rowKey"
          class="json-import-table json-import-match-table" :row-class-name="rowClassName"
          @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="40" align="center" :selectable="isRowSelectable" />
          <el-table-column label="#" prop="sequence" width="40" align="center" />
          <el-table-column label="赛季(后端自动解析)" prop="seasonName" min-width="150" show-overflow-tooltip align="center">
            <template slot-scope="scope">{{ scope.row.seasonName || "校验后自动采用" }}</template>
          </el-table-column>
          <el-table-column label="对阵与球队匹配" min-width="330" class-name="dortmund-long-text-cell" align="left">
            <template slot-scope="scope">
              <div class="match-import-team-cell" :class="teamMatchClass(scope.row, 'home')">
                <span class="match-import-team-side">主</span>
                <div class="match-import-team-copy">
                  <div class="match-import-team-line">
                    <b>{{ teamDisplayName(scope.row, 'home') }}</b>
                    <el-tag v-if="teamStatusLabel(scope.row, 'home')" size="mini" effect="plain"
                      :type="teamStatusType(scope.row, 'home')">{{ teamStatusLabel(scope.row, 'home') }}</el-tag>
                  </div>
                  <p v-if="teamMatchHint(scope.row, 'home')">{{ teamMatchHint(scope.row, 'home') }}</p>
                </div>
                <div v-if="canAdoptTeam(scope.row, 'home') || canSelectTeam(scope.row, 'home')"
                  class="match-import-team-actions">
                  <el-button v-if="canAdoptTeam(scope.row, 'home')" size="mini" type="warning" plain
                    class="match-import-team-action" @click.stop="openFuzzyConfirm(scope.row, 'home')">采用</el-button>
                  <el-button v-if="canSelectTeam(scope.row, 'home')" size="mini" type="primary" plain
                    icon="el-icon-search" class="match-import-team-action"
                    @click.stop="openTeamSelector(scope.row, 'home')">选择</el-button>
                </div>
              </div>
              <div class="match-import-team-cell" :class="teamMatchClass(scope.row, 'away')">
                <span class="match-import-team-side is-away">客</span>
                <div class="match-import-team-copy">
                  <div class="match-import-team-line">
                    <b>{{ teamDisplayName(scope.row, 'away') }}</b>
                    <el-tag v-if="teamStatusLabel(scope.row, 'away')" size="mini" effect="plain"
                      :type="teamStatusType(scope.row, 'away')">{{ teamStatusLabel(scope.row, 'away') }}</el-tag>
                  </div>
                  <p v-if="teamMatchHint(scope.row, 'away')">{{ teamMatchHint(scope.row, 'away') }}</p>
                </div>
                <div v-if="canAdoptTeam(scope.row, 'away') || canSelectTeam(scope.row, 'away')"
                  class="match-import-team-actions">
                  <el-button v-if="canAdoptTeam(scope.row, 'away')" size="mini" type="warning" plain
                    class="match-import-team-action" @click.stop="openFuzzyConfirm(scope.row, 'away')">采用</el-button>
                  <el-button v-if="canSelectTeam(scope.row, 'away')" size="mini" type="primary" plain
                    icon="el-icon-search" class="match-import-team-action"
                    @click.stop="openTeamSelector(scope.row, 'away')">选择</el-button>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="开球时间" prop="matchTime" width="150" align="center" />
          <el-table-column label="倍率结果" prop="multiplierResult" min-width="120" show-overflow-tooltip align="center">
            <template slot-scope="scope">{{ scope.row.multiplierResult || "未登记" }}</template>
          </el-table-column>
          <el-table-column label="倍率记录" width="80" align="center">
            <template slot-scope="scope">{{ scope.row.multipliers.length }} 条</template>
          </el-table-column>
          <el-table-column label="校验状态" width="100" align="center">
            <template slot-scope="scope">
              <el-tag v-if="scope.row.valid" size="mini" type="success" effect="plain">可导入</el-tag>
              <el-tooltip v-else :content="scope.row.errors.join('；')" placement="top">
                <el-tag size="mini" type="danger" effect="plain">需修正</el-tag>
              </el-tooltip>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </dortmund-json-import-shell>

    <dortmund-import-auxiliary-drawer :visible.sync="promptVisible" :title="promptActionMeta.promptTitle"
      :subtitle="promptIsResultMode ? '已按所选比赛自动注入平台编码' : '面向未来一周的赛事采集范围'" icon="el-icon-s-promotion" size="900px"
      footer-tip="提示词只负责整理标准 JSON；导入前仍需完成解析、勾选和服务端整批校验。">
      <div class="json-import-dialog-intro">
        <span class="json-import-dialog-intro-mark"><i class="el-icon-s-promotion"></i></span>
        <p>{{ promptActionMeta.promptIntro }}</p>
      </div>
      <div class="match-prompt-scope">
        <span class="match-prompt-scope-label"><i class="el-icon-aim"></i>采集范围</span>
        <p>{{ promptScopeSummary }}</p>
      </div>
      <pre class="json-import-code">{{ aiPrompt }}</pre>
      <template slot="footer-actions">
        <el-button size="small" type="success" icon="el-icon-copy-document" :disabled="!aiPrompt"
          @click="copyText(aiPrompt, 'AI 采集提示词已复制')">复制提示词</el-button>
      </template>
    </dortmund-import-auxiliary-drawer>

    <dortmund-import-auxiliary-drawer :visible.sync="formatVisible" :title="formatActionMeta.formatTitle"
      subtitle="标准字段、必填状态与填写约束" icon="el-icon-tickets" size="980px">
      <div class="json-import-dialog-intro">
        <span class="json-import-dialog-intro-mark"><i class="el-icon-document"></i></span>
        <p>{{ formatActionMeta.formatIntro }}</p>
      </div>
      <el-table :data="formatFieldDescriptions" size="mini" border max-height="420" class="json-import-field-table">
        <el-table-column prop="key" label="字段" width="160" align="center" />
        <el-table-column prop="label" label="业务名称" width="130" align="center" />
        <el-table-column label="必填" width="70" align="center">
          <template slot-scope="scope">
            <el-tag size="mini" :type="scope.row.required ? 'danger' : 'info'" effect="plain">
              {{ scope.row.required ? "是" : "否" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="说明" min-width="300" class-name="dortmund-long-text-cell"
          align="left" />
      </el-table>
    </dortmund-import-auxiliary-drawer>

    <dortmund-match-selector-modal :visible.sync="matchSelectorVisible" multiple allow-all-match-statuses
      :selected-items="selectedPromptMatches" @confirm="handlePromptMatchConfirm" />

    <dortmund-team-selector-modal :visible.sync="teamSelectorVisible" :selected-items="manualTeamSelectedItems"
      @confirm="handleManualTeamConfirm" />

    <!-- 相似球队只作推荐，必须经过该独立确认步骤才会改写预览和最终提交编码。 -->
    <el-dialog title="确认采用相似球队" :visible.sync="fuzzyConfirmVisible" width="min(560px, 92vw)"
      :style="`top: ${getDialogVerticalOffset(450)}`" append-to-body custom-class="dortmund-match-fuzzy-confirm"
      :close-on-click-modal="false">
      <div v-if="fuzzyConfirmContext.candidate" class="match-import-fuzzy-confirm">
        <div class="match-import-fuzzy-lead">
          <span class="match-import-fuzzy-mark"><i class="el-icon-magic-stick"></i></span>
          <div>
            <strong>请核对{{ fuzzyConfirmContext.sideLabel }}的相似候选</strong>
            <p>候选来自名称归一化和编辑距离计算，不代表系统已确认该球队。采用后会写入候选球队编码，并立即重新执行后端精确校验。</p>
          </div>
        </div>
        <div class="match-import-fuzzy-compare">
          <div class="match-import-fuzzy-side is-original">
            <span>JSON 原名称</span>
            <b>{{ fuzzyConfirmOriginalName }}</b>
          </div>
          <i class="el-icon-right"></i>
          <div class="match-import-fuzzy-side is-candidate">
            <span>推荐球队</span>
            <b>{{ fuzzyConfirmContext.candidate.teamName }}</b>
            <small>{{ fuzzyConfirmContext.candidate.teamNameShort || "暂无昵称" }}</small>
          </div>
        </div>
        <div class="match-import-fuzzy-meta">
          <span><em>相似度</em><b>{{ formatTeamSimilarity(fuzzyConfirmContext.candidate) }}</b></span>
          <span><em>置信提示</em><b>{{ fuzzyConfirmContext.candidate.confidence || "可能相似" }}</b></span>
          <span><em>地区/联赛</em><b>{{ fuzzyConfirmContext.candidate.teamCountry || "未提供" }}</b></span>
          <span><em>球队主场</em><b>{{ fuzzyConfirmContext.candidate.teamVenue || "未提供" }}</b></span>
        </div>
        <div class="match-import-fuzzy-warning">
          <i class="el-icon-warning-outline"></i>
          <span>若推荐与实际球队不符，请取消后使用“选择”按钮打开球队选择器手动指定，不要直接采用。</span>
        </div>
      </div>
      <span slot="footer" class="dialog-footer">
        <el-button size="small" @click="fuzzyConfirmVisible = false">取消核对</el-button>
        <el-button size="small" type="warning" icon="el-icon-check" @click="confirmFuzzyAdoption">确认采用并复核</el-button>
      </span>
    </el-dialog>
  </div>
</template>

<script>
import { getDialogVerticalOffset } from "@/utils/fx67ll/utils";

import {
  importMatchJson,
  importMatchResultJson,
  validateMatchJson,
  validateMatchResultJson,
} from "@/api/fx67ll/dortmund/match";
import {
  DORTMUND_MATCH_IMPORT_FIELDS,
  DORTMUND_MATCH_RESULT_IMPORT_FIELDS,
  DORTMUND_MANUAL_AI_CONFIG,
  buildDortmundMatchImportPrompt,
  buildDortmundMatchImportTemplate,
  buildDortmundMatchResultImportPrompt,
  buildDortmundMatchResultImportTemplate,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";

import DortmundJsonImportShell from "@/views/fx67ll/dortmund/other/component/DortmundJsonImportShell/index";
import DortmundImportAuxiliaryDrawer
  from "@/views/fx67ll/dortmund/other/component/DortmundImportAuxiliaryDrawer/index";
import DortmundPromptTypeMenu
  from "@/views/fx67ll/dortmund/other/component/DortmundPromptTypeMenu/index";
import DortmundMatchSelectorModal
  from "@/views/fx67ll/dortmund/other/component/DortmundMatchSelectorModal/index";
import DortmundTeamSelectorModal
  from "@/views/fx67ll/dortmund/other/component/DortmundTeamSelectorModal/index";

const MAX_IMPORT_ROWS = 1000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_MULTIPLIERS_PER_MATCH = 5;
const MATCH_STATUS_VALUES = ["", "0", "1"];
const MATCH_RESULT_VALUES = ["", "0", "1", "2"];
const MULTIPLIER_RESULT_VALUES = new Set(DORTMUND_MANUAL_AI_CONFIG.selectionTypes);
const MATCH_RESULT_LABELS = Object.freeze({ "0": "主队胜", "1": "平局", "2": "客队胜" });
const FIELD_ALIASES = Object.freeze({
  matchCode: ["matchCode", "比赛编码"],
  seasonName: ["seasonName", "赛季名称", "赛季"],
  homeTeamCode: ["homeTeamCode", "主队编码"],
  homeTeamName: ["homeTeamName", "主队名称", "主队"],
  awayTeamCode: ["awayTeamCode", "客队编码"],
  awayTeamName: ["awayTeamName", "客队名称", "客队"],
  matchTime: ["matchTime", "比赛开球时间", "比赛时间", "开球时间"],
  matchVenue: ["matchVenue", "球队主场", "主场"],
  matchStatus: ["matchStatus", "比赛状态"],
  matchResult: ["matchResult", "比赛结果"],
  multiplierResult: ["multiplierResult", "倍率结果", "倍率赛果"],
  matchRemark: ["matchRemark", "比赛备注", "备注"],
});
const MULTIPLIER_TEXT_FIELDS = Object.freeze([
  { key: "multiplierCode", aliases: ["multiplierCode", "倍率编码"] },
  { key: "sourceTime", aliases: ["sourceTime", "来源时间", "倍率来源时间"] },
  { key: "activeFlag", aliases: ["activeFlag", "有效状态"] },
  { key: "multiplierRemark", aliases: ["multiplierRemark", "倍率备注", "倍率说明"] },
]);
const MULTIPLIER_VALUE_FIELDS = Object.freeze([
  { key: "handicapValue", label: "让分值", aliases: ["handicapValue", "让分值"], allowZero: true },
  { key: "homeWinMultiplier", label: "主胜倍率", aliases: ["homeWinMultiplier", "主胜倍率"] },
  { key: "drawMultiplier", label: "平局倍率", aliases: ["drawMultiplier", "平局倍率"] },
  { key: "awayWinMultiplier", label: "客胜倍率", aliases: ["awayWinMultiplier", "客胜倍率"] },
  { key: "handicapHomeWinMultiplier", label: "让分主胜倍率", aliases: ["handicapHomeWinMultiplier", "让分主胜倍率"] },
  { key: "handicapDrawMultiplier", label: "让分平局倍率", aliases: ["handicapDrawMultiplier", "让分平局倍率"] },
  { key: "handicapAwayWinMultiplier", label: "让分客胜倍率", aliases: ["handicapAwayWinMultiplier", "让分客胜倍率"] },
]);
const MULTIPLIER_WEIGHT_FIELDS = Object.freeze([
  { key: "homeWinWeight", label: "主胜权重", aliases: ["homeWinWeight", "主胜权重"] },
  { key: "drawWeight", label: "平局权重", aliases: ["drawWeight", "平局权重"] },
  { key: "awayWinWeight", label: "客胜权重", aliases: ["awayWinWeight", "客胜权重"] },
  { key: "handicapHomeWinWeight", label: "让分主胜权重", aliases: ["handicapHomeWinWeight", "让分主胜权重"] },
  { key: "handicapDrawWeight", label: "让分平局权重", aliases: ["handicapDrawWeight", "让分平局权重"] },
  { key: "handicapAwayWinWeight", label: "让分客胜权重", aliases: ["handicapAwayWinWeight", "让分客胜权重"] },
]);

function textValue(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

export default {
  name: "DortmundMatchImportDrawer",
  components: {
    DortmundJsonImportShell,
    DortmundImportAuxiliaryDrawer,
    DortmundPromptTypeMenu,
    DortmundMatchSelectorModal,
    DortmundTeamSelectorModal,
  },
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      // match=批量创建比赛记录；result=为既有比赛补录赛果和倍率记录。
      importType: "match",
      // 操作类型必须由用户显式选择；选择前不展示模板、提示词和字段说明动作。
      selectedImportType: "",
      sourceType: "paste",
      rawJson: "",
      fileName: "",
      parsed: false,
      parsing: false,
      importing: false,
      backendValidating: false,
      backendValidated: false,
      backendSeasonName: "",
      backendGlobalError: "",
      parseMessage: "",
      parsedRows: [],
      selectedRows: [],
      selectedPromptMatches: [],
      matchSelectorVisible: false,
      teamSelectorVisible: false,
      teamSelectorRowKey: "",
      teamSelectorSide: "home",
      manualTeamSelectedItems: [],
      fuzzyConfirmVisible: false,
      fuzzyConfirmContext: {
        rowKey: "",
        side: "home",
        sideLabel: "主队",
        originalName: "",
        candidate: null,
      },
      promptVisible: false,
      formatVisible: false,
      aiPrompt: "",
      promptTypeOptions: [
        {
          command: "match",
          label: "采集比赛记录",
          description: "按未来 7 天与限定赛事范围采集赛程，可同步倍率记录",
          icon: "el-icon-football",
          tone: "green",
        },
        {
          command: "result",
          label: "补录比赛结果",
          description: "先选既有比赛，自动注入平台编码后采集赛果与倍率",
          icon: "el-icon-circle-check",
          tone: "blue",
        },
      ],
    };
  },
  computed: {
    drawerVisible: {
      get() {
        return this.visible;
      },
      set(value) {
        this.$emit("update:visible", value);
      },
    },
    validCount() {
      return this.parsedRows.filter((row) => row.valid).length;
    },
    invalidCount() {
      return this.parsedRows.length - this.validCount;
    },
    selectedCount() {
      return this.selectedRows.length;
    },
    backendInvalidRows() {
      return this.parsedRows.filter((row) => !row.valid);
    },
    pendingFuzzyTeamCount() {
      return this.parsedRows.reduce((count, row) => count
        + (this.isPendingFuzzyTeam(row, "home") ? 1 : 0)
        + (this.isPendingFuzzyTeam(row, "away") ? 1 : 0), 0);
    },
    unmatchedTeamCount() {
      return this.parsedRows.reduce((count, row) => count
        + (this.isUnmatchedTeam(row, "home") ? 1 : 0)
        + (this.isUnmatchedTeam(row, "away") ? 1 : 0), 0);
    },
    backendValidationTitle() {
      if (this.backendGlobalError) return "后端校验未通过";
      if (this.backendInvalidRows.length) {
        return `后端校验完成：${this.backendInvalidRows.length} 条需修正`;
      }
      return `后端校验通过：${this.validCount} 条均可导入`;
    },
    backendValidationSummary() {
      const parts = [];
      if (!this.isResultMode && this.backendSeasonName) {
        parts.push(`所有记录统一采用排序首个可用赛季「${this.backendSeasonName}」，输入中的赛季名称仅作来源标签。`);
      }
      if (this.backendGlobalError) {
        parts.push(this.backendGlobalError);
      } else if (this.backendInvalidRows.length) {
        parts.push(`可逐项核对相似球队或手动选择球队，也可修正原始 JSON 后重新校验，或跳过无效行仅导入 ${this.validCount} 条有效记录。`);
      } else {
        parts.push("服务端只读校验未写入任何数据，请选择需要写入的条目后确认导入。");
      }
      if (this.pendingFuzzyTeamCount) {
        parts.push(`发现 ${this.pendingFuzzyTeamCount} 个待确认相似球队，请逐项核对后采用或手动选择。`);
      }
      if (this.unmatchedTeamCount) {
        parts.push(`${this.unmatchedTeamCount} 个球队未找到可用候选，请通过球队选择器手动指定。`);
      }
      return parts.join(" ");
    },
    isResultMode() {
      return this.importType === "result";
    },
    activeImportTypeLabel() {
      const selected = this.promptTypeOptions.find((option) => option.command === this.importType);
      return selected ? selected.label : "未选择类型";
    },
    fuzzyConfirmOriginalName() {
      return this.fuzzyConfirmContext.originalName || "未填写";
    },
    modeMeta() {
      if (!this.selectedImportType) {
        return {
          title: "比赛数据 JSON 导入",
          subtitle: "先选择本次要采集比赛记录或补录比赛结果，再按对应标准准备 JSON。",
          icon: "el-icon-upload2",
          entityLabel: "比赛数据",
          introTitle: "先选择导入类型，再解析校验",
          introDescription: "比赛记录用于新增比赛及倍率，比赛结果用于补录既有比赛的赛果与倍率。选择类型后会展示模板、提示词和字段说明，三类动作始终与当前类型保持一致。",
          sourceHint: "请先通过顶部“选择导入类型”确定本次操作范围。",
          placeholder: "请先选择导入类型，再粘贴对应的标准 JSON。",
          idleTip: "请先选择导入类型；未选择类型时不会解析或提交任何数据。",
          parsedTip: "请确认当前导入类型与 JSON 根节点 type 一致；确认后仍需整批复核，任一条失败全部回滚。",
          templateName: "dortmund-match-import-template.json",
        };
      }
      if (this.isResultMode) {
        return {
          title: "比赛结果 JSON 导入",
          subtitle: "粘贴或选择第三方 AI 生成的既有比赛赛果 JSON，预览校验后批量补录赛果与倍率记录。",
          icon: "el-icon-circle-check",
          entityLabel: "比赛结果",
          introTitle: "先按比赛编码校验，再选择需要补录的赛果",
          introDescription: "支持粘贴标准 JSON 或选择 JSON 文件。比赛编码必须和真实数据一致，确认写入前不会持久化数据，只有勾选且服务端校验通过的条目才会落库，任一条失败整批回滚。",
          sourceHint: 'JSON 顶层必须包含 type: "matchResult" 与 matchResults 数组。',
          placeholder: '请粘贴第三方 AI 输出的 JSON，例如：{"type":"matchResult","matchResults":[{ "matchCode": "...", "matchResult": "0", "multiplierResult": "HW", "multipliers": [] }]}',
          idleTip: "本地解析只做结构预检；点击“后端校验”可提前发现比赛归属、赛果变化和倍率记录问题。",
          parsedTip: "后端校验不会写入数据；确认后仍会再次整批复核，任一条失败全部回滚。",
          promptTitle: "AI 赛果与倍率补录提示词",
          promptIntro: "平台比赛编码已由系统选择器注入，第三方 AI 只可按清单整理，不得要求手工输入、替换或扩展比赛。",
          formatTitle: "比赛结果 JSON 字段格式说明",
          formatIntro: '字段名保持英文 camelCase，顶层 type 固定为 "matchResult"。matchCode 必填；matchResult、multiplierResult 和 multipliers 至少提供一项。',
          templateName: "dortmund-match-result-import-template.json",
        };
      }
      return {
        title: "比赛记录 JSON 导入",
        subtitle: "粘贴或选择第三方 AI 生成的比赛 JSON，预览校验后批量写入比赛记录与倍率记录。",
        icon: "el-icon-football",
        entityLabel: "比赛记录",
        introTitle: "先解析校验，再选择需要写入的比赛",
        introDescription: "支持粘贴标准 JSON 或选择 JSON 文件。解析后进入勾选步骤，可先执行后端只读校验，默认使用排序首个可用赛季，确认写入前不会产生任何比赛，任一条失败整批回滚。",
        sourceHint: 'JSON 顶层必须包含 type: "match" 与 matches 数组。',
        placeholder: '请粘贴第三方 AI 输出的 JSON，例如：{"type":"match","matches":[{ "homeTeamName": "...", "awayTeamName": "...", "matchTime": "2026-11-26 20:30:00", "multipliers": [] }]}',
        idleTip: "本地解析只做结构预检；点击“后端校验”可提前发现球队、唯一性和倍率问题，并确认自动采用的赛季。",
        parsedTip: "比赛记录统一采用当前账号排序首个可用赛季；确认后仍会再次整批校验，任一条失败全部回滚。",
        promptTitle: "AI 比赛与倍率采集提示词",
        promptIntro: "将下方提示词完整交给具备公开赛事资料检索能力的第三方 AI。它只负责整理标准 JSON，导入校验仍在系统内完成。",
        formatTitle: "比赛 JSON 字段格式说明",
        formatIntro: '字段名保持英文 camelCase，顶层 type 固定为 "match"。主队与客队必须各自提供编码或名称，比赛开球时间使用北京时间；赛季由后端统一采用排序首个可用赛季。',
        templateName: "dortmund-match-import-template.json",
      };
    },
    promptIsResultMode() {
      return this.isResultMode;
    },
    promptActionMeta() {
      return this.resolveAuxiliaryMeta(this.importType);
    },
    formatActionMeta() {
      return this.resolveAuxiliaryMeta(this.importType);
    },
    formatFieldDescriptions() {
      return this.isResultMode
        ? DORTMUND_MATCH_RESULT_IMPORT_FIELDS : DORTMUND_MATCH_IMPORT_FIELDS;
    },
    promptScopeSummary() {
      const matches = this.selectedPromptMatches.filter((match) => match && match.matchCode);
      if (this.promptIsResultMode) {
        if (!matches.length) return "尚未选择待补录的比赛，提示词不会在缺少平台编码时生成。";
        return `${matches.length} 场比赛 · ${matches.map((match) => match.matchCode).join(",")}`;
      }
      return "未来 7 天 · 限定赛事范围 · 仅采集已确认开赛的场次 · 导入时自动采用首个可用赛季";
    },
  },
  methods: {
    // 代理工具函数
    getDialogVerticalOffset(offset) {
      return getDialogVerticalOffset(offset);
    },
    // 三个顶部动作只读取当前唯一类型，避免模板、提示词、字段说明与提交接口使用不同模式。
    resolveAuxiliaryMeta(type) {
      if (type === "result") {
        return {
          promptTitle: "AI 赛果与倍率补录提示词",
          promptIntro: "平台比赛编码已由系统选择器注入，第三方 AI 只可按清单整理，不得要求手工输入、替换或扩展比赛。",
          formatTitle: "比赛结果 JSON 字段格式说明",
          formatIntro: '字段名保持英文 camelCase，顶层 type 固定为 "matchResult"。matchCode 必填；matchResult、multiplierResult 和 multipliers 至少提供一项。',
          templateName: "dortmund-match-result-import-template.json",
        };
      }
      return {
        promptTitle: "AI 比赛与倍率采集提示词",
        promptIntro: "将下方提示词完整交给具备公开赛事资料检索能力的第三方 AI。它只负责整理标准 JSON，导入校验仍在系统内完成。",
        formatTitle: "比赛 JSON 字段格式说明",
        formatIntro: '字段名保持英文 camelCase，顶层 type 固定为 "match"。主队与客队必须各自提供编码或名称，比赛开球时间使用北京时间；赛季由后端统一采用排序首个可用赛季。',
        templateName: "dortmund-match-import-template.json",
      };
    },
    ensureImportTypeSelected() {
      if (this.selectedImportType) return true;
      this.$modal.msgWarning("请先选择本次导入类型");
      return false;
    },
    // 切换类型时清空旧预览与采集范围，防止比赛记录 JSON 被误提交到赛果接口。
    handleImportTypeSelect(type) {
      if (this.importing) return;
      const nextType = type === "result" ? "result" : "match";
      if (this.selectedImportType === nextType) return;
      const hasInput = Boolean(this.rawJson.trim() || this.parsed || this.parsedRows.length);
      this.selectedImportType = nextType;
      this.importType = nextType;
      this.promptVisible = false;
      this.formatVisible = false;
      this.matchSelectorVisible = false;
      this.selectedPromptMatches = [];
      this.aiPrompt = "";
      if (hasInput) {
        this.clearSource();
        this.$modal.msgInfo("导入类型已切换，请按新类型重新粘贴或选择 JSON");
      }
    },
    // 比赛结果提示词必须先选比赛，系统自动注入平台编码，禁止手工猜测或扩展范围。
    handleShowPrompt() {
      if (this.importing || !this.ensureImportTypeSelected()) return;
      if (this.isResultMode) {
        this.selectedPromptMatches = [];
        this.matchSelectorVisible = true;
        return;
      }
      this.aiPrompt = buildDortmundMatchImportPrompt();
      this.promptVisible = true;
    },
    // 统一赛果提示词的比赛编码来源：列表快捷复制与抽屉内提示词共用同一过滤与提示口径。
    resolveResultPromptMatches(matches) {
      const selected = Array.isArray(matches) ? matches : [];
      const validMatches = selected.filter((match) => Boolean(match && match.matchCode));
      if (!validMatches.length) {
        this.$modal.msgWarning("请选择至少一场带比赛编码的比赛");
        return [];
      }
      if (validMatches.length < selected.length) {
        this.$modal.msgWarning("已忽略缺少平台比赛编码的记录，请先补齐比赛编码");
      }
      return validMatches;
    },
    // 赛果提示词只由系统选择结果生成比赛范围，避免第三方 AI 手工扩展或猜测平台编码。
    buildResultImportPrompt(matches) {
      return buildDortmundMatchResultImportPrompt(new Date(), {
        matches: matches.map((match) => ({
          matchCode: match.matchCode,
          homeTeamName: match.homeTeamName,
          awayTeamName: match.awayTeamName,
          matchTime: this.parseTime(match.matchTime, "{y}-{m}-{d} {h}:{i}:{s}") || "",
        })),
      });
    },
    // 列表页已选比赛直接复制提示词，跳过选择器与提示词面板，输出内容与面板完全一致。
    copyResultImportPrompt(matches) {
      const validMatches = this.resolveResultPromptMatches(matches);
      if (!validMatches.length) return;
      this.copyText(this.buildResultImportPrompt(validMatches), "赛果导入 AI 提示词已复制");
    },
    handlePromptMatchConfirm(rows) {
      const selected = Array.isArray(rows) ? rows : [];
      const validMatches = this.resolveResultPromptMatches(selected);
      this.matchSelectorVisible = false;
      if (!validMatches.length) return;
      this.selectedPromptMatches = validMatches;
      this.aiPrompt = this.buildResultImportPrompt(validMatches);
      this.promptVisible = true;
    },
    // JSON 内容一旦变化，旧预览和勾选立即失效，避免把修改前的数据提交到后端。
    markDirty() {
      this.parseMessage = "";
      this.resetBackendValidation();
      this.resetTeamMatchingUi();
      if (!this.parsed) return;
      this.parsed = false;
      this.parsedRows = [];
      this.selectedRows = [];
    },
    handleSourceTypeChange() {
      this.clearSource();
    },
    clearSource() {
      this.rawJson = "";
      this.fileName = "";
      this.parsed = false;
      this.parseMessage = "";
      this.parsedRows = [];
      this.selectedRows = [];
      this.parsing = false;
      this.resetBackendValidation();
      this.resetTeamMatchingUi();
      this.$nextTick(() => {
        if (this.$refs.previewTable) this.$refs.previewTable.clearSelection();
      });
    },
    handleFileChange(file) {
      const rawFile = file && file.raw;
      const fileName = rawFile && rawFile.name ? rawFile.name : "";
      if (!/\.json$/i.test(fileName)) {
        this.$modal.msgError("仅支持导入 .json 文件");
        return;
      }
      if (rawFile.size > MAX_FILE_BYTES) {
        this.$modal.msgError("JSON 文件不能超过 10MB");
        return;
      }
      this.fileName = fileName;
      const reader = new FileReader();
      this.parsing = true;
      reader.onload = () => {
        this.rawJson = String(reader.result || "");
        this.parseJson();
      };
      reader.onerror = () => {
        this.parsing = false;
        this.$modal.msgError("读取 JSON 文件失败，请重新选择");
      };
      reader.readAsText(rawFile, "utf-8");
    },
    parseJson() {
      if (!this.ensureImportTypeSelected()) return;
      if (!this.rawJson.trim()) {
        this.$modal.msgError("请先粘贴或选择 JSON 内容");
        return;
      }
      this.parsing = true;
      this.parseMessage = "";
      this.resetBackendValidation();
      this.resetTeamMatchingUi();
      try {
        const payload = this.extractPayload(this.rawJson);
        if (payload.type !== this.importType) {
          const selectedLabel = this.isResultMode ? "补录比赛结果" : "采集比赛记录";
          const payloadLabel = payload.type === "result" ? "补录比赛结果" : "采集比赛记录";
          throw new Error(`当前选择的是“${selectedLabel}”，但 JSON type 对应“${payloadLabel}”，请切换类型或修正 JSON 根节点`);
        }
        const rows = payload.rows;
        if (rows.length > MAX_IMPORT_ROWS) {
          throw new Error(`单次最多导入 ${MAX_IMPORT_ROWS} 条${payload.type === "result" ? "比赛结果" : "比赛记录"}`);
        }
        const nextRows = rows.map((row, index) => payload.type === "result"
          ? this.normalizeResultRow(row, index)
          : this.normalizeMatchRow(row, index));
        if (payload.type === "result") {
          const selectedCodes = new Set(this.selectedPromptMatches
            .map((match) => textValue(match && match.matchCode))
            .filter(Boolean));
          nextRows.forEach((row) => {
            if (selectedCodes.size && row.matchCode && !selectedCodes.has(row.matchCode)) {
              row.errors.push("比赛编码不在本次已选择的比赛范围内");
              row.valid = false;
            }
          });
        }
        this.parsedRows = nextRows;
        this.selectedRows = [];
        this.parsed = true;
        this.$nextTick(() => {
          const table = this.$refs.previewTable;
          if (!table) return;
          table.clearSelection();
          this.parsedRows.forEach((row) => {
            if (row.valid) table.toggleRowSelection(row, true);
          });
        });
      } catch (error) {
        this.parsed = false;
        this.parsedRows = [];
        this.selectedRows = [];
        this.resetBackendValidation();
        this.parseMessage = error && error.message ? error.message : "JSON 解析失败，请检查格式";
      } finally {
        this.parsing = false;
      }
    },
    normalizeImportType(value) {
      const normalized = textValue(value);
      if (normalized === "match") return "match";
      if (normalized === "matchResult") return "result";
      throw new Error('JSON 根节点的 type 只能为 "match" 或 "matchResult"');
    },
    extractPayload(raw) {
      const cleaned = textValue(raw)
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (error) {
        throw new Error("JSON 格式不合法，请检查括号、逗号和字符串引号");
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error('JSON 顶层必须是包含 type 的对象，type 只能为 "match" 或 "matchResult"');
      }
      const detectedType = this.normalizeImportType(parsed.type);
      const collectionKey = detectedType === "match" ? "matches" : "matchResults";
      const rows = parsed[collectionKey];
      if (!Array.isArray(rows)) {
        throw new Error(`type 为 "${collectionKey === "matches" ? "match" : "matchResult"}" 时必须提供 ${collectionKey} 数组`);
      }
      if (!rows.length) {
        throw new Error("JSON 中没有可处理的比赛条目");
      }
      return { rows, type: detectedType };
    },
    pickAliases(source, aliases) {
      if (!source || typeof source !== "object") return "";
      for (const alias of aliases) {
        if (Object.prototype.hasOwnProperty.call(source, alias)) {
          return source[alias];
        }
      }
      return "";
    },
    pickField(source, field) {
      return this.pickAliases(source, FIELD_ALIASES[field] || [field]);
    },
    normalizeResultRow(source, index) {
      const errors = [];
      const row = {
        matchCode: textValue(this.pickField(source, "matchCode")),
        matchResult: textValue(this.pickField(source, "matchResult")),
        multiplierResult: this.normalizeMultiplierResult(this.pickField(source, "multiplierResult"), errors),
        multipliers: this.normalizeMultipliers(this.pickAliases(source, ["multipliers", "倍率记录"]), errors),
      };
      if (!row.matchCode) {
        errors.push("比赛编码不能为空");
      }
      if (!MATCH_RESULT_VALUES.includes(row.matchResult)) {
        errors.push("比赛结果只能为空、0、1 或 2");
      }
      if (!row.matchResult && !row.multiplierResult && !row.multipliers.length) {
        errors.push("比赛结果、倍率结果和倍率记录至少提供一项");
      }
      return {
        ...row,
        rowKey: `match-result-import-${Date.now()}-${index}`,
        sequence: index + 1,
        valid: errors.length === 0,
        errors,
      };
    },
    normalizeMatchRow(source, index) {
      const errors = [];
      const row = {};
      Object.keys(FIELD_ALIASES).forEach((field) => {
        row[field] = textValue(this.pickField(source || {}, field));
      });
      row.matchTime = this.normalizeMatchTime(row.matchTime);
      row.matchStatus = row.matchStatus || "0";
      row.multiplierResult = this.normalizeMultiplierResult(row.multiplierResult, errors);
      row.multipliers = this.normalizeMultipliers(this.pickAliases(source, ["multipliers", "倍率记录"]), errors);

      if (!row.homeTeamCode && !row.homeTeamName) errors.push("主队编码或名称至少填写一项");
      if (!row.awayTeamCode && !row.awayTeamName) errors.push("客队编码或名称至少填写一项");
      if (!row.matchTime) {
        errors.push("比赛开球时间不能为空");
      } else if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(row.matchTime)
        || !Number.isFinite(new Date(row.matchTime.replace(/-/g, "/")).getTime())) {
        errors.push("比赛开球时间格式应为 yyyy-MM-dd HH:mm:ss");
      }
      if (!MATCH_STATUS_VALUES.includes(row.matchStatus)) errors.push("比赛状态只能为 0 或 1");
      if (!MATCH_RESULT_VALUES.includes(row.matchResult)) errors.push("比赛结果只能为空、0、1 或 2");
      if ((row.homeTeamCode && row.awayTeamCode && row.homeTeamCode === row.awayTeamCode)
        || (!row.homeTeamCode && !row.awayTeamCode && row.homeTeamName === row.awayTeamName)) {
        errors.push("主队和客队不能是同一支球队");
      }
      return {
        ...row,
        rowKey: `match-import-${Date.now()}-${index}`,
        sequence: index + 1,
        homeTeamMatched: null,
        awayTeamMatched: null,
        homeTeamMatch: null,
        awayTeamMatch: null,
        homeTeamMatchSource: "",
        awayTeamMatchSource: "",
        homeTeamOriginalName: "",
        awayTeamOriginalName: "",
        valid: errors.length === 0,
        errors,
      };
    },
    normalizeMatchTime(value) {
      let normalized = textValue(value);
      if (!normalized) return "";
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
        normalized = normalized.replace("T", " ");
        if (normalized.length === 16) normalized += ":00";
      }
      return normalized;
    },
    normalizeMultiplierResult(value, errors) {
      const normalized = textValue(value);
      if (!normalized) return "";
      const parts = normalized.split(/[,，]/).map((item) => item.trim().toUpperCase()).filter(Boolean);
      const invalid = parts.filter((item) => !MULTIPLIER_RESULT_VALUES.has(item));
      if (invalid.length) errors.push(`倍率结果包含未知值：${invalid.join("、")}`);
      return [...new Set(parts)].join(",");
    },
    normalizeMultipliers(value, errors) {
      let source = value;
      if (typeof source === "string" && source.trim()) {
        try {
          source = JSON.parse(source);
        } catch (error) {
          errors.push("倍率记录必须是数组，不能是普通文本");
          return [];
        }
      }
      if (source === null || source === undefined || source === "") return [];
      if (!Array.isArray(source)) {
        errors.push("倍率记录必须是数组");
        return [];
      }
      if (source.length > MAX_MULTIPLIERS_PER_MATCH) {
        errors.push(`单场比赛最多导入 ${MAX_MULTIPLIERS_PER_MATCH} 条倍率记录`);
      }
      return source.slice(0, MAX_MULTIPLIERS_PER_MATCH).map((item, index) =>
        this.normalizeMultiplier(item, index, errors)).filter(Boolean);
    },
    normalizeMultiplier(source, index, errors) {
      const prefix = `第 ${index + 1} 条倍率记录`;
      if (!source || typeof source !== "object" || Array.isArray(source)) {
        errors.push(`${prefix}必须是对象`);
        return null;
      }
      const row = {};
      MULTIPLIER_TEXT_FIELDS.forEach((field) => {
        row[field.key] = textValue(this.pickAliases(source, field.aliases));
      });
      row.sourceTime = this.normalizeDateTime(row.sourceTime);
      if (row.sourceTime && !this.isDateTime(row.sourceTime)) {
        errors.push(`${prefix}的来源时间格式应为 yyyy-MM-dd HH:mm:ss`);
      }
      row.activeFlag = row.activeFlag.toUpperCase();
      if (row.activeFlag && !["Y", "N"].includes(row.activeFlag)) {
        errors.push(`${prefix}的有效状态只能为 Y 或 N`);
      }
      MULTIPLIER_VALUE_FIELDS.forEach((field) => {
        row[field.key] = this.normalizeDecimal(this.pickAliases(source, field.aliases), `${prefix}的${field.label}`,
          errors, field.allowZero);
      });
      MULTIPLIER_WEIGHT_FIELDS.forEach((field) => {
        const valueText = textValue(this.pickAliases(source, field.aliases));
        if (!valueText) {
          row[field.key] = "";
          return;
        }
        const numeric = Number(valueText);
        if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1) {
          errors.push(`${prefix}的${field.label}必须在 0 到 1 之间`);
          row[field.key] = valueText;
          return;
        }
        row[field.key] = valueText;
      });
      return row;
    },
    normalizeDateTime(value) {
      let normalized = textValue(value);
      if (!normalized) return "";
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
        normalized = normalized.replace("T", " ");
        if (normalized.length === 16) normalized += ":00";
      }
      return normalized;
    },
    isDateTime(value) {
      return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
        && Number.isFinite(new Date(value.replace(/-/g, "/")).getTime());
    },
    normalizeDecimal(value, label, errors, allowZero) {
      const normalized = textValue(value);
      if (!normalized) {
        errors.push(`${label}不能为空`);
        return "";
      }
      if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) {
        errors.push(`${label}必须是数字`);
        return normalized;
      }
      const numeric = Number(normalized);
      if (!Number.isFinite(numeric) || (allowZero ? numeric < 0 : numeric <= 0)) {
        errors.push(allowZero ? `${label}不能小于 0` : `${label}必须大于 0`);
      }
      return normalized;
    },
    teamCandidate(row, side) {
      if (this.isResultMode || !row) return null;
      return row[`${side}TeamMatch`] || null;
    },
    teamMatchSource(row, side) {
      return row ? textValue(row[`${side}TeamMatchSource`]) : "";
    },
    teamInputName(row, side) {
      if (!row) return side === "home" ? "未识别主队" : "未识别客队";
      return textValue(row[`${side}TeamName`]) || textValue(row[`${side}TeamCode`])
        || (side === "home" ? "未识别主队" : "未识别客队");
    },
    isPendingFuzzyTeam(row, side) {
      return Boolean(this.teamCandidate(row, side)) && this.teamMatchSource(row, side) !== "fuzzy";
    },
    isUnmatchedTeam(row, side) {
      return Boolean(row) && row[`${side}TeamMatched`] === false && !this.teamCandidate(row, side);
    },
    isFuzzyAdoptedTeam(row, side) {
      return this.teamMatchSource(row, side) === "fuzzy";
    },
    isManualTeam(row, side) {
      return this.teamMatchSource(row, side) === "manual";
    },
    canAdoptTeam(row, side) {
      return !this.isResultMode && this.isPendingFuzzyTeam(row, side);
    },
    canSelectTeam(row, side) {
      if (this.isResultMode || !this.backendValidated) return false;
      return this.isPendingFuzzyTeam(row, side) || this.isUnmatchedTeam(row, side);
    },
    teamDisplayName(row, side) {
      if (!row) return side === "home" ? "未识别主队" : "未识别客队";
      if (this.isUnmatchedTeam(row, side)) {
        return `${side === "home" ? "主队" : "客队"}未匹配：${this.teamInputName(row, side)}`;
      }
      return textValue(row[`${side}TeamName`]) || textValue(row[`${side}TeamCode`])
        || (side === "home" ? "未识别主队" : "未识别客队");
    },
    teamMatchClass(row, side) {
      return {
        "is-pending-fuzzy": this.isPendingFuzzyTeam(row, side),
        "is-fuzzy-adopted": this.isFuzzyAdoptedTeam(row, side),
        "is-manual": this.isManualTeam(row, side),
        "is-unmatched": this.isUnmatchedTeam(row, side),
      };
    },
    teamStatusLabel(row, side) {
      if (this.isPendingFuzzyTeam(row, side)) return "待确认";
      if (this.isFuzzyAdoptedTeam(row, side)) return "相似采用";
      if (this.isManualTeam(row, side)) return "手动指定";
      if (this.isUnmatchedTeam(row, side)) return "未匹配";
      return "";
    },
    teamStatusType(row, side) {
      if (this.isPendingFuzzyTeam(row, side) || this.isFuzzyAdoptedTeam(row, side)) return "warning";
      if (this.isManualTeam(row, side)) return "";
      if (this.isUnmatchedTeam(row, side)) return "danger";
      return "info";
    },
    teamMatchHint(row, side) {
      if (!row || this.isResultMode) return "";
      const candidate = this.teamCandidate(row, side);
      const originalName = textValue(row[`${side}TeamOriginalName`])
        || textValue(row[`${side}TeamName`]) || textValue(row[`${side}TeamCode`]) || "未填写";
      if (this.isPendingFuzzyTeam(row, side)) {
        const candidateMeta = [candidate.teamCountry, candidate.teamVenue].filter(Boolean).join(" · ");
        return `相似推荐：${candidate.teamName}${candidate.teamNameShort ? `（${candidate.teamNameShort}）` : ""}`
          + ` · ${this.formatTeamSimilarity(candidate)}${candidateMeta ? ` · ${candidateMeta}` : ""}`;
      }
      if (this.isFuzzyAdoptedTeam(row, side)) {
        return `原填写：${originalName}${candidate ? ` · 相似度 ${this.formatTeamSimilarity(candidate)}` : ""}`
          + " · 已改写为平台球队编码，等待或已完成精确复核";
      }
      if (this.isManualTeam(row, side)) {
        return `原填写：${originalName} · 已通过球队选择器指定平台球队`;
      }
      if (this.isUnmatchedTeam(row, side)) {
        return "未找到精确或相似球队，请使用“选择”手动指定平台球队";
      }
      return "";
    },
    formatTeamSimilarity(candidate) {
      const similarity = Number(candidate && candidate.similarity);
      if (!Number.isFinite(similarity)) return "相似度未知";
      return `相似度 ${Math.round(similarity * 100)}%`;
    },
    findParsedRow(rowKey) {
      return this.parsedRows.find((row) => row.rowKey === rowKey) || null;
    },
    openFuzzyConfirm(row, side) {
      const candidate = this.teamCandidate(row, side);
      if (!candidate || !this.isPendingFuzzyTeam(row, side)) return;
      this.fuzzyConfirmContext = {
        rowKey: row.rowKey,
        side,
        sideLabel: side === "home" ? "主队" : "客队",
        originalName: textValue(row[`${side}TeamOriginalName`]) || this.teamInputName(row, side),
        candidate: { ...candidate },
      };
      this.fuzzyConfirmVisible = true;
    },
    confirmFuzzyAdoption() {
      const context = this.fuzzyConfirmContext;
      const row = this.findParsedRow(context.rowKey);
      const candidate = context.candidate;
      if (!row || !candidate) {
        this.fuzzyConfirmVisible = false;
        return;
      }
      const prefix = context.side;
      row[`${prefix}TeamOriginalName`] = context.originalName || this.teamInputName(row, prefix);
      row[`${prefix}TeamCode`] = textValue(candidate.teamCode);
      row[`${prefix}TeamName`] = textValue(candidate.teamName) || textValue(candidate.teamNameShort);
      row[`${prefix}TeamMatchSource`] = "fuzzy";
      row[`${prefix}TeamMatched`] = null;
      row.valid = false;
      const pendingTip = `已采用相似${context.sideLabel}“${candidate.teamName}”，正在重新执行后端精确校验`;
      if (!row.errors.includes(pendingTip)) row.errors = [...row.errors, pendingTip];
      this.fuzzyConfirmVisible = false;
      this.afterTeamReferenceChange(row.rowKey, pendingTip, `${context.sideLabel}已采用相似球队，正在重新校验`);
    },
    openTeamSelector(row, side) {
      if (!row || this.isResultMode) return;
      this.teamSelectorRowKey = row.rowKey;
      this.teamSelectorSide = side;
      const candidate = this.teamCandidate(row, side);
      this.manualTeamSelectedItems = candidate && candidate.teamId ? [{ ...candidate }] : [];
      this.teamSelectorVisible = true;
    },
    handleManualTeamConfirm(team) {
      const selectedTeam = Array.isArray(team) ? team[0] : team;
      const row = this.findParsedRow(this.teamSelectorRowKey);
      if (!selectedTeam || !row) return;
      const side = this.teamSelectorSide;
      const originalName = textValue(row[`${side}TeamOriginalName`])
        || this.teamInputName(row, side);
      row[`${side}TeamOriginalName`] = originalName;
      row[`${side}TeamCode`] = textValue(selectedTeam.teamCode);
      row[`${side}TeamName`] = textValue(selectedTeam.teamName);
      row[`${side}TeamMatch`] = null;
      row[`${side}TeamMatchSource`] = "manual";
      row[`${side}TeamMatched`] = null;
      row.valid = false;
      const sideLabel = side === "home" ? "主队" : "客队";
      const pendingTip = `已手动指定${sideLabel}“${selectedTeam.teamName}”，正在重新执行后端精确校验`;
      if (!row.errors.includes(pendingTip)) row.errors = [...row.errors, pendingTip];
      this.teamSelectorVisible = false;
      this.manualTeamSelectedItems = [];
      this.afterTeamReferenceChange(row.rowKey, pendingTip, `${sideLabel}已手动指定，正在重新校验`);
    },
    afterTeamReferenceChange(rowKey, pendingTip, successMessage) {
      this.selectedRows = [];
      this.$nextTick(() => {
        if (this.$refs.previewTable) this.$refs.previewTable.clearSelection();
        this.$modal.msgSuccess(successMessage);
        if (this.findParsedRow(rowKey)) this.validateOnBackend();
      });
    },
    formatMatchResult(value) {
      return MATCH_RESULT_LABELS[value] || "未登记";
    },
    rowClassName({ row }) {
      return row && !row.valid ? "is-invalid-row" : "";
    },
    isRowSelectable(row) {
      return Boolean(row && row.valid);
    },
    handleSelectionChange(rows) {
      this.selectedRows = rows || [];
    },
    selectAllValid() {
      const table = this.$refs.previewTable;
      if (!table) return;
      table.clearSelection();
      this.parsedRows.forEach((row) => {
        if (row.valid) table.toggleRowSelection(row, true);
      });
    },
    clearSelection() {
      if (this.$refs.previewTable) this.$refs.previewTable.clearSelection();
      this.selectedRows = [];
    },
    resetBackendValidation() {
      this.backendValidating = false;
      this.backendValidated = false;
      this.backendSeasonName = "";
      this.backendGlobalError = "";
    },
    resetTeamMatchingUi() {
      this.teamSelectorVisible = false;
      this.teamSelectorRowKey = "";
      this.teamSelectorSide = "home";
      this.manualTeamSelectedItems = [];
      this.fuzzyConfirmVisible = false;
      this.fuzzyConfirmContext = {
        rowKey: "",
        side: "home",
        sideLabel: "主队",
        originalName: "",
        candidate: null,
      };
    },
    // 通过后端只读接口提前暴露赛季、球队、唯一性和倍率问题，不写入任何业务数据。
    validateOnBackend() {
      if (!this.parsed || this.backendValidating || this.importing) return;
      const rows = this.parsedRows.map(this.buildCanonicalRow);
      this.backendValidating = true;
      this.backendValidated = false;
      this.backendGlobalError = "";
      const request = this.isResultMode ? validateMatchResultJson(rows) : validateMatchJson(rows);
      request.then((response) => {
        const result = response && response.data ? response.data : response;
        if (!result || !Array.isArray(result.rows)) {
          this.$modal.msgError("后端未返回逐行校验结果，请稍后重试");
          return;
        }
        this.applyBackendValidation(result);
        if (result.globalError) {
          this.$modal.msgWarning(result.globalError);
        } else if (result.invalidCount) {
          this.$modal.msgWarning(`后端校验完成，${result.invalidCount} 条需要修正`);
        } else {
          this.$modal.msgSuccess(`后端校验通过，${result.validCount} 条均可导入`);
        }
      }).catch(() => {
      }).finally(() => {
        this.backendValidating = false;
      });
    },
    applyBackendValidation(result) {
      const backendRows = Array.isArray(result.rows) ? result.rows : [];
      this.backendSeasonName = textValue(result.seasonName);
      this.backendGlobalError = textValue(result.globalError);
      const hasTeamContext = !this.isResultMode && !this.backendGlobalError;
      this.parsedRows = this.parsedRows.map((row, index) => {
        const backendRow = backendRows[index];
        if (!backendRow) {
          return {
            ...row,
            valid: false,
            errors: ["服务端未返回该行校验结果，请重新校验"],
          };
        }
        const errors = Array.isArray(backendRow.errors)
          ? backendRow.errors.map(textValue).filter(Boolean)
          : [];
        return {
          ...row,
          seasonName: !this.isResultMode && this.backendSeasonName ? this.backendSeasonName : row.seasonName,
          homeTeamMatched: hasTeamContext ? Boolean(backendRow.homeTeamMatched) : row.homeTeamMatched,
          awayTeamMatched: hasTeamContext ? Boolean(backendRow.awayTeamMatched) : row.awayTeamMatched,
          homeTeamMatch: hasTeamContext ? this.normalizeTeamCandidate(backendRow.homeTeamMatch) : row.homeTeamMatch,
          awayTeamMatch: hasTeamContext ? this.normalizeTeamCandidate(backendRow.awayTeamMatch) : row.awayTeamMatch,
          valid: Boolean(backendRow.valid),
          errors,
        };
      });
      this.backendValidated = true;
      this.selectedRows = [];
      this.$nextTick(() => {
        const table = this.$refs.previewTable;
        if (!table) return;
        table.clearSelection();
        this.parsedRows.forEach((row) => {
          if (row.valid) table.toggleRowSelection(row, true);
        });
      });
    },
    // 后端候选只映射展示所需字段，避免把未知响应或非字符串值直接带入模板。
    normalizeTeamCandidate(value) {
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      const similarity = Number(value.similarity);
      return {
        teamId: value.teamId,
        teamCode: textValue(value.teamCode),
        teamName: textValue(value.teamName),
        teamNameShort: textValue(value.teamNameShort),
        teamNameEn: textValue(value.teamNameEn),
        teamVenue: textValue(value.teamVenue),
        teamCountry: textValue(value.teamCountry),
        inputName: textValue(value.inputName),
        similarity: Number.isFinite(similarity) ? similarity : 0,
        confidence: textValue(value.confidence),
      };
    },
    fixInvalidRows() {
      if (this.$refs.importShell) this.$refs.importShell.focusRawInput();
      this.$modal.msgWarning("已保留原始 JSON，请修正无效行后重新本地预检与后端校验");
    },
    skipInvalidAndImport() {
      if (!this.backendValidated || !this.validCount || this.importing) return;
      this.selectAllValid();
      this.$nextTick(() => {
        if (this.$refs.importShell) this.$refs.importShell.openImportConfirm();
      });
    },
    buildMultiplierPayload(row) {
      const payload = {};
      [...MULTIPLIER_TEXT_FIELDS, ...MULTIPLIER_VALUE_FIELDS, ...MULTIPLIER_WEIGHT_FIELDS].forEach((field) => {
        if (row[field.key]) payload[field.key] = row[field.key];
      });
      return payload;
    },
    // 只提交界面暴露的业务字段，前端预览时的 rowKey、valid 和 errors 不进入后端契约。
    buildCanonicalRow(row) {
      if (this.isResultMode) {
        const payload = { matchCode: row.matchCode };
        if (row.matchResult) payload.matchResult = row.matchResult;
        if (row.multiplierResult) payload.multiplierResult = row.multiplierResult;
        if (row.multipliers.length) payload.multipliers = row.multipliers.map(this.buildMultiplierPayload);
        return payload;
      }
      return {
        matchCode: row.matchCode,
        seasonName: row.seasonName,
        homeTeamCode: row.homeTeamCode,
        homeTeamName: row.homeTeamName,
        awayTeamCode: row.awayTeamCode,
        awayTeamName: row.awayTeamName,
        matchTime: row.matchTime,
        matchVenue: row.matchVenue,
        matchStatus: row.matchStatus,
        matchResult: row.matchResult,
        multiplierResult: row.multiplierResult,
        multipliers: row.multipliers.map(this.buildMultiplierPayload),
        matchRemark: row.matchRemark,
      };
    },
    submitImport() {
      if (!this.ensureImportTypeSelected() || !this.selectedRows.length || this.importing) return;
      this.importing = true;
      const rows = this.selectedRows.map(this.buildCanonicalRow);
      const request = this.isResultMode ? importMatchResultJson(rows) : importMatchJson(rows);
      request.then((response) => {
        const entityLabel = this.modeMeta.entityLabel;
        this.$modal.msgSuccess((response && response.msg) || `${entityLabel}导入成功，共 ${rows.length} 条`);
        // 成功后先释放提交锁，再关闭抽屉；否则 closeDrawer 会被导入中状态拦截。
        this.importing = false;
        this.closeDrawer();
        this.$emit("imported", response);
      }).catch(() => {
      }).finally(() => {
        this.importing = false;
      });
    },
    downloadTemplate() {
      if (!this.ensureImportTypeSelected()) return;
      const content = this.isResultMode
        ? buildDortmundMatchResultImportTemplate()
        : buildDortmundMatchImportTemplate();
      const blob = new Blob([content], { type: "application/json;charset=utf-8" });
      this.$download.saveAs(blob, this.modeMeta.templateName);
    },
    copyText(content, successMessage) {
      if (!content) return;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(content).then(() => {
          this.$modal.msgSuccess(successMessage);
        }).catch(() => this.fallbackCopyText(content, successMessage));
        return;
      }
      this.fallbackCopyText(content, successMessage);
    },
    fallbackCopyText(content, successMessage) {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        this.$modal.msgSuccess(successMessage);
      } catch (error) {
        this.$modal.msgError("复制失败，请手动选择文本");
      } finally {
        document.body.removeChild(textarea);
      }
    },
    closeDrawer() {
      if (this.importing) return;
      this.drawerVisible = false;
    },
    resetDrawer() {
      this.selectedImportType = "";
      this.importType = "match";
      this.sourceType = "paste";
      this.parseMessage = "";
      this.parsed = false;
      this.parsing = false;
      this.importing = false;
      this.resetBackendValidation();
      this.resetTeamMatchingUi();
      this.parsedRows = [];
      this.selectedRows = [];
      this.selectedPromptMatches = [];
      this.matchSelectorVisible = false;
      this.promptVisible = false;
      this.formatVisible = false;
      this.aiPrompt = "";
      this.rawJson = "";
      this.fileName = "";
    },
  },
};
</script>

<style lang="scss" scoped>
.match-import-action-gate,
.match-import-action-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.match-import-action-gate {
  width: 100%;
}

.match-import-action-group .json-import-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  padding: 0 11px;
  margin-left: 0;
  font-weight: 500;
  border-radius: 8px;
  box-shadow: none;
  transition: color .18s ease, border-color .18s ease, background-color .18s ease,
    box-shadow .18s ease, transform .18s ease;

  ::v-deep>span {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    margin-left: 0;
  }

  ::v-deep>i {
    margin-right: 5px;
    font-size: 13px;
    line-height: 1;
  }

  &:hover:not(.is-disabled),
  &:focus:not(.is-disabled) {
    transform: translateY(-1px);
  }

  &.is-template {
    color: #2f8be6;
    background: #f5faff;
    border-color: #cfe5fc;

    &:hover:not(.is-disabled),
    &:focus:not(.is-disabled) {
      color: #1f7edb;
      background: #edf6ff;
      border-color: #9fcdf8;
      box-shadow: 0 5px 12px rgba(64, 158, 255, .14);
    }
  }

  &.is-prompt {
    color: #2b9c61;
    background: #f4fcf7;
    border-color: #cfeedd;

    &:hover:not(.is-disabled),
    &:focus:not(.is-disabled) {
      color: #218b52;
      background: #ebf9f1;
      border-color: #9ad8b5;
      box-shadow: 0 5px 12px rgba(47, 168, 102, .13);
    }
  }

  &.is-format {
    color: #c78320;
    background: #fffaf1;
    border-color: #f3e0bd;

    &:hover:not(.is-disabled),
    &:focus:not(.is-disabled) {
      color: #b47112;
      background: #fff5e5;
      border-color: #edc889;
      box-shadow: 0 5px 12px rgba(230, 162, 60, .14);
    }
  }
}

.match-import-actions-enter-active,
.match-import-actions-leave-active {
  transition: opacity .2s ease, transform .2s ease;
}

.match-import-actions-enter,
.match-import-actions-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.match-import-backend-result {
  display: flex;
  gap: 11px;
  align-items: flex-start;
  padding: 12px 14px;
  margin-bottom: 12px;
  background: linear-gradient(135deg, #f3fbf6 0%, #fbfdfc 100%);
  border: 1px solid #cfe9da;
  border-radius: 11px;
  animation: matchImportBackendIn .28s ease both;

  &.is-warning {
    background: linear-gradient(135deg, #fff9ef 0%, #fffdf9 100%);
    border-color: #f1dfba;
  }

  &.is-success .match-import-backend-mark {
    color: #fff;
    background: linear-gradient(135deg, #36b978, #24985d);
    border-color: transparent;
  }

  &.is-warning .match-import-backend-mark {
    color: #c8831d;
    background: #fff8e9;
    border-color: #f1dfba;
  }
}

.match-import-backend-mark {
  display: grid;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  color: #29945a;
  font-size: 16px;
  background: #ecf9f1;
  border: 1px solid #cfe9da;
  border-radius: 9px;
  place-items: center;
}

.match-import-backend-copy {
  flex: 1;
  min-width: 0;

  >strong {
    display: block;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.5;
    color: #2d4b3a;
  }

  >p {
    margin: 3px 0 0;
    font-size: 11px;
    line-height: 1.6;
    color: #718378;
  }
}

.match-import-invalid-list {
  max-height: 140px;
  padding: 7px 10px;
  margin: 9px 0 0;
  overflow: auto;
  list-style: none;
  background: rgba(255, 255, 255, .78);
  border: 1px solid #f1e2c6;
  border-radius: 8px;
  scrollbar-color: #e1cba7 transparent;
  scrollbar-width: thin;

  li {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    padding: 3px 0;
    font-size: 11px;
    line-height: 1.55;

    &+li {
      border-top: 1px dashed #f1e6d2;
    }
  }

  b {
    flex: 0 0 auto;
    min-width: 54px;
    font-weight: 700;
    color: #a66b14;
  }

  span {
    min-width: 0;
    color: #7f6c50;
    overflow-wrap: anywhere;
  }
}

.match-import-backend-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 10px;

  .el-button {
    margin-left: 0;
    border-radius: 8px;
  }
}

@keyframes matchImportBackendIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.json-import-match-table {
  width: 100%;
}

.json-import-match-table ::v-deep th {
  font-weight: 600;
  color: #405848;
  background: #f3f9f5;
}

.json-import-match-table ::v-deep .el-table__body tr.is-invalid-row>td {
  background: #fff9f7;
}

.json-import-match-table ::v-deep .el-table__body tr.is-invalid-row:hover>td {
  background: #fff4f0;
}

.match-import-team-cell {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 5px 6px;
  border: 1px solid transparent;
  border-radius: 8px;
  transition: background-color .18s ease, border-color .18s ease, box-shadow .18s ease;

  &+& {
    margin-top: 5px;
  }

  &:not(.is-pending-fuzzy):not(.is-fuzzy-adopted):not(.is-manual):not(.is-unmatched):hover {
    background: #f6fbf8;
  }

  &.is-pending-fuzzy {
    background: #fffaf0;
    border-color: #efdfbf;

    &:hover {
      box-shadow: 0 4px 12px rgba(191, 132, 35, .12);
    }
  }

  &.is-fuzzy-adopted {
    background: #fffaf0;
    border-color: #ecd6a8;
  }

  &.is-manual {
    background: #f3f8ff;
    border-color: #d7e5ff;
  }

  &.is-unmatched {
    background: #fff6f5;
    border-color: #f2d1cd;
  }
}

.match-import-team-side {
  display: grid;
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  font-size: 10px;
  font-weight: 700;
  color: #278b55;
  background: #eaf8ef;
  border: 1px solid #d2ecdc;
  border-radius: 7px;
  place-items: center;

  &.is-away {
    color: #3d73bf;
    background: #eef5ff;
    border-color: #d8e6fb;
  }
}

.match-import-team-copy {
  flex: 1;
  min-width: 0;
}

.match-import-team-line {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;

  b {
    min-width: 0;
    overflow: hidden;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.45;
    color: #2f5d43;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .el-tag {
    flex: 0 0 auto;
    height: 19px;
    padding: 0 5px;
    font-size: 10px;
    line-height: 17px;
    border-radius: 6px;
  }
}

.match-import-team-copy p {
  margin: 3px 0 0;
  font-size: 10px;
  line-height: 1.5;
  color: #8a7b63;
  overflow-wrap: anywhere;
}

.match-import-team-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;
  align-items: center;
  padding-top: 1px;
}

.match-import-team-action.el-button {
  height: 22px;
  padding: 0 7px;
  margin-left: 0;
  font-size: 10px;
  border-radius: 6px;
  transition: transform .16s ease, box-shadow .16s ease;

  &:hover,
  &:focus {
    transform: translateY(-1px);
    box-shadow: 0 4px 9px rgba(47, 111, 76, .1);
  }
}

.match-import-fuzzy-confirm {
  animation: matchImportBackendIn .26s ease both;
}

.match-import-fuzzy-lead {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 13px 14px;
  background: linear-gradient(135deg, #fff9ec 0%, #fffdf8 100%);
  border: 1px solid #efdfbf;
  border-radius: 11px;

  strong {
    display: block;
    font-size: 13px;
    line-height: 1.5;
    color: #7c571a;
  }

  p {
    margin: 4px 0 0;
    font-size: 11px;
    line-height: 1.65;
    color: #927b58;
  }
}

.match-import-fuzzy-mark {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  font-size: 17px;
  color: #c28a24;
  background: #fff;
  border: 1px solid #efdfbf;
  border-radius: 10px;
  box-shadow: 0 5px 12px rgba(190, 132, 34, .1);
  place-items: center;
}

.match-import-fuzzy-compare {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  margin-top: 13px;

  >i {
    font-size: 16px;
    color: #bfa36e;
    text-align: center;
  }
}

.match-import-fuzzy-side {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 10px 11px;
  border-radius: 9px;

  span {
    font-size: 10px;
    color: #8a8f8c;
  }

  b {
    overflow: hidden;
    font-size: 13px;
    line-height: 1.45;
    color: #34483b;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    overflow: hidden;
    font-size: 10px;
    color: #8a948d;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.is-original {
    background: #f7f9f8;
    border: 1px dashed #dbe3de;
  }

  &.is-candidate {
    background: #fffaf0;
    border: 1px solid #ecd6a8;
  }
}

.match-import-fuzzy-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 10px;
  padding: 10px 12px;
  margin-top: 10px;
  background: #f8fbf9;
  border: 1px solid #e3eee7;
  border-radius: 9px;

  span {
    display: flex;
    gap: 7px;
    align-items: baseline;
    min-width: 0;
    font-size: 11px;
  }

  em {
    flex: 0 0 auto;
    font-style: normal;
    color: #8a978f;
  }

  b {
    min-width: 0;
    overflow: hidden;
    font-weight: 600;
    color: #3b5847;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.match-import-fuzzy-warning {
  display: flex;
  gap: 7px;
  align-items: flex-start;
  padding: 8px 10px;
  margin-top: 10px;
  font-size: 11px;
  line-height: 1.55;
  color: #9b6d20;
  background: #fff8e9;
  border-radius: 8px;

  i {
    margin-top: 2px;
  }
}

@media (max-width: 720px) {
  .match-import-team-cell {
    flex-wrap: wrap;
  }

  .match-import-team-actions {
    width: 100%;
    padding-left: 30px;
  }

  .match-import-fuzzy-compare {
    grid-template-columns: 1fr;

    >i {
      transform: rotate(90deg);
    }
  }

  .match-import-fuzzy-meta {
    grid-template-columns: 1fr;
  }
}

.match-prompt-scope {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 12px;
  background: #f5fbf7;
  border: 1px solid #dcece2;
  border-radius: 9px;

  p {
    margin: 0;
    font-size: 12px;
    line-height: 1.65;
    color: #4b6b58;
    overflow-wrap: anywhere;
  }
}

.match-prompt-scope-label {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.65;
  color: #268c55;
}
</style>
