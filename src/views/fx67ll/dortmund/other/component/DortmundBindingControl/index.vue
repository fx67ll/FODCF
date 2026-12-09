<template>
  <div class="dortmund-binding-control">
    <el-tooltip :disabled="!displayText" :content="displayText" placement="top" popper-class="dortmund-theme-popper">
      <el-input :value="displayText" class="dortmund-clickable-input" readonly :disabled="disabled"
        :clearable="clearable" :placeholder="placeholder" :prefix-icon="inputIcon" @click.native="handleInputClick"
        @clear="handleClear" />
    </el-tooltip>
    <el-button type="success" plain :icon="selectIcon" :disabled="disabled" @click="handleSelect">{{ selectLabel
    }}</el-button>
    <el-button v-if="showCreate" type="text" class="dortmund-theme-text binding-control-create"
      icon="el-icon-circle-plus-outline" :disabled="createDisabled" @click="$emit('create')">{{ createLabel
      }}</el-button>
  </div>
</template>

<script>
export default {
  name: "DortmundBindingControl",
  props: {
    displayText: { type: String, default: "" },
    placeholder: { type: String, default: "请选择关联比赛" },
    selectLabel: { type: String, default: "选择比赛" },
    showCreate: { type: Boolean, default: false },
    createLabel: { type: String, default: "当场新建比赛" },
    disabled: { type: Boolean, default: false },
    // 选填侧弹窗字段开启一键清除；必填字段由宿主保持关闭，避免绕过校验。
    clearable: { type: Boolean, default: false },
    createDisabled: { type: Boolean, default: false },
    entityType: {
      type: String,
      default: "match",
      validator: (value) => ["match", "team"].includes(value),
    },
  },
  computed: {
    inputIcon() {
      return this.entityType === "team" ? "el-icon-user" : "el-icon-football";
    },
    selectIcon() {
      return this.entityType === "team" ? "el-icon-user" : "el-icon-s-operation";
    },
  },
  methods: {
    // 清除图标自身也会触发输入框点击，先拦截冒泡，避免清空后立即重新打开选择器。
    handleClear() {
      this.$emit("clear");
    },
    handleInputClick(event) {
      if (event && event.target && event.target.closest && event.target.closest(".el-input__clear")) {
        return;
      }
      this.handleSelect();
    },
    handleSelect() {
      if (!this.disabled) {
        this.$emit("select");
      }
    },
  },
};
</script>

<style lang="scss" scoped>
.dortmund-binding-control {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;

  .el-input {
    flex: 1;
    min-width: 0;
  }

  .el-button {
    flex-shrink: 0;
    margin-left: 0;
  }
}

.binding-control-create {
  padding-right: 4px;
  padding-left: 4px;
}

@media (max-width: 767px) {
  .dortmund-binding-control {
    align-items: stretch;
    flex-wrap: wrap;

    .el-input {
      flex-basis: 100%;
    }

    .el-button {
      align-self: flex-start;
    }
  }
}
</style>
