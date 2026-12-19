<script setup>// 模块定位：src/components/layout/WorkbenchStatusBar.vue。
// 依赖入口：../../fragments/statusbar.html?raw。
// 视图边界：包含组件模板；未声明 scoped 的样式参与全局层叠。

import markup from '../../fragments/statusbar.html?raw';

defineProps({
  collapsed: {
    type: Boolean,
    default: false
  }
});

/**
 * 发出（emit）。
 * 初始化来源：defineEmits；调用结果作为该变量的初始值。
 */
const emit = defineEmits(['toggle-collapse']);
</script>

<template>
  <div class="status-bar-shell" :class="{ 'is-collapsed': collapsed }" data-testid="status-bar">
    <div class="status-bar-content" v-html="markup"></div>
    <div class="status-bar-control">
      <button
        type="button"
        class="status-bar-toggle"
        data-testid="status-bar-toggle"
        :aria-expanded="!collapsed"
        :aria-label="collapsed ? '展开日志面板' : '收起日志面板'"
        :title="collapsed ? '展开日志面板' : '收起日志面板'"
        @click="emit('toggle-collapse')"
      >
        <span class="status-bar-toggle__icon" aria-hidden="true">{{ collapsed ? '⌃' : '⌄' }}</span>
      </button>
    </div>
  </div>
</template>
