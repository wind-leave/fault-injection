<script setup>// 模块定位：src/components/layout/RightInspector.vue。
// 依赖入口：../../fragments/right-panel.html?raw。
// 视图边界：包含组件模板；未声明 scoped 的样式参与全局层叠。

import markup from '../../fragments/right-panel.html?raw';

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

/**
 * 打开测试点编制（openTestPointAuthoring）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!entry；满足时进入对应处理路径。
 * 外部交互：window.dispatchEvent。
 */
function openTestPointAuthoring(event) {
  /**
   * Open test point authoring.
   * Return case: undefined.
   * Early exit when !entry: undefined.
   * Delegates to event.target.closest, event.preventDefault, window.dispatchEvent.
   */
  const entry = event.target?.closest?.('[data-open-edge-testpoint-page]');
  if (!entry) return;
  event.preventDefault();
  const edgeId = entry.dataset.edgeTestpointPageEdgeId || window.__GZ_STATE__?.selEdge || '';
  window.dispatchEvent(new CustomEvent('gz:open-testpoint-authoring', {
    detail: { edgeId, pointId: '' }
  }));
}
</script>

<template>
  <div class="right-inspector-shell" :class="{ 'is-collapsed': collapsed }" data-testid="right-inspector">
    <div class="right-inspector-content" v-html="markup" @click="openTestPointAuthoring"></div>
    <div class="right-panel-control">
      <button
        type="button"
        class="right-panel-toggle"
        data-testid="right-inspector-toggle"
        :aria-expanded="!collapsed"
        :aria-label="collapsed ? '展开属性面板' : '收起属性面板'"
        :title="collapsed ? '展开属性面板' : '收起属性面板'"
        @click="emit('toggle-collapse')"
      >
        <span class="right-panel-toggle__icon" aria-hidden="true">{{ collapsed ? '‹' : '›' }}</span>
      </button>
    </div>
  </div>
</template>
