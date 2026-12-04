<script setup>// 模块定位：src/components/layout/CanvasWorkbench.vue。
// 依赖入口：vue、../../fragments/canvas.html?raw。
// 视图边界：包含组件模板；未声明 scoped 的样式参与全局层叠。

import { onBeforeUnmount, onMounted, ref } from 'vue';
import markup from '../../fragments/canvas.html?raw';

/**
 * shell（shell）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const shell = ref(null);
let layoutObserver;

onMounted(() => {
  /**
   * Callback for onMounted.
   * @returns undefined.
   * Early exit when !canvas || !chrome || typeof ResizeObserver === 'undefined': undefined.
   * Delegates to shell.value.querySelector, canvas.querySelector, layoutObserver.observe.
   */
  const canvas = shell.value?.querySelector('.canvas-wrap');
  const chrome = canvas?.querySelector('.canvas-chrome');
  if (!canvas || !chrome || typeof ResizeObserver === 'undefined') return;

  /**
   * 更新布局（updateLayout）。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   */
  const updateLayout = () => {
    /**
     * Update layout.
     * Delegates to canvas.classList.toggle, canvas.getBoundingClientRect, canvas.style.setProperty.
     * Delegates to chrome.getBoundingClientRect.
     */
    canvas.classList.toggle('is-compact-toolbar', canvas.getBoundingClientRect().width < 1000);
    canvas.style.setProperty('--canvas-toolbar-height', `${Math.ceil(chrome.getBoundingClientRect().height)}px`);
  };
  layoutObserver = new ResizeObserver(updateLayout);
  layoutObserver.observe(canvas);
  layoutObserver.observe(chrome);
  updateLayout();
});

onBeforeUnmount(() => layoutObserver?.disconnect());
</script>

<template>
  <div ref="shell" class="gz-shell-fragment" data-testid="canvas-workbench" v-html="markup"></div>
</template>
