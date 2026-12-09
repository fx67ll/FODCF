<template>
  <el-drawer :visible.sync='drawerVisible' :size='drawerSize' :with-header='false' append-to-body destroy-on-close
    :wrapper-closable='false' :custom-class='drawerClass' @opened='handleOpened' @closed='handleClosed'>
    <div class='dortmund-detail-shell' :class="{ 'is-dark-theme': theme === 'dark' }" :data-tone='tone'
      :data-feature='feature'>
      <span class='dortmund-detail-accent'></span>
      <header class='dortmund-detail-hero'>
        <slot name='header-heading'>
          <span class='dortmund-detail-mark' :class="{ 'is-solid': solidIcon }"><i :class='icon'></i></span>
          <div class='dortmund-detail-title' :class="{ 'is-compact': hideEyebrow }">
            <span v-if='!hideEyebrow' class='dortmund-detail-eyebrow'>{{ featureLabel }}</span>
            <h2>{{ title }}</h2>
            <p v-if='subtitle'>{{ subtitle }}</p>
          </div>
        </slot>
        <div v-if='$slots["header-actions"]' class='dortmund-detail-actions'>
          <slot name='header-actions'></slot>
        </div>
        <el-button type='text' class='dortmund-detail-close' icon='el-icon-close' aria-label='关闭详情'
          @click='closeDrawer' />
      </header>

      <div ref='content' v-loading='loading' class='dortmund-detail-content' element-loading-text='正在加载详情'>
        <div class='dortmund-detail-content-inner'>
          <slot></slot>
        </div>
      </div>

      <footer v-if='$slots.footer' class='dortmund-detail-footer'>
        <slot name='footer'></slot>
      </footer>
    </div>
  </el-drawer>
</template>

<script>
import { DORTMUND_DRAWER_LAYOUT } from '@/views/fx67ll/dortmund/other/config/moduleConfig';

const featureLabels = {
  season: '赛季',
  team: '球队',
  match: '比赛',
  odds: '倍率',
  info: '信息点',
  extra: '外快',
  plan: '方案',
  return: '回报组合',
};

export default {
  name: 'DortmundDetailDrawer',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      default: '详情',
    },
    subtitle: {
      type: String,
      default: '',
    },
    icon: {
      type: String,
      default: 'el-icon-document',
    },
    tone: {
      type: String,
      default: 'green',
    },
    size: {
      type: String,
      default: '640px',
    },
    loading: {
      type: Boolean,
      default: false,
    },
    feature: {
      type: String,
      default: '',
    },
    /** 当前抽屉层级：1 为页面直接打开，2、3 为详情抽屉内的嵌套层。 */
    level: {
      type: [Number, String],
      default: 1,
    },
    /** 子抽屉打开时由父级置为 true，使父抽屉向左错位显示层级。 */
    shifted: {
      type: Boolean,
      default: false,
    },
    /** 紧凑头部只保留标题和副标题两行，用于统一回报组合模块的抽屉标题层级。 */
    hideEyebrow: {
      type: Boolean,
      default: false,
    },
    /** 使用实色主题图标，统一回报组合模块三个抽屉左侧标识的按钮质感。 */
    solidIcon: {
      type: Boolean,
      default: false,
    },
    /** 仅在调用页面显式要求时启用深色抽屉，其他业务页面继续沿用原有浅色视觉。 */
    theme: {
      type: String,
      default: 'light',
      validator: value => ['light', 'dark'].includes(value),
    },
  },
  computed: {
    drawerVisible: {
      get() {
        return this.visible;
      },
      set(value) {
        this.$emit('update:visible', value);
      },
    },
    featureLabel() {
      return featureLabels[this.feature] || '详情';
    },
    normalizedLevel() {
      const numericLevel = Number.parseInt(this.level, 10);
      if (!Number.isFinite(numericLevel)) {
        return 1;
      }
      return Math.min(DORTMUND_DRAWER_LAYOUT.maxLevel, Math.max(1, numericLevel));
    },
    // 仅对像素宽度做逐级扩展；百分比等响应式宽度继续沿用调用方配置。
    drawerSize() {
      const sizeText = String(this.size || '').trim();
      const pixelMatch = sizeText.match(/^(\d+(?:\.\d+)?)px$/i);
      if (!pixelMatch) {
        return sizeText;
      }
      const extraWidth = (this.normalizedLevel - 1) * DORTMUND_DRAWER_LAYOUT.levelWidthStep;
      return `${Number(pixelMatch[1]) + extraWidth}px`;
    },
    drawerClass() {
      const levelClass = `dortmund-detail-level-${this.normalizedLevel}`;
      const themeClass = this.theme === 'dark' ? ' is-dark-theme' : '';
      return `dortmund-detail-drawer dortmund-theme-drawer ${levelClass}${this.shifted ? ' is-shifted' : ''}${themeClass}`;
    },
  },
  methods: {
    closeDrawer() {
      this.drawerVisible = false;
    },
    handleOpened() {
      if (this.$refs.content) {
        this.$refs.content.scrollTop = 0;
      }
      this.$emit('opened');
    },
    handleClosed() {
      this.$emit('closed');
    },
  },
};
</script>

<style lang='scss' scoped>
.dortmund-detail-shell {
  position: relative;
  --detail-accent: #2ecc71;
  --detail-accent-soft: #e9f9f0;
  --detail-border: #e5ece8;

  display: flex;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: #fff;
}

.dortmund-detail-accent {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 3;
  height: 2px;
  background: linear-gradient(90deg, var(--detail-accent) 0%, transparent 100%);
}

.dortmund-detail-shell[data-tone='green'] {
  --detail-accent: #2ecc71;
  --detail-accent-soft: #e9f9f0;
}

.dortmund-detail-shell[data-tone='blue'] {
  --detail-accent: #2f9e78;
  --detail-accent-soft: #eaf8f1;
}

.dortmund-detail-shell[data-tone='amber'] {
  --detail-accent: #6f9f58;
  --detail-accent-soft: #f1f8ec;
}

.dortmund-detail-shell[data-tone='violet'] {
  --detail-accent: #2ecc71;
  --detail-accent-soft: #e9f9f0;
}

.dortmund-detail-shell[data-tone='cyan'] {
  --detail-accent: #2f9e78;
  --detail-accent-soft: #eaf8f1;
}

.dortmund-detail-hero {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 24px 12px;
  background: #fff;
  border-bottom: 1px solid var(--detail-border);
}

.dortmund-detail-mark {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  color: var(--detail-accent);
  font-size: 16px;
  background: var(--detail-accent-soft);
  border: 1px solid #dcefe4;
  border-radius: 9px;
  place-items: center;

  &.is-solid {
    flex-basis: 38px;
    width: 38px;
    height: 38px;
    color: #fff;
    font-size: 20px;
    background: linear-gradient(135deg, #43d785 0%, #27ae60 100%);
    border-color: transparent;
    border-radius: 12px;
    box-shadow: 0 4px 12px rgba(46, 204, 113, .3);
  }
}

.dortmund-detail-title {
  min-width: 0;
  flex: 1;

  &.is-compact h2 {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
  }

  .dortmund-detail-eyebrow {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 3px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .1em;
    color: var(--detail-accent);
    text-transform: uppercase;
  }

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 750;
    line-height: 1.3;
    color: #1f2d28;
    overflow-wrap: anywhere;
  }

  p {
    margin: 3px 0 0;
    font-size: 12px;
    line-height: 1.45;
    color: #6f7e77;
    overflow-wrap: anywhere;
  }
}

.dortmund-detail-close {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  padding: 0;
  margin: 0;
  color: #718078;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 10px;
  transition: color .22s ease, background-color .22s ease,
    box-shadow .22s ease, transform .28s cubic-bezier(.22, .8, .32, 1.2);
  place-items: center;

  ::v-deep i {
    font-size: 20px;
  }

  &:hover,
  &:focus-visible {
    color: #2ecc71;
    background: rgba(46, 204, 113, .1);
    box-shadow: 0 4px 12px rgba(46, 204, 113, .16);
    transform: rotate(90deg) scale(1.04);
  }

  &:active {
    transform: rotate(90deg) scale(.92);
  }
}

.dortmund-detail-actions {
  display: flex;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  margin-left: 8px;
}

/* 调用页显式启用深色时，仅覆盖当前抽屉实例，不改变其他页面的抽屉主题。 */
.dortmund-detail-drawer.is-dark-theme {
  background: #0d1814;
}

.dortmund-detail-shell.is-dark-theme {
  --detail-border: rgba(126, 177, 150, 0.2);

  color: #e6f5ec;
  background: #0d1814;

  .dortmund-detail-hero {
    background: linear-gradient(135deg, #101f19 0%, #0d1915 100%);
    border-bottom-color: var(--detail-border);
  }

  .dortmund-detail-mark:not(.is-solid) {
    border-color: rgba(125, 190, 153, 0.2);
  }

  .dortmund-detail-title h2 {
    color: #e9f7ef;
  }

  .dortmund-detail-title p {
    color: #93aa9e;
  }

  .dortmund-detail-close {
    color: #98afa2;

    &:hover,
    &:focus-visible {
      color: #72e6a4;
      background: rgba(75, 221, 139, 0.12);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    }
  }

  .dortmund-detail-content {
    background: #0d1814;
    scrollbar-color: #3d5448 transparent;

    &::-webkit-scrollbar-thumb {
      background: #3d5448;
    }
  }

  .dortmund-detail-footer {
    background: #101f19;
    border-top-color: var(--detail-border);
  }
}

@media (max-width: 767px) {
  .dortmund-detail-actions {
    width: 100%;
    justify-content: flex-start;
    margin: 8px 0 0;
  }
}

.dortmund-detail-content {
  flex: 1;
  min-height: 0;
  padding: 4px 24px 22px;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-color: #cbd8d1 transparent;
  scrollbar-width: thin;

  &::-webkit-scrollbar {
    width: 7px;
  }

  &::-webkit-scrollbar-thumb {
    background: #cbd8d1;
    border: 2px solid transparent;
    border-radius: 999px;
    background-clip: padding-box;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }
}

.dortmund-detail-content-inner {
  width: 100%;
  max-width: 100%;
}

.dortmund-detail-footer {
  flex: 0 0 auto;
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  padding: 8px 24px 10px;
  background: #fff;
  border-top: 1px solid var(--detail-border);

  ::v-deep .el-button {
    min-height: 30px;
    padding: 7px 13px;
    font-size: 12px;
  }
}

@media (max-width: 720px) {
  .dortmund-detail-hero {
    padding: 14px 18px 12px;
  }

  .dortmund-detail-content {
    padding: 4px 18px 20px;
  }

  .dortmund-detail-footer {
    padding: 8px 18px 10px;
  }
}

@media (max-width: 520px) {
  .dortmund-detail-hero {
    gap: 10px;
    padding: 12px 16px 10px;
  }

  .dortmund-detail-title h2 {
    font-size: 17px;
  }

  .dortmund-detail-content {
    padding: 2px 16px 18px;
  }

  .dortmund-detail-footer {
    padding: 8px 16px 10px;
  }
}
</style>
