<script setup>// 模块定位：src/App.vue。
// 依赖入口：vue、./components/layout/WorkbenchHeader.vue、./components/layout/LeftPalette.vue、./components/layout/CanvasWorkbench.vue、./components/layout/RightInspector.vue、./components/layout/WorkbenchStatusBar.vue、./components/dialogs/FaultLibraryDialog.vue、./components/dialogs/TemplateDialog.vue、./components/dialogs/ElectricalFaultDialog.vue、./components/dialogs/ProtocolFaultDialog.vue、./components/dialogs/ConfigDialog.vue、./components/dialogs/ScopeDialog.vue、./components/dialogs/PythonBindingDialog.vue、./components/dialogs/ComponentAuthoringDialog.vue、./components/dialogs/FaultAuthoringDialog.vue、./components/dialogs/ToastHost.vue、./components/KnowledgeGraphPage.vue、./components/TestPointAuthoringPage.vue、./components/FaultLocalizationPage.vue、./components/RuntimeConfigNotice.vue、./composables/useWorkbenchState.js、./services/legacyRuntimeBootstrap.js、./services/discoveredComponentCatalogService.js、./services/statusBarRuntime.js、./services/simulationRuntime.js。
// 视图边界：包含组件模板；未声明 scoped 的样式参与全局层叠。

import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import WorkbenchHeader from './components/layout/WorkbenchHeader.vue';
import LeftPalette from './components/layout/LeftPalette.vue';
import CanvasWorkbench from './components/layout/CanvasWorkbench.vue';
import RightInspector from './components/layout/RightInspector.vue';
import WorkbenchStatusBar from './components/layout/WorkbenchStatusBar.vue';
import FaultLibraryDialog from './components/dialogs/FaultLibraryDialog.vue';
import TemplateDialog from './components/dialogs/TemplateDialog.vue';
import ElectricalFaultDialog from './components/dialogs/ElectricalFaultDialog.vue';
import ProtocolFaultDialog from './components/dialogs/ProtocolFaultDialog.vue';
import ConfigDialog from './components/dialogs/ConfigDialog.vue';
import ScopeDialog from './components/dialogs/ScopeDialog.vue';
import PythonBindingDialog from './components/dialogs/PythonBindingDialog.vue';
import ComponentAuthoringDialog from './components/dialogs/ComponentAuthoringDialog.vue';
import FaultAuthoringDialog from './components/dialogs/FaultAuthoringDialog.vue';
import ToastHost from './components/dialogs/ToastHost.vue';
import KnowledgeGraphPage from './components/KnowledgeGraphPage.vue';
import TestPointAuthoringPage from './components/TestPointAuthoringPage.vue';
import FaultLocalizationPage from './components/FaultLocalizationPage.vue';
import RuntimeConfigNotice from './components/RuntimeConfigNotice.vue';
import { useWorkbenchState } from './composables/useWorkbenchState.js';
import { mountLegacyRuntime } from './services/legacyRuntimeBootstrap.js';
import { loadDiscoveredComponents } from './services/discoveredComponentCatalogService.js';
import { bindStatusBarInteractions, unbindStatusBarInteractions } from './services/statusBarRuntime.js';
import './services/simulationRuntime.js';

defineProps({
  runtimeConfigError: { type: String, default: '' },
  paletteMenuConfig: { type: Object, default: () => ({}) }
});

/**
 * 工作台（workbench）。
 * 初始化来源：useWorkbenchState；调用结果作为该变量的初始值。
 */
const workbench = useWorkbenchState();
/**
 * 根El（rootEl）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const rootEl = ref(null);
/**
 * 判断左侧面板Collapsed（isLeftPanelCollapsed）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isLeftPanelCollapsed = ref(false);
/**
 * 判断右侧面板Collapsed（isRightPanelCollapsed）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isRightPanelCollapsed = ref(false);
/**
 * 判断画布TopChromeCollapsed（isCanvasTopChromeCollapsed）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isCanvasTopChromeCollapsed = ref(false);
/**
 * 判断状态BarCollapsed（isStatusBarCollapsed）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isStatusBarCollapsed = ref(false);
/**
 * 判断画布FloatingControls打开（isCanvasFloatingControlsOpen）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isCanvasFloatingControlsOpen = ref(false);

/**
 * 布局存储键（LAYOUT_STORAGE_KEY）。
 * 初始值：'gz.layoutSizes.v3'。
 */
const LAYOUT_STORAGE_KEY = 'gz.layoutSizes.v3';
/**
 * 默认布局尺寸集合（DEFAULT_LAYOUT_SIZES）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const DEFAULT_LAYOUT_SIZES = Object.freeze({
  left: 192,
  right: 320,
  // 状态（status）：映射值为 100。
  status: 100
});
/**
 * 布局限制集合（LAYOUT_LIMITS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const LAYOUT_LIMITS = Object.freeze({
  left: { min: 168, max: 360 },
  right: { min: 260, max: 460 },
  // 状态（status）：使用嵌套对象保存该项配置。
  status: { min: 100, max: 180 },
  // 画布最小值（canvasMin）：映射值为 560。
  canvasMin: 560,
  splitterTotal: 12
});

/**
 * 激活状态布局调整尺寸（activeLayoutResize）。
 * 初始值：null。
 */
let activeLayoutResize = null;

/**
 * 限制（clamp）。
 * @param value 值。
 * @param min 最小值。
 * @param max 最大值。
 * 返回路径：Math.min(Math.max(value, min), max)。
 */
function clamp(value, min, max) {
  /**
   * Restrict a numeric value to the inclusive lower and upper bounds.
   * Return case: the result of Math.min.
   */
  return Math.min(Math.max(value, min), max);
}

/**
 * 读取已存储布局尺寸集合（readStoredLayoutSizes）。
 * 返回字段：left（left）、right（right）、status（状态）。
 */
function readStoredLayoutSizes() {
  /**
   * Read stored layout sizes.
   * Return case: an object with left, right, status.
   * Return case: an object with ; spread fields preserve the supplied base record.
   * Delegates to window.localStorage.getItem.
   */
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LAYOUT_STORAGE_KEY) || '{}');
    return {
      left: Number.isFinite(parsed.left) ? parsed.left : DEFAULT_LAYOUT_SIZES.left,
      right: Number.isFinite(parsed.right) ? parsed.right : DEFAULT_LAYOUT_SIZES.right,
      status: Number.isFinite(parsed.status) ? parsed.status : DEFAULT_LAYOUT_SIZES.status
    };
  } catch {
    return { ...DEFAULT_LAYOUT_SIZES };
  }
}

/**
 * 获取当前布局尺寸集合（getCurrentLayoutSizes）。
 * 返回字段：left（left）、right（right）、status（状态）。
 * 返回路径：readStoredLayoutSizes()。
 * 分支条件：!root；满足时进入对应处理路径。
 */
function getCurrentLayoutSizes() {
  /**
   * Resolve current layout sizes.
   * Return case: the result of readStoredLayoutSizes.
   * Return case: an object with left, right, status.
   * Early exit when !root: the result of readStoredLayoutSizes.
   * Delegates to readStoredLayoutSizes, readVar.
   */
  const root = rootEl.value;
  if (!root) {
    return readStoredLayoutSizes();
  }
  /**
   * 读取Var（readVar）。
   * @param name 名称。
   * @param fallback 回退值。
   * 返回路径：Number.isFinite(value) ? value : fallback。
   */
  const readVar = (name, fallback) => {
    /**
     * Read var.
     * @param name Name used for lookup or presentation.
     * @param fallback Value used when the preferred input is unavailable.
     * @returns the value value or the fallback value.
     * Delegates to root.style.getPropertyValue.
     */
    const raw = root.style.getPropertyValue(name).trim();
    const value = Number.parseFloat(raw);
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    left: readVar('--workbench-left-w', DEFAULT_LAYOUT_SIZES.left),
    right: readVar('--workbench-right-w', DEFAULT_LAYOUT_SIZES.right),
    status: readVar('--workbench-status-h', DEFAULT_LAYOUT_SIZES.status)
  };
}

/**
 * 限制布局尺寸集合（limitLayoutSizes）。
 * @param sizes 尺寸集合。
 * @param mainRect mainRect；省略时使用 document.querySelector('.workbench-main')?.getBoundingClientRect()。
 * 返回字段：left（left）、right（right）、status（状态）。
 */
function limitLayoutSizes(sizes, mainRect = document.querySelector('.workbench-main')?.getBoundingClientRect()) {
  /**
   * Coordinate limit layout sizes.
   * Return case: an object with left, right, status.
   * Delegates to clamp.
   */
  const maxPanelSpace = mainRect?.width
    ? Math.max(0, mainRect.width - LAYOUT_LIMITS.canvasMin - LAYOUT_LIMITS.splitterTotal)
    : Number.POSITIVE_INFINITY;
  const rightMax = Math.min(LAYOUT_LIMITS.right.max, Math.max(LAYOUT_LIMITS.right.min, maxPanelSpace - LAYOUT_LIMITS.left.min));
  const right = clamp(sizes.right, LAYOUT_LIMITS.right.min, rightMax);
  const leftMax = Math.min(LAYOUT_LIMITS.left.max, Math.max(LAYOUT_LIMITS.left.min, maxPanelSpace - right));

  return {
    left: clamp(sizes.left, LAYOUT_LIMITS.left.min, leftMax),
    right,
    status: clamp(sizes.status, LAYOUT_LIMITS.status.min, LAYOUT_LIMITS.status.max)
  };
}

/**
 * 应用布局尺寸集合（applyLayoutSizes）。
 * @param sizes 尺寸集合。
 * @param options 选项；省略时使用 {}。
 * 返回路径：nextSizes。
 * 分支条件：root；满足时进入对应处理路径。
 * 分支条件：options.persist !== false；满足时进入对应处理路径。
 * 外部交互：window.localStorage.setItem。
 */
function applyLayoutSizes(sizes, options = {}) {
  /**
   * Apply layout sizes.
   * Return case: the next sizes value.
   * Delegates to limitLayoutSizes, root.style.setProperty, window.localStorage.setItem.
   */
  const nextSizes = limitLayoutSizes(sizes, options.mainRect);
  const root = rootEl.value;
  if (root) {
    root.style.setProperty('--workbench-left-w', `${nextSizes.left}px`);
    root.style.setProperty('--workbench-right-w', `${nextSizes.right}px`);
    root.style.setProperty('--workbench-status-h', `${nextSizes.status}px`);
  }
  if (options.persist !== false) {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(nextSizes));
  }
  return nextSizes;
}

/**
 * 处理布局调整尺寸Move（handleLayoutResizeMove）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!activeLayoutResize；满足时进入对应处理路径。
 * 分支条件：target === 'left'；满足时进入对应处理路径。
 * 后续分支条件：target === 'right'；按函数中的先后顺序参与处理。
 * 后续分支条件：target === 'bottom'；按函数中的先后顺序参与处理。
 * 成员写入：nextSizes.left、nextSizes.right、nextSizes.status；调用时需考虑这些状态变更。
 */
function handleLayoutResizeMove(event) {
  /**
   * Handle layout resize move.
   * Return case: undefined.
   * Early exit when !activeLayoutResize: undefined.
   * Updates member state: nextSizes.left, nextSizes.right, nextSizes.status.
   * Delegates to applyLayoutSizes.
   */
  if (!activeLayoutResize) {
    return;
  }
  const { target, startY, startSizes, mainRect } = activeLayoutResize;
  const nextSizes = { ...startSizes };
  if (target === 'left') {
    nextSizes.left = event.clientX - mainRect.left;
  } else if (target === 'right') {
    nextSizes.right = mainRect.right - event.clientX;
  } else if (target === 'bottom') {
    nextSizes.status = startSizes.status + (startY - event.clientY);
  }
  applyLayoutSizes(nextSizes, { mainRect });
}

/**
 * 停止布局调整尺寸（stopLayoutResize）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!activeLayoutResize；满足时进入对应处理路径。
 */
function stopLayoutResize() {
  /**
   * Stop layout resize.
   * Return case: undefined.
   * Early exit when !activeLayoutResize: undefined.
   * Delegates to document.body.classList.remove, window.removeEventListener.
   */
  if (!activeLayoutResize) {
    return;
  }
  activeLayoutResize = null;
  document.body.classList.remove('is-layout-resizing');
  window.removeEventListener('pointermove', handleLayoutResizeMove);
  window.removeEventListener('pointerup', stopLayoutResize);
}

/**
 * 启动布局调整尺寸（startLayoutResize）。
 * @param target 目标。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：event.button !== 0；满足时进入对应处理路径。
 * 分支条件：!mainRect；满足时进入对应处理路径。
 * 外部交互：window.addEventListener。
 */
function startLayoutResize(target, event) {
  /**
   * Start layout resize.
   * Return case: undefined.
   * Early exit when event.button !== 0: undefined.
   * Early exit when !mainRect: undefined.
   * Updates member state: document.body.classList.
   * Delegates to document.querySelector, event.preventDefault, getCurrentLayoutSizes.
   * Delegates to document.body.classList.add, event.currentTarget.setPointerCapture, window.addEventListener.
   */
  if (event.button !== 0) {
    return;
  }
  const mainRect = document.querySelector('.workbench-main')?.getBoundingClientRect();
  if (!mainRect) {
    return;
  }
  event.preventDefault();
  activeLayoutResize = {
    target,
    startY: event.clientY,
    startSizes: getCurrentLayoutSizes(),
    mainRect
  };
  document.body.classList.add('is-layout-resizing');
  event.currentTarget?.setPointerCapture?.(event.pointerId);
  window.addEventListener('pointermove', handleLayoutResizeMove);
  window.addEventListener('pointerup', stopLayoutResize);
}

/**
 * 重置布局尺寸（resetLayoutSize）。
 * @param target 目标。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：target === 'all'；满足时进入对应处理路径。
 */
function resetLayoutSize(target) {
  /**
   * Reset layout size.
   * Return case: undefined.
   * Delegates to getCurrentLayoutSizes, applyLayoutSizes.
   */
  const sizes = getCurrentLayoutSizes();
  if (target === 'all') {
    applyLayoutSizes({ ...DEFAULT_LAYOUT_SIZES });
    return;
  }
  applyLayoutSizes({
    ...sizes,
    [target]: DEFAULT_LAYOUT_SIZES[target]
  });
}

/**
 * 切换左侧面板（toggleLeftPanel）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isLeftPanelCollapsed.value；调用时需考虑这些状态变更。
 */
function toggleLeftPanel() {
  /**
   * Toggle left panel.
   * Updates member state: isLeftPanelCollapsed.value.
   */
  isLeftPanelCollapsed.value = !isLeftPanelCollapsed.value;
}

/**
 * 切换右侧面板（toggleRightPanel）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isRightPanelCollapsed.value；调用时需考虑这些状态变更。
 */
function toggleRightPanel() {
  /**
   * Toggle right panel.
   * Updates member state: isRightPanelCollapsed.value.
   */
  isRightPanelCollapsed.value = !isRightPanelCollapsed.value;
}

/**
 * 切换画布TopChrome（toggleCanvasTopChrome）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isCanvasTopChromeCollapsed.value；调用时需考虑这些状态变更。
 */
function toggleCanvasTopChrome() {
  /**
   * Toggle canvas top chrome.
   * Updates member state: isCanvasTopChromeCollapsed.value.
   */
  isCanvasTopChromeCollapsed.value = !isCanvasTopChromeCollapsed.value;
}

/**
 * 切换状态Bar（toggleStatusBar）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isStatusBarCollapsed.value；调用时需考虑这些状态变更。
 */
function toggleStatusBar() {
  /**
   * Toggle status bar.
   * Updates member state: isStatusBarCollapsed.value.
   */
  isStatusBarCollapsed.value = !isStatusBarCollapsed.value;
}

/**
 * 切换画布FloatingControls（toggleCanvasFloatingControls）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isCanvasFloatingControlsOpen.value；调用时需考虑这些状态变更。
 */
function toggleCanvasFloatingControls() {
  /**
   * Toggle canvas floating controls.
   * Updates member state: isCanvasFloatingControlsOpen.value.
   */
  isCanvasFloatingControlsOpen.value = !isCanvasFloatingControlsOpen.value;
}

onMounted(async () => {
  /**
   * Callback for onMounted.
   * Delegates to applyLayoutSizes, readStoredLayoutSizes, window.addEventListener.
   */
  applyLayoutSizes(readStoredLayoutSizes(), { persist: false });
  window.addEventListener('gz:toggle-canvas-top-chrome', toggleCanvasTopChrome);
  window.addEventListener('gz:toggle-canvas-floating-controls', toggleCanvasFloatingControls);
  await nextTick();
  mountLegacyRuntime();
  void loadDiscoveredComponents();
  bindStatusBarInteractions();
  workbench.markReady();
});

onBeforeUnmount(() => {
  /**
   * Callback for onBeforeUnmount.
   * Delegates to stopLayoutResize, window.removeEventListener, unbindStatusBarInteractions.
   */
  stopLayoutResize();
  window.removeEventListener('gz:toggle-canvas-top-chrome', toggleCanvasTopChrome);
  window.removeEventListener('gz:toggle-canvas-floating-controls', toggleCanvasFloatingControls);
  unbindStatusBarInteractions();
});
</script>

<template>
  <div
    ref="rootEl"
    class="gz-app"
    :class="{
      'is-left-panel-collapsed': isLeftPanelCollapsed,
      'is-right-panel-collapsed': isRightPanelCollapsed,
      'is-canvas-top-chrome-collapsed': isCanvasTopChromeCollapsed,
      'is-status-bar-collapsed': isStatusBarCollapsed,
      'is-canvas-floating-controls-open': isCanvasFloatingControlsOpen
    }"
    data-testid="workbench-root"
    :data-runtime-ready="workbench.runtimeReady ? 'true' : 'false'"
  >
    <WorkbenchHeader />
    <RuntimeConfigNotice :message="runtimeConfigError" />
    <main class="workbench-main">
      <LeftPalette
        :collapsed="isLeftPanelCollapsed"
        :menu-config="paletteMenuConfig"
        @toggle-collapse="toggleLeftPanel"
      />
      <button
        type="button"
        class="layout-resizer layout-resizer--vertical layout-resizer--left"
        data-layout-resizer="left"
        aria-label="拖动调整左侧组件库宽度"
        title="拖动调整左侧组件库宽度，双击恢复默认"
        @pointerdown="startLayoutResize('left', $event)"
        @dblclick="resetLayoutSize('left')"
      ></button>
      <CanvasWorkbench />
      <button
        type="button"
        class="layout-resizer layout-resizer--vertical layout-resizer--right"
        data-layout-resizer="right"
        aria-label="拖动调整右侧属性面板宽度"
        title="拖动调整右侧属性面板宽度，双击恢复默认"
        @pointerdown="startLayoutResize('right', $event)"
        @dblclick="resetLayoutSize('right')"
      ></button>
      <RightInspector :collapsed="isRightPanelCollapsed" @toggle-collapse="toggleRightPanel" />
      <button
        type="button"
        class="layout-resizer layout-resizer--horizontal layout-resizer--bottom"
        data-layout-resizer="bottom"
        aria-label="拖动调整底部状态栏高度"
        title="拖动调整底部状态栏高度，双击恢复默认"
        @pointerdown="startLayoutResize('bottom', $event)"
        @dblclick="resetLayoutSize('status')"
      ></button>
      <WorkbenchStatusBar :collapsed="isStatusBarCollapsed" @toggle-collapse="toggleStatusBar" />
    </main>
    <FaultLibraryDialog />
    <TemplateDialog />
    <ElectricalFaultDialog />
    <ProtocolFaultDialog />
    <ConfigDialog />
    <ScopeDialog />
    <PythonBindingDialog />
    <ComponentAuthoringDialog />
    <FaultAuthoringDialog />
    <ToastHost />
    <KnowledgeGraphPage />
    <TestPointAuthoringPage />
    <FaultLocalizationPage />
  </div>
</template>
