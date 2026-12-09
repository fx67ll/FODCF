<template>
  <div class="app-container dortmund-secondary-page return-analysis-page">
    <div class="analysis-hero">
      <div class="analysis-hero-left">
        <button type="button" class="analysis-hero-icon"
          :class="{ 'is-active': showOngoingPanel, 'has-ongoing': ongoingTotal > 0 }"
          :aria-expanded="showOngoingPanel ? 'true' : 'false'" aria-controls="ongoing-analysis-panel"
          title="点击立即刷新批次状态，并展开或收起批次提醒" @click="toggleOngoingPanel">
          <i class="el-icon-data-analysis"></i>
          <span class="analysis-hero-icon-ping" aria-hidden="true"></span>
        </button>
        <div class="analysis-hero-copy">
          <div class="analysis-hero-eyebrow">
            <span class="analysis-hero-eyebrow-dot"></span>
            {{ analysisPath === "manual" ? "人工导出分析" : "内部系统分析" }}
          </div>
          <div class="analysis-hero-title-row">
            <h2>发起回报组合分析</h2>
            <el-tooltip v-if="!autoPollingEnabled" content="立即刷新批次提醒与当前批次数据" placement="top" :open-delay="250">
              <button type="button" class="analysis-hero-refresh" :class="{ 'is-loading': pageRefreshing }"
                :disabled="pageRefreshing" aria-label="立即刷新批次提醒与当前批次数据" @click="handleManualRefresh">
                <i class="el-icon-refresh"></i>
              </button>
            </el-tooltip>
          </div>
          <p>可选择自动AI异步分析或人工AI任务处理；人工任务导出后等待第三方标准结果回填</p>
        </div>
      </div>
      <div class="analysis-hero-actions">
        <el-button type="text" class="dortmund-theme-text dortmund-back-button" icon="el-icon-back"
          @click="backToHistory">
          返回回报组合工作区
        </el-button>
      </div>
    </div>

    <transition name="ongoing-panel" @enter="enterOngoingPanel" @after-enter="afterEnterOngoingPanel"
      @enter-cancelled="afterEnterOngoingPanel" @leave="leaveOngoingPanel" @after-leave="afterLeaveOngoingPanel"
      @leave-cancelled="afterLeaveOngoingPanel">
      <section v-if="showOngoingPanel" id="ongoing-analysis-panel" class="analysis-card ongoing-analysis-card"
        aria-live="polite">
        <div class="ongoing-analysis-head">
          <div class="ongoing-analysis-title">
            <span class="ongoing-alert-icon" aria-hidden="true">
              <i class="el-icon-bell"></i>
              <span class="ongoing-alert-wave"></span>
            </span>
            <div class="ongoing-title-copy">
              <span class="ongoing-title-kicker"><span class="ongoing-live-dot"></span>批次运行提醒</span>
              <strong>
                还有
                <transition name="ongoing-count-pop" mode="out-in">
                  <b :key="ongoingAttentionVersion" class="ongoing-count-number">{{ ongoingTotal }}</b>
                </transition>
                个批次正在处理
              </strong>
              <p>后台按顺序排队执行。若已提交相同条件，请先查看批次结果，避免重复提交。</p>
            </div>
          </div>
          <div class="ongoing-analysis-actions">
            <button type="button" class="ongoing-refresh" :class="{ 'is-loading': pageRefreshing }"
              @click="handleManualRefresh">
              <i class="el-icon-refresh"></i>
              刷新
            </button>
            <button type="button" class="ongoing-history" @click="openHistoryDrawer">
              <i class="el-icon-tickets"></i>
              历史记录
            </button>
          </div>
        </div>
        <div class="ongoing-analysis-grid">
          <article v-for="(task, index) in visibleOngoingTasks" :key="task.generationId" class="ongoing-task-card"
            :class="{ 'is-current': String(task.generationId) === String(generationId) }"
            :style="{ animationDelay: `${index * 70}ms` }">
            <span class="ongoing-task-status" aria-hidden="true"><i></i></span>
            <div class="ongoing-task-main">
              <strong>{{ task.generationCode || `批次 #${task.generationId}` }}</strong>
              <p>{{ formatGenerationMode(task.generationMode) }} · {{ formatEvidenceStatus(task.aiEvidenceStatus) }}</p>
              <div class="ongoing-task-meta">
                <span><i class="el-icon-time"></i>{{ formatOngoingTime(task.startedTime || task.createTime) }}</span>
                <span><i class="el-icon-refresh"></i>{{ formatOngoingAttempt(task) }}</span>
              </div>
            </div>
            <button type="button" class="ongoing-task-view" @click="viewOngoingTask(task)">查看</button>
          </article>
        </div>
        <div class="ongoing-analysis-foot">
          <p v-if="ongoingTotal > visibleOngoingTasks.length" class="ongoing-analysis-more">
            另有 {{ ongoingTotal - visibleOngoingTasks.length }} 个批次正在执行或排队，可到历史记录中查看。
          </p>
          <p class="ongoing-analysis-tip" :class="{ 'is-paused': !autoPollingEnabled }">
            <i :class="autoPollingEnabled ? 'el-icon-time' : 'el-icon-turn-off'"></i>
            {{ autoPollingEnabled ? "每 10 秒自动刷新，离开页面不会中断批次。" : "自动刷新已关闭，可使用标题旁刷新按钮更新数据。" }}
          </p>
        </div>
      </section>
    </transition>

    <div class="analysis-main">
      <div class="analysis-card generate-card">
        <div class="analysis-card-title generate-card-heading">
          <span><i class="el-icon-set-up"></i>生成条件</span>
          <small>按区块配置后提交后台执行</small>
        </div>
        <el-form ref="generateForm" :model="generateForm" :rules="generateRules" label-position="top" size="small"
          class="generate-form">
          <section class="generate-section generate-path-section">
            <div class="generate-section-head generate-path-head">
              <span class="generate-step">01</span>
              <div class="generate-section-copy">
                <strong>分析路径</strong>
                <small>先选择分析由系统内部执行，或导出给第三方 AI 离线处理；两种路径共用下方业务参数</small>
              </div>
              <transition name="path-polling">
                <div v-if="analysisPath === 'internal'" class="path-head-polling">
                  <span v-if="autoPollingEnabled && lastRefreshTimeLabel" class="path-head-updated">
                    更新于 {{ lastRefreshTimeLabel }}
                  </span>
                  <span>自动刷新</span>
                  <el-tooltip content="按页面节奏更新批次提醒与当前批次数据，设置保存在本机浏览器。" placement="top" :open-delay="250">
                    <el-switch v-model="autoPollingEnabled" active-color="#2ecc71" inactive-color="#b9c9c1"
                      aria-label="自动刷新批次状态" @change="handleAutoPollingChange" />
                  </el-tooltip>
                </div>
              </transition>
            </div>
            <div class="path-cards" role="radiogroup" aria-label="分析路径">
              <button type="button" class="path-card" :class="{ active: analysisPath === 'internal' }"
                :aria-pressed="analysisPath === 'internal' ? 'true' : 'false'" @click="selectAnalysisPath('internal')">
                <span class="path-card-icon"><i class="el-icon-cpu"></i></span>
                <span class="path-card-copy">
                  <strong>内部系统分析</strong>
                  <small>提交后由系统内部异步执行 AI 分析，候选结果直接回到本页</small>
                </span>
                <i class="el-icon-success path-card-check" v-if="analysisPath === 'internal'"></i>
              </button>
              <button type="button" class="path-card" :class="{ active: analysisPath === 'manual' }"
                :aria-pressed="analysisPath === 'manual' ? 'true' : 'false'" @click="selectAnalysisPath('manual')">
                <span class="path-card-icon"><i class="el-icon-document-add"></i></span>
                <span class="path-card-copy">
                  <strong>人工导出分析 <em>默认</em></strong>
                  <small>冻结同一业务快照并下载第三方 AI 任务，导入标准 JSON 后回到本页</small>
                </span>
                <i class="el-icon-success path-card-check" v-if="analysisPath === 'manual'"></i>
              </button>
            </div>
            <div class="path-note">
              <i class="el-icon-info"></i>
              <span>分析路径只决定本次提交去向，不写入批次或数据库字段；下方主观/AI 模式仍决定权重与检索策略。</span>
            </div>
          </section>

          <section class="generate-section generate-mode-section">
            <div class="generate-section-head">
              <span class="generate-step">02</span>
              <div class="generate-section-copy">
                <strong>分析模式</strong>
                <small>主观模式沿用人工权重，AI 模式由模型独立评估；模式决定本次分析的决策方式</small>
              </div>
            </div>
            <div class="mode-cards" role="radiogroup" aria-label="分析模式">
              <button type="button" class="mode-card" :class="{ active: generateForm.generationMode === 'S' }"
                :aria-pressed="generateForm.generationMode === 'S' ? 'true' : 'false'"
                @click="generateForm.generationMode = 'S'">
                <span class="mode-card-icon"><i class="el-icon-user"></i></span>
                <span class="mode-card-copy">
                  <strong>主观模式</strong>
                  <small>使用当前有效倍率的人工权重，不执行平台检索</small>
                </span>
                <i class="el-icon-success mode-card-check" v-if="generateForm.generationMode === 'S'"></i>
              </button>
              <button type="button" class="mode-card" :class="{ active: generateForm.generationMode === 'A' }"
                :aria-pressed="generateForm.generationMode === 'A' ? 'true' : 'false'"
                @click="generateForm.generationMode = 'A'">
                <span class="mode-card-icon"><i class="el-icon-cpu"></i></span>
                <span class="mode-card-copy">
                  <strong>AI 模式 <em>默认</em></strong>
                  <small>先规划并受控检索补充信息，再独立评估权重</small>
                </span>
                <i class="el-icon-success mode-card-check" v-if="generateForm.generationMode === 'A'"></i>
              </button>
            </div>
          </section>

          <section class="generate-section generate-analysis-config-section">
            <div class="generate-section-head">
              <span class="generate-step">03</span>
              <div class="generate-section-copy">
                <strong>分析配置</strong>
                <small>集中设置内部 AI 的候选规模、倍率输入口径与复核方式；仅内部系统分析生效</small>
              </div>
            </div>
            <transition name="analysis-config" mode="out-in">
              <div v-if="analysisPath === 'internal'" key="internal" class="analysis-config-card">
                <div class="analysis-config-intro">
                  <span class="analysis-config-intro-icon"><i class="el-icon-setting"></i></span>
                  <span class="analysis-config-intro-copy">
                    <strong>内部系统 AI 参数</strong>
                    <small>所有参数随本次提交冻结；关闭交叉复核时沿用主模型，不会随机切换分析模型。</small>
                  </span>
                  <span class="analysis-config-badge"><i class="el-icon-lock"></i>仅内部路径生效</span>
                </div>
                <div class="analysis-config-grid">
                  <article class="analysis-config-item candidate-count-panel"
                    :class="{ 'is-fixed': !autoCandidateCount }">
                    <div class="analysis-config-item-head">
                      <span class="analysis-config-icon candidate-count-icon"><i class="el-icon-s-grid"></i></span>
                      <span class="analysis-config-copy candidate-count-text">
                        <strong>
                          AI 候选数量
                          <em>{{ autoCandidateCount ? "弹性生成" : `固定 ${customCandidateCount} 条` }}</em>
                        </strong>
                        <small>开启时由 AI 在 1–{{ maxCandidateCount }} 条内按证据质量决定；关闭后可指定必须返回的数量。</small>
                      </span>
                      <label class="analysis-config-switch">
                        <span>弹性数量</span>
                        <el-switch v-model="autoCandidateCount" active-color="#2ecc71" inactive-color="#b9c9c1"
                          aria-label="是否由 AI 弹性决定候选数量" />
                      </label>
                    </div>
                    <div class="analysis-config-item-foot">
                      <span class="analysis-config-state">
                        <i :class="autoCandidateCount ? 'el-icon-magic-stick' : 'el-icon-lock'"></i>
                        {{ autoCandidateCount ? "由 AI 按证据质量决定数量" : `本次固定返回 ${customCandidateCount} 条` }}
                      </span>
                      <transition name="candidate-count-stepper">
                        <span v-if="!autoCandidateCount" class="candidate-count-stepper">
                          <span>固定条数</span>
                          <el-input-number v-model="customCandidateCount" size="mini" controls-position="right"
                            :min="minCandidateCount" :max="maxCandidateCount" />
                          <span>条</span>
                        </span>
                      </transition>
                    </div>
                  </article>

                  <article class="analysis-config-item odds-visibility-panel"
                    :class="{ 'is-revealed': !generateForm.hideOdds }">
                    <div class="analysis-config-item-head">
                      <span class="analysis-config-icon odds-visibility-icon"><i class="el-icon-view"></i></span>
                      <span class="analysis-config-copy odds-visibility-copy">
                        <strong>
                          倍率数据可见性
                          <em>{{ generateForm.hideOdds ? "占位文本" : "真实倍率" }}</em>
                        </strong>
                        <small>默认隐藏真实倍率；金额与回报始终由后端按冻结快照复算，不采用 AI 返回的数值。</small>
                      </span>
                      <label class="analysis-config-switch">
                        <span>隐藏真实倍率</span>
                        <el-switch v-model="generateForm.hideOdds" active-color="#2ecc71" inactive-color="#b9c9c1"
                          aria-label="是否隐藏真实倍率" />
                      </label>
                    </div>
                    <div class="analysis-config-item-foot">
                      <span class="analysis-config-state" :class="{ 'is-emphasis': !generateForm.hideOdds }">
                        <i :class="generateForm.hideOdds ? 'el-icon-lock' : 'el-icon-warning-outline'"></i>
                        {{ generateForm.hideOdds ? "AI 仅接收固定占位文本，无法推断倍率高低" : "AI 将接收真实倍率，仅作为市场参考" }}
                      </span>
                    </div>
                  </article>

                  <article class="analysis-config-item analysis-config-item-wide cross-verify-panel"
                    :class="{ 'is-active': generateForm.crossVerificationEnabled, 'is-unavailable': !crossVerificationCapability.available }">
                    <div class="analysis-config-item-head cross-verify-head">
                      <span class="analysis-config-icon cross-verify-mark"><i class="el-icon-connection"></i></span>
                      <span class="analysis-config-copy cross-verify-copy">
                        <strong>多模型交叉复核</strong>
                        <small>同一批次由多个模型分别规划证据并独立分析，再统一经过后端校验与去重。</small>
                      </span>
                      <label class="analysis-config-switch">
                        <span>启用复核</span>
                        <el-switch v-model="generateForm.crossVerificationEnabled" active-color="#2ecc71"
                          inactive-color="#bfd2c6"
                          :disabled="submitting || manualSubmitting || !crossVerificationCapability.available" />
                      </label>
                    </div>
                    <div class="analysis-config-item-foot cross-verify-body">
                      <span class="cross-verify-limit">
                        <i class="el-icon-cpu"></i>
                        已配置 {{ crossVerificationCapability.configuredModels || 0 }} 种模型
                      </span>
                      <label v-if="generateForm.crossVerificationEnabled" class="cross-verify-count">
                        <span>参与模型数</span>
                        <el-input-number v-model="generateForm.verificationModelCount" size="mini"
                          controls-position="right" :min="crossVerificationCapability.minModels || 2"
                          :max="crossVerificationCapability.maxModels || 3"
                          :disabled="submitting || manualSubmitting" />
                        <small>2–{{ crossVerificationCapability.maxModels || 3 }} 种，数量越多耗时越长</small>
                      </label>
                      <span v-else class="cross-verify-idle">关闭时使用主模型，行为与现有批次一致</span>
                    </div>
                    <div v-if="!crossVerificationCapability.available" class="cross-verify-unavailable">
                      <i class="el-icon-warning-outline"></i>
                      后端尚未配置至少两种可用模型，补充模型池配置后即可开启交叉复核。
                    </div>
                    <div v-else-if="generateForm.crossVerificationEnabled" class="cross-verify-hint">
                      <i class="el-icon-circle-check"></i>
                      采用确定性模型顺序，不做随机分配；任一模型失败时整批失败，避免交叉复核结果失真。
                    </div>
                  </article>
                </div>
              </div>
              <div v-else key="manual" class="analysis-config-empty">
                <span class="analysis-config-empty-icon"><i class="el-icon-document-add"></i></span>
                <span class="analysis-config-empty-copy">
                  <strong>人工导出分析不启用内部 AI 配置</strong>
                  <small>候选数量、倍率可见性与多模型交叉复核仅作用于内部系统异步分析。</small>
                </span>
              </div>
            </transition>
          </section>

          <section class="generate-section generate-preference-section">
            <div class="generate-section-head">
              <span class="generate-step">04</span>
              <div class="generate-section-copy">
                <strong>组合偏好</strong>
                <small>快捷预设会填充四项受控维度；偏好仅作为 AI 组合策略提示，不改变金额、倍率、回报与偏差的确定性计算</small>
              </div>
            </div>
            <div class="preference-cards" role="radiogroup" aria-label="组合偏好">
              <button v-for="option in preferenceOptions" :key="option.value" type="button" class="preference-card"
                :class="[preferenceToneClass(option), { active: generateForm.preferenceCode === option.value }]"
                :aria-pressed="generateForm.preferenceCode === option.value ? 'true' : 'false'"
                @click="handlePreferencePresetClick(option)">
                <i :class="option.icon" class="preference-card-icon"></i>
                <span class="preference-card-copy">
                  <strong>{{ option.label }}</strong>
                  <small>{{ option.description }}</small>
                </span>
              </button>
            </div>
            <div class="preference-dimension-head">
              <div>
                <strong>高级组合维度</strong>
                <small>逐项组合风险、结构、投入与回报意图；调整任一项后自动切换为自定义</small>
              </div>
              <span class="preference-active-label" :class="preferenceActiveToneClass">{{ preferenceLabel }}</span>
            </div>
            <div class="preference-dimension-grid">
              <div v-for="group in preferenceDimensionGroups" :key="group.key" class="preference-dimension">
                <div class="preference-dimension-title">
                  <span>{{ group.label }}</span>
                  <small>{{ selectedDimensionDescription(group) }}</small>
                </div>
                <div class="preference-dimension-options" role="radiogroup" :aria-label="group.label">
                  <button v-for="option in group.options" :key="option.value" type="button"
                    class="preference-dimension-option"
                    :class="[preferenceDimensionToneClass(option), { active: generateForm.preferenceDimensions[group.key] === option.value }]"
                    :aria-pressed="generateForm.preferenceDimensions[group.key] === option.value ? 'true' : 'false'"
                    :title="option.description" @click="handlePreferenceDimensionChange(group.key, option.value)">
                    {{ option.label }}
                  </button>
                </div>
              </div>
            </div>
          </section>


          <section class="generate-section">
            <div class="generate-section-head">
              <span class="generate-step">05</span>
              <div class="generate-section-copy">
                <strong>参与比赛</strong>
                <small>仅展示存在有效倍率的比赛，单次最多选择 {{ maxAnalysisMatches }} 场</small>
              </div>
            </div>
            <el-form-item prop="matchIds">
              <div class="selected-match-panel">
                <div class="selected-match-toolbar">
                  <div class="selected-match-toolbar-copy">
                    <strong>{{ selectedMatches.length }} 场已选择</strong>
                    <small>支持跨页选择，列表按当前选择顺序展示</small>
                  </div>
                  <div class="selected-match-toolbar-actions">
                    <el-button type="success" plain size="mini" icon="el-icon-search"
                      @click="matchSelectorVisible = true">选择比赛</el-button>
                    <el-button size="mini" icon="el-icon-delete" :disabled="!selectedMatches.length"
                      @click="clearSelectedMatches">清空</el-button>
                  </div>
                </div>
                <div class="selected-match-list" v-if="selectedMatches.length">
                  <div class="selected-match-row" v-for="(match, index) in selectedMatches" :key="match.matchId">
                    <span class="selected-match-index">{{ index + 1 }}</span>
                    <span class="selected-match-copy">
                      <strong :title="formatMatchTeams(match)">{{ formatMatchTeams(match) }}</strong>
                      <small><i class="el-icon-time"></i>{{ formatMatchTime(match) || "比赛时间未填写" }}</small>
                    </span>
                    <el-button type="text" class="selected-match-remove" icon="el-icon-close" title="移除该比赛"
                      @click="handleRemoveSelectedMatch(index)" />
                  </div>
                </div>
                <div class="selected-match-empty" v-else>
                  <i class="el-icon-football"></i>
                  <span>尚未选择比赛，点击“选择比赛”从有效倍率比赛中添加</span>
                </div>
                <div class="selected-match-summary">
                  <i class="el-icon-info"></i>
                  <span>已选 {{ generateForm.matchIds.length }} / {{ availableMatchCount }} 场：{{ modeHint }}</span>
                </div>
              </div>
            </el-form-item>
          </section>

          <section class="generate-section">
            <div class="generate-section-head">
              <span class="generate-step">06</span>
              <div class="generate-section-copy">
                <strong>补充业务目标</strong>
                <small>先阅读固定业务约束，再补充本次分析特有的目标；补充内容不得复述或覆盖固定规则</small>
              </div>
            </div>
            <el-form-item prop="supplementaryObjectives">
              <div class="predefined-objective-panel">
                <div class="predefined-objective-head">
                  <span class="predefined-objective-title">
                    <i class="el-icon-lock"></i>
                    <strong>后端预定义业务目标</strong>
                  </span>
                  <span class="predefined-objective-badge">{{ displayedPredefinedBusinessObjectives.length }}
                    条固定约束</span>
                </div>
                <ol class="predefined-objective-list">
                  <li v-for="(objective, index) in displayedPredefinedBusinessObjectives" :key="index">{{ objective }}
                  </li>
                </ol>
                <div class="predefined-objective-note">
                  以下补充目标与固定约束同时生效；重复、冲突或试图弱化固定约束的内容不会成为有效业务目标。
                </div>
              </div>
              <!-- 常用补充目标仅写入下方可编辑列表，不改变后端预定义约束；再次点击可撤销。 -->
              <div class="quick-objective-panel">
                <div class="quick-objective-head">
                  <span class="quick-objective-title">
                    <i class="el-icon-magic-stick"></i>
                    <strong>常用补充目标</strong>
                    <small>点击快捷填入，再次点击撤销；仍可在下方继续微调</small>
                  </span>
                  <span class="quick-objective-capacity" :class="{ 'is-full': quickObjectiveAtLimit }">
                    {{ filledSupplementaryObjectiveCount }}
                    / {{ supplementaryObjectiveLimit }} 条
                  </span>
                </div>
                <div class="quick-objective-chips">
                  <el-tooltip v-for="(preset, index) in quickObjectivePresets" :key="preset.id"
                    :content="preset.text" placement="top" :open-delay="220">
                    <button type="button" class="quick-objective-chip"
                      :class="{ 'is-active': isQuickObjectiveActive(preset), 'is-pulse': quickObjectivePulseId === preset.id }"
                      :style="{ animationDelay: `${index * 42}ms` }"
                      :disabled="quickObjectiveAtLimit && !isQuickObjectiveActive(preset)"
                      :aria-pressed="isQuickObjectiveActive(preset) ? 'true' : 'false'"
                      @click="handleQuickObjectivePresetClick(preset)">
                      <i :class="preset.icon"></i>
                      <span>{{ preset.label }}</span>
                      <i :class="isQuickObjectiveActive(preset) ? 'el-icon-check' : 'el-icon-plus'"
                        class="quick-objective-chip-action"></i>
                    </button>
                  </el-tooltip>
                </div>
                <div class="quick-objective-meter">
                  <span class="quick-objective-meter-track">
                    <span class="quick-objective-meter-fill"
                      :style="{ width: `${Math.min(quickObjectiveUsedLength / objectiveLimits.maxTotalLength, 1) * 100}%` }"></span>
                  </span>
                  <span :class="{ 'is-warning': quickObjectiveAtLimit }">
                    {{ quickObjectiveAtLimit ? '已达到补充目标条数上限' : '将只追加本次分析意图，不覆盖固定规则' }}
                  </span>
                </div>
              </div>
              <div class="supplementary-list">
                <div class="supplementary-item" v-for="(item, index) in supplementaryObjectiveList"
                  :key="index">
                  <el-input :value="item" @input="handleSupplementaryObjectiveInput(index, $event)"
                    :maxlength="objectiveLimits.maxSingleLength" show-word-limit
                    :placeholder="`第 ${index + 1} 条补充目标，例如：优先选择主场优势明显的比赛`" />
                  <el-button type="text" class="supplementary-remove" icon="el-icon-delete" title="删除该补充目标"
                    @click="handleRemoveSupplementaryObjective(index)" />
                </div>
                <el-button type="text" class="supplementary-add" icon="el-icon-plus"
                  :disabled="supplementaryObjectiveList.length >= supplementaryObjectiveLimit"
                  @click="handleAddSupplementaryObjective">
                  添加业务目标（{{ supplementaryObjectiveList.length }} / {{ supplementaryObjectiveLimit }}）
                </el-button>
              </div>
              <div class="supplementary-conflict" v-if="supplementaryObjectiveConflict">
                <i class="el-icon-warning-outline"></i>
                <span>{{ supplementaryObjectiveConflict }}</span>
              </div>
              <div class="supplementary-hint">
                请填写固定约束未覆盖的本次分析意图，例如比赛层面的特定关注点；无需重复上方规则。
              </div>
            </el-form-item>
          </section>

          <section class="generate-section generate-submit-section">
            <div class="generate-section-head">
              <span class="generate-step">07</span>
              <div class="generate-section-copy">
                <strong>金额与提交</strong>
                <small>金额仅参与后台确定性计算；确认路径与参数后使用唯一提交按钮执行</small>
              </div>
            </div>
            <div class="submit-workspace">
              <div class="amount-parameter-panel">
                <div class="parameter-panel-head">
                  <div>
                    <strong>金额参数</strong>
                    <small>普通十进制数，最多保留两位小数</small>
                  </div>
                  <span class="parameter-panel-tag">单笔上限 {{ maxBusinessAmount }} 元</span>
                </div>
                <el-row :gutter="12">
                  <el-col :xs="24" :sm="12">
                    <el-form-item prop="inputAmount">
                      <template slot="label">
                        <dortmund-form-label label="基础金额" :tip="amountTip" />
                      </template>
                      <el-input v-model="generateForm.inputAmount" placeholder="如 100.00">
                        <template slot="append">元</template>
                      </el-input>
                    </el-form-item>
                  </el-col>
                  <el-col :xs="24" :sm="12">
                    <el-form-item prop="targetAmount">
                      <template slot="label">
                        <dortmund-form-label label="目标金额" :tip="amountTip" />
                      </template>
                      <el-input v-model="generateForm.targetAmount" placeholder="如 200.00">
                        <template slot="append">元</template>
                      </el-input>
                    </el-form-item>
                  </el-col>
                </el-row>
                <div class="amount-parameter-note">
                  <i class="el-icon-info"></i>
                  <span>基础金额用于投入与回报测算，目标金额用于偏差参考；候选回报、倍率和偏差均以后台计算结果为准。</span>
                </div>
              </div>
              <div class="submit-action-panel">
                <div class="parameter-panel-head">
                  <div>
                    <strong>提交确认</strong>
                    <small>当前路径已决定唯一执行动作，减少误点另一入口的风险</small>
                  </div>
                </div>
                <div class="submit-path-summary">
                  <span class="submit-path-icon"><i :class="analysisPathIcon"></i></span>
                  <span class="submit-path-copy">
                    <strong>{{ analysisPathLabel }}</strong>
                    <small>{{ analysisPathDescription }}</small>
                  </span>
                </div>
                <div class="generate-actions">
                  <el-button type="success" class="generate-btn"
                    :class="{ 'manual-generate-btn': analysisPath === 'manual' }" :icon="analysisPathIcon"
                    :loading="submitting || manualSubmitting"
                    :disabled="submitting || manualSubmitting || !!supplementaryObjectiveConflict"
                    @click="handleSelectedPathSubmit" v-hasPermi="['dortmund:return:generate']">
                    {{ selectedSubmitText }}
                  </el-button>
                </div>
                <div class="async-tip">
                  <i class="el-icon-info"></i>
                  <span>{{ analysisPath === 'manual' ? '人工批次立即冻结同一份业务快照，不进入自动 AI 队列。' :
                    '内部批次由后台异步执行，页面轮询只负责读取状态，不会中断后台任务。' }}</span>
                </div>
              </div>
            </div>
          </section>
        </el-form>
      </div>

      <div class="analysis-card candidates-card">
        <div class="analysis-card-title candidates-heading">
          <span><i class="el-icon-trophy"></i>候选列表 <b>{{ candidateList.length }}</b></span>
          <div class="candidate-tools" v-if="candidateList.length">
            <el-select v-model="candidateSortField" size="mini" style="width: 112px"
              popper-class="dortmund-theme-popper" @change="handleCandidateSortChange">
              <el-option label="预计回报" value="estimatedReturn" />
              <el-option label="偏差金额" value="deviationAmount" />
              <el-option label="组合倍率" value="combinedOdds" />
              <el-option label="场次" value="matchCount" />
              <el-option v-if="isManualGeneration" label="导入顺序" value="combinationId" />
            </el-select>
            <el-select v-model="candidateSortOrder" size="mini" style="width: 76px" popper-class="dortmund-theme-popper"
              @change="handleCandidateSortChange">
              <el-option label="降序" value="desc" />
              <el-option label="升序" value="asc" />
            </el-select>
            <span>已勾选 {{ selectedCandidateIds.length }}</span>
            <el-button type="success" plain size="mini" icon="el-icon-check" :loading="batchAdoptLoading"
              :disabled="!selectedCandidateIds.length" @click="handleBatchAdopt"
              v-hasPermi="['dortmund:return:review']">批量采用</el-button>
          </div>
        </div>

        <div v-if="generationId" class="batch-status-card" :class="statusTone">
          <div class="batch-status-icon">
            <i :class="statusIcon"></i>
          </div>
          <div class="batch-status-copy">
            <strong>{{ statusTitle }}</strong>
            <span>{{ statusDescription }}</span>
          </div>
          <div class="batch-status-meta">
            <span v-if="generationDetail.generationCode">{{ generationDetail.generationCode }}</span>
            <span v-if="generationDetail.resultSource">来源：{{ formatResultSource(generationDetail.resultSource)
            }}</span>
            <span v-if="generationDetail.generationMode === 'A' && !isManualGeneration">证据：{{
              formatEvidenceStatus(generationDetail.aiEvidenceStatus)
            }}</span>
            <span v-if="pollCount && generationProcessing">第 {{ pollCount }} 次状态检查</span>
          </div>
        </div>

        <div v-if="generationId && showAiWorkflow" class="analysis-card ai-workflow-card">
          <div class="analysis-card-title">
            <i class="el-icon-share"></i>AI分析工作流
          </div>
          <return-ai-workflow :generation="generationDetail" :can-view-raw="hasRemarkQueryPermission" />
        </div>

        <manual-ai-task-panel :generation-id="generationDetail.generationId || generationId"
          :generation-code="generationDetail.generationCode || ''"
          :generation-status="generationDetail.generationStatus || generationStatus"
          :result-source="generationDetail.resultSource || ''" :generated-count="generationDetail.generatedCount || 0"
          @open-import="handleManualPanelImport" @open-template="handleManualTemplateOpen" />
        <manual-ai-import-drawer :visible.sync="manualImportVisible"
          :generation-id="manualImportContext.generationId || null"
          :generation-code="manualImportContext.generationCode || ''"
          :generation-status="manualImportContext.generationStatus || null"
          :result-source="manualImportContext.resultSource || ''"
          :generated-count="manualImportContext.generatedCount || 0" @imported="handleManualImported" />
        <manual-ai-template-drawer :visible.sync="manualTemplateVisible" :initial-tab="manualTemplateTab" />

        <transition-group name="candidate-pop" tag="div" class="candidate-list" v-if="candidateList.length">
          <div class="candidate-item" v-for="(combination, index) in candidateList" :key="combination.combinationId">
            <el-checkbox class="candidate-check" :value="selectedCandidateIds.includes(combination.combinationId)"
              :disabled="combination.adoptedFlag === 'Y'" @change="toggleCandidateSelection(combination, $event)" />
            <div class="candidate-rank">{{ index + 1 }}</div>
            <div class="candidate-main">
              <div class="candidate-title-row">
                <span class="candidate-title">{{ combination.combinationTitle || combination.combinationCode }}</span>
                <el-tag v-if="isManualGeneration && readCandidateIds.includes(combination.combinationId)" size="mini"
                  class="candidate-read-tag">已阅</el-tag>
                <el-tag :type="combination.adoptedFlag === 'Y' ? 'success' : 'info'" size="mini">
                  {{ combination.adoptedFlag === "Y" ? "已采用" : "未采用" }}
                </el-tag>
                <dortmund-verification-status-tag :status="combination.verificationStatus" />
              </div>
              <div class="candidate-metrics">
                <span>预计回报 <b>{{ formatMoneyDisplay(combination.estimatedReturn) }}</b></span>
                <span>组合倍率 <b>{{ combination.combinedOdds || "-" }}</b></span>
                <span>{{ combination.matchCount || (combination.matches || []).length }} 场</span>
                <span>偏差 {{ formatMoneyDisplay(combination.deviationAmount) }}</span>
              </div>
              <div class="candidate-reason" v-if="combination.combinationReason">
                {{ combination.combinationReason }}
              </div>
            </div>
            <div class="candidate-actions">
              <el-button size="mini" type="text" class="dortmund-theme-text" icon="el-icon-document"
                @click="handleCombinationDetail(combination)">详情</el-button>
              <el-button v-if="combination.adoptedFlag !== 'Y'" size="mini" type="text" class="dortmund-theme-text"
                icon="el-icon-check" :loading="reviewingId === combination.combinationId"
                @click="handleReview(combination, 'Y')" v-hasPermi="['dortmund:return:review']">采用</el-button>
              <el-button v-else size="mini" type="text" class="dortmund-theme-text" icon="el-icon-close"
                :loading="reviewingId === combination.combinationId" @click="handleReview(combination, 'N')"
                v-hasPermi="['dortmund:return:review']">不采用</el-button>
            </div>
          </div>
        </transition-group>
        <div class="analysis-empty" v-else-if="generationProcessing">
          <div class="scan-orbit"><i class="el-icon-loading"></i></div>
          <strong>后台正在分析</strong>
          <span>页面关闭也不影响任务；返回本页会自动恢复当前批次。</span>
        </div>
        <div class="analysis-empty" v-else-if="generationPendingManual">
          <i class="el-icon-edit-outline"></i>
          <strong>等待人工AI结果</strong>
          <span>导出任务并交给第三方AI，回填标准JSON后即可生成候选组合。</span>
        </div>
        <div class="analysis-empty" v-else>
          <i class="el-icon-trophy-1"></i>
          <strong>暂无候选组合</strong>
          <span>填写条件并提交后，后台批次结果会在此展示。</span>
        </div>
      </div>
    </div>

    <!-- 页面底部下一步引导：提交后无需回到顶部，也能直接进入历史批次查看结果。 -->
    <section class="analysis-next-step" :class="{ 'is-ready': Boolean(generationId) }">
      <span class="analysis-next-step-icon">
        <i :class="nextStepGuidance.icon"></i>
      </span>
      <div class="analysis-next-step-copy">
        <span class="analysis-next-step-kicker">{{ nextStepGuidance.kicker }}</span>
        <strong>{{ nextStepGuidance.title }}</strong>
        <p>{{ nextStepGuidance.description }}</p>
      </div>
      <div class="analysis-next-actions">
        <el-button class="analysis-next-back" icon="el-icon-back" @click="backToHistory">返回回报组合工作区</el-button>
        <el-button v-if="generationId" type="success" plain icon="el-icon-tickets" @click="openHistoryBatch">
          查看历史批次
        </el-button>
      </div>
    </section>

    <dortmund-detail-drawer :visible.sync="combinationVisible" :title="combinationDetail.combinationTitle || '组合详情'"
      :subtitle="combinationDetail.combinationCode ? `组合编码 · ${combinationDetail.combinationCode}` : (combinationIsManual ? '查看倍率、第三方AI分析与逐场理由' : '查看倍率、证据链与逐场明细')"
      icon="el-icon-collection-tag" tone="cyan" size="720px" :loading="combinationLoading" feature="return">
      <return-manual-result v-if="combinationIsManual" :combination="combinationDetail" :batch="combinationBatchContext"
        :can-view-reason="hasRemarkQueryPermission" />
      <return-analysis-result v-else :combination="combinationDetail" :batch="combinationBatchContext"
        :can-view-reason="hasRemarkQueryPermission" />
      <template slot="footer">
        <el-tooltip :disabled="!combinationDetail.planLinked" content="已被方案计划引用的回报组合不能调整采用状态" placement="top">
          <span class="return-detail-review-action">
            <el-button type="success" plain icon="el-icon-check"
              :disabled="Boolean(combinationDetail.planLinked) || combinationDetail.adoptedFlag === 'Y'"
              :loading="reviewingId === combinationDetail.combinationId" v-hasPermi="['dortmund:return:review']"
              @click="handleReview(combinationDetail, 'Y')">采用</el-button>
          </span>
        </el-tooltip>
        <el-tooltip :disabled="!combinationDetail.planLinked" content="已被方案计划引用的回报组合不能调整为不采用" placement="top">
          <span class="return-detail-review-action">
            <el-button type="danger" plain icon="el-icon-close"
              :disabled="Boolean(combinationDetail.planLinked) || combinationDetail.adoptedFlag !== 'Y'"
              :loading="reviewingId === combinationDetail.combinationId" v-hasPermi="['dortmund:return:review']"
              @click="handleReview(combinationDetail, 'N')">不采用</el-button>
          </span>
        </el-tooltip>
        <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="combinationVisible = false">关闭</el-button>
      </template>
    </dortmund-detail-drawer>

    <dortmund-match-selector-modal :visible.sync="matchSelectorVisible" multiple :selected-items="selectedMatches"
      require-active-odds :max-count="maxAnalysisMatches" restrict-past-matches
      :default-match-time-days="matchSelectionWindowDays" @confirm="handleMatchSelectorConfirm" />

    <return-history-drawer ref="historyDrawer" :visible.sync="historyVisible" :focus-generation-id="generationId"
      :shifted="historyVisible && generationDrawerVisible && generationDrawerLevel > 1"
      @view-generation="handleHistoryGeneration" @changed="handleGenerationDrawerChanged" />
    <return-generation-drawer :visible.sync="generationDrawerVisible" :generation-id="generationDrawerId"
      :seed="generationDrawerSeed" :level="generationDrawerLevel" @view-combination="handleGenerationCombination"
      @changed="handleGenerationDrawerChanged" @closed="resetGenerationDrawer" />
  </div>
</template>

<script>
import { formatMoneyDisplay } from "@/utils/fx67ll/utils";
import { calculateBackoffDelay, readBooleanPreference, writeBooleanPreference } from "@/utils/fx67ll/preferences";
import { checkPermi } from "@/utils/common/permission";
import { listMatch } from "@/api/fx67ll/dortmund/match";
import {
  adoptCombination,
  batchAdoptCombinations,
  createManualTask,
  generateReturnCombination,
  getCombination,
  getCrossVerificationCapability,
  getGeneration,
  getReturnBusinessObjectives,
  rejectCombination,
  listGeneration,
} from "@/api/fx67ll/dortmund/returnCombination";
import DortmundMatchSelectorModal from "@/views/fx67ll/dortmund/other/component/DortmundMatchSelectorModal/index";
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundDetailCard from "@/views/fx67ll/dortmund/other/component/DortmundDetailCard/index";
import DortmundDetailBlock from "@/views/fx67ll/dortmund/other/component/DortmundDetailBlock/index";
import DortmundFormLabel from "@/views/fx67ll/dortmund/other/component/DortmundFormLabel/index";
import DortmundVerificationStatusTag
  from "@/views/fx67ll/dortmund/other/component/DortmundVerificationStatusTag/index";
import ManualAiTaskPanel from "../ManualAiTaskPanel/index";
import ManualAiImportDrawer from "../ManualAiImportDrawer/index";
import ManualAiTemplateDrawer from "../ManualAiTemplateDrawer/index";
import ReturnHistoryDrawer from "../ReturnHistoryDrawer/index";
import ReturnGenerationDrawer from "../ReturnGenerationDrawer/index";
import ReturnAiWorkflow from "../ReturnAiWorkflow/index";
import ReturnAnalysisResult from "../ReturnAnalysisResult/index";
import ReturnManualResult from "../ReturnManualResult/index";
import {
  DORTMUND_DEFAULT_ANALYSIS_PATH,
  DORTMUND_DEFAULT_GENERATION_MODE,
  DORTMUND_DEFAULT_MASK_ODDS,
  DORTMUND_DEFAULT_PREFERENCE_DIMENSIONS,
  DORTMUND_DEFAULT_PREFERENCE_CODE,
  DORTMUND_OBJECTIVE_LIMITS,
  DORTMUND_PAGINATION,
  DORTMUND_PREFERENCE_DIMENSIONS,
  DORTMUND_PREFERENCE_OPTIONS,
  DORTMUND_PREFERENCE_KEYS,
  DORTMUND_PREDEFINED_BUSINESS_OBJECTIVES,
  DORTMUND_RETURN_CONFIG,
  DORTMUND_SUPPLEMENTARY_OBJECTIVE_PRESETS,
  DORTMUND_RETURN_VERIFICATION_STATUS,
  DORTMUND_RETURN_POLLING,
  buildDortmundPredefinedBusinessObjectives,
  getPreferenceLabel,
  getPreferencePresetDimensions,
  isDortmundCandidateCountObjective,
  normalizeDortmundObjectiveText,
  resolvePreferenceCode,
} from "@/views/fx67ll/dortmund/other/config/moduleConfig";

const MAX_BUSINESS_AMOUNT = Number(DORTMUND_RETURN_CONFIG.maxBusinessAmount);
const MAX_SUPPLEMENTARY_OBJECTIVES = DORTMUND_OBJECTIVE_LIMITS.maxCount;
const MAX_SUPPLEMENTARY_OBJECTIVE_LENGTH = DORTMUND_OBJECTIVE_LIMITS.maxSingleLength;
const MAX_SUPPLEMENTARY_OBJECTIVES_TOTAL_LENGTH = DORTMUND_OBJECTIVE_LIMITS.maxTotalLength;
const ACTIVE_GENERATION_KEY = "dortmund.return.activeGenerationId";
const PENDING_REQUEST_KEY = "dortmund.return.pendingClientRequestId";
const POLL_INTERVAL_MS = DORTMUND_RETURN_POLLING.intervalMs;
const SUMMARY_POLL_INTERVAL_MS = DORTMUND_RETURN_POLLING.summaryIntervalMs;
// 3秒轮询1400次覆盖交叉复核最低租约，并给终态写入和网络抖动留出余量。
const MAX_POLL_COUNT = DORTMUND_RETURN_POLLING.maxCount;
const MAX_CONSECUTIVE_POLL_ERRORS = DORTMUND_RETURN_POLLING.maxConsecutiveErrors;
const POLL_BACKOFF_MULTIPLIER = DORTMUND_RETURN_POLLING.backoffMultiplier;
const MAX_POLL_BACKOFF_MS = DORTMUND_RETURN_POLLING.maxBackoffMs;
const AUTO_POLLING_CACHE_KEY = DORTMUND_PREFERENCE_KEYS.analysisAutoPolling;

function validateBusinessAmount(rule, value, callback) {
  const text = String(value == null ? "" : value).trim();
  const amount = Number(text);
  if (!text || !Number.isFinite(amount) || amount <= 0) {
    callback(new Error("请输入大于 0 的金额"));
    return;
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    callback(new Error("金额最多支持两位小数"));
    return;
  }
  if (amount > MAX_BUSINESS_AMOUNT) {
    callback(new Error(`金额不能超过 ${MAX_BUSINESS_AMOUNT}`));
    return;
  }
  callback();
}

function normalizeSupplementaryObjectives(value) {
  const seen = new Set();
  const values = Array.isArray(value) ? value : [value];
  return values
    .map((item) => String(item == null ? "" : item).trim())
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

function validateSupplementaryObjectives(rule, value, callback) {
  const objectives = normalizeSupplementaryObjectives(value);
  if (objectives.length > MAX_SUPPLEMENTARY_OBJECTIVES) {
    callback(new Error(`补充业务目标最多填写 ${MAX_SUPPLEMENTARY_OBJECTIVES} 条`));
    return;
  }
  if (objectives.some((item) => item.length > MAX_SUPPLEMENTARY_OBJECTIVE_LENGTH)) {
    callback(new Error(`每条补充业务目标不能超过 ${MAX_SUPPLEMENTARY_OBJECTIVE_LENGTH} 字`));
    return;
  }
  if (objectives.join("").length > MAX_SUPPLEMENTARY_OBJECTIVES_TOTAL_LENGTH) {
    callback(new Error(`补充业务目标合计不能超过 ${MAX_SUPPLEMENTARY_OBJECTIVES_TOTAL_LENGTH} 字`));
    return;
  }
  callback();
}

function createClientRequestId() {
  return `ret-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export default {
  name: "DortmundReturnAnalysis",
  dicts: ["fx67ll_dortmund_odds_type", "fx67ll_ai_analysis_status"],
  components: {
    DortmundMatchSelectorModal, DortmundFormLabel, DortmundVerificationStatusTag, ManualAiTaskPanel,
    ManualAiImportDrawer, ManualAiTemplateDrawer,
    ReturnHistoryDrawer, ReturnGenerationDrawer,
    ReturnAiWorkflow, ReturnAnalysisResult, ReturnManualResult, DortmundDetailDrawer, DortmundDetailCard,
    DortmundDetailBlock
  },
  data() {
    return {
      submitting: false,
      manualSubmitting: false,
      ongoingTasks: [],
      ongoingTotal: 0,
      ongoingAttentionVersion: 0,
      ongoingPanelManuallyHidden: false,
      ongoingLoading: false,
      ongoingRequestPromise: null,
      ongoingTimer: null,
      ongoingErrorCount: 0,
      // 内部路径自动刷新成功后记录最近一次数据同步时间，用于标题行状态提示。
      lastRefreshAt: null,
      autoPollingEnabled: readBooleanPreference(AUTO_POLLING_CACHE_KEY, true),
      // 自动AI默认弹性生成候选；关闭开关后由用户指定AI必须返回的候选数量。
      autoCandidateCount: true,
      customCandidateCount: DORTMUND_RETURN_CONFIG.defaultAiCandidateCount,
      minCandidateCount: DORTMUND_RETURN_CONFIG.minAiCandidates,
      maxCandidateCount: DORTMUND_RETURN_CONFIG.maxPersistedCandidates,
      isPageActive: true,
      // 分析路径仅用于前端分流提交动作，不进入 generateForm、请求体或批次快照。
      analysisPath: DORTMUND_DEFAULT_ANALYSIS_PATH,
      predefinedBusinessObjectives: [...DORTMUND_PREDEFINED_BUSINESS_OBJECTIVES],
      predefinedObjectiveRequestId: 0,
      quickObjectivePulseId: null,
      quickObjectivePulseTimer: null,
      generateForm: {
        generationMode: DORTMUND_DEFAULT_GENERATION_MODE,
        hideOdds: DORTMUND_DEFAULT_MASK_ODDS,
        preferenceCode: DORTMUND_DEFAULT_PREFERENCE_CODE,
        preferenceDimensions: { ...DORTMUND_DEFAULT_PREFERENCE_DIMENSIONS },
        inputAmount: null,
        targetAmount: null,
        matchIds: [],
        supplementaryObjectives: [""],
        crossVerificationEnabled: false,
        verificationModelCount: 2,
      },
      selectedMatches: [],
      preferenceOptions: DORTMUND_PREFERENCE_OPTIONS,
      preferenceDimensionGroups: DORTMUND_PREFERENCE_DIMENSIONS,
      maxAnalysisMatches: DORTMUND_RETURN_CONFIG.maxAnalysisMatches,
      matchSelectionWindowDays: DORTMUND_RETURN_CONFIG.matchSelectionWindowDays,
      maxBusinessAmount: DORTMUND_RETURN_CONFIG.maxBusinessAmount,
      crossVerificationCapability: {
        available: false,
        minModels: 2,
        maxModels: 3,
        configuredModels: 0,
      },
      objectiveLimits: DORTMUND_OBJECTIVE_LIMITS,
      matchSelectorVisible: false,
      availableMatchCount: 0,
      generationId: null,
      generationDetail: {},
      historyVisible: false,
      generationDrawerVisible: false,
      generationDrawerId: null,
      generationDrawerSeed: {},
      generationDrawerLevel: 1,
      generationStatus: null,
      manualImportVisible: false,
      manualImportContext: {},
      manualTemplateVisible: false,
      manualTemplateTab: "task-fields",
      generationDetailLoaded: false,
      pollCount: 0,
      pollTimer: null,
      pollErrorCount: 0,
      pollLoading: false,
      pollRequestPromise: null,
      candidateList: [],
      candidateSortField: "estimatedReturn",
      candidateSortOrder: "desc",
      // 用户主动调整候选排序后保留其选择；人工批次默认按入库顺序展示，保证追加导入位于列表末尾。
      candidateSortTouched: false,
      // 仅当前分析批次使用的前端已阅标记，不落库、不向其他页面传播。
      readCandidateIds: [],
      selectedCandidateIds: [],
      reviewingId: null,
      batchAdoptLoading: false,
      combinationVisible: false,
      combinationLoading: false,
      combinationDetail: {},
      combinationBatchSnapshot: {},
      generateRules: {
        inputAmount: [
          { required: true, message: "请输入基础金额", trigger: "blur" },
          { validator: validateBusinessAmount, trigger: "blur" },
        ],
        targetAmount: [
          { required: true, message: "请输入目标金额", trigger: "blur" },
          { validator: validateBusinessAmount, trigger: "blur" },
        ],
        matchIds: [
          {
            type: "array",
            required: true,
            min: 1,
            max: DORTMUND_RETURN_CONFIG.maxAnalysisMatches,
            message: `请选择 ${DORTMUND_RETURN_CONFIG.minAnalysisMatches}–${DORTMUND_RETURN_CONFIG.maxAnalysisMatches} 场存在有效倍率的比赛`,
            trigger: "change",
          },
        ],
        supplementaryObjectives: [
          { validator: validateSupplementaryObjectives, trigger: "blur" },
        ],
      },
    };
  },
  computed: {
    preferenceLabel() {
      return getPreferenceLabel(this.generateForm.preferenceCode);
    },
    preferenceActiveToneClass() {
      return this.preferenceToneClassByCode(this.generateForm.preferenceCode);
    },
    amountTip() {
      return `必填；普通十进制数，不允许科学计数法；必须大于0，最多2位小数，且不超过${this.maxBusinessAmount}`;
    },
    analysisPathLabel() {
      return this.analysisPath === "manual" ? "人工导出分析" : "内部系统分析";
    },
    analysisPathDescription() {
      return this.analysisPath === "manual"
        ? "提交后冻结业务快照并下载人工 AI 任务，不触发内部自动分析队列。"
        : "提交后由系统内部自动分析并异步生成候选，不下载外部任务文件。";
    },
    analysisPathIcon() {
      return this.analysisPath === "manual" ? "el-icon-document-add" : "el-icon-cpu";
    },
    displayedPredefinedBusinessObjectives() {
      const candidateCount = this.analysisPath === "internal" && !this.autoCandidateCount
        ? this.customCandidateCount : null;
      return buildDortmundPredefinedBusinessObjectives(this.predefinedBusinessObjectives, candidateCount);
    },
    selectedSubmitText() {
      if (this.submitting) return "正在提交内部系统分析";
      if (this.manualSubmitting) return "正在创建人工任务";
      return this.analysisPath === "manual" ? "创建并导出人工AI任务" : "提交内部系统分析";
    },
    // 底部返回区随当前路径、分析模式和复核配置同步变化，避免三种处理方式共用同一段模糊提示。
    nextStepGuidance() {
      const crossCount = Math.max(Number(this.generateForm.verificationModelCount || 2), 2);
      const crossVerification = this.analysisPath === "internal"
        && this.generateForm.generationMode === "A"
        && this.generateForm.crossVerificationEnabled;
      if (this.generationId) {
        if (this.analysisPath === "manual") {
          return {
            icon: "el-icon-circle-check",
            kicker: "下一步 · 人工回填",
            title: "人工任务已创建，可前往历史批次下载任务并回填第三方结果",
            description: "人工任务不会进入内部 AI 队列；历史批次会持续保留本次任务文件和导入状态。",
          };
        }
        if (crossVerification) {
          return {
            icon: "el-icon-circle-check",
            kicker: "下一步 · 多模型复核",
            title: `内部 AI 批次已提交，将由 ${crossCount} 个模型交叉检索与复核`,
            description: "可前往历史批次查看运行进度、模型结论和最终候选，后台运行期间无需停留本页。",
          };
        }
        return {
          icon: "el-icon-circle-check",
          kicker: "下一步 · 内部 AI",
          title: this.generateForm.generationMode === "S"
            ? "主观模式批次已受理，将按当前人工权重生成候选"
            : "内部 AI 批次已提交，将异步检索并生成候选",
          description: "可前往历史批次查看进度、证据与候选结果；批次仍在运行也不影响先行查看。",
        };
      }
      if (this.analysisPath === "manual") {
        return {
          icon: "el-icon-document-add",
          kicker: "当前选择 · 人工导出分析",
          title: "将冻结同一业务快照并导出标准人工任务",
          description: "提交后下载任务交给第三方 AI，按模板回填标准 JSON 即可回到本页导入；不触发内部自动分析队列。",
        };
      }
      if (this.generateForm.generationMode === "S") {
        return {
          icon: "el-icon-user",
          kicker: "当前选择 · 主观模式",
          title: "将由内部系统按当前人工权重异步生成候选",
          description: "主观模式不执行平台检索，仍会结合标签、信息点和倍率数据论证；提交后可在历史批次查看结果。",
        };
      }
      return {
        icon: crossVerification ? "el-icon-connection" : "el-icon-cpu",
        kicker: crossVerification ? "当前选择 · AI 模式 · 多模型复核" : "当前选择 · AI 模式",
        title: crossVerification
          ? `将由 ${crossCount} 个模型交叉检索、独立评估并汇总候选`
          : "将由内部 AI 先规划检索，再独立评估权重并生成候选",
        description: "提交后后台异步执行；返回回报组合工作区可查看已有批次，也可随时回到本页发起新的分析。",
      };
    },
    supplementaryObjectiveConflict() {
      const predefinedKeys = new Set(
        this.displayedPredefinedBusinessObjectives.map((item) => normalizeDortmundObjectiveText(item))
      );
      const seen = new Map();
      const objectives = Array.isArray(this.generateForm.supplementaryObjectives)
        ? this.generateForm.supplementaryObjectives : [];
      for (let index = 0; index < objectives.length; index += 1) {
        const text = String(objectives[index] == null ? "" : objectives[index]).trim();
        const key = normalizeDortmundObjectiveText(text);
        if (!key) continue;
        if (predefinedKeys.has(key) || isDortmundCandidateCountObjective(text)) {
          return `第 ${index + 1} 条与上方固定业务约束重复，请改为填写本次分析特有的补充要求。`;
        }
        if (seen.has(key)) {
          return `第 ${index + 1} 条与第 ${seen.get(key) + 1} 条补充目标重复，请合并或删除。`;
        }
        seen.set(key, index);
      }
      return "";
    },
    combinationBatchContext() {
      const combinationGenerationId = String(this.combinationDetail.generationId || '');
      const candidates = [this.combinationBatchSnapshot, this.generationDetail];
      return candidates.find((batch) => batch && String(batch.generationId || '') === combinationGenerationId) || null;
    },
    isManualGeneration() {
      return ['M', 'L'].includes(String(this.generationDetail.resultSource || ''));
    },
    showAiWorkflow() {
      // 仅在批次状态已确认且来源不是人工AI时展示自动AI工作流，避免人工任务创建后的首屏误显示。
      if (!this.generationDetailLoaded || this.isManualGeneration) return false;
      if (String(this.generationStatus || '') === '3') return false;
      const source = String(this.generationDetail.resultSource || '');
      return source === 'A' || source === '';
    },
    combinationIsManual() {
      const combinationSource = String(this.combinationDetail.resultSource || '');
      if (combinationSource) return ['M', 'L'].includes(combinationSource);
      if (this.combinationBatchContext) {
        return ['M', 'L'].includes(String(this.combinationBatchContext.resultSource || ''));
      }
      const sameBatch = String(this.generationDetail.generationId || '') === String(this.combinationDetail.generationId || '');
      return sameBatch && this.isManualGeneration;
    },
    modeHint() {
      return this.generateForm.generationMode === "S"
        ? "固定使用当前有效倍率的手工权重，不执行平台检索；AI仍须结合标签、信息点与倍率论证"
        : "AI先规划并受控检索补充信息，再自主评估权重；权重不参与金额计算";
    },
    hasRemarkQueryPermission() {
      return checkPermi(["dortmund:return:remark:query"]);
    },
    generationProcessing() {
      return this.generationStatus === "0";
    },
    generationPendingManual() {
      return this.generationStatus === "3";
    },
    supplementaryObjectiveLimit() {
      return MAX_SUPPLEMENTARY_OBJECTIVES;
    },
    supplementaryObjectiveList() {
      return Array.isArray(this.generateForm.supplementaryObjectives)
        ? this.generateForm.supplementaryObjectives : [];
    },
    filledSupplementaryObjectiveCount() {
      return this.supplementaryObjectiveList
        .filter((item) => String(item == null ? "" : item).trim()).length;
    },
    quickObjectivePresets() {
      return DORTMUND_SUPPLEMENTARY_OBJECTIVE_PRESETS;
    },
    activeQuickObjectiveKeys() {
      const keys = new Set();
      this.supplementaryObjectiveList.forEach((item) => {
        const key = normalizeDortmundObjectiveText(item);
        if (key) keys.add(key);
      });
      return keys;
    },
    quickObjectiveUsedLength() {
      return this.supplementaryObjectiveList
        .map((item) => String(item == null ? "" : item).trim())
        .reduce((total, item) => total + item.length, 0);
    },
    quickObjectiveAtLimit() {
      const filledCount = this.supplementaryObjectiveList
        .filter((item) => String(item == null ? "" : item).trim()).length;
      return filledCount >= MAX_SUPPLEMENTARY_OBJECTIVES;
    },
    statusTone() {
      if (this.generationStatus === "1") return "success";
      if (this.generationStatus === "2") return "failed";
      if (this.generationStatus === "3") return "manual";
      return "processing";
    },
    statusIcon() {
      if (this.generationStatus === "1") return "el-icon-circle-check";
      if (this.generationStatus === "2") return "el-icon-warning-outline";
      if (this.generationStatus === "3") return "el-icon-edit-outline";
      return "el-icon-loading";
    },
    statusTitle() {
      if (this.generationId && !this.generationDetailLoaded) return "正在读取批次状态";
      if (this.generationStatus === "1" && this.generationDetail.resultSource === "M") return "人工AI处理完成";
      if (this.generationStatus === "1" && this.generationDetail.resultSource === "L") return "方案手动补充完成";
      if (this.generationStatus === "1") return "分析完成";
      if (this.generationStatus === "2") return "分析失败";
      if (this.generationStatus === "3") return "等待人工AI结果";
      return "批次处理中";
    },
    statusDescription() {
      if (this.generationId && !this.generationDetailLoaded) {
        return "正在确认批次来源与处理状态，请稍候。";
      }
      if (this.generationStatus === "1") {
        const sourceText = this.generationDetail.resultSource === "M"
          ? "结果来自人工AI。"
          : (this.generationDetail.resultSource === "L" ? "结果来自方案手动补充。" : "结果来自自动AI。");
        return `已生成 ${this.generationDetail.generatedCount || this.candidateList.length} 条候选组合。${sourceText}`;
      }
      if (this.generationStatus === "2") {
        return this.generationDetail.generationRemark || "后台批次执行失败，请调整条件后重新提交。";
      }
      if (this.generationStatus === "3") {
        return "业务快照已冻结，可导出任务交给第三方AI；导入成功后候选结果会在此展示。";
      }
      return "批次已受理，后台worker正在执行；前端超时不会中断后端任务。";
    },
    visibleOngoingTasks() {
      return this.ongoingTasks.slice(0, 3);
    },
    showOngoingPanel() {
      return this.ongoingTotal > 0 && !this.ongoingPanelManuallyHidden;
    },
    pageRefreshing() {
      return this.ongoingLoading || this.pollLoading;
    },
    lastRefreshTimeLabel() {
      return this.lastRefreshAt ? this.parseTime(this.lastRefreshAt, "{h}:{i}:{s}") : "";
    },
  },
  watch: {
    analysisPath() {
      this.loadPredefinedBusinessObjectives();
    },
    autoCandidateCount() {
      this.loadPredefinedBusinessObjectives();
    },
    customCandidateCount() {
      this.loadPredefinedBusinessObjectives();
    },
  },
  created() {
    this.loadPredefinedBusinessObjectives();
    this.loadCrossVerificationCapability();
    this.loadMatchOptions();
    // 页面首次进入只立即查询一次；自动刷新关闭时不再安排后续轮询。
    this.refreshOngoingTasks();
    const routeGenerationId = this.parseGenerationId(this.$route && this.$route.query
      ? this.$route.query.generationId
      : null);
    const storedGenerationId = this.parseGenerationId(sessionStorage.getItem(ACTIVE_GENERATION_KEY));
    const generationId = routeGenerationId || storedGenerationId;
    if (generationId) {
      this.startPolling(generationId);
    }
  },
  mounted() {
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.handleVisibilityChange);
    }
    this.resumeAutomaticPolling();
  },
  beforeDestroy() {
    // 销毁后仍可能有请求在途；先停止页面活性，避免请求回调再次安排定时器。
    this.isPageActive = false;
    this.stopPolling();
    this.stopOngoingPolling();
    clearTimeout(this.quickObjectivePulseTimer);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    }
  },
  activated() {
    // 页面被 keep-alive 缓存时，回到标签页立即刷新并恢复自动轮询；关闭开关时不发起恢复查询。
    this.isPageActive = true;
    this.resumeAutomaticPolling();
  },
  deactivated() {
    this.isPageActive = false;
    this.stopOngoingPolling();
    this.stopPolling(false);
  },
  methods: {
    /**
     * 读取后端当前预定义业务目标，确保页面提示与实际送入 AI 的固定约束一致。
     * 接口失败或返回空值时保留模块公共配置兜底，不阻塞分析表单。
     */
    loadPredefinedBusinessObjectives() {
      const requestId = this.predefinedObjectiveRequestId + 1;
      this.predefinedObjectiveRequestId = requestId;
      const fixedCount = Number(this.customCandidateCount);
      const isFixed = this.analysisPath === "internal" ? !this.autoCandidateCount : false;
      const candidateCount = isFixed ? (Number.isInteger(fixedCount) ? fixedCount : null) : null;
      return getReturnBusinessObjectives(candidateCount).then((response) => {
        if (requestId !== this.predefinedObjectiveRequestId) {
          return;
        }
        const payload = response && response.data;
        const result = Array.isArray(payload) ? payload : payload && payload.objectives;
        const objectives = (Array.isArray(result) ? result : [])
          .map((item) => String(item == null ? "" : item).trim())
          .filter(Boolean);
        if (objectives.length) {
          this.predefinedBusinessObjectives = objectives;
        }
      }).catch(() => {
        if (requestId !== this.predefinedObjectiveRequestId) {
          return;
        }
        this.predefinedBusinessObjectives = [...DORTMUND_PREDEFINED_BUSINESS_OBJECTIVES];
      });
    },
    // 能力上限由后端模型池决定；接口不可用时保持关闭，避免提交后才暴露不支持。
    loadCrossVerificationCapability() {
      return getCrossVerificationCapability().then((response) => {
        const capability = (response && response.data) || {};
        this.crossVerificationCapability = {
          available: Boolean(capability.available),
          minModels: Number(capability.minModels) || 2,
          maxModels: Number(capability.maxModels) || 3,
          configuredModels: Number(capability.configuredModels) || 1,
        };
        if (!this.crossVerificationCapability.available) {
          this.generateForm.crossVerificationEnabled = false;
        }
        this.generateForm.verificationModelCount = Math.min(
          Math.max(this.generateForm.verificationModelCount, this.crossVerificationCapability.minModels),
          this.crossVerificationCapability.maxModels);
      }).catch(() => {
        this.crossVerificationCapability = {
          available: false,
          minModels: 2,
          maxModels: 3,
          configuredModels: 0,
        };
        this.generateForm.crossVerificationEnabled = false;
      });
    },
    shouldAutoPoll() {
      return this.analysisPath === "internal" && this.autoPollingEnabled && this.isPageActive
        && (typeof document === "undefined" || !document.hidden);
    },
    // 分析路径切换会同步启停定时器：人工路径不再后台轮询，切回内部路径按缓存设置恢复。
    selectAnalysisPath(path) {
      if (this.analysisPath === path) {
        return;
      }
      this.analysisPath = path;
      if (path === "internal" && this.autoPollingEnabled) {
        this.resumeAutomaticPolling();
        return;
      }
      this.stopOngoingPolling();
      this.stopPolling(false);
    },
    getPollingBackoffDelay(baseDelayMs, errorCount) {
      return calculateBackoffDelay(baseDelayMs, errorCount, MAX_POLL_BACKOFF_MS, POLL_BACKOFF_MULTIPLIER);
    },
    // 创建页展示当前数据范围内尚未完成的自动分析批次；后台按提交顺序排队执行，计数包含执行中与等待中的任务。
    refreshOngoingTasks(manualRefresh = false) {
      if (this.ongoingLoading) {
        return this.ongoingRequestPromise || Promise.resolve();
      }
      this.ongoingLoading = true;
      const request = listGeneration({ pageNum: 1, pageSize: 8, generationStatus: "0", resultSource: "A" }).then((response) => {
        const payload = response && response.data && Array.isArray(response.data.rows) ? response.data : response;
        const rows = (payload && payload.rows) || [];
        const nextTasks = rows.filter((task) => String((task && task.resultSource) || "A") === "A"
          && String(task && task.generationStatus) === "0");
        const total = Number(payload && payload.total);
        const nextTotal = Number.isFinite(total) && total >= 0 ? total : nextTasks.length;
        if (nextTotal !== this.ongoingTotal) {
          this.ongoingAttentionVersion += 1;
        }
        this.ongoingTasks = nextTasks;
        this.ongoingTotal = nextTotal;
        this.ongoingErrorCount = 0;
        this.lastRefreshAt = new Date();
        return true;
      }).catch(() => {
        this.ongoingErrorCount += 1;
        // 轮询失败保留上一次快照，不打断创建表单。
        if (manualRefresh) {
          this.$modal.msgWarning("批次状态刷新失败，请稍后重试");
        }
        return false;
      }).finally(() => {
        this.ongoingLoading = false;
        this.ongoingRequestPromise = null;
      });
      this.ongoingRequestPromise = request;
      return request;
    },
    startOngoingPolling(immediate = true) {
      this.stopOngoingPolling();
      if (!this.shouldAutoPoll()) {
        return;
      }
      if (!immediate) {
        this.scheduleOngoingPoll(this.getPollingBackoffDelay(SUMMARY_POLL_INTERVAL_MS, this.ongoingErrorCount));
        return;
      }
      if (this.ongoingLoading) {
        const pendingRequest = this.ongoingRequestPromise || Promise.resolve(false);
        pendingRequest.then(() => {
          if (this.shouldAutoPoll()) {
            this.scheduleOngoingPoll(this.getPollingBackoffDelay(SUMMARY_POLL_INTERVAL_MS, this.ongoingErrorCount));
          }
        });
        return;
      }
      this.runOngoingPoll();
    },
    runOngoingPoll() {
      if (!this.shouldAutoPoll() || this.ongoingLoading) {
        return;
      }
      this.refreshOngoingTasks(false).then(() => {
        if (!this.shouldAutoPoll()) {
          return;
        }
        this.scheduleOngoingPoll(this.getPollingBackoffDelay(SUMMARY_POLL_INTERVAL_MS, this.ongoingErrorCount));
      });
    },
    scheduleOngoingPoll(delayMs) {
      this.stopOngoingPolling();
      if (!this.shouldAutoPoll()) {
        return;
      }
      this.ongoingTimer = setTimeout(() => {
        this.ongoingTimer = null;
        this.runOngoingPoll();
      }, delayMs);
    },
    stopOngoingPolling() {
      if (this.ongoingTimer) {
        clearTimeout(this.ongoingTimer);
        this.ongoingTimer = null;
      }
    },
    // 关闭自动刷新后立即清理摘要与当前批次定时器；正在执行的请求结束也不会再安排下一次。
    handleAutoPollingChange(enabled) {
      writeBooleanPreference(AUTO_POLLING_CACHE_KEY, enabled);
      this.ongoingErrorCount = 0;
      this.pollErrorCount = 0;
      if (enabled) {
        this.resumeAutomaticPolling();
        return;
      }
      this.stopOngoingPolling();
      this.stopPolling(false);
    },
    handleVisibilityChange() {
      if (typeof document !== "undefined" && document.hidden) {
        this.stopOngoingPolling();
        this.stopPolling(false);
        return;
      }
      this.resumeAutomaticPolling();
    },
    resumeAutomaticPolling() {
      if (!this.shouldAutoPoll()) {
        this.stopOngoingPolling();
        this.stopPolling(false);
        return;
      }
      this.startOngoingPolling(true);
      if (this.generationId && !["1", "2", "3"].includes(String(this.generationStatus || ""))) {
        this.pollGeneration({ resume: true });
      }
    },
    // 标题刷新与批次提示刷新共用入口：摘要与当前批次同时更新，自动刷新关闭时只执行本次手动查询。
    handleManualRefresh() {
      const requests = [this.refreshOngoingTasks(true)];
      if (this.generationId) {
        requests.push(this.pollGeneration({ manualRefresh: true }));
      }
      return Promise.all(requests);
    },
    // 标题左侧图标兼具备用刷新入口：面板可见时收起，隐藏时立即查询并按实际结果显示。
    toggleOngoingPanel() {
      if (this.showOngoingPanel) {
        this.ongoingPanelManuallyHidden = true;
        this.refreshOngoingTasks(true);
        return;
      }
      this.ongoingPanelManuallyHidden = false;
      this.refreshOngoingTasks(true).then((refreshed) => {
        if (refreshed && !this.ongoingTotal) {
          this.$modal.msgWarning("已刷新，当前没有正在处理的批次");
        }
      });
    },
    enterOngoingPanel(element) {
      if (this.prefersReducedMotion()) {
        return;
      }
      const computedStyle = window.getComputedStyle(element);
      const paddingTop = computedStyle.paddingTop;
      const paddingBottom = computedStyle.paddingBottom;
      const marginBottom = computedStyle.marginBottom;
      const targetHeight = element.scrollHeight + 2;
      element.style.overflow = "hidden";
      element.style.maxHeight = "0px";
      element.style.paddingTop = "0px";
      element.style.paddingBottom = "0px";
      element.style.marginBottom = "0px";
      element.style.opacity = "0";
      element.style.transform = "translateY(-12px) scale(.985)";
      element.style.willChange = "max-height, opacity, transform, margin-bottom";
      void element.offsetHeight;
      element.style.transition = "max-height .4s cubic-bezier(.22, .75, .25, 1), "
        + "opacity .28s ease, transform .4s cubic-bezier(.22, .75, .25, 1), "
        + "margin-bottom .4s ease, padding-top .4s ease, padding-bottom .4s ease";
      window.requestAnimationFrame(() => {
        element.style.maxHeight = `${targetHeight}px`;
        element.style.paddingTop = paddingTop;
        element.style.paddingBottom = paddingBottom;
        element.style.marginBottom = marginBottom;
        element.style.opacity = "1";
        element.style.transform = "translateY(0) scale(1)";
      });
    },
    afterEnterOngoingPanel(element) {
      this.clearOngoingPanelTransitionStyles(element);
    },
    leaveOngoingPanel(element) {
      if (this.prefersReducedMotion()) {
        return;
      }
      const startHeight = element.scrollHeight + 2;
      element.style.overflow = "hidden";
      element.style.maxHeight = `${startHeight}px`;
      element.style.willChange = "max-height, opacity, transform, margin-bottom, padding-top, padding-bottom";
      element.style.opacity = "1";
      element.style.transform = "translateY(0) scale(1)";
      void element.offsetHeight;
      element.style.transition = "max-height .34s cubic-bezier(.4, 0, .2, 1), "
        + "opacity .24s ease, transform .34s cubic-bezier(.4, 0, .2, 1), "
        + "margin-bottom .34s ease, padding-top .34s ease, padding-bottom .34s ease";
      window.requestAnimationFrame(() => {
        element.style.maxHeight = "0px";
        element.style.paddingTop = "0px";
        element.style.paddingBottom = "0px";
        element.style.marginBottom = "0px";
        element.style.opacity = "0";
        element.style.transform = "translateY(-10px) scale(.985)";
      });
    },
    afterLeaveOngoingPanel(element) {
      this.clearOngoingPanelTransitionStyles(element);
    },
    clearOngoingPanelTransitionStyles(element) {
      if (!element) {
        return;
      }
      ["max-height", "overflow", "padding-top", "padding-bottom", "margin-bottom",
        "opacity", "transform", "transition", "will-change"].forEach((property) => {
          element.style.removeProperty(property);
        });
    },
    prefersReducedMotion() {
      return typeof window !== "undefined" && typeof window.matchMedia === "function"
        && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    },
    formatOngoingTime(value) {
      return this.parseTime(value, "{m}-{d} {h}:{i}:{s}") || "刚刚受理";
    },
    formatOngoingAttempt(task) {
      const attempt = Number(task && task.attemptCount) || 0;
      const maximum = Number(task && task.maxAttempts) || 0;
      return maximum ? `第 ${attempt}/${maximum} 次` : `第 ${attempt} 次`;
    },
    viewOngoingTask(task) {
      this.openGenerationDrawer(task, 1);
    },
    openGenerationDrawer(task, level = 1) {
      if (!task || !task.generationId) return;
      this.generationDrawerSeed = { ...task };
      this.generationDrawerId = task.generationId;
      this.generationDrawerLevel = level === 2 ? 2 : 1;
      this.generationDrawerVisible = true;
    },
    handleHistoryGeneration(task) {
      this.openGenerationDrawer(task, 2);
    },
    handleGenerationCombination(payload) {
      if (!payload || !payload.combination) return;
      this.combinationBatchSnapshot = { ...(payload.batch || {}) };
      this.handleCombinationDetail(payload.combination, true);
    },
    handleGenerationDrawerChanged() {
      this.refreshOngoingTasks(false);
      if (this.generationId) {
        this.pollGeneration();
      }
      if (this.historyVisible && this.$refs.historyDrawer) {
        this.$refs.historyDrawer.refresh();
      }
    },
    resetGenerationDrawer() {
      this.generationDrawerId = null;
      this.generationDrawerSeed = {};
      this.generationDrawerLevel = 1;
    },
    formatMoneyDisplay(value) {
      return formatMoneyDisplay(value);
    },
    formatEvidenceStatus(value) {
      const labels = { N: "不适用", P: "规划/检索中", R: "检索完成", S: "证据已固化", F: "失败" };
      return labels[value] || "-";
    },
    formatResultSource(value) {
      if (value === "A") return "自动AI";
      if (value === "M") return "人工AI";
      if (value === "L") return "方案手动补充";
      return "-";
    },
    formatGenerationMode(value) {
      const labels = { S: "主观模式", A: "AI 模式", M: "方案手动补充" };
      return labels[value] || "-";
    },
    parseGenerationId(value) {
      const raw = Array.isArray(value) ? value[0] : value;
      const parsed = Number(raw);
      return raw && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    },
    formatMatchTeams(match) {
      if (!match) return "";
      const teams = [match.homeTeamName, match.awayTeamName].filter(Boolean).join(" vs ");
      return teams || "比赛信息待补充";
    },
    formatMatchTime(match) {
      return this.parseTime(match && match.matchTime, "{y}-{m}-{d} {h}:{i}:{s}") || "";
    },
    refreshCandidateSort() {
      if (this.generationId && this.generationStatus !== "0") {
        getGeneration(this.generationId, {
          sortField: this.candidateSortField,
          sortOrder: this.candidateSortOrder,
        }).then((response) => {
          const detail = (response && response.data) || {};
          this.generationDetail = detail;
          this.candidateList = detail.combinations || [];
        }).catch(() => {
        });
      }
    },
    handleCandidateSortChange() {
      this.candidateSortTouched = true;
      this.refreshCandidateSort();
    },
    handleMatchSelectorConfirm(matches) {
      this.selectedMatches = Array.isArray(matches) ? matches.filter(Boolean) : [];
      this.syncSelectedMatchIds();
    },
    handleRemoveSelectedMatch(index) {
      if (index < 0 || index >= this.selectedMatches.length) {
        return;
      }
      this.selectedMatches.splice(index, 1);
      this.syncSelectedMatchIds();
    },
    clearSelectedMatches() {
      if (!this.selectedMatches.length) {
        return;
      }
      this.selectedMatches = [];
      this.syncSelectedMatchIds();
    },
    syncSelectedMatchIds() {
      this.generateForm.matchIds = this.selectedMatches.map((match) => match.matchId);
      this.$nextTick(() => {
        if (!this.$refs.generateForm) {
          return;
        }
        if (this.selectedMatches.length) {
          this.$refs.generateForm.validateField("matchIds");
        } else {
          this.$refs.generateForm.clearValidate("matchIds");
        }
      });
    },
    loadMatchOptions() {
      return listMatch({
        pageNum: 1,
        pageSize: DORTMUND_PAGINATION.existenceCheckPageSize,
        matchStatus: "0",
        hasActiveOdds: "Y",
      }).then((response) => {
        this.availableMatchCount = Number(response && response.total || 0);
      }).catch(() => {
        this.availableMatchCount = 0;
      });
    },
    handleAddSupplementaryObjective() {
      const objectives = this.ensureSupplementaryObjectives();
      if (objectives.length >= MAX_SUPPLEMENTARY_OBJECTIVES) {
        this.$modal.msgWarning(`补充业务目标最多填写 ${MAX_SUPPLEMENTARY_OBJECTIVES} 条`);
        return;
      }
      objectives.push("");
    },
    ensureSupplementaryObjectives() {
      const current = this.generateForm.supplementaryObjectives;
      if (Array.isArray(current)) return current;
      const objectives = current == null || current === "" ? [] : [current];
      this.$set(this.generateForm, "supplementaryObjectives", objectives);
      return objectives;
    },
    isQuickObjectiveActive(preset) {
      return Boolean(preset && this.activeQuickObjectiveKeys.has(normalizeDortmundObjectiveText(preset.text)));
    },
    /**
     * 快捷补充目标与手工文本共用同一数组和校验；
     * 点击已存在项时移除全部同文项，未存在时复用首个空行或追加新行。
     */
    handleQuickObjectivePresetClick(preset) {
      if (!preset || !preset.text) return;
      const key = normalizeDortmundObjectiveText(preset.text);
      const objectives = this.ensureSupplementaryObjectives();
      const existingIndexes = [];
      objectives.forEach((item, index) => {
        if (normalizeDortmundObjectiveText(item) === key) existingIndexes.push(index);
      });
      if (existingIndexes.length) {
        existingIndexes.sort((left, right) => right - left).forEach((index) => objectives.splice(index, 1));
        if (!objectives.length || !objectives.some((item) => !String(item == null ? "" : item).trim())) {
          objectives.push("");
        }
        this.$nextTick(() => {
          if (this.$refs.generateForm) this.$refs.generateForm.clearValidate("supplementaryObjectives");
        });
        return;
      }
      if (this.quickObjectiveAtLimit) {
        this.$modal.msgWarning(`补充业务目标最多填写 ${MAX_SUPPLEMENTARY_OBJECTIVES} 条`);
        return;
      }
      if (this.quickObjectiveUsedLength + preset.text.length > MAX_SUPPLEMENTARY_OBJECTIVES_TOTAL_LENGTH) {
        this.$modal.msgWarning(`补充业务目标合计不能超过 ${MAX_SUPPLEMENTARY_OBJECTIVES_TOTAL_LENGTH} 字`);
        return;
      }
      const emptyIndex = objectives.findIndex((item) => !String(item == null ? "" : item).trim());
      if (emptyIndex >= 0) {
        this.$set(objectives, emptyIndex, preset.text);
      } else {
        objectives.push(preset.text);
      }
      this.quickObjectivePulseId = preset.id;
      clearTimeout(this.quickObjectivePulseTimer);
      this.quickObjectivePulseTimer = setTimeout(() => {
        this.quickObjectivePulseId = null;
        this.quickObjectivePulseTimer = null;
      }, 680);
      this.$nextTick(() => {
        if (this.$refs.generateForm) this.$refs.generateForm.clearValidate("supplementaryObjectives");
      });
    },
    handleSupplementaryObjectiveInput(index, value) {
      // 使用 $set 替换数组下标值，确保 Vue 2 能立即重新计算重复/冲突校验并刷新提交按钮状态。
      this.$set(this.ensureSupplementaryObjectives(), index, value);
    },
    handleRemoveSupplementaryObjective(index) {
      this.ensureSupplementaryObjectives().splice(index, 1);
      this.$nextTick(() => {
        if (this.$refs.generateForm) this.$refs.generateForm.clearValidate("supplementaryObjectives");
      });
    },
    handlePreferencePresetClick(option) {
      this.generateForm.preferenceCode = option.value;
      this.generateForm.preferenceDimensions = option.dimensions
        ? { ...option.dimensions } : getPreferencePresetDimensions(option.value);
    },
    /** 快捷预设按业务含义着色：高投入橙、低风险短串蓝、均衡主题绿、高风险红。 */
    preferenceToneClass(option) {
      return this.preferenceToneClassByCode(option && option.value);
    },
    preferenceToneClassByCode(code) {
      const option = this.preferenceOptions.find((item) => item.value === code);
      if (option && option.tone) {
        return `is-tone-${option.tone}`;
      }
      return this.preferenceRiskToneClass(this.generateForm.preferenceDimensions.riskLevel);
    },
    /** 自定义组合按风险水平回退：低风险蓝、均衡主题绿、高风险红。 */
    preferenceRiskToneClass(riskLevel) {
      if (riskLevel === "HIGH") return "is-tone-danger";
      if (riskLevel === "BALANCED") return "is-tone-success";
      return "is-tone-primary";
    },
    preferenceDimensionToneClass(option) {
      return option && option.tone ? `is-tone-${option.tone}` : "";
    },
    handlePreferenceDimensionChange(groupKey, value) {
      const dimensions = {
        ...this.generateForm.preferenceDimensions,
        [groupKey]: value,
      };
      // 低风险与长串互斥：保持两个选项都可点击，并将另一维度归一化为合法组合。
      if (dimensions.riskLevel === "LOW" && dimensions.structure === "LONG") {
        if (groupKey === "riskLevel") {
          dimensions.structure = "BALANCED";
        } else {
          dimensions.riskLevel = "BALANCED";
        }
      }
      this.generateForm.preferenceDimensions = dimensions;
      this.generateForm.preferenceCode = resolvePreferenceCode(dimensions);
    },
    selectedDimensionDescription(group) {
      const selectedValue = this.generateForm.preferenceDimensions[group.key];
      const option = group.options.find((item) => item.value === selectedValue);
      return option ? option.description : "";
    },
    buildRequestFingerprint(workflow) {
      return JSON.stringify({
        workflow: workflow,
        generationMode: this.generateForm.generationMode,
        hideOdds: this.generateForm.hideOdds,
        preferenceCode: this.generateForm.preferenceCode,
        preferenceDimensions: { ...this.generateForm.preferenceDimensions },
        inputAmount: this.generateForm.inputAmount,
        targetAmount: this.generateForm.targetAmount,
        matchIds: [...this.generateForm.matchIds].sort((left, right) => left - right),
        supplementaryObjectives: normalizeSupplementaryObjectives(this.generateForm.supplementaryObjectives),
        candidateCount: this.analysisPath === "internal" && !this.autoCandidateCount
          ? this.customCandidateCount : null,
        crossVerificationEnabled: this.analysisPath === "internal" && this.generateForm.crossVerificationEnabled,
        verificationModelCount: this.analysisPath === "internal" && this.generateForm.crossVerificationEnabled
          ? this.generateForm.verificationModelCount : 1,
      });
    },
    buildGeneratePayload(workflow) {
      return {
        generationMode: this.generateForm.generationMode,
        hideOdds: this.generateForm.hideOdds,
        preferenceCode: this.generateForm.preferenceCode,
        preferenceDimensions: { ...this.generateForm.preferenceDimensions },
        inputAmount: this.generateForm.inputAmount,
        targetAmount: this.generateForm.targetAmount,
        matchIds: [...this.generateForm.matchIds],
        supplementaryObjectives: normalizeSupplementaryObjectives(this.generateForm.supplementaryObjectives),
        candidateCount: this.analysisPath === "internal" && !this.autoCandidateCount
          ? this.customCandidateCount : null,
        crossVerificationEnabled: this.analysisPath === "internal" && this.generateForm.crossVerificationEnabled,
        verificationModelCount: this.analysisPath === "internal" && this.generateForm.crossVerificationEnabled
          ? this.generateForm.verificationModelCount : 1,
        clientRequestId: this.getClientRequestId(workflow),
      };
    },
    getClientRequestId(workflow) {
      const fingerprint = this.buildRequestFingerprint(workflow);
      try {
        const stored = JSON.parse(sessionStorage.getItem(PENDING_REQUEST_KEY) || "null");
        if (stored && stored.fingerprint === fingerprint && stored.clientRequestId) {
          return stored.clientRequestId;
        }
      } catch (error) {
      }
      const clientRequestId = createClientRequestId();
      sessionStorage.setItem(PENDING_REQUEST_KEY, JSON.stringify({ clientRequestId, fingerprint }));
      return clientRequestId;
    },
    clearPendingRequest() {
      sessionStorage.removeItem(PENDING_REQUEST_KEY);
    },
    /**
     * 唯一提交入口：路径只在浏览器内决定调用自动分析还是人工任务接口。
     * 两种接口继续复用同一份表单、校验与幂等指纹，分析路径本身不进入请求体。
     */
    handleSelectedPathSubmit() {
      if (this.submitting || this.manualSubmitting) {
        return;
      }
      if (this.supplementaryObjectiveConflict) {
        this.$modal.msgWarning(this.supplementaryObjectiveConflict);
        return;
      }
      if (this.analysisPath === "manual") {
        this.handleCreateManualTask();
      } else {
        this.handleGenerate();
      }
    },
    handleGenerate() {
      this.$refs.generateForm.validate((valid) => {
        if (!valid) return;
        if (!this.generateForm.matchIds.length) {
          this.$modal.msgError("请选择至少一场存在有效倍率的比赛");
          return;
        }
        this.submitting = true;
        const payload = this.buildGeneratePayload("auto");
        generateReturnCombination(payload).then((response) => {
          const generation = (response && response.data) || {};
          if (!generation.generationId) {
            this.$modal.msgError("批次受理响应缺少批次编号，请到历史列表中确认");
            return;
          }
          this.$modal.msgSuccess("分析批次已受理，后台正在执行");
          this.startPolling(generation.generationId, {
            generationStatus: generation.generationStatus || "0",
            resultSource: generation.resultSource || "A",
            generationCode: generation.generationCode || "",
            generationMode: generation.generationMode || this.generateForm.generationMode,
            inputAmount: generation.inputAmount,
            targetAmount: generation.targetAmount,
          });
          this.ongoingPanelManuallyHidden = false;
          this.refreshOngoingTasks();
        }).catch(() => {
          this.$modal.msgWarning("未确认批次是否受理；使用相同条件重试会复用同一幂等请求号");
        }).finally(() => {
          this.submitting = false;
        });
      });
    },
    handleCreateManualTask() {
      this.$refs.generateForm.validate((valid) => {
        if (!valid) return;
        if (!this.generateForm.matchIds.length) {
          this.$modal.msgError("请选择至少一场存在有效倍率的比赛");
          return;
        }
        this.manualSubmitting = true;
        const payload = this.buildGeneratePayload("manual");
        createManualTask(payload).then((response) => {
          const task = (response && response.data) || {};
          if (!task.generationId || !task.taskId || !task.responseContract || !task.exportPrompt) {
            this.$modal.msgError("人工任务响应缺少批次、处理提示词或响应契约，请到历史列表中确认");
            return;
          }
          this.downloadManualTask(task);
          this.$modal.msgSuccess("人工AI任务已创建并下载，完整处理提示词已内嵌，可交给第三方AI处理");
          this.startPolling(task.generationId, {
            generationStatus: "3",
            resultSource: "M",
            generationCode: task.taskId || "",
            generationMode: task.generationMode || this.generateForm.generationMode,
            inputAmount: task.input && task.input.inputAmount,
            targetAmount: task.input && task.input.targetAmount,
            generatedCount: 0,
            generationRemark: "人工AI任务已创建，等待导入第三方AI标准化结果。",
          });
          this.ongoingPanelManuallyHidden = false;
          this.refreshOngoingTasks();
        }).catch(() => {
          this.$modal.msgWarning("人工任务创建结果未确认；使用相同条件重试会复用同一幂等请求号");
        }).finally(() => {
          this.manualSubmitting = false;
        });
      });
    },
    downloadManualTask(task) {
      const content = JSON.stringify(task, null, 2);
      const blob = new Blob([content], { type: "application/json;charset=utf-8" });
      this.$download.saveAs(blob, `dortmund-return-manual-task-${task.generationId}.json`);
    },
    startPolling(generationId, initialDetail) {
      this.stopPolling();
      this.generationId = generationId;
      this.generationDetailLoaded = Boolean(initialDetail);
      this.generationStatus = initialDetail && initialDetail.generationStatus
        ? initialDetail.generationStatus : "0";
      this.generationDetail = initialDetail ? { ...initialDetail, generationId } : { generationId };
      this.candidateList = [];
      this.candidateSortField = "estimatedReturn";
      this.candidateSortOrder = "desc";
      this.candidateSortTouched = false;
      this.readCandidateIds = [];
      if (String((initialDetail && initialDetail.resultSource) || "") === "M") {
        this.candidateSortField = "combinationId";
        this.candidateSortOrder = "asc";
      }
      this.selectedCandidateIds = [];
      this.pollCount = 0;
      this.pollErrorCount = 0;
      sessionStorage.setItem(ACTIVE_GENERATION_KEY, String(generationId));
      this.setGenerationRoute(generationId);
      this.pollGeneration();
    },
    pollGeneration(options = {}) {
      if (!this.generationId) {
        return Promise.resolve(false);
      }
      if (this.pollLoading) {
        return this.pollRequestPromise || Promise.resolve(false);
      }
      if (options.automatic && !this.shouldAutoPoll()) {
        return Promise.resolve(false);
      }
      this.pollCount += 1;
      this.pollLoading = true;
      const request = getGeneration(this.generationId, {
        sortField: this.candidateSortField,
        sortOrder: this.candidateSortOrder,
      }).then((response) => {
        const detail = (response && response.data) || {};
        if (!detail.generationId) {
          throw new Error("batch-not-found");
        }
        this.generationDetail = detail;
        this.generationDetailLoaded = true;
        this.generationStatus = detail.generationStatus;
        const manualGeneration = ["M", "L"].includes(String(detail.resultSource || ""));
        if (manualGeneration && !this.candidateSortTouched) {
          // 人工批次默认按组合主键升序排列；追加导入使用自增主键，可稳定落在已有候选之后。
          this.candidateSortField = "combinationId";
          this.candidateSortOrder = "asc";
        }
        this.candidateList = this.sortManualCandidates(detail.combinations || [], manualGeneration);
        this.selectedCandidateIds = this.selectedCandidateIds.filter((id) =>
          this.candidateList.some((item) => item.combinationId === id && item.adoptedFlag !== "Y"));
        this.pollErrorCount = 0;
        if (["1", "2", "3"].includes(detail.generationStatus)) {
          this.stopPolling(false);
          sessionStorage.removeItem(ACTIVE_GENERATION_KEY);
          this.clearPendingRequest();
          if (detail.generationStatus === "1") {
            const resultText = detail.resultSource === "M"
              ? "人工AI处理完成" : (detail.resultSource === "L" ? "方案手动补充完成" : "分析完成");
            this.$modal.msgSuccess(`${resultText}，共 ${this.candidateList.length} 条候选组合`);
          }
          return true;
        }
        this.scheduleNextPoll();
        return true;
      }).catch(() => {
        this.pollErrorCount += 1;
        if (this.pollErrorCount >= MAX_CONSECUTIVE_POLL_ERRORS) {
          this.stopPolling();
          this.$modal.msgWarning("状态查询连续失败，已暂停自动轮询；可使用刷新按钮重试当前批次");
          return false;
        }
        if (options.manualRefresh) {
          this.$modal.msgWarning("当前批次刷新失败，请稍后重试");
        }
        this.scheduleNextPoll();
        return false;
      }).finally(() => {
        this.pollLoading = false;
        this.pollRequestPromise = null;
      });
      this.pollRequestPromise = request;
      return request;
    },
    scheduleNextPoll() {
      this.stopPolling(false);
      if (!this.shouldAutoPoll()) {
        return;
      }
      if (this.pollCount >= MAX_POLL_COUNT) {
        this.$modal.msgWarning("轮询已达到本次页面时限，批次可能仍在后台执行；刷新后可继续查看");
        return;
      }
      const delayMs = this.getPollingBackoffDelay(POLL_INTERVAL_MS, this.pollErrorCount);
      this.pollTimer = setTimeout(() => {
        this.pollTimer = null;
        this.pollGeneration({ automatic: true });
      }, delayMs);
    },
    stopPolling(clearBatch) {
      if (this.pollTimer) {
        clearTimeout(this.pollTimer);
        this.pollTimer = null;
      }
      if (clearBatch) {
        this.generationId = null;
        this.generationStatus = null;
        this.generationDetailLoaded = false;
        this.generationDetail = {};
        this.candidateList = [];
        this.readCandidateIds = [];
        this.selectedCandidateIds = [];
      }
    },
    setGenerationRoute(generationId) {
      if (Number(this.$route.query.generationId) === generationId) return;
      const query = { ...this.$route.query, generationId: String(generationId) };
      const navigation = this.$router.replace({ path: this.$route.path, query });
      if (navigation && typeof navigation.catch === "function") navigation.catch(() => { });
    },
    toggleCandidateSelection(combination, checked) {
      if (combination.adoptedFlag === "Y") return;
      if (checked) {
        if (!this.selectedCandidateIds.includes(combination.combinationId)) {
          this.selectedCandidateIds.push(combination.combinationId);
        }
      } else {
        this.selectedCandidateIds = this.selectedCandidateIds.filter((id) => id !== combination.combinationId);
      }
    },
    handleBatchAdopt() {
      if (!this.selectedCandidateIds.length) return;
      this.batchAdoptLoading = true;
      batchAdoptCombinations(this.selectedCandidateIds).then((response) => {
        const count = Number((response && response.data) || 0);
        this.$modal.msgSuccess(`批量采用完成，本次更新 ${count} 条`);
        this.candidateList = this.candidateList.map((item) => this.selectedCandidateIds.includes(item.combinationId)
          ? { ...item, adoptedFlag: "Y", verificationStatus: DORTMUND_RETURN_VERIFICATION_STATUS.unverified }
          : item);
        this.selectedCandidateIds = [];
      }).catch(() => {
      }).finally(() => {
        this.batchAdoptLoading = false;
      });
    },
    handleReview(combination, adoptedFlag) {
      const action = adoptedFlag === "Y" ? "采用" : "不采用";
      this.$modal.confirm(`确认${action}组合「${combination.combinationTitle || combination.combinationCode}」？`).then(() => {
        this.reviewingId = combination.combinationId;
        return adoptedFlag === "Y"
          ? adoptCombination(combination.combinationId)
          : rejectCombination(combination.combinationId);
      }).then(() => {
        this.$modal.msgSuccess(`${action}成功`);
        this.candidateList = this.candidateList.map((item) => item.combinationId === combination.combinationId
          ? { ...item, adoptedFlag, verificationStatus: DORTMUND_RETURN_VERIFICATION_STATUS.unverified }
          : item);
        if (this.combinationVisible
          && String(this.combinationDetail.combinationId) === String(combination.combinationId)) {
          this.combinationDetail = {
            ...this.combinationDetail,
            adoptedFlag,
            verificationStatus: DORTMUND_RETURN_VERIFICATION_STATUS.unverified,
          };
        }
        this.selectedCandidateIds = this.selectedCandidateIds.filter((id) => id !== combination.combinationId);
      }).catch(() => {
      }).finally(() => {
        this.reviewingId = null;
      });
    },
    handleCombinationDetail(row, preserveBatchContext = false) {
      if (!row || !this.isPositiveId(row.combinationId)) {
        this.$modal.msgWarning("该候选组合尚未生成有效编号，请等待批次完成或刷新后重试");
        return;
      }
      if (!preserveBatchContext) {
        this.combinationBatchSnapshot = {};
      }
      if (this.isManualGeneration && !this.readCandidateIds.includes(row.combinationId)) {
        this.readCandidateIds.push(row.combinationId);
      }
      this.combinationVisible = true;
      this.combinationLoading = true;
      this.combinationDetail = {};
      getCombination(row.combinationId).then((response) => {
        this.combinationDetail = (response && response.data) || {};
      }).catch(() => {
        this.combinationVisible = false;
      }).finally(() => {
        this.combinationLoading = false;
      });
    },
    isPositiveId(value) {
      const id = Number(value);
      return Number.isInteger(id) && id > 0;
    },
    sortManualCandidates(rows, manualGeneration) {
      if (!manualGeneration || this.candidateSortTouched) {
        return rows;
      }
      return [...rows].sort((left, right) => Number(left.combinationId) - Number(right.combinationId));
    },
    handleManualPanelImport(context) {
      this.manualImportContext = { ...(context || {}) };
      this.manualImportVisible = true;
    },
    handleManualTemplateOpen(tab) {
      this.manualTemplateTab = tab || "task-fields";
      this.manualTemplateVisible = true;
    },
    handleManualImported() {
      this.pollGeneration();
    },
    backToHistory() {
      this.$router.push({ path: "/ai/solution/return" });
    },
    openHistoryDrawer() {
      this.historyVisible = true;
    },
    openHistoryBatch() {
      this.historyVisible = true;
    },
  },
};
</script>

<style lang="scss" scoped>
.return-analysis-page {
  margin: 0 auto;
}

/* 详情底部审核动作保持与关闭按钮同一行，禁用时仍能通过外层 span 展示说明。 */
.return-detail-review-action {
  display: inline-flex;
  margin-right: 10px;
  vertical-align: middle;
}

.analysis-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px;
  margin-bottom: 18px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98) 0%, rgba(242, 252, 247, 0.96) 58%, rgba(249, 252, 255, 0.96) 100%);
  border: 1px solid #dceee4;
  border-radius: 18px;
  box-shadow: 0 16px 36px rgba(46, 204, 113, 0.09);
  animation: analysisRise 0.4s ease both;
}

.analysis-hero-left {
  display: flex;
  align-items: center;
}

.analysis-hero-copy {
  min-width: 0;
}

.analysis-hero-eyebrow {
  display: flex;
  gap: 6px;
  align-items: center;
  margin-bottom: 4px;
  font-size: 11px;
  font-weight: 700;
  color: #5d8c73;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.analysis-hero-eyebrow-dot {
  width: 8px;
  height: 8px;
  background: #2ecc71;
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgba(46, 204, 113, 0.16), 0 0 12px rgba(46, 204, 113, 0.36);
  animation: analysisHeroDotPulse 2.1s ease-in-out infinite;
}

.analysis-hero-title-row {
  display: flex;
  gap: 9px;
  align-items: center;
  margin-bottom: 4px;

  h2 {
    margin: 0;
  }
}

.analysis-hero-refresh {
  display: inline-grid;
  flex: 0 0 25px;
  place-items: center;
  width: 25px;
  height: 25px;
  padding: 0;
  color: #2c9b5d;
  cursor: pointer;
  background: #eefaf2;
  border: 1px solid #cfe8d9;
  border-radius: 8px;
  outline: none;
  animation: analysisRefreshReveal 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  transition: color .2s ease, background-color .2s ease, border-color .2s ease,
    box-shadow .2s ease, transform .2s ease;

  &:hover:not(:disabled) {
    color: #fff;
    background: #2ecc71;
    border-color: #2ecc71;
    box-shadow: 0 5px 13px rgba(46, 204, 113, .22);
    transform: translateY(-1px);
  }

  &:active:not(:disabled) {
    transform: translateY(0) scale(.94);
  }

  &:focus-visible {
    box-shadow: 0 0 0 3px rgba(46, 204, 113, .2);
  }

  &:disabled {
    cursor: wait;
    opacity: .78;
  }

  &.is-loading i {
    animation: ongoingRefreshSpin .8s linear infinite;
  }
}

.analysis-hero-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 12px;
  align-items: center;
}

.path-head-polling {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 7px;
  align-items: center;
  padding: 4px 7px 4px 10px;
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  color: #5b7468;
  white-space: nowrap;
  background: rgba(248, 252, 250, .92);
  border: 1px solid #e0ede6;
  border-radius: 999px;
  transition: border-color .22s ease, background .22s ease, box-shadow .22s ease;

  &:hover {
    background: #f5fbf7;
    border-color: #cfe6d9;
    box-shadow: 0 3px 10px rgba(46, 204, 113, .07);
  }
}

.path-head-polling ::v-deep .el-switch {
  flex-shrink: 0;
}

.path-head-updated {
  padding-right: 7px;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: #82988c;
  border-right: 1px solid #e1ece6;
}

.path-polling-enter-active,
.path-polling-leave-active {
  transition: opacity .2s ease, transform .2s ease;
}

.path-polling-enter,
.path-polling-leave-to {
  opacity: 0;
  transform: translateX(4px) scale(.94);
}

.analysis-hero-icon {
  position: relative;
  display: grid;
  flex: 0 0 46px;
  place-items: center;
  width: 46px;
  height: 46px;
  padding: 0;
  margin-right: 14px;
  font-size: 22px;
  color: #218f57;
  cursor: pointer;
  background: linear-gradient(145deg, rgba(240, 252, 245, 0.98) 0%, rgba(219, 246, 230, 0.94) 100%);
  border: 1px solid rgba(46, 204, 113, 0.24);
  border-radius: 14px;
  box-shadow: 0 9px 20px rgba(46, 204, 113, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.92);
  animation: iconFloat 2.8s ease-in-out infinite;
  transition: background .22s ease, box-shadow .22s ease, filter .22s ease;

  i {
    transition: transform .24s cubic-bezier(.22, .8, .32, 1), color .22s ease;
  }

  &:hover i {
    color: #167c49;
    transform: rotate(-7deg) scale(1.08);
  }

  &:hover {
    color: #167c49;
    background: linear-gradient(145deg, rgba(232, 250, 240, 0.99) 0%, rgba(207, 242, 222, 0.96) 100%);
    box-shadow: 0 11px 24px rgba(46, 204, 113, .2), 0 0 0 5px rgba(46, 204, 113, .08);
    filter: saturate(1.05);
  }

  &:active {
    filter: brightness(.96);
  }

  &:focus-visible {
    outline: 3px solid rgba(46, 204, 113, .34);
    outline-offset: 3px;
  }

  &.is-active {
    color: #147647;
    background: linear-gradient(145deg, rgba(229, 249, 238, 0.99) 0%, rgba(200, 240, 217, 0.96) 100%);
    box-shadow: 0 9px 22px rgba(46, 204, 113, .18), 0 0 0 4px rgba(46, 204, 113, .1);
  }
}

.analysis-hero-icon-ping {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 7px;
  height: 7px;
  pointer-events: none;
  background: #d9ffe8;
  border: 1px solid rgba(17, 105, 57, .42);
  border-radius: 50%;
  opacity: 0;
  transform: scale(.45);
  transition: opacity .2s ease, transform .2s ease;
}

.analysis-hero-icon.has-ongoing .analysis-hero-icon-ping {
  opacity: 1;
  transform: scale(1);
  animation: heroStatusPing 2.4s ease-out infinite;
}

.analysis-hero h2 {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.25;
  color: #25332e;
  letter-spacing: -0.02em;
}

.analysis-hero p {
  max-width: 660px;
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: #7c8b84;
}

.analysis-main {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: 18px;
}

.analysis-card {
  min-width: 0;
  padding: 18px;
  background: #fff;
  border: 1px solid #e3eee8;
  border-radius: 16px;
  box-shadow: 0 10px 26px rgba(46, 204, 113, 0.07);
  animation: analysisRise 0.38s ease 0.05s both;
}

.analysis-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  font-size: 15px;
  font-weight: 700;
  color: #2b3a36;

  i {
    color: #2ecc71;
  }
}

.candidates-heading {
  justify-content: space-between;

  i {
    margin-right: 4px;
  }
}

.candidate-tools {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  font-weight: 400;
  color: #7c8b84;
}

.generate-card-heading {
  justify-content: space-between;

  >span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  small {
    font-size: 12px;
    font-weight: 400;
    color: #8a9892;
  }
}

.generate-form {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  align-items: stretch;
  gap: 16px 18px;

  /* 顶部标签本身按内容自然排版，显式清除 Element 默认的右侧留白与偏移。 */
  ::v-deep .el-form-item__label {
    padding-right: 0;
    padding-left: 0;
    margin-left: 0;
    text-align: left;
  }
}

.generate-section {
  grid-column: span 12;
  min-width: 0;
  padding: 16px;
  background: #fbfdfc;
  border: 1px solid #e3eee8;
  border-radius: 14px;

  .el-form-item {
    margin-bottom: 0;
  }
}

.generate-submit-section {
  background: linear-gradient(135deg, #f7fcf9 0%, #fff 100%);
}

.submit-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(300px, 0.85fr);
  gap: 14px;
}

.amount-parameter-panel,
.submit-action-panel {
  min-width: 0;
  padding: 14px;
  background: #fff;
  border: 1px solid #e3eee8;
  border-radius: 12px;
}

.submit-action-panel {
  display: flex;
  flex-direction: column;
}

.parameter-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;

  >div {
    display: grid;
    gap: 3px;
    min-width: 0;
  }

  strong {
    font-size: 12px;
    color: #2b3a36;
  }

  small {
    font-size: 11px;
    line-height: 1.45;
    color: #7c8b84;
  }
}

.parameter-panel-tag {
  flex-shrink: 0;
  padding: 3px 8px;
  font-size: 11px;
  color: #238c51;
  white-space: nowrap;
  background: #effaf4;
  border: 1px solid #cbeed9;
  border-radius: 999px;
}

.amount-parameter-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 9px 10px;
  margin-top: 12px;
  font-size: 11px;
  line-height: 1.55;
  color: #7c8b84;
  background: #f7fbf9;
  border: 1px solid #e3eee8;
  border-radius: 8px;

  i {
    flex-shrink: 0;
    margin-top: 2px;
    color: #27ad60;
  }
}

.submit-action-panel .generate-actions {
  margin-top: 0;
}

.submit-path-summary {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 12px;
  margin-bottom: 12px;
  background: #f7fbf9;
  border: 1px solid #dcefe4;
  border-radius: 10px;
}

.submit-path-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 30px;
  height: 30px;
  color: #1c9e55;
  background: #e8f8ef;
  border-radius: 9px;
}

.submit-path-copy {
  display: grid;
  gap: 3px;
  min-width: 0;

  strong {
    font-size: 12px;
    color: #2b3a36;
  }

  small {
    font-size: 11px;
    line-height: 1.5;
    color: #7c8b84;
  }
}

.submit-action-panel .async-tip {
  margin-top: auto;
  padding-top: 10px;
}

.generate-section-head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-bottom: 10px;
}

.generate-step {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;
  font-size: 11px;
  font-weight: 700;
  color: #1c9e55;
  background: #e8f8ef;
  border: 1px solid #d4efdf;
  border-radius: 9px;
}

.generate-section-copy {
  display: grid;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 13px;
    color: #2b3a36;
  }

  small {
    font-size: 12px;
    line-height: 1.45;
    color: #8a9892;
  }
}

.path-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.path-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-height: 76px;
  padding: 12px;
  text-align: left;
  cursor: pointer;
  background: #fff;
  border: 1px solid #e3eee8;
  border-radius: 11px;
  transition: border-color 0.22s ease, background 0.22s ease, box-shadow 0.22s ease, transform 0.22s ease;

  &:hover {
    border-color: #b9e2ca;
    transform: translateY(-1px);
  }

  &.active {
    background: linear-gradient(135deg, #f2fbf6, #fff);
    border-color: #61c88d;
    box-shadow: 0 7px 16px rgba(46, 204, 113, 0.11);
  }
}

.path-card-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 32px;
  height: 32px;
  color: #1c9e55;
  background: #e8f8ef;
  border-radius: 9px;
}

.path-card-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding-right: 18px;

  strong {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #2b3a36;
  }

  em {
    padding: 1px 6px;
    font-size: 10px;
    font-style: normal;
    font-weight: 500;
    color: #1c9e55;
    background: #e8f8ef;
    border-radius: 999px;
  }

  small {
    font-size: 11px;
    line-height: 1.5;
    color: #7c8b84;
  }
}

.path-card-check {
  position: absolute;
  top: 10px;
  right: 10px;
  font-size: 13px;
  color: #2ecc71;
}

.path-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  margin-top: 10px;
  font-size: 11px;
  line-height: 1.5;
  color: #6f7f78;
  background: #f7fbf9;
  border: 1px dashed #d7e9df;
  border-radius: 8px;

  i {
    flex-shrink: 0;
    margin-top: 2px;
    color: #27ad60;
  }
}

/* 分析配置使用统一的浅色卡片网格，三类参数共享标题、说明、开关和状态行结构。 */
.analysis-config-card {
  padding: 13px;
  background: linear-gradient(135deg, #fbfefc 0%, #f5fbf8 100%);
  border: 1px solid #dcebe3;
  border-radius: 14px;
}

.analysis-config-intro {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding-bottom: 11px;
  border-bottom: 1px dashed #dbe9e1;
}

.analysis-config-intro-icon {
  display: grid;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  color: #fff;
  background: linear-gradient(135deg, #2ecc71, #5fc98a);
  border-radius: 9px;
  box-shadow: 0 5px 12px rgba(46, 204, 113, .2);
  place-items: center;
}

.analysis-config-intro-copy {
  display: grid;
  flex: 1 1 360px;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 13px;
    color: #2f5140;
  }

  small {
    font-size: 11px;
    line-height: 1.5;
    color: #84958c;
  }
}

.analysis-config-badge {
  display: inline-flex;
  flex-shrink: 0;
  gap: 5px;
  align-items: center;
  padding: 4px 9px;
  font-size: 10px;
  color: #238c51;
  background: #effaf4;
  border: 1px solid #cbeed9;
  border-radius: 999px;
}

.analysis-config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.analysis-config-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 12px;
  background: #fff;
  border: 1px solid #e3eee8;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(46, 204, 113, .035);
  transition: border-color .22s ease, box-shadow .22s ease, background .22s ease;

  &:hover {
    border-color: #c7e7d5;
    box-shadow: 0 7px 18px rgba(46, 204, 113, .07);
  }
}

.analysis-config-item-wide {
  grid-column: 1 / -1;
}

.analysis-config-item-head {
  display: flex;
  gap: 9px;
  align-items: flex-start;
}

.analysis-config-icon {
  display: grid;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  color: #1c9e55;
  background: #e8f8ef;
  border-radius: 9px;
  place-items: center;
}

.analysis-config-copy {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;

  strong {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    font-size: 12px;
    color: #2b3a36;
  }

  em {
    padding: 1px 6px;
    font-size: 10px;
    font-style: normal;
    font-weight: 500;
    color: #1c9e55;
    background: #e8f8ef;
    border-radius: 999px;
  }

  small {
    font-size: 11px;
    line-height: 1.5;
    color: #7c8b84;
  }
}

.analysis-config-switch {
  display: inline-flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
  font-size: 11px;
  font-weight: 600;
  color: #5d766a;
  white-space: nowrap;
  cursor: pointer;
}

.analysis-config-item-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 30px;
  padding-top: 9px;
  border-top: 1px dashed #e1ece6;
}

.analysis-config-state {
  display: inline-flex;
  flex: 1 1 220px;
  gap: 5px;
  align-items: center;
  min-width: 0;
  font-size: 11px;
  line-height: 1.45;
  color: #6f8178;

  i {
    flex-shrink: 0;
    color: #27ad60;
  }

  &.is-emphasis {
    color: #966b2d;

    i {
      color: #b2813c;
    }
  }
}

.analysis-config-empty {
  display: flex;
  gap: 11px;
  align-items: center;
  padding: 15px;
  background: linear-gradient(135deg, #fbfdfc 0%, #f7fbf9 100%);
  border: 1px dashed #d6e7dd;
  border-radius: 12px;
}

.analysis-config-empty-icon {
  display: grid;
  flex: 0 0 32px;
  width: 32px;
  height: 32px;
  color: #2d9b5e;
  background: #eaf8f0;
  border-radius: 9px;
  place-items: center;
}

.analysis-config-empty-copy {
  display: grid;
  gap: 2px;

  strong {
    font-size: 12px;
    color: #355145;
  }

  small {
    font-size: 11px;
    line-height: 1.5;
    color: #84958c;
  }
}

.analysis-config-enter-active,
.analysis-config-leave-active {
  transition: opacity .24s ease, transform .24s ease;
}

.analysis-config-enter,
.analysis-config-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.candidate-count-panel.is-fixed {
  border-color: #bfe2cd;
  box-shadow: 0 6px 16px rgba(46, 204, 113, .08);

  .candidate-count-icon {
    animation: candidateCountIconPulse 2.4s ease-in-out infinite;
  }
}

.odds-visibility-panel.is-revealed {
  background: #fffdf8;
  border-color: #ead9bc;

  .odds-visibility-icon {
    color: #a6762f;
    background: #fbf1dd;
  }
}

.cross-verify-panel.is-active {
  border-color: #9cddb6;
  box-shadow: 0 8px 20px rgba(46, 204, 113, .1);
}

.cross-verify-panel.is-unavailable {
  background: #fbfbfa;
  border-color: #e8e5dc;
}

.cross-verify-mark {
  color: #fff;
  background: linear-gradient(135deg, #2ecc71, #5fc98a);
  box-shadow: 0 5px 12px rgba(46, 204, 113, .2);
}

.cross-verify-body {
  justify-content: flex-start;
}

.cross-verify-limit,
.cross-verify-idle {
  font-size: 11px;
  color: #688176;
}

.cross-verify-limit {
  padding: 3px 8px;
  background: #fff;
  border: 1px solid #dcebe3;
  border-radius: 999px;
}

.cross-verify-count {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  font-size: 11px;
  color: #587065;

  small {
    color: #8b9a92;
  }

  ::v-deep .el-input-number {
    width: 102px;
  }
}

.cross-verify-unavailable,
.cross-verify-hint {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  padding-top: 9px;
  font-size: 11px;
  line-height: 1.5;
  border-top: 1px dashed #dfeae4;
}

.cross-verify-unavailable {
  color: #8a7043;
}

.cross-verify-hint {
  color: #397b59;
}

.mode-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.mode-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 92px;
  padding: 10px;
  text-align: left;
  cursor: pointer;
  background: #fbfdfc;
  border: 1px solid #e3eee8;
  border-radius: 11px;
  transition: border-color 0.22s ease, background 0.22s ease, box-shadow 0.22s ease, transform 0.22s ease;

  &:hover {
    border-color: #b9e2ca;
    transform: translateY(-1px);
  }

  &.active {
    background: #f2fbf6;
    border-color: #61c88d;
    box-shadow: 0 7px 16px rgba(46, 204, 113, 0.12);
  }
}

.mode-card-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;
  color: #27ad60;
  background: #e8f8ef;
  border-radius: 9px;
}

.mode-card-copy {
  display: grid;
  gap: 3px;
  min-width: 0;
  padding-right: 12px;

  strong {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #2b3a36;
  }

  em {
    padding: 1px 6px;
    font-size: 10px;
    font-style: normal;
    font-weight: 500;
    color: #1c9e55;
    background: #e8f8ef;
    border-radius: 999px;
  }

  small {
    font-size: 11px;
    line-height: 1.45;
    color: #7c8b84;
  }
}

.mode-card-check {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 13px;
  color: #2ecc71;
}

.candidate-count-stepper {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding-left: 2px;
  font-size: 11px;
  color: #6f7f78;

  ::v-deep .el-input-number {
    width: 104px;
  }

  ::v-deep .el-input__inner:focus {
    border-color: #2ecc71;
    box-shadow: 0 0 0 2px rgba(46, 204, 113, .16);
  }
}

.candidate-count-stepper-enter-active,
.candidate-count-stepper-leave-active {
  transition: opacity .2s ease, transform .2s ease;
}

.candidate-count-stepper-enter,
.candidate-count-stepper-leave-to {
  opacity: 0;
  transform: translateX(-5px) scale(.95);
}

.preference-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

/* 预设与高级维度共用同一套浅色语义色，选中态只叠加透明色晕，避免大面积实色。 */
.preference-card,
.preference-active-label,
.preference-dimension-option {
  --preference-accent: #2ecc71;
  --preference-accent-strong: #1f8b4d;
  --preference-accent-soft: rgba(46, 204, 113, 0.09);
  --preference-accent-soft-strong: rgba(46, 204, 113, 0.16);
  --preference-accent-border: rgba(46, 204, 113, 0.36);
  --preference-accent-shadow: rgba(46, 204, 113, 0.16);

  &.is-tone-warning {
    --preference-accent: #e6a23c;
    --preference-accent-strong: #b88230;
    --preference-accent-soft: rgba(230, 162, 60, 0.09);
    --preference-accent-soft-strong: rgba(230, 162, 60, 0.16);
    --preference-accent-border: rgba(230, 162, 60, 0.36);
    --preference-accent-shadow: rgba(230, 162, 60, 0.16);
  }

  &.is-tone-primary {
    --preference-accent: #409eff;
    --preference-accent-strong: #337ecc;
    --preference-accent-soft: rgba(64, 158, 255, 0.09);
    --preference-accent-soft-strong: rgba(64, 158, 255, 0.16);
    --preference-accent-border: rgba(64, 158, 255, 0.36);
    --preference-accent-shadow: rgba(64, 158, 255, 0.16);
  }

  &.is-tone-success {
    --preference-accent: #2ecc71;
    --preference-accent-strong: #1f8b4d;
    --preference-accent-soft: rgba(46, 204, 113, 0.09);
    --preference-accent-soft-strong: rgba(46, 204, 113, 0.16);
    --preference-accent-border: rgba(46, 204, 113, 0.36);
    --preference-accent-shadow: rgba(46, 204, 113, 0.16);
  }

  &.is-tone-danger {
    --preference-accent: #f56c6c;
    --preference-accent-strong: #c45656;
    --preference-accent-soft: rgba(245, 108, 108, 0.09);
    --preference-accent-soft-strong: rgba(245, 108, 108, 0.16);
    --preference-accent-border: rgba(245, 108, 108, 0.36);
    --preference-accent-shadow: rgba(245, 108, 108, 0.16);
  }
}

.preference-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 72px;
  padding: 10px 11px;
  overflow: hidden;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  isolation: isolate;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(207, 226, 216, 0.9);
  border-radius: 11px;
  box-shadow: 0 1px 2px rgba(31, 62, 48, 0.03);
  transition: transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.24s ease,
    box-shadow 0.24s ease, background-color 0.24s ease;

  &::before {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    content: "";
    background: linear-gradient(135deg, var(--preference-accent-soft-strong), var(--preference-accent-soft) 52%,
        rgba(255, 255, 255, 0) 88%);
    opacity: 0;
    transition: opacity 0.24s ease;
  }

  >* {
    position: relative;
    z-index: 1;
  }

  &:hover {
    border-color: var(--preference-accent-border);
    box-shadow: 0 8px 18px var(--preference-accent-shadow);
    transform: translateY(-2px);

    &::before {
      opacity: 0.58;
    }
  }

  &:focus-visible {
    outline: 2px solid var(--preference-accent-border);
    outline-offset: 2px;
  }

  &:active {
    box-shadow: 0 3px 9px var(--preference-accent-shadow);
    transform: translateY(0) scale(0.985);
  }

  &.active {
    background: rgba(255, 255, 255, 0.72);
    border-color: var(--preference-accent);
    box-shadow: inset 0 0 0 1px var(--preference-accent-soft-strong), 0 8px 18px var(--preference-accent-shadow);
    animation: preferenceCardSelect 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);

    &::before {
      opacity: 1;
    }

    .preference-card-icon {
      color: var(--preference-accent-strong);
      background: var(--preference-accent-soft-strong);
      transform: scale(1.04);
    }

    .preference-card-copy strong {
      color: var(--preference-accent-strong);
    }
  }
}

.preference-card-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;
  font-size: 15px;
  color: var(--preference-accent);
  background: var(--preference-accent-soft);
  border-radius: 8px;
  transition: color 0.22s ease, background-color 0.22s ease, transform 0.22s ease;
}

.preference-card-copy {
  display: grid;
  gap: 3px;
  min-width: 0;

  strong {
    font-size: 12px;
    color: #2b3a36;
    transition: color 0.22s ease;
  }

  small {
    font-size: 11px;
    line-height: 1.4;
    color: #7c8b84;
  }
}

.preference-dimension-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin: 14px 0 9px;

  strong {
    display: block;
    margin-bottom: 3px;
    font-size: 12px;
    color: #2b3a36;
  }

  small {
    display: block;
    font-size: 11px;
    line-height: 1.5;
    color: #7c8b84;
  }
}

.preference-active-label {
  flex-shrink: 0;
  max-width: 45%;
  padding: 4px 8px;
  overflow: hidden;
  font-size: 11px;
  color: var(--preference-accent-strong);
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--preference-accent-soft);
  border: 1px solid var(--preference-accent-border);
  border-radius: 999px;
  transition: color 0.22s ease, background-color 0.22s ease, border-color 0.22s ease;
}

.preference-dimension-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.preference-dimension {
  min-width: 0;
  padding: 9px 10px;
  background: rgba(251, 253, 252, 0.76);
  border: 1px solid rgba(227, 238, 232, 0.9);
  border-radius: 10px;
  transition: border-color 0.22s ease, box-shadow 0.22s ease, background-color 0.22s ease;

  &:hover {
    background: rgba(251, 253, 252, 0.96);
    border-color: rgba(46, 204, 113, 0.24);
    box-shadow: 0 6px 15px rgba(46, 204, 113, 0.07);
  }
}

.preference-dimension-title {
  display: grid;
  gap: 2px;
  margin-bottom: 7px;

  span {
    font-size: 11px;
    font-weight: 600;
    color: #33443e;
  }

  small {
    min-height: 30px;
    font-size: 10px;
    line-height: 1.45;
    color: #829089;
  }
}

.preference-dimension-options {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.preference-dimension-option {
  position: relative;
  min-height: 27px;
  padding: 4px 9px;
  font-size: 11px;
  color: #52635d;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.68);
  border: 1px solid rgba(220, 235, 226, 0.94);
  border-radius: 8px;
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.2s ease,
    color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;

  &:hover:not(:disabled) {
    color: var(--preference-accent-strong);
    background: var(--preference-accent-soft);
    border-color: var(--preference-accent-border);
    box-shadow: 0 4px 10px var(--preference-accent-shadow);
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: 2px solid var(--preference-accent-border);
    outline-offset: 1px;
  }

  &:active:not(:disabled) {
    transform: translateY(0) scale(0.96);
  }

  &.active {
    font-weight: 600;
    color: var(--preference-accent-strong);
    background: linear-gradient(135deg, var(--preference-accent-soft-strong), var(--preference-accent-soft));
    border-color: var(--preference-accent);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.44), 0 4px 10px var(--preference-accent-shadow);
    animation: preferenceOptionSelect 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
  }

  &:disabled {
    color: #b4bdb9;
    cursor: not-allowed;
    background: #f5f7f6;
    border-color: #e7ece9;
  }
}

@keyframes preferenceCardSelect {
  0% {
    transform: translateY(0) scale(0.985);
  }

  62% {
    transform: translateY(-2px) scale(1.006);
  }

  100% {
    transform: translateY(0) scale(1);
  }
}

@keyframes preferenceOptionSelect {
  0% {
    transform: scale(0.94);
  }

  68% {
    transform: scale(1.035);
  }

  100% {
    transform: scale(1);
  }
}

@media (max-width: 640px) {
  .preference-dimension-grid {
    grid-template-columns: 1fr;
  }

  .preference-active-label {
    max-width: 50%;
  }
}

@media (prefers-reduced-motion: reduce) {

  .preference-card,
  .preference-card::before,
  .preference-card-icon,
  .preference-card-copy strong,
  .preference-active-label,
  .preference-dimension,
  .preference-dimension-option {
    transition: none;
    animation: none;
  }
}

.selected-match-panel {
  overflow: hidden;
  background: #fbfdfc;
  border: 1px solid #e3eee8;
  border-radius: 12px;
}

.selected-match-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #e8f1ec;
}

.selected-match-toolbar-copy {
  display: grid;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 12px;
    color: #2b3a36;
  }

  small {
    font-size: 11px;
    color: #8a9892;
  }
}

.selected-match-toolbar-actions {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 6px;

  .el-button {
    margin-left: 0;
  }
}

.selected-match-list {
  max-height: 252px;
  overflow-y: auto;
  padding: 2px 0;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: #cfe4d9;
    border-radius: 999px;
  }
}

.selected-match-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;

  +.selected-match-row {
    border-top: 1px solid #edf4f0;
  }
}

.selected-match-index {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 23px;
  height: 23px;
  font-size: 11px;
  font-weight: 700;
  color: #1c9e55;
  background: #e8f8ef;
  border-radius: 8px;
}

.selected-match-copy {
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;

  strong {
    overflow: hidden;
    font-size: 12px;
    color: #2b3a36;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    overflow: hidden;
    font-size: 11px;
    color: #8a9892;
    text-overflow: ellipsis;
    white-space: nowrap;

    i {
      margin-right: 4px;
      color: #79ad92;
    }
  }
}

.selected-match-remove {
  flex-shrink: 0;
  padding: 4px;
  color: #c45656;
}

.selected-match-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 18px 12px;
  font-size: 12px;
  line-height: 1.5;
  color: #8b9a93;

  i {
    font-size: 18px;
    color: #b7d7c5;
  }
}

.selected-match-summary {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 9px 10px;
  font-size: 12px;
  line-height: 1.55;
  color: #557066;
  background: #f2fbf6;
  border-top: 1px solid #e1f0e7;

  i {
    flex-shrink: 0;
    margin-top: 2px;
    color: #27ad60;
  }

  span {
    flex: 1;
    min-width: 0;
    word-break: break-word;
  }
}

.supplementary-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.5;
  color: #8b9a93;
}

.predefined-objective-panel {
  width: 100%;
  padding: 12px 14px;
  margin-bottom: 14px;
  background: linear-gradient(135deg, #fffaf0 0%, #fffdf8 100%);
  border: 1px solid #f0d9a8;
  border-left: 4px solid #d69d38;
  border-radius: 12px;
}

.predefined-objective-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 9px;
}

.predefined-objective-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #8a5b16;

  i {
    font-size: 14px;
    color: #c78624;
  }
}

.predefined-objective-badge {
  flex-shrink: 0;
  padding: 2px 8px;
  font-size: 10px;
  color: #9a681d;
  background: #fff3dc;
  border: 1px solid #efd7a7;
  border-radius: 999px;
}

.predefined-objective-list {
  display: grid;
  gap: 6px;
  padding-left: 20px;
  margin: 0;
  font-size: 12px;
  line-height: 1.65;
  color: #5f5542;
  list-style: decimal;

  li::marker {
    font-weight: 700;
    color: #b88230;
  }
}

.predefined-objective-note {
  padding-top: 8px;
  margin-top: 9px;
  font-size: 11px;
  line-height: 1.55;
  color: #9a7a45;
  border-top: 1px dashed #ecd7ae;
}

/* 快捷补充目标：与固定约束卡片分层，绿色主题承接页面主动作色。 */
.quick-objective-panel {
  width: 100%;
  padding: 12px 14px 11px;
  margin-bottom: 14px;
  overflow: hidden;
  background:
    radial-gradient(circle at 100% 0, rgba(46, 204, 113, 0.1), transparent 38%),
    linear-gradient(135deg, #f7fcf9 0%, #ffffff 62%, #f5fbf7 100%);
  border: 1px solid #dceee4;
  border-radius: 12px;
}

.quick-objective-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.quick-objective-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12px;
  color: #2f5d47;

  i {
    color: #27ad60;
  }

  strong {
    font-size: 12px;
  }

  small {
    width: 100%;
    padding-left: 20px;
    font-size: 11px;
    line-height: 1.45;
    color: #84958c;
  }
}

.quick-objective-capacity {
  flex-shrink: 0;
  padding: 2px 8px;
  font-size: 10px;
  color: #2f7d58;
  background: #edf9f2;
  border: 1px solid #ceeada;
  border-radius: 999px;
  transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;

  &.is-full {
    color: #b88230;
    background: #fdf6ec;
    border-color: #f2dfbb;
  }
}

.quick-objective-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.quick-objective-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 4px 9px;
  font-family: inherit;
  font-size: 11px;
  color: #527064;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #dcebe3;
  border-radius: 999px;
  box-shadow: 0 2px 6px rgba(31, 81, 55, 0.04);
  opacity: 0;
  animation: quickObjectiveChipIn 0.32s ease forwards;
  transition: color 0.2s ease, background-color 0.2s ease, border-color 0.2s ease,
    box-shadow 0.2s ease, transform 0.2s ease;

  > i:first-child {
    font-size: 13px;
    color: #54a87a;
  }

  .quick-objective-chip-action {
    font-size: 10px;
    color: #9bb0a5;
    transition: color 0.2s ease, transform 0.24s ease;
  }

  &:hover:not(:disabled) {
    color: #1f6f47;
    background: #f1fbf5;
    border-color: #b8e2ca;
    box-shadow: 0 7px 16px rgba(46, 148, 95, 0.12);
    transform: translateY(-2px);

    .quick-objective-chip-action {
      color: #27ad60;
      transform: rotate(90deg);
    }
  }

  &:active:not(:disabled) {
    transform: translateY(0) scale(0.97);
  }

  &:focus-visible {
    outline: 2px solid rgba(46, 204, 113, 0.38);
    outline-offset: 2px;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.46;
  }

  &.is-active {
    color: #1d7348;
    background: linear-gradient(135deg, #e9f9f0, #f5fdf8);
    border-color: #8ed4ad;
    box-shadow: 0 4px 12px rgba(46, 148, 95, 0.12), inset 0 0 0 1px rgba(46, 204, 113, 0.08);

    > i:first-child,
    .quick-objective-chip-action {
      color: #1fa75a;
    }
  }

  &.is-pulse {
    animation: quickObjectiveChipPulse 0.66s ease;
  }
}

.quick-objective-meter {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 10px;
  font-size: 10px;
  line-height: 1.4;
  color: #8a9b92;

  > span:last-child {
    flex-shrink: 0;
    transition: color 0.2s ease;

    &.is-warning {
      color: #b88230;
    }
  }
}

.quick-objective-meter-track {
  flex: 1;
  height: 4px;
  overflow: hidden;
  background: #eaf3ee;
  border-radius: 999px;
}

.quick-objective-meter-fill {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #7bdda4, #2ecc71);
  border-radius: inherit;
  transition: width 0.36s cubic-bezier(0.22, 0.8, 0.24, 1);
}

.supplementary-conflict {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: #c45656;
  background: #fdf5f4;
  border: 1px solid #f0d4d0;
  border-radius: 8px;

  i {
    flex-shrink: 0;
    margin-top: 2px;
  }
}

.supplementary-list {
  width: 100%;
}

.supplementary-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 8px;

  .el-input {
    flex: 1;
  }
}

.supplementary-remove {
  flex-shrink: 0;
  padding: 4px 2px 0;
  color: #c45656;
}

.supplementary-add {
  padding: 0;
  color: #1c9e55;
}

@keyframes quickObjectiveChipIn {
  from {
    opacity: 0;
    transform: translateY(6px) scale(0.97);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes quickObjectiveChipPulse {
  0%,
  100% {
    transform: scale(1);
  }

  38% {
    box-shadow: 0 0 0 5px rgba(46, 204, 113, 0.14), 0 7px 16px rgba(46, 148, 95, 0.16);
    transform: scale(1.045);
  }
}

@media (prefers-reduced-motion: reduce) {
  .quick-objective-chip,
  .quick-objective-chip.is-pulse {
    opacity: 1;
    animation: none;
    transition: none;
  }
}

.generate-warning {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  margin-bottom: 12px;
  font-size: 12px;
  color: #b88230;
  background: #fdf6ec;
  border: 1px solid #f5e6c8;
  border-radius: 8px;
}

.generate-actions {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-top: 12px;
}

.generate-btn {
  width: 100%;
  height: 40px;
  margin-top: 0;
  font-weight: 700;
  border: 0;
  border-radius: 10px;
  box-shadow: 0 9px 20px rgba(46, 204, 113, 0.23);
}

.manual-generate-btn {
  color: #8a5b16;
  background: linear-gradient(135deg, #fff6e5, #fffaf0);
  border: 1px solid #e7c77f;
  box-shadow: 0 9px 20px rgba(214, 157, 56, 0.18);
}

.async-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.5;
  color: #7c8b84;
}

.batch-status-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  margin-bottom: 14px;
  background: #f7fbf9;
  border: 1px solid #dcefe4;
  border-radius: 12px;

  &.success {
    background: #f2fbf6;
    border-color: #ccecd9;
  }

  &.failed {
    background: #fdf5f4;
    border-color: #f0d4d0;
  }

  &.manual {
    background: #fffaf0;
    border-color: #f0dfb7;
  }
}

.batch-status-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 34px;
  height: 34px;
  color: #27ad60;
  background: #e8f8ef;
  border-radius: 10px;
}

.failed .batch-status-icon {
  color: #d9534f;
  background: #fbe9e7;
}

.manual .batch-status-icon {
  color: #c78624;
  background: #fff4dd;
}

.batch-status-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;

  strong {
    font-size: 13px;
    color: #2b3a36;
  }

  span {
    font-size: 12px;
    line-height: 1.5;
    color: #7c8b84;
  }
}

.batch-status-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 11px;
  color: #8a9892;
}

.candidate-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.candidate-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: linear-gradient(135deg, #fff, #fbfefc);
  border: 1px solid #e5f0ea;
  border-radius: 12px;
  transition: transform 0.22s ease, box-shadow 0.22s ease;

  &:hover {
    box-shadow: 0 10px 24px rgba(46, 204, 113, 0.12);
    transform: translateY(-2px);
  }
}

.candidate-check {
  flex-shrink: 0;
}

.candidate-rank {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 28px;
  height: 28px;
  font-size: 12px;
  font-weight: 700;
  color: #1c9e55;
  background: #e8f8ef;
  border-radius: 9px;
}

.candidate-main {
  flex: 1;
  min-width: 0;
}

.candidate-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 5px;
}

.candidate-title {
  overflow: hidden;
  font-size: 13px;
  font-weight: 700;
  color: #2b3a36;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.candidate-read-tag {
  flex-shrink: 0;
  color: #7c8b84;
  background: #f4f7f5;
  border-color: #dce7e1;
}

.candidate-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 12px;
  color: #7c8b84;

  b {
    color: #2b3a36;
  }
}

.candidate-reason {
  margin-top: 6px;
  overflow: hidden;
  font-size: 12px;
  color: #83928b;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.candidate-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  max-width: 170px;
}

.analysis-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 54px 12px;
  color: #8a9892;

  >i {
    margin-bottom: 10px;
    font-size: 40px;
    color: #c9ded2;
  }

  strong {
    margin-bottom: 5px;
    font-size: 14px;
    color: #51635b;
  }

  span {
    font-size: 12px;
  }
}

.scan-orbit {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  margin-bottom: 12px;
  color: #2ecc71;
  background: #edf9f2;
  border: 1px solid #d7efe1;
  border-radius: 50%;
  animation: scanPulse 1.8s ease-in-out infinite;

  i {
    font-size: 24px;
  }
}

.analysis-drawer-body {
  padding: 6px 18px 24px;
}

.detail-card {
  padding: 14px;
  margin-bottom: 14px;
  background: #fff;
  border: 1px solid #e3eee8;
  border-radius: 12px;
}

.detail-title {
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 700;
  color: #2b3a36;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  font-size: 12px;
  color: #2b3a36;

  label {
    margin-right: 8px;
    color: #7c8b84;
  }
}

.candidate-pop-enter-active {
  transition: all 0.28s ease;
}

.candidate-pop-enter,
.candidate-pop-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@keyframes analysisRise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes iconFloat {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-3px);
  }
}

@keyframes heroStatusPing {
  0% {
    box-shadow: 0 0 0 0 rgba(217, 255, 232, .62);
  }

  70% {
    box-shadow: 0 0 0 7px rgba(217, 255, 232, 0);
  }

  100% {
    box-shadow: 0 0 0 0 rgba(217, 255, 232, 0);
  }
}

@keyframes analysisHeroDotPulse {

  0%,
  100% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, 0.16), 0 0 12px rgba(46, 204, 113, 0.36);
    transform: scale(1);
  }

  50% {
    box-shadow: 0 0 0 9px rgba(46, 204, 113, 0.01), 0 0 17px 3px rgba(46, 204, 113, 0.26);
    transform: scale(1.2);
  }
}

@keyframes scanPulse {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, 0.18);
  }

  50% {
    box-shadow: 0 0 0 10px rgba(46, 204, 113, 0);
  }
}

/* ===== 批次运行提醒 ===== */
.ongoing-analysis-card {
  position: relative;
  margin-bottom: 16px;
  overflow: hidden;
  background:
    radial-gradient(circle at 92% 4%, rgba(46, 204, 113, .16), transparent 30%),
    radial-gradient(circle at 3% 96%, rgba(141, 220, 171, .15), transparent 27%),
    linear-gradient(135deg, #fbfffc 0%, #f1fbf5 55%, #f9fffb 100%);
  border-color: #cfe9da;
  box-shadow: 0 12px 32px rgba(24, 98, 58, .07);
  animation: ongoingPanelGlow 7s ease-in-out 1s infinite;
  isolation: isolate;

  &::before {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 2;
    width: 34%;
    height: 3px;
    content: "";
    background: linear-gradient(90deg, transparent, #54d68a, #d4f8e1, transparent);
    opacity: 0;
    animation: ongoingScanLine 5.2s ease-in-out infinite;
  }

  &::after {
    position: absolute;
    top: -72px;
    right: -42px;
    width: 190px;
    height: 190px;
    pointer-events: none;
    content: "";
    border: 1px dashed rgba(46, 204, 113, .17);
    border-radius: 50%;
    animation: ongoingOrbit 20s linear infinite;
  }

  >* {
    position: relative;
    z-index: 1;
  }
}

.ongoing-analysis-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 14px;
}

.ongoing-analysis-title {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  min-width: 0;
}

.ongoing-alert-icon {
  position: relative;
  display: grid;
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  color: #fff;
  background: linear-gradient(145deg, #39d67a, #16a65b);
  border-radius: 14px;
  box-shadow: 0 8px 20px rgba(46, 204, 113, .25), inset 0 1px 0 rgba(255, 255, 255, .3);
  place-items: center;

  i {
    font-size: 20px;
    animation: ongoingBellRing 5.2s ease-in-out infinite;
  }
}

.ongoing-alert-wave {
  position: absolute;
  inset: -4px;
  pointer-events: none;
  border: 1px solid rgba(46, 204, 113, .4);
  border-radius: 18px;
  animation: ongoingAlertWave 2.8s ease-out infinite;
}

.ongoing-title-copy {
  min-width: 0;

  strong {
    display: flex;
    flex-wrap: wrap;
    gap: 0 5px;
    align-items: baseline;
    margin-top: 3px;
    font-size: 16px;
    line-height: 1.4;
    color: #1f4532;
  }

  p {
    margin: 5px 0 0;
    font-size: 11px;
    line-height: 1.6;
    color: #71877b;
  }
}

.ongoing-title-kicker {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 10px;
  font-weight: 700;
  color: #438363;
  letter-spacing: .12em;
}

.ongoing-live-dot {
  width: 7px;
  height: 7px;
  background: #2ecc71;
  border-radius: 50%;
  box-shadow: 0 0 0 0 rgba(46, 204, 113, .35);
  animation: ongoingLivePulse 1.7s ease-out infinite;
}

.ongoing-count-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 30px;
  padding: 0 8px;
  font-size: 20px;
  font-weight: 800;
  line-height: 1;
  color: #fff;
  background: linear-gradient(135deg, #2ecc71, #13a85b);
  border-radius: 10px 10px 10px 3px;
  box-shadow: 0 5px 14px rgba(46, 204, 113, .24);
}

.ongoing-count-pop-enter-active,
.ongoing-count-pop-leave-active {
  transition: opacity .24s ease, transform .24s cubic-bezier(.2, .85, .3, 1.4);
}

.ongoing-count-pop-enter,
.ongoing-count-pop-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(.72);
}

.ongoing-analysis-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}

.ongoing-refresh,
.ongoing-history {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 7px 11px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 9px;
  transition: color .2s ease, background-color .2s ease, border-color .2s ease,
    box-shadow .2s ease, transform .2s ease;

  &:hover {
    transform: translateY(-1px);
  }
}

.ongoing-refresh {
  color: #437d5c;
  background: rgba(255, 255, 255, .82);
  border: 1px solid #d5eade;

  &:hover {
    color: #1f9b56;
    background: #fff;
    box-shadow: 0 5px 14px rgba(46, 204, 113, .13);
  }

  &.is-loading i {
    animation: ongoingRefreshSpin .8s linear infinite;
  }
}

.ongoing-history {
  color: #237e4d;
  background: #e8f8ee;
  border: 1px solid #cce9d8;

  &:hover {
    color: #fff;
    background: #2ecc71;
    border-color: #2ecc71;
    box-shadow: 0 6px 16px rgba(46, 204, 113, .22);
  }
}

.ongoing-analysis-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 9px;
}

.ongoing-task-card {
  position: relative;
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 11px;
  overflow: hidden;
  background: rgba(255, 255, 255, .86);
  border: 1px solid #dcece3;
  border-radius: 11px;
  box-shadow: 0 5px 16px rgba(33, 91, 56, .045);
  animation: ongoingTaskIn .4s cubic-bezier(.22, .75, .25, 1) both;
  transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;

  &::after {
    position: absolute;
    top: -20%;
    left: -38%;
    width: 30%;
    height: 140%;
    pointer-events: none;
    content: "";
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .72), transparent);
    transform: skewX(-18deg);
    animation: ongoingCardSheen 6.4s ease-in-out infinite;
  }

  &:hover {
    border-color: #b4e2c5;
    box-shadow: 0 9px 22px rgba(46, 204, 113, .13);
    transform: translateY(-2px);
  }

  &.is-current {
    border-color: #83d4a2;
    box-shadow: 0 0 0 2px rgba(46, 204, 113, .1), 0 8px 20px rgba(46, 204, 113, .1);
  }
}

.ongoing-task-status {
  position: relative;
  flex: 0 0 30px;
  width: 30px;
  height: 30px;
  background: conic-gradient(from 0deg, #2ecc71 0 68%, rgba(46, 204, 113, .14) 68% 100%);
  border-radius: 50%;
  box-shadow: 0 0 0 4px rgba(46, 204, 113, .06);
  animation: ongoingTaskSpin 2.7s linear infinite;

  &::after {
    position: absolute;
    inset: 4px;
    content: "";
    background: #fff;
    border-radius: 50%;
  }

  i {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 1;
    width: 6px;
    height: 6px;
    background: #27a962;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    animation: ongoingTaskDot 1.6s ease-in-out infinite;
  }
}

.ongoing-task-main {
  flex: 1;
  min-width: 0;

  strong {
    display: block;
    overflow: hidden;
    font-size: 12px;
    color: #2b3a36;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    margin: 3px 0;
    overflow: hidden;
    font-size: 10.5px;
    color: #71877b;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ongoing-task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 10px;
  color: #91a098;

  span {
    display: inline-flex;
    gap: 3px;
    align-items: center;
  }
}

.ongoing-task-view {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  padding: 5px 9px;
  font-size: 11px;
  color: #238d54;
  cursor: pointer;
  background: #effaf3;
  border: 1px solid #cce8d7;
  border-radius: 7px;
  transition: color .2s ease, background-color .2s ease, border-color .2s ease,
    box-shadow .2s ease, transform .2s ease;

  &:hover {
    color: #fff;
    background: #2ecc71;
    border-color: #2ecc71;
    box-shadow: 0 5px 13px rgba(46, 204, 113, .2);
    transform: translateX(1px);
  }
}

.ongoing-analysis-foot {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px dashed rgba(75, 148, 106, .2);
}

.ongoing-analysis-more,
.ongoing-analysis-tip {
  margin: 0;
  font-size: 10.5px;
  color: #7a9083;
}

.ongoing-analysis-tip {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  margin-left: auto;
  white-space: nowrap;

  i {
    color: #51bf7c;
  }

  &.is-paused {
    color: #8b7d55;

    i {
      color: #c49b42;
    }
  }
}

@keyframes ongoingPanelGlow {

  0%,
  100% {
    box-shadow: 0 12px 32px rgba(24, 98, 58, .07);
  }

  50% {
    box-shadow: 0 14px 38px rgba(46, 204, 113, .13);
  }
}

@keyframes ongoingScanLine {
  0% {
    opacity: 0;
    transform: translateX(-120%);
  }

  12% {
    opacity: 1;
  }

  62% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translateX(320%);
  }
}

@keyframes ongoingOrbit {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ongoingBellRing {

  0%,
  88%,
  100% {
    transform: rotate(0);
  }

  91% {
    transform: rotate(10deg);
  }

  94% {
    transform: rotate(-8deg);
  }

  97% {
    transform: rotate(4deg);
  }
}

@keyframes ongoingAlertWave {
  0% {
    opacity: .62;
    transform: scale(.92);
  }

  75%,
  100% {
    opacity: 0;
    transform: scale(1.24);
  }
}

@keyframes ongoingLivePulse {
  0% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, .35);
  }

  70% {
    box-shadow: 0 0 0 8px rgba(46, 204, 113, 0);
  }

  100% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, 0);
  }
}

@keyframes ongoingTaskIn {
  from {
    opacity: 0;
    transform: translateY(8px) scale(.985);
  }

  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes ongoingTaskSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ongoingTaskDot {

  0%,
  100% {
    opacity: .55;
    transform: translate(-50%, -50%) scale(.8);
  }

  50% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(1.2);
  }
}

@keyframes ongoingCardSheen {

  0%,
  72% {
    opacity: 0;
    transform: translateX(0) skewX(-18deg);
  }

  78% {
    opacity: .32;
  }

  92%,
  100% {
    opacity: 0;
    transform: translateX(520%) skewX(-18deg);
  }
}

@keyframes ongoingRefreshSpin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes analysisRefreshReveal {
  from {
    opacity: 0;
    transform: translateX(-4px) scale(.82);
  }

  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

@keyframes candidateCountIconPulse {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(46, 204, 113, 0);
  }

  50% {
    box-shadow: 0 0 0 4px rgba(46, 204, 113, .1);
  }
}

/* 底部下一步引导固定在内容末尾，提交后高亮，避免用户回到顶部寻找返回入口。 */
.analysis-next-step {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 16px 18px;
  margin-top: 18px;
  background: linear-gradient(135deg, #ffffff 0%, #f6fbf8 100%);
  border: 1px solid #e1eee7;
  border-radius: 16px;
  box-shadow: 0 10px 24px rgba(46, 204, 113, .06);
  transition: border-color .25s ease, box-shadow .25s ease, background .25s ease;

  &.is-ready {
    background: linear-gradient(135deg, #f8fffb 0%, #edf9f2 100%);
    border-color: #cbe8d8;
    box-shadow: 0 12px 28px rgba(46, 204, 113, .1);
    animation: analysisNextReady .45s ease both;
  }
}

.analysis-next-step-icon {
  display: grid;
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  font-size: 20px;
  color: #2ecc71;
  background: #e9f9f0;
  border-radius: 13px;
  place-items: center;
  transition: transform .25s ease, background-color .25s ease;

  .analysis-next-step.is-ready & {
    color: #fff;
    background: linear-gradient(135deg, #45ce7d, #22a65c);
    transform: rotate(-4deg) scale(1.03);
  }
}

.analysis-next-step-copy {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;

  .analysis-next-step-kicker {
    font-size: 10px;
    font-weight: 750;
    color: #5c9273;
    letter-spacing: .08em;
    text-transform: uppercase;
  }

  strong {
    font-size: 13px;
    font-weight: 750;
    line-height: 1.45;
    color: #2b4436;
  }

  p {
    margin: 0;
    font-size: 11px;
    line-height: 1.55;
    color: #7e9087;
  }
}

.analysis-next-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
}

.analysis-next-back.el-button {
  position: relative;
  height: 36px;
  padding: 0 17px;
  margin-left: 0;
  overflow: hidden;
  font-weight: 700;
  color: #347557;
  background: linear-gradient(135deg, #fbfffd 0%, #ecf9f1 100%);
  border-color: #bfe3d0;
  border-radius: 11px;
  box-shadow: 0 5px 13px rgba(46, 148, 95, .08);
  transition: color .2s ease, background-color .2s ease, border-color .2s ease, transform .2s ease,
    box-shadow .2s ease;

  &::before {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -45%;
    width: 35%;
    content: "";
    background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .82), transparent);
    transform: skewX(-18deg);
    transition: left .48s ease;
    pointer-events: none;
  }

  &:hover,
  &:focus {
    color: #1f8d51;
    background: linear-gradient(135deg, #f6fff9 0%, #e2f7eb 100%);
    border-color: #a9dcc0;
    box-shadow: 0 8px 18px rgba(46, 148, 95, .15);
    transform: translateY(-2px);
  }

  &:hover::before,
  &:focus::before {
    left: 112%;
  }

  &:active {
    box-shadow: 0 3px 8px rgba(46, 148, 95, .1);
    transform: translateY(0) scale(.98);
  }
}

@keyframes analysisNextReady {
  from {
    opacity: .6;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media screen and (max-width: 991px) {

  .analysis-next-step {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .analysis-next-actions {
    justify-content: flex-end;
    width: 100%;
  }

  .analysis-hero {
    align-items: flex-start;
    flex-direction: column;
  }

  .analysis-hero-actions {
    flex-wrap: wrap;
    justify-content: space-between;
    width: 100%;
  }

  .generate-path-head {
    flex-wrap: wrap;
  }

  .path-head-polling {
    margin-left: auto;
  }

  .analysis-config-grid {
    grid-template-columns: 1fr;
  }

  .analysis-config-item-wide {
    grid-column: auto;
  }

  .path-cards,
  .mode-cards,
  .submit-workspace {
    grid-template-columns: 1fr;
  }

  .path-card,
  .mode-card {
    min-height: auto;
  }

  .ongoing-analysis-head {
    flex-direction: column;
    gap: 12px;
  }

  .ongoing-analysis-actions {
    justify-content: flex-end;
    width: 100%;
  }
}

@media screen and (max-width: 1199px) {

  .preference-cards,
  .preference-dimension-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media screen and (max-width: 767px) {
  .analysis-main {
    gap: 14px;
  }

  .analysis-card {
    padding: 14px;
  }

  .generate-form {
    gap: 12px;
  }

  .generate-section {
    padding: 12px;
  }

  .amount-parameter-panel,
  .submit-action-panel {
    padding: 12px;
  }

  .preference-cards,
  .preference-dimension-grid {
    grid-template-columns: 1fr;
  }

  .predefined-objective-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .parameter-panel-head {
    flex-direction: column;
  }

  .generate-card-heading small {
    display: none;
  }

  .analysis-config-intro,
  .analysis-config-item-head {
    flex-wrap: wrap;
  }

  .analysis-config-switch {
    justify-content: flex-end;
    width: 100%;
    padding-top: 2px;
  }

  .analysis-config-empty {
    align-items: flex-start;
  }

  .ongoing-analysis-title {
    gap: 10px;
  }

  .ongoing-alert-icon {
    flex-basis: 38px;
    width: 38px;
    height: 38px;
    border-radius: 12px;

    i {
      font-size: 18px;
    }
  }

  .ongoing-title-copy strong {
    font-size: 14px;
  }

  .ongoing-count-number {
    min-width: 28px;
    height: 27px;
    padding: 0 7px;
    font-size: 18px;
  }

  .ongoing-analysis-actions {
    justify-content: flex-start;
  }

  .ongoing-analysis-grid {
    grid-template-columns: 1fr;
  }

  .ongoing-analysis-foot {
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
  }

  .ongoing-analysis-tip {
    margin-left: 0;
    white-space: normal;
  }

  .selected-match-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .selected-match-toolbar-actions {
    justify-content: flex-end;
    width: 100%;
  }

  .selected-match-list {
    max-height: 220px;
  }

  .candidates-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .candidate-tools {
    justify-content: flex-start;
    width: 100%;
  }

  .candidate-item {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .candidate-actions {
    justify-content: flex-start;
    width: 100%;
    max-width: none;
    padding-left: 54px;
  }

  .detail-grid {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {

  .ongoing-analysis-card,
  .ongoing-analysis-card::before,
  .ongoing-analysis-card::after,
  .ongoing-alert-icon i,
  .ongoing-alert-wave,
  .ongoing-live-dot,
  .ongoing-task-card,
  .ongoing-task-card::after,
  .ongoing-task-status,
  .ongoing-task-status i,
  .ongoing-refresh i,
  .analysis-hero-refresh i,
  .analysis-hero-icon-ping,
  .analysis-hero-eyebrow-dot {
    animation: none !important;
  }

  .ongoing-count-pop-enter-active,
  .ongoing-count-pop-leave-active {
    transition: none !important;
  }
}
</style>
