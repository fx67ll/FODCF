<template>
  <!-- 通用关联比赛侧边抽屉：承接列表场次列与组合比赛清单，不混用组合详情。 -->
  <dortmund-detail-drawer :visible.sync="drawerVisible" :title="title" :subtitle="drawerSubtitle"
    icon="el-icon-football" tone="green" size="900px" feature="match" :level="level" :loading="loading"
    :shifted="matchDetailVisible">
    <section class="linked-match-summary">
      <span class="linked-match-summary-icon"><i class="el-icon-football"></i></span>
      <div class="linked-match-summary-copy">
        <span class="linked-match-summary-eyebrow">比赛清单</span>
        <strong>{{ contextLabel || "当前记录" }}共 {{ safeMatches.length }} 场比赛</strong>
        <p>{{ hint || "点击比赛名称或详情可继续查看逐场资料、赛果与倍率快照。" }}</p>
      </div>
      <span class="linked-match-summary-count">
        <b>{{ safeMatches.length }}</b>
        <small>场</small>
      </span>
    </section>

    <div class="linked-match-note">
      <i class="el-icon-info"></i>
      <span>比赛按开赛信息汇总展示；同一场比赛只保留一条，已关闭的比赛仍可追溯历史记录。</span>
    </div>

    <dortmund-plan-linked-matches-table :matches="safeMatches" :level="level" :empty-text="emptyText"
      @detail-change="matchDetailVisible = $event" />

    <template slot="footer">
      <el-button class="dortmund-theme-cancel" icon="el-icon-close" @click="drawerVisible = false">关闭</el-button>
    </template>
  </dortmund-detail-drawer>
</template>

<script>
import DortmundDetailDrawer from "@/views/fx67ll/dortmund/other/component/DortmundDetailDrawer/index";
import DortmundPlanLinkedMatchesTable
  from "@/views/fx67ll/dortmund/other/component/DortmundPlanLinkedMatchesTable/index";

export default {
  name: "DortmundLinkedMatchesDrawer",
  components: { DortmundDetailDrawer, DortmundPlanLinkedMatchesTable },
  props: {
    visible: { type: Boolean, default: false },
    matches: { type: Array, default: () => [] },
    title: { type: String, default: "关联比赛" },
    subtitle: { type: String, default: "查看比赛清单、赛果与逐场信息" },
    contextLabel: { type: String, default: "" },
    hint: { type: String, default: "" },
    emptyText: { type: String, default: "当前记录暂未关联比赛" },
    loading: { type: Boolean, default: false },
    level: { type: [Number, String], default: 1 },
  },
  data() {
    return {
      matchDetailVisible: false,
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
    safeMatches() {
      return Array.isArray(this.matches) ? this.matches.filter(Boolean) : [];
    },
    drawerSubtitle() {
      return this.subtitle || "查看比赛清单、赛果与逐场信息";
    },
  },
  watch: {
    visible(value) {
      if (!value) {
        this.matchDetailVisible = false;
      }
    },
  },
};
</script>

<style lang="scss" scoped>
.linked-match-summary {
  position: relative;
  display: flex;
  gap: 13px;
  align-items: center;
  padding: 15px 16px;
  overflow: hidden;
  background: radial-gradient(circle at 100% 0, rgba(46, 204, 113, .15), transparent 42%),
    linear-gradient(135deg, #f4fcf8, #edf9f2);
  border: 1px solid #d5ebdf;
  border-radius: 14px;

  &::after {
    position: absolute;
    top: -28px;
    right: 68px;
    width: 96px;
    height: 96px;
    content: "";
    background: rgba(46, 204, 113, .05);
    border: 1px solid rgba(46, 204, 113, .09);
    border-radius: 50%;
  }
}

.linked-match-summary-icon {
  display: grid;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  color: #fff;
  font-size: 21px;
  background: linear-gradient(135deg, #43d785, #22a863);
  border-radius: 13px;
  box-shadow: 0 7px 16px rgba(35, 153, 91, .23);
  place-items: center;
  animation: linkedMatchIconIn .42s cubic-bezier(.22, .8, .32, 1.16) both;
}

.linked-match-summary-copy {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;

  strong {
    overflow: hidden;
    font-size: 14px;
    color: #294236;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  p {
    margin: 0;
    font-size: 12px;
    line-height: 1.55;
    color: #75877e;
  }
}

.linked-match-summary-eyebrow {
  font-size: 9px;
  font-weight: 750;
  color: #23995a;
  letter-spacing: .16em;
}

.linked-match-summary-count {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 54px;
  height: 54px;
  color: #229158;
  background: rgba(255, 255, 255, .78);
  border: 1px solid #d4ebdf;
  border-radius: 50%;
  box-shadow: 0 5px 14px rgba(45, 118, 81, .08);

  b {
    margin-top: 5px;
    font-size: 18px;
    line-height: 1;
  }

  small {
    margin-top: -6px;
    font-size: 9px;
    color: #7b9386;
  }
}

.linked-match-note {
  display: flex;
  gap: 7px;
  align-items: flex-start;
  padding: 8px 11px;
  margin: 11px 0 13px;
  font-size: 11px;
  line-height: 1.55;
  color: #7d8d85;
  background: #fbfdfc;
  border: 1px dashed #dcebe3;
  border-radius: 9px;

  i {
    margin-top: 2px;
    color: #51aa79;
  }
}

@keyframes linkedMatchIconIn {
  from {
    opacity: 0;
    transform: translateY(6px) rotate(-7deg) scale(.82);
  }

  to {
    opacity: 1;
    transform: translateY(0) rotate(0) scale(1);
  }
}

@media (max-width: 620px) {
  .linked-match-summary {
    align-items: flex-start;
  }

  .linked-match-summary-count {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .linked-match-summary-icon {
    animation: none;
  }
}
</style>
