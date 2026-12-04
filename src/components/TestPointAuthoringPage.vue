<script setup>// 模块定位：src/components/TestPointAuthoringPage.vue。
// 依赖入口：vue。
// 视图边界：包含组件模板；scoped 样式仅匹配本组件标记的元素。

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * 判断打开（isOpen）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isOpen = ref(false);
/**
 * 上下文（context）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const context = ref(null);
/**
 * 点集合（points）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const points = ref([]);
/**
 * 所选点标识（selectedPointId）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const selectedPointId = ref('');
/**
 * 激活状态Scenario键集合（activeScenarioKeys）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const activeScenarioKeys = ref([]);
/**
 * notice（notice）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const notice = ref('');

/**
 * 所选点（selectedPoint）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const selectedPoint = computed(() => points.value.find((point) => point.pointId === selectedPointId.value || point.id === selectedPointId.value) || null);
/**
 * conditions（conditions）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const conditions = computed(() => context.value?.conditions || []);
/**
 * 故障Groups（faultGroups）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const faultGroups = computed(() => context.value?.faultGroups || []);
/**
 * 故障标识集合（faultIds）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const faultIds = computed(() => faultGroups.value.flatMap((group) => group.faults.map((fault) => fault.id)));
/**
 * scenarios（scenarios）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const scenarios = computed(() => {
  const api = window.__GZ_DIAGNOSTIC_CONDITIONS__;
  return api?.getScenarios?.(selectedPoint.value?.conditionKeys || []) || [];
});
/**
 * 激活状态Scenarios（activeScenarios）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const activeScenarios = computed(() => {
  const selected = new Set(activeScenarioKeys.value);
  return scenarios.value.filter((scenario) => selected.has(scenarioKey(scenario)));
});
/**
 * 检查激活状态Scenarios（hasActiveScenarios）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const hasActiveScenarios = computed(() => activeScenarios.value.length > 0);
/**
 * scenario选择状态标签（scenarioSelectionLabel）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const scenarioSelectionLabel = computed(() => {
  /**
   * Callback for computed.
   * @returns "基础检测能力（默认）".
   * @returns the result of scenarioLabel.
   * Early exit when !hasActiveScenarios.value: "基础检测能力（默认）".
   * Delegates to scenarioLabel.
   */
  if (!hasActiveScenarios.value) return '基础检测能力（默认）';
  if (activeScenarios.value.length === 1) return scenarioLabel(activeScenarios.value[0]);
  return `已选择 ${activeScenarios.value.length} 个工况`;
});
/**
 * 点选项（pointOptions）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const pointOptions = computed(() => points.value.map((point, index) => ({
  id: point.pointId || point.id,
  label: `${point.shortName || `M${index + 1}`} · ${point.name || '未命名测点'}`
})));

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value));
}

/**
 * 规范化点草稿（normalizePointDraft）。
 * @param point 点；省略时使用 {}。
 * @param index 索引；省略时使用 0。
 * 返回字段：pointId（点标识）、id（标识）、shortName（short名称）、name（名称）、pointType（点类型）、detects（detects）、conditionKeys（condition键集合）、detectabilityRules（detectabilityRules）。
 */
function normalizePointDraft(point = {}, index = 0) {
  /**
   * Normalize point draft.
   * Return case: an object with pointId, id, shortName, name, pointType, detects, conditionKeys, detectabilityRules; spread fields preserve the supplied base record.
   * Delegates to clone.
   */
  const pointId = point.pointId || point.id || `draft-test-point-${index + 1}`;
  return {
    ...point,
    pointId,
    id: point.id || pointId,
    shortName: point.shortName || `M${index + 1}`,
    name: point.name || point.nameZh || point.labelZh || '',
    pointType: point.pointType === 'physical' ? 'physical' : 'virtual',
    detects: Array.isArray(point.detects) ? [...point.detects] : [],
    conditionKeys: Array.isArray(point.conditionKeys) ? [...point.conditionKeys] : [],
    detectabilityRules: Array.isArray(point.detectabilityRules) ? clone(point.detectabilityRules) : []
  };
}

/**
 * 获取回退值上下文（getFallbackContext）。
 * @param edgeId 连线标识。
 * 返回字段：edge（连线）、points（点集合）、faultGroups（故障Groups）、conditions（conditions）。
 */
function getFallbackContext(edgeId) {
  /**
   * Resolve fallback context.
   * Return case: an object with edge, points, faultGroups, conditions.
   * Delegates to edges.find, pointSources.filter, nodeName.
   * Delegates to window.__GZ_DIAGNOSTIC_CONDITIONS__.getConditions.
   */
  const state = window.__GZ_STATE__ || {};
  const edges = [
    ...(Array.isArray(state.modelEdges) ? state.modelEdges : []),
    ...(Array.isArray(state.edges) ? state.edges : []),
    ...Object.values(state.canvases || {}).flatMap((canvas) => Array.isArray(canvas?.edges) ? canvas.edges : [])
  ];
  const edge = edges.find((item) => item?.id === edgeId) || null;
  const nodes = [
    ...(Array.isArray(state.modelNodes) ? state.modelNodes : []),
    ...(Array.isArray(state.nodes) ? state.nodes : []),
    ...Object.values(state.canvases || {}).flatMap((canvas) => Array.isArray(canvas?.nodes) ? canvas.nodes : [])
  ];
  /**
   * 节点名称（nodeName）。
   * @param nodeId 节点标识。
   * 返回路径：nodes.find((node) => node?.id === nodeId)?.props?.name || nodeId || ''。
   */
  const nodeName = (nodeId) => nodes.find((node) => node?.id === nodeId)?.props?.name || nodeId || '';
  const pointSources = [state.manualDiagnosticTestPoints, state.diagnosticTestPoints, state.testPoints]
    .filter(Array.isArray)
    .flat();
  const points = edge ? pointSources.filter((point) => (
    (point?.edgeId || point?.edgeID || point?.targetEdgeId) === edge.id
  )) : [];
  const faults = (state.availableFaultModels || state.importedFaultModels || [])
    .map((fault) => ({ id: fault?.id || fault?.faultTypeId || fault?.modelId, label: fault?.displayName || fault?.name || fault?.id }))
    .filter((fault) => fault.id);
  return {
    edge: {
      id: edge?.id || edgeId || '',
      label: edge?.label || edge?.signalName || edge?.signalId || '当前连线',
      sourceName: nodeName(edge?.sourceNodeId),
      targetName: nodeName(edge?.targetNodeId)
    },
    points,
    faultGroups: faults.length ? [{ componentId: 'fallback-faults', componentName: '可用故障', faults }] : [],
    conditions: (window.__GZ_DIAGNOSTIC_CONDITIONS__?.getConditions?.() || []).map((condition) => ({
      key: condition.key,
      label: condition.label || condition.key,
      options: Array.isArray(condition.options) ? condition.options : []
    }))
  };
}

/**
 * scenario键（scenarioKey）。
 * @param scenario scenario。
 * 返回路径：JSON.stringify(scenario?.when || {})。
 */
function scenarioKey(scenario) {
  /**
   * Coordinate scenario key.
   * Return case: serialized JSON text.
   */
  return JSON.stringify(scenario?.when || {});
}

/**
 * matchingRule（matchingRule）。
 * @param point 点。
 * @param faultId 故障标识。
 * @param scenario scenario。
 * 返回路径：(point?.detectabilityRules || []).find((rule) => ( (rule.faultId || rule.faultTypeId) === faultId && JSON.stringify(rule。
 */
function matchingRule(point, faultId, scenario) {
  /**
   * Coordinate matching rule.
   * Return case: (point?.detectabilityRules || []).find((rule) => ( (rule.faultId || rule.faultTypeId) === faultId &&.
   * Delegates to scenarioKey.
   */
  const key = scenarioKey(scenario);
  return (point?.detectabilityRules || []).find((rule) => (
    (rule.faultId || rule.faultTypeId) === faultId
    && JSON.stringify(rule.when || {}) === key
  )) || null;
}

/**
 * ruleDetectable（ruleDetectable）。
 * @param point 点。
 * @param faultId 故障标识。
 * @param scenario scenario。
 * 返回路径：rule ? Boolean(rule.detectable) : (point?.detects || []).includes(faultId)。
 */
function ruleDetectable(point, faultId, scenario) {
  /**
   * Coordinate rule detectable.
   * Return case: the result of Boolean or (point?.detects || []).includes(faultId).
   * Delegates to matchingRule.
   */
  const rule = matchingRule(point, faultId, scenario);
  return rule ? Boolean(rule.detectable) : (point?.detects || []).includes(faultId);
}

/**
 * 集合Rule可检测性（setRuleDetectability）。
 * @param point 点。
 * @param faultId 故障标识。
 * @param scenario scenario。
 * @param detectable detectable。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!point；满足时进入对应处理路径。
 * 分支条件：index === -1；满足时进入对应处理路径。
 * 成员写入：point.detectabilityRules；调用时需考虑这些状态变更。
 */
function setRuleDetectability(point, faultId, scenario, detectable) {
  /**
   * Set rule detectability.
   * Return case: undefined.
   * Early exit when !point: undefined.
   * Updates member state: point.detectabilityRules.
   * Delegates to scenarioKey, clone, point.detectabilityRules.splice.
   */
  if (!point) return;
  const key = scenarioKey(scenario);
  const index = (point.detectabilityRules || []).findIndex((rule) => (
    (rule.faultId || rule.faultTypeId) === faultId
    && JSON.stringify(rule.when || {}) === key
  ));
  const next = { faultId, when: clone(scenario.when || {}), detectable: Boolean(detectable) };
  if (index === -1) point.detectabilityRules = [...(point.detectabilityRules || []), next];
  else point.detectabilityRules.splice(index, 1, next);
}

/**
 * 集合基础可检测性（setBaseDetectability）。
 * @param point 点。
 * @param faultId 故障标识。
 * @param detectable detectable。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!point；满足时进入对应处理路径。
 * 分支条件：detectable；满足时进入对应处理路径。
 * 成员写入：point.detects；调用时需考虑这些状态变更。
 */
function setBaseDetectability(point, faultId, detectable) {
  /**
   * Set base detectability.
   * Return case: undefined.
   * Early exit when !point: undefined.
   * Updates member state: selected, point.detects.
   * Delegates to selected.add, selected.delete.
   */
  if (!point) return;
  const selected = new Set(point.detects || []);
  if (detectable) selected.add(faultId);
  else selected.delete(faultId);
  point.detects = [...selected];
}

/**
 * scenario标签（scenarioLabel）。
 * @param scenario scenario。
 * 返回路径：scenario.label || Object.entries(scenario.when || {}).map(([key, value]) => `${key}=${value}`).join('，') || '默认工况'。
 */
function scenarioLabel(scenario) {
  /**
   * Coordinate scenario label.
   * Return case: scenario.label || Object.entries(scenario.when || {}).map(([key, value]) => `${key}=${value}`).join(.
   */
  return scenario.label || Object.entries(scenario.when || {}).map(([key, value]) => `${key}=${value}`).join('，') || '默认工况';
}

/**
 * switch点（switchPoint）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：activeScenarioKeys.value、notice.value；调用时需考虑这些状态变更。
 */
function switchPoint() {
  /**
   * Coordinate switch point.
   * Updates member state: activeScenarioKeys.value, notice.value.
   */
  activeScenarioKeys.value = [];
  notice.value = '';
}

/**
 * changeConditions（changeConditions）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!point；满足时进入对应处理路径。
 * 成员写入：point.detectabilityRules、activeScenarioKeys.value；调用时需考虑这些状态变更。
 */
function changeConditions() {
  /**
   * Coordinate change conditions.
   * Return case: undefined.
   * Early exit when !point: undefined.
   * Updates member state: point.detectabilityRules, activeScenarioKeys.value.
   * Delegates to scenarios.value.map, activeScenarioKeys.value.filter.
   */
  const point = selectedPoint.value;
  if (!point) return;
  const allowed = new Set(scenarios.value.map(scenarioKey));
  point.detectabilityRules = (point.detectabilityRules || []).filter((rule) => allowed.has(JSON.stringify(rule.when || {})));
  activeScenarioKeys.value = activeScenarioKeys.value.filter((key) => allowed.has(key));
}

/**
 * scenario故障Detectable（scenarioFaultDetectable）。
 * @param point 点。
 * @param faultId 故障标识。
 * 返回路径：activeScenarios.value.every((scenario) => ruleDetectable(point, faultId, scenario))。
 */
function scenarioFaultDetectable(point, faultId) {
  /**
   * Coordinate scenario fault detectable.
   * Return case: the boolean match result.
   * Delegates to activeScenarios.value.every.
   */
  return activeScenarios.value.every((scenario) => ruleDetectable(point, faultId, scenario));
}

/**
 * 集合Scenario故障可检测性（setScenarioFaultDetectability）。
 * @param point 点。
 * @param faultId 故障标识。
 * @param detectable detectable。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!point；满足时进入对应处理路径。
 */
function setScenarioFaultDetectability(point, faultId, detectable) {
  /**
   * Set scenario fault detectability.
   * Return case: undefined.
   * Early exit when !point: undefined.
   * Delegates to activeScenarios.value.forEach.
   */
  if (!point) return;
  activeScenarios.value.forEach((scenario) => {
    setRuleDetectability(point, faultId, scenario, detectable);
  });
}

/**
 * 打开Page（openPage）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：points.value.length；满足时进入对应处理路径。
 * 成员写入：context.value、points.value、selectedPointId.value、activeScenarioKeys.value、notice.value、isOpen.value；调用时需考虑这些状态变更。
 */
function openPage(event) {
  /**
   * Open page.
   * Updates member state: context.value, points.value, selectedPointId.value.
   * Updates member state: activeScenarioKeys.value, notice.value, isOpen.value.
   * Delegates to window.__GZ_TEST_POINT_AUTHORING__.getContext, getFallbackContext, points.value.some.
   * Delegates to switchPoint, nextTick.
   */
  const edgeId = event?.detail?.edgeId || window.__GZ_STATE__?.selEdge || '';
  const nextContext = window.__GZ_TEST_POINT_AUTHORING__?.getContext?.(edgeId) || getFallbackContext(edgeId);
  context.value = nextContext;
  points.value = (nextContext.points || []).map(normalizePointDraft);
  if (points.value.length) {
    selectedPointId.value = event?.detail?.pointId && points.value.some((point) => (point.pointId || point.id) === event.detail.pointId)
      ? event.detail.pointId
      : (points.value[0].pointId || points.value[0].id);
    switchPoint();
  } else {
    selectedPointId.value = '';
    activeScenarioKeys.value = [];
    notice.value = '当前连线尚未配置测点；点击“新增测点”后创建草稿。';
  }
  isOpen.value = true;
  nextTick(() => document.querySelector('[data-testpoint-authoring-close]')?.focus());
}

/**
 * 关闭Page（closePage）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isOpen.value、context.value、points.value、notice.value；调用时需考虑这些状态变更。
 */
function closePage() {
  /**
   * Close page.
   * Updates member state: isOpen.value, context.value, points.value.
   * Updates member state: notice.value.
   */
  isOpen.value = false;
  context.value = null;
  points.value = [];
  notice.value = '';
}

/**
 * 添加点（addPoint）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!edgeId；满足时进入对应处理路径。
 * 分支条件：!draft；满足时进入对应处理路径。
 * 成员写入：selectedPointId.value、activeScenarioKeys.value、notice.value；调用时需考虑这些状态变更。
 */
function addPoint() {
  /**
   * Add point.
   * Return case: undefined.
   * Early exit when !edgeId: undefined.
   * Early exit when !draft: undefined.
   * Updates member state: points.value, selectedPointId.value, activeScenarioKeys.value.
   * Updates member state: notice.value.
   * Delegates to window.__GZ_TEST_POINT_AUTHORING__.createDraft, points.value.map, normalizePointDraft.
   * Delegates to points.value.push.
   */
  const edgeId = context.value?.edge?.id;
  if (!edgeId) return;
  const draft = window.__GZ_TEST_POINT_AUTHORING__?.createDraft?.(edgeId, points.value.map((point) => point.pointId || point.id));
  if (!draft) return;
  const normalizedDraft = normalizePointDraft(draft, points.value.length);
  points.value.push(normalizedDraft);
  selectedPointId.value = normalizedDraft.pointId || normalizedDraft.id;
  activeScenarioKeys.value = [];
  notice.value = '已新增草稿测点，点击“保存测点”后才会生效。';
}

/**
 * 保存点（savePoint）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!point || !context.value?.edge?.id；满足时进入对应处理路径。
 * 分支条件：!result?.ok；满足时进入对应处理路径。
 * 成员写入：notice.value、context.value、points.value、selectedPointId.value；调用时需考虑这些状态变更。
 */
function savePoint() {
  /**
   * Save point.
   * Return case: undefined.
   * Early exit when !point || !context.value?.edge?.id: undefined.
   * Updates member state: notice.value, context.value, points.value.
   * Updates member state: selectedPointId.value.
   * Delegates to window.__GZ_TEST_POINT_AUTHORING__.save, clone, window.__GZ_TEST_POINT_AUTHORING__.getContext.
   * Delegates to switchPoint.
   */
  const point = selectedPoint.value;
  if (!point || !context.value?.edge?.id) return;
  const result = window.__GZ_TEST_POINT_AUTHORING__?.save?.(context.value.edge.id, clone(point));
  if (!result?.ok) {
    notice.value = result?.message || '保存失败，请稍后重试。';
    return;
  }
  const nextContext = window.__GZ_TEST_POINT_AUTHORING__?.getContext?.(context.value.edge.id);
  context.value = nextContext || context.value;
  points.value = (nextContext?.points || points.value).map(normalizePointDraft);
  selectedPointId.value = result.pointId;
  switchPoint();
  notice.value = '测点已保存，右侧测点设置和检测矩阵已同步更新。';
}

/**
 * 删除点（deletePoint）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!point || !context.value?.edge?.id；满足时进入对应处理路径。
 * 分支条件：!saved；满足时进入对应处理路径。
 * 后续分支条件：!window.confirm(`确定删除测点“${point.name || point.shortName || pointId}”吗？`)；按函数中的先后顺序参与处理。
 * 后续分支条件：!result?.ok；按函数中的先后顺序参与处理。
 * 成员写入：points.value、selectedPointId.value、notice.value、context.value；调用时需考虑这些状态变更。
 */
function deletePoint() {
  /**
   * Delete point.
   * Return case: undefined.
   * Early exit when !point || !context.value?.edge?.id: undefined.
   * Early exit when !window.confirm(`确定删除测点“${point.name || point.shortName || pointId}”吗？`): undefined.
   * Updates member state: points.value, selectedPointId.value, notice.value.
   * Updates member state: window.__GZ_TEST_POINT_AUTHORING__, context.value.
   * Delegates to points.value.filter, switchPoint, window.confirm.
   * Delegates to window.__GZ_TEST_POINT_AUTHORING__.delete, window.__GZ_TEST_POINT_AUTHORING__.getContext.
   */
  const point = selectedPoint.value;
  if (!point || !context.value?.edge?.id) return;
  const pointId = point.pointId || point.id;
  const saved = (context.value.points || []).some((item) => (item.pointId || item.id) === pointId);
  if (!saved) {
    points.value = points.value.filter((item) => (item.pointId || item.id) !== pointId);
    selectedPointId.value = points.value[0]?.pointId || points.value[0]?.id || '';
    switchPoint();
    notice.value = '已移除未保存的测点草稿。';
    return;
  }
  if (!window.confirm(`确定删除测点“${point.name || point.shortName || pointId}”吗？`)) return;
  const result = window.__GZ_TEST_POINT_AUTHORING__?.delete?.(context.value.edge.id, pointId);
  if (!result?.ok) {
    notice.value = result?.message || '该测点不能删除。';
    return;
  }
  const nextContext = window.__GZ_TEST_POINT_AUTHORING__?.getContext?.(context.value.edge.id);
  context.value = nextContext || context.value;
  points.value = (nextContext?.points || []).map(normalizePointDraft);
  selectedPointId.value = points.value[0]?.pointId || points.value[0]?.id || '';
  switchPoint();
  notice.value = '测点已删除。';
}

/**
 * 处理Keydown（handleKeydown）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：isOpen.value && event.key === 'Escape'；满足时进入对应处理路径。
 */
function handleKeydown(event) {
  /**
   * Handle keydown.
   * Delegates to closePage.
   */
  if (isOpen.value && event.key === 'Escape') closePage();
}

onMounted(() => {
  window.addEventListener('gz:open-testpoint-authoring', openPage);
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('gz:open-testpoint-authoring', openPage);
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div v-if="isOpen" class="testpoint-authoring-overlay">
    <section class="testpoint-authoring-page" data-testid="testpoint-authoring-page" role="dialog" aria-modal="true" aria-label="测点配置页面">
      <header class="testpoint-authoring-page__header">
        <div>
          <span class="testpoint-authoring-page__eyebrow">连线测点配置</span>
          <h1>测点设置</h1>
          <p>{{ context?.edge?.sourceName }} → {{ context?.edge?.targetName }} · {{ context?.edge?.label }}</p>
        </div>
        <button type="button" class="testpoint-authoring-page__close" data-testpoint-authoring-close @click="closePage">关闭</button>
      </header>

      <div class="testpoint-authoring-page__body">
      <main v-if="selectedPoint" class="testpoint-authoring-page__content">
        <section class="testpoint-authoring-page__top card">
          <label>
            <span>当前测点</span>
            <select v-model="selectedPointId" data-testpoint-authoring-select @change="switchPoint">
              <option v-for="option in pointOptions" :key="option.id" :value="option.id">{{ option.label }}</option>
            </select>
          </label>
          <label>
            <span>测点名称</span>
            <input v-model.trim="selectedPoint.name" data-testpoint-authoring-name placeholder="请输入测点名称">
          </label>
          <label>
            <span>测点类型</span>
            <select v-model="selectedPoint.pointType" data-testpoint-authoring-type :disabled="selectedPoint.displayConsoleInput">
              <option value="physical">物理测点</option>
              <option value="virtual">虚拟测点</option>
            </select>
          </label>
        </section>

        <section class="card testpoint-authoring-page__section" data-testpoint-authoring-conditions>
          <div class="testpoint-authoring-page__section-head">
            <div><span class="testpoint-authoring-page__eyebrow">检测能力约束</span><h2>影响检测能力的参数</h2></div>
            <small>选择会影响当前测点检测能力的枚举参数。</small>
          </div>
          <div v-if="conditions.length" class="testpoint-authoring-page__condition-grid">
            <label v-for="condition in conditions" :key="condition.key" class="testpoint-authoring-page__choice">
              <input v-model="selectedPoint.conditionKeys" type="checkbox" :value="condition.key" @change="changeConditions">
              <span>{{ condition.label }}</span>
              <small>{{ condition.options.join(' / ') }}</small>
            </label>
          </div>
          <p v-else class="testpoint-authoring-page__empty">当前模型没有可选的诊断工况参数。</p>
        </section>

        <section class="card testpoint-authoring-page__section" data-testpoint-authoring-faults>
          <div class="testpoint-authoring-page__section-head">
            <div><span class="testpoint-authoring-page__eyebrow">{{ hasActiveScenarios ? '工况检测能力' : '基础检测能力' }}</span><h2>当前测点可检测的故障</h2></div>
            <small>按故障传播链路预选，可手动调整。</small>
          </div>
          <div v-if="selectedPoint.conditionKeys.length && scenarios.length" class="testpoint-authoring-page__fault-context">
            <details class="testpoint-authoring-page__scenario-picker" data-testpoint-authoring-scenario-select>
              <summary><span>检测工况</span><strong>{{ scenarioSelectionLabel }}</strong></summary>
              <div class="testpoint-authoring-page__scenario-options">
                <label v-for="scenario in scenarios" :key="scenarioKey(scenario)" class="testpoint-authoring-page__choice">
                  <input v-model="activeScenarioKeys" type="checkbox" :value="scenarioKey(scenario)" data-testpoint-authoring-scenario-option>
                  <span>{{ scenarioLabel(scenario) }}</span>
                </label>
              </div>
            </details>
            <p>{{ hasActiveScenarios ? `正在同时设置 ${activeScenarios.length} 个工况下可检测的故障。` : '未选择工况时，编辑基础检测能力；可展开左侧下拉菜单一次选择多个工况。' }}</p>
          </div>
          <div v-if="faultGroups.length" class="testpoint-authoring-page__fault-groups">
            <details v-for="(group, groupIndex) in faultGroups" :key="group.componentId" :open="groupIndex === 0">
              <summary>{{ group.componentName }} <span>{{ group.faults.length }} 项故障</span></summary>
              <div class="testpoint-authoring-page__fault-list">
                <label v-for="fault in group.faults" :key="fault.id" class="testpoint-authoring-page__choice">
                  <input :checked="hasActiveScenarios ? scenarioFaultDetectable(selectedPoint, fault.id) : (selectedPoint.detects || []).includes(fault.id)" type="checkbox" @change="hasActiveScenarios ? setScenarioFaultDetectability(selectedPoint, fault.id, $event.target.checked) : setBaseDetectability(selectedPoint, fault.id, $event.target.checked)">
                  <span>{{ fault.label }}</span>
                </label>
              </div>
            </details>
          </div>
          <p v-else class="testpoint-authoring-page__empty">当前连线尚未关联可配置的故障。</p>
        </section>

      </main>
      <main v-else class="testpoint-authoring-page__content testpoint-authoring-page__content--empty">
        <p class="testpoint-authoring-page__empty">当前连线尚未生成测点。请点击右下方“新增测点”创建草稿。</p>
      </main>
      </div>

      <footer class="testpoint-authoring-page__footer">
        <p v-if="notice" aria-live="polite">{{ notice }}</p>
        <span v-else>页面内的修改为草稿；点击“保存测点”后才同步到右侧测点设置。</span>
        <div>
          <button type="button" class="testpoint-authoring-page__save" data-testpoint-authoring-save @click="savePoint">保存测点</button>
          <button type="button" class="testpoint-authoring-page__delete" data-testpoint-authoring-delete @click="deletePoint">删除测点</button>
          <button type="button" class="testpoint-authoring-page__add" data-testpoint-authoring-add @click="addPoint">新增测点</button>
        </div>
      </footer>
    </section>
    </div>
  </Teleport>
</template>

<style scoped>
/* .testpoint-authoring-page：定位方式=fixed；叠放顺序=2300；布局方式=flex；最小宽度=720px。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
/* 采用固定定位并脱离普通文档流；没有建立新包含块的祖先时以视口为参照。 */
/* 叠放层级设为 2300；比较范围受所在层叠上下文限制。 */
.testpoint-authoring-page{position:fixed;inset:0;z-index:2300;display:flex;min-width:720px;flex-direction:column;background:var(--bg-base);color:var(--text);font-family:var(--font-ui)}
/* .testpoint-authoring-page__header：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；元素间距=24px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__header{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:13px 28px;border-bottom:1px solid var(--border);background:var(--bg-panel);box-shadow:var(--shadow-sm)}
/* .testpoint-authoring-page__eyebrow：布局方式=block；文字颜色=var(--blue)；字号=10px；字重=700。 */
.testpoint-authoring-page__eyebrow{display:block;margin-bottom:4px;color:var(--blue);font-family:var(--font-data);font-size:10px;font-weight:700;letter-spacing:.75px;text-transform:uppercase}/* .testpoint-authoring-page h1：字号=20px；行高=1.25。 */
.testpoint-authoring-page h1{font-size:20px;line-height:1.25}/* .testpoint-authoring-page__header p：文字颜色=var(--textm)；字号=11px。 */
.testpoint-authoring-page__header p{margin-top:4px;color:var(--textm);font-size:11px}/* .testpoint-authoring-page__close,.testpoint-authoring-page__footer button：高度=34px；内边距=0 14px；边框=1px solid var(--border-mid)；圆角=5px。 */
.testpoint-authoring-page__close,.testpoint-authoring-page__footer button{height:34px;padding:0 14px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-panel);color:var(--text2);font:inherit;font-size:11px;font-weight:600;cursor:pointer}/* .testpoint-authoring-page__close:hover：文字颜色=var(--blue)。 */
.testpoint-authoring-page__close:hover{border-color:var(--blue);color:var(--blue)}
/* .testpoint-authoring-page__content：宽度=min(1080px,calc(100% - 48px))；弹性空间分配=1；溢出处理=auto；外边距=0 auto。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
.testpoint-authoring-page__content{width:min(1080px,calc(100% - 48px));flex:1;overflow:auto;margin:0 auto;padding:24px 0 108px}/* .card：边框=1px solid var(--border)；圆角=8px；背景=var(--bg-panel)；阴影=var(--shadow-sm)。 */
.card{border:1px solid var(--border);border-radius:8px;background:var(--bg-panel);box-shadow:var(--shadow-sm)}/* .testpoint-authoring-page__top：布局方式=grid；网格列分配=minmax(210px,1fr) minmax(260px,1.25fr) 170px；元素间距=16px；内边距=18px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__top{display:grid;grid-template-columns:minmax(210px,1fr) minmax(260px,1.25fr) 170px;gap:16px;padding:18px}/* .testpoint-authoring-page label：最小宽度=0。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.testpoint-authoring-page label{min-width:0}/* .testpoint-authoring-page__top label,.testpoint-authoring-page__scenario-select：布局方式=grid；元素间距=6px；文字颜色=var(--textm)；字号=10px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__top label,.testpoint-authoring-page__scenario-select{display:grid;gap:6px;color:var(--textm);font-size:10px;font-weight:600}/* .testpoint-authoring-page input:not([type="checkbox"]),.testpoint-authoring-page select：宽度=100%；最小高度=34px；边框=1px solid var(--border-mid)；圆角=5px。 */
/* 尺寸计算包含内边距和边框，使声明的宽高对应元素边框盒。 */
.testpoint-authoring-page input:not([type="checkbox"]),.testpoint-authoring-page select{box-sizing:border-box;width:100%;min-height:34px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-panel);color:var(--text);font:inherit;font-size:12px;outline:0}/* .testpoint-authoring-page input:not([type="checkbox"])：内边距=0 10px。 */
.testpoint-authoring-page input:not([type="checkbox"]){padding:0 10px}/* .testpoint-authoring-page select：内边距=0 9px。 */
.testpoint-authoring-page select{padding:0 9px}/* .testpoint-authoring-page select:focus,.testpoint-authoring-page input:focus：阴影=var(--ring-blue)。 */
.testpoint-authoring-page select:focus,.testpoint-authoring-page input:focus{border-color:var(--blue);box-shadow:var(--ring-blue)}
/* .testpoint-authoring-page__section：内边距=20px。 */
.testpoint-authoring-page__section{margin-top:16px;padding:20px}/* .testpoint-authoring-page__section-head：布局方式=flex；交叉轴对齐=flex-start；主轴对齐=space-between；元素间距=20px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__section-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px;margin-bottom:16px}/* .testpoint-authoring-page h2：字号=15px；行高=1.35。 */
.testpoint-authoring-page h2{font-size:15px;line-height:1.35}/* .testpoint-authoring-page__section-head small：最大宽度=340px；文字颜色=var(--textm)；字号=10px；行高=1.6。 */
.testpoint-authoring-page__section-head small{max-width:340px;color:var(--textm);font-size:10px;line-height:1.6;text-align:right}/* .testpoint-authoring-page__condition-grid：布局方式=grid；网格列分配=repeat(auto-fit,minmax(190px,1fr))；元素间距=10px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__condition-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}/* .testpoint-authoring-page__choice：布局方式=flex；交叉轴对齐=center；元素间距=8px；最小高度=36px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__choice{display:flex;align-items:center;gap:8px;min-height:36px;padding:8px 10px;border:1px solid var(--border);border-radius:5px;background:var(--bg-card);color:var(--text2);font-size:11px;cursor:pointer}/* .testpoint-authoring-page__choice input：accent-color=var(--blue)。 */
.testpoint-authoring-page__choice input{accent-color:var(--blue)}/* .testpoint-authoring-page__choice small：文字颜色=var(--textm)；字号=9px。 */
.testpoint-authoring-page__choice small{margin-left:auto;color:var(--textm);font-size:9px}/* .testpoint-authoring-page__empty：内边距=16px；边框=1px dashed var(--border-mid)；圆角=5px；背景=var(--bg-card)。 */
.testpoint-authoring-page__empty{padding:16px;border:1px dashed var(--border-mid);border-radius:5px;background:var(--bg-card);color:var(--textm);font-size:11px;line-height:1.6}
/* .testpoint-authoring-page__fault-groups：布局方式=grid；元素间距=9px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__fault-groups{display:grid;gap:9px}/* .testpoint-authoring-page__fault-groups details：边框=1px solid var(--border)；圆角=6px；背景=var(--bg-card)。 */
.testpoint-authoring-page__fault-groups details{border:1px solid var(--border);border-radius:6px;background:var(--bg-card)}/* .testpoint-authoring-page__fault-groups summary：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；内边距=11px 13px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__fault-groups summary{display:flex;align-items:center;justify-content:space-between;padding:11px 13px;color:var(--text);font-size:12px;font-weight:650;cursor:pointer}/* .testpoint-authoring-page__fault-groups summary span：文字颜色=var(--textm)；字号=10px；字重=400。 */
.testpoint-authoring-page__fault-groups summary span{color:var(--textm);font-size:10px;font-weight:400}/* .testpoint-authoring-page__fault-list：布局方式=grid；网格列分配=repeat(auto-fit,minmax(190px,1fr))；元素间距=8px；内边距=0 11px 11px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__fault-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;padding:0 11px 11px}/* .testpoint-authoring-page__scenario-select：最大宽度=590px。 */
.testpoint-authoring-page__scenario-select{max-width:590px}/* .testpoint-authoring-page__scenario-select select：高度=auto；内边距=5px 9px；行高=1.7。 */
.testpoint-authoring-page__scenario-select select{height:auto;padding:5px 9px;line-height:1.7}/* .testpoint-authoring-page__scenario-cards：布局方式=grid；网格列分配=repeat(auto-fit,minmax(280px,1fr))；元素间距=12px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__scenario-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin-top:16px}/* .testpoint-authoring-page__scenario-card：内边距=14px；边框=1px solid #bfd5ef；圆角=6px；背景=#f8fbff。 */
.testpoint-authoring-page__scenario-card{padding:14px;border:1px solid #bfd5ef;border-radius:6px;background:#f8fbff}/* .testpoint-authoring-page__scenario-card h3：文字颜色=var(--blue)；字号=12px。 */
.testpoint-authoring-page__scenario-card h3{margin-bottom:10px;color:var(--blue);font-size:12px}/* .testpoint-authoring-page__scenario-faults：布局方式=grid；元素间距=7px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.testpoint-authoring-page__scenario-faults{display:grid;gap:7px}
/* .testpoint-authoring-page__footer：定位方式=absolute；右侧偏移=0；底部偏移=0；左侧偏移=0。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
.testpoint-authoring-page__footer{position:absolute;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:14px 28px;border-top:1px solid var(--border);background:var(--bg-panel);box-shadow:0 -8px 20px rgba(30,58,95,.06)}/* .testpoint-authoring-page__footer>span,.testpoint-authoring-page__footer>p：外边距=0；文字颜色=var(--textm)；字号=11px。 */
.testpoint-authoring-page__footer>span,.testpoint-authoring-page__footer>p{margin:0;color:var(--textm);font-size:11px}/* .testpoint-authoring-page__footer>p：文字颜色=var(--blue)。 */
.testpoint-authoring-page__footer>p{color:var(--blue)}/* .testpoint-authoring-page__footer>div：布局方式=flex；元素间距=8px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__footer>div{display:flex;gap:8px}/* .testpoint-authoring-page__save：背景=var(--blue)；文字颜色=#fff。 */
.testpoint-authoring-page__save{border-color:var(--blue)!important;background:var(--blue)!important;color:#fff!important}/* .testpoint-authoring-page__delete：文字颜色=var(--red)。 */
.testpoint-authoring-page__delete{border-color:var(--red-border)!important;color:var(--red)!important}/* .testpoint-authoring-page__add：文字颜色=var(--blue)。 */
.testpoint-authoring-page__add{border-color:var(--blue)!important;color:var(--blue)!important}
@media (max-width:850px){/* .testpoint-authoring-page：最小宽度=0。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.testpoint-authoring-page{min-width:0}/* .testpoint-authoring-page__content：宽度=calc(100% - 28px)。 */
.testpoint-authoring-page__content{width:calc(100% - 28px);padding-top:14px}/* .testpoint-authoring-page__header,.testpoint-authoring-page__footer：内边距=12px 14px。 */
.testpoint-authoring-page__header,.testpoint-authoring-page__footer{padding:12px 14px}/* .testpoint-authoring-page__top：网格列分配=1fr。 */
.testpoint-authoring-page__top{grid-template-columns:1fr}/* .testpoint-authoring-page__section-head,.testpoint-authoring-page__footer：交叉轴对齐=flex-start；主轴方向=column。 */
.testpoint-authoring-page__section-head,.testpoint-authoring-page__footer{align-items:flex-start;flex-direction:column}/* .testpoint-authoring-page__section-head small：text-align=left。 */
.testpoint-authoring-page__section-head small{text-align:left}/* .testpoint-authoring-page__footer>div：宽度=100%。 */
.testpoint-authoring-page__footer>div{width:100%}/* .testpoint-authoring-page__footer button：弹性空间分配=1；内边距=0 8px。 */
.testpoint-authoring-page__footer button{flex:1;padding:0 8px}}

/* Window layout: mirrors the component-binding editor so that test-point
   configuration remains a focused task without taking over the workbench. */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 采用固定定位并脱离普通文档流；没有建立新包含块的祖先时以视口为参照。 */
/* 叠放层级设为 2300；比较范围受所在层叠上下文限制。 */
.testpoint-authoring-overlay{position:fixed;inset:0;z-index:2300;display:grid;place-items:center;padding:20px;background:rgba(20,41,67,.26);backdrop-filter:blur(2px)}
/* .testpoint-authoring-page：定位方式=relative；布局方式=flex；宽度=min(1440px,calc(100vw - 40px))；最小宽度=720px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.testpoint-authoring-page{position:relative;inset:auto;display:flex;width:min(1440px,calc(100vw - 40px));min-width:720px;height:min(860px,calc(100vh - 40px));min-height:560px;overflow:hidden;border:1px solid #c8d9ed;border-radius:16px;box-shadow:0 24px 68px rgba(23,52,84,.28);background:#fff}
/* .testpoint-authoring-page__header：最小高度=66px；内边距=14px 28px；背景=#f2f8ff；阴影=none。 */
.testpoint-authoring-page__header{min-height:66px;padding:14px 28px;background:#f2f8ff;border-bottom-color:#c9dcef;box-shadow:none}/* .testpoint-authoring-page__header h1：字号=22px。 */
.testpoint-authoring-page__header h1{font-size:22px}/* .testpoint-authoring-page__header p：文字颜色=#5d7da2。 */
.testpoint-authoring-page__header p{color:#5d7da2}/* .testpoint-authoring-page__close：宽度=30px；高度=30px；内边距=0；圆角=0。 */
.testpoint-authoring-page__close{width:30px;height:30px;padding:0;border-color:#c5d1df;border-radius:0;font-size:17px;line-height:1}
/* .testpoint-authoring-page__body：布局方式=block；最小高度=0；弹性空间分配=1；背景=#fff。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
.testpoint-authoring-page__body{display:block;min-height:0;flex:1;background:#fff}/* .testpoint-authoring-page__content：宽度=auto；最小宽度=0；高度=100%；溢出处理=auto。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
.testpoint-authoring-page__content{width:auto;min-width:0;height:100%;overflow:auto;margin:0;padding:20px 28px 24px;background:#fff}/* .testpoint-authoring-page__content--empty：布局方式=flex；交叉轴对齐=center；主轴对齐=center。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__content--empty{display:flex;align-items:center;justify-content:center}/* .testpoint-authoring-page__content--empty .testpoint-authoring-page__empty：宽度=min(440px,100%)。 */
.testpoint-authoring-page__content--empty .testpoint-authoring-page__empty{width:min(440px,100%)}
/* .testpoint-authoring-page__top：网格列分配=minmax(190px,1fr) minmax(220px,1.2fr) 150px；内边距=15px；圆角=12px；背景=#f8fbff。 */
.testpoint-authoring-page__top{grid-template-columns:minmax(190px,1fr) minmax(220px,1.2fr) 150px;padding:15px;border-color:#d4e2f1;border-radius:12px;background:#f8fbff;box-shadow:none}/* .card：圆角=12px；阴影=none。 */
.card{border-color:#d7e3f0;border-radius:12px;box-shadow:none}/* .testpoint-authoring-page__section：内边距=18px。 */
.testpoint-authoring-page__section{margin-top:14px;padding:18px}/* .testpoint-authoring-page__condition-grid：网格列分配=repeat(auto-fit,minmax(170px,1fr))。 */
.testpoint-authoring-page__condition-grid{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}/* .testpoint-authoring-page__choice：背景=#fbfdff。 */
.testpoint-authoring-page__choice{border-color:#d8e5f3;background:#fbfdff}/* .testpoint-authoring-page__fault-groups details：border-color=#d8e5f3。 */
.testpoint-authoring-page__fault-groups details{border-color:#d8e5f3}/* .testpoint-authoring-page__scenario-card：背景=#f6fbff。 */
.testpoint-authoring-page__scenario-card{border-color:#cfe1f5;background:#f6fbff}
/* .testpoint-authoring-page__footer：定位方式=relative；弹性空间分配=0 0 60px；内边距=12px 28px；阴影=none。 */
.testpoint-authoring-page__footer{position:relative;flex:0 0 60px;padding:12px 28px;border-top-color:#d1deec;box-shadow:none}/* .testpoint-authoring-page__footer button：高度=36px；圆角=8px。 */
.testpoint-authoring-page__footer button{height:36px;border-radius:8px}
/* .testpoint-authoring-page__content：布局方式=block；网格列分配=none。 */
.testpoint-authoring-page__content{display:block!important;grid-template-columns:none!important}/* .testpoint-authoring-page__top：布局方式=grid；网格列分配=minmax(220px,1.1fr) minmax(260px,1.45fr) minmax(170px,.75fr)；交叉轴对齐=end；最小高度=0。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
.testpoint-authoring-page__top{display:grid!important;grid-template-columns:minmax(220px,1.1fr) minmax(260px,1.45fr) minmax(170px,.75fr)!important;align-items:end!important;min-height:0!important;height:auto!important}/* .testpoint-authoring-page__top label：布局方式=grid；最小高度=0；高度=auto。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
.testpoint-authoring-page__top label{display:grid!important;align-content:start!important;align-self:start!important;min-height:0!important;height:auto!important}/* .testpoint-authoring-page__top input:not([type="checkbox"]),.testpoint-authoring-page__top select：高度=38px；最小高度=38px。 */
.testpoint-authoring-page__top input:not([type="checkbox"]),.testpoint-authoring-page__top select{height:38px!important;min-height:38px!important}/* .testpoint-authoring-page__section：宽度=100%。 */
/* 尺寸计算包含内边距和边框，使声明的宽高对应元素边框盒。 */
.testpoint-authoring-page__section{width:100%;box-sizing:border-box}/* .testpoint-authoring-page__section-head：交叉轴对齐=center。 */
.testpoint-authoring-page__section-head{align-items:center}/* .testpoint-authoring-page__condition-grid：网格列分配=repeat(auto-fit,minmax(220px,1fr))。 */
.testpoint-authoring-page__condition-grid{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
/* .testpoint-authoring-page__header：最小高度=62px；内边距=13px 28px 12px；背景=linear-gradient(105deg,#f8fbff 0%,#edf6ff 100%)。 */
.testpoint-authoring-page__header{min-height:62px;padding:13px 28px 12px;background:linear-gradient(105deg,#f8fbff 0%,#edf6ff 100%)}/* .testpoint-authoring-page__eyebrow：文字颜色=#1769d5；字号=9px。 */
.testpoint-authoring-page__eyebrow{margin-bottom:2px;color:#1769d5;font-size:9px;letter-spacing:.85px}/* .testpoint-authoring-page__header h1：字号=21px。 */
.testpoint-authoring-page__header h1{font-size:21px;letter-spacing:.1px}/* .testpoint-authoring-page__header p：margin-top=2px。 */
.testpoint-authoring-page__header p{margin-top:2px}/* .testpoint-authoring-page__close：布局方式=inline-flex；交叉轴对齐=center；主轴对齐=center；宽度=68px。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.testpoint-authoring-page__close{display:inline-flex;align-items:center;justify-content:center;width:68px;height:32px;min-width:68px;white-space:nowrap;border-radius:6px;background:#fff;color:#46627f;font-size:12px;font-weight:700}/* .testpoint-authoring-page__close::before：文字颜色=#6d8196；字号=15px；字重=400。 */
.testpoint-authoring-page__close::before{margin-right:5px;color:#6d8196;content:'×';font-size:15px;font-weight:400}/* .testpoint-authoring-page__content：内边距=18px 28px 22px；背景=linear-gradient(180deg,#fbfdff 0,#fff 170px)。 */
.testpoint-authoring-page__content{padding:18px 28px 22px;background:linear-gradient(180deg,#fbfdff 0,#fff 170px)}/* .testpoint-authoring-page__top：元素间距=14px；内边距=15px 16px；边框=1px solid #d5e5f6；圆角=10px。 */
.testpoint-authoring-page__top{gap:14px;padding:15px 16px;border:1px solid #d5e5f6;border-radius:10px;background:#f8fbff}/* .testpoint-authoring-page__top label：元素间距=7px；文字颜色=#61738a；字号=10px。 */
.testpoint-authoring-page__top label{gap:7px;color:#61738a;font-size:10px}/* .testpoint-authoring-page__top input:not([type="checkbox"]),.testpoint-authoring-page__top select：背景=#fff；阴影=inset 0 1px 1px rgba(33,71,112,.025)。 */
.testpoint-authoring-page__top input:not([type="checkbox"]),.testpoint-authoring-page__top select{border-color:#c8d9ec;background:#fff;box-shadow:inset 0 1px 1px rgba(33,71,112,.025)}/* .testpoint-authoring-page__section：内边距=0；溢出处理=hidden；圆角=10px；背景=#fff。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.testpoint-authoring-page__section{margin-top:14px;padding:0;overflow:hidden;border-color:#d7e5f2;border-radius:10px;background:#fff}/* .testpoint-authoring-page__section-head：最小高度=55px；外边距=0；内边距=12px 16px；背景=#fbfdff。 */
.testpoint-authoring-page__section-head{min-height:55px;margin:0;padding:12px 16px;border-bottom:1px solid #e4edf6;background:#fbfdff}/* .testpoint-authoring-page__section-head h2：字号=15px。 */
.testpoint-authoring-page__section-head h2{font-size:15px}/* .testpoint-authoring-page__section-head small：内边距=5px 8px；圆角=999px；背景=#eef6ff；文字颜色=#6280a1。 */
.testpoint-authoring-page__section-head small{padding:5px 8px;border-radius:999px;background:#eef6ff;color:#6280a1;line-height:1.35}/* .testpoint-authoring-page__condition-grid：内边距=14px 16px。 */
.testpoint-authoring-page__condition-grid{padding:14px 16px}/* .testpoint-authoring-page__empty：布局方式=flex；交叉轴对齐=center；最小高度=42px；外边距=14px 16px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__empty{display:flex;align-items:center;min-height:42px;margin:14px 16px;padding:9px 13px;border-color:#cddcea;background:#f9fbfd;color:#71849a}/* .testpoint-authoring-page__fault-groups：元素间距=0；内边距=10px 16px 14px。 */
.testpoint-authoring-page__fault-groups{gap:0;padding:10px 16px 14px}/* .testpoint-authoring-page__fault-groups details：圆角=7px；背景=#fbfdff；状态过渡=border-color .15s,box-shadow .15s。 */
.testpoint-authoring-page__fault-groups details{margin-top:8px;border-color:#dce8f4;border-radius:7px;background:#fbfdff;transition:border-color .15s,box-shadow .15s}/* .testpoint-authoring-page__fault-groups details[open]：阴影=0 3px 10px rgba(35,103,177,.06)。 */
.testpoint-authoring-page__fault-groups details[open]{border-color:#bcd8f5;box-shadow:0 3px 10px rgba(35,103,177,.06)}/* .testpoint-authoring-page__fault-groups summary：最小高度=38px；内边距=0 12px；文字颜色=#1e3550。 */
.testpoint-authoring-page__fault-groups summary{min-height:38px;padding:0 12px;color:#1e3550}/* .testpoint-authoring-page__fault-groups summary:hover：背景=#f2f8ff。 */
.testpoint-authoring-page__fault-groups summary:hover{background:#f2f8ff}/* .testpoint-authoring-page__fault-list：内边距=2px 10px 10px。 */
.testpoint-authoring-page__fault-list{padding:2px 10px 10px}/* .testpoint-authoring-page__choice：最小高度=32px；背景=#fff；文字颜色=#40566e。 */
.testpoint-authoring-page__choice{min-height:32px;border-color:#dce8f4;background:#fff;color:#40566e}/* .testpoint-authoring-page__choice:hover：背景=#f6fbff。 */
.testpoint-authoring-page__choice:hover{border-color:#9bc5ee;background:#f6fbff}/* .testpoint-authoring-page__scenario-select：外边距=14px 16px 0。 */
.testpoint-authoring-page__scenario-select{margin:14px 16px 0}/* .testpoint-authoring-page__scenario-cards：内边距=0 16px 16px。 */
.testpoint-authoring-page__scenario-cards{padding:0 16px 16px}/* .testpoint-authoring-page__footer：最小高度=60px；内边距=12px 28px；背景=#fff。 */
.testpoint-authoring-page__footer{min-height:60px;padding:12px 28px;background:#fff}/* .testpoint-authoring-page__footer>span,.testpoint-authoring-page__footer>p：字号=10px。 */
.testpoint-authoring-page__footer>span,.testpoint-authoring-page__footer>p{font-size:10px}/* .testpoint-authoring-page__footer>div：元素间距=10px。 */
.testpoint-authoring-page__footer>div{gap:10px}/* .testpoint-authoring-page__footer button：最小宽度=88px；字号=12px；状态过渡=transform .12s,box-shadow .12s。 */
.testpoint-authoring-page__footer button{min-width:88px;font-size:12px;transition:transform .12s,box-shadow .12s}/* .testpoint-authoring-page__footer button:hover：几何变换=translateY(-1px)；阴影=0 4px 10px rgba(31,96,169,.16)。 */
.testpoint-authoring-page__footer button:hover{transform:translateY(-1px);box-shadow:0 4px 10px rgba(31,96,169,.16)}/* .testpoint-authoring-page__save：阴影=0 4px 10px rgba(29,111,191,.2)。 */
.testpoint-authoring-page__save{box-shadow:0 4px 10px rgba(29,111,191,.2)}
@media (max-width:900px){/* .testpoint-authoring-overlay：内边距=10px。 */
.testpoint-authoring-overlay{padding:10px}/* .testpoint-authoring-page：宽度=calc(100vw - 20px)；高度=calc(100vh - 20px)；最小宽度=0；圆角=10px。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
.testpoint-authoring-page{width:calc(100vw - 20px);height:calc(100vh - 20px);min-width:0;border-radius:10px}/* .testpoint-authoring-page__content：内边距=15px。 */
.testpoint-authoring-page__content{padding:15px}/* .testpoint-authoring-page__header,.testpoint-authoring-page__footer：padding-right=16px；padding-left=16px。 */
.testpoint-authoring-page__header,.testpoint-authoring-page__footer{padding-right:16px;padding-left:16px}}

/* Keep scrolling on one lightweight compositor layer. */
.testpoint-authoring-overlay{background:rgba(20,41,67,.24);backdrop-filter:none}/* .testpoint-authoring-page__body：溢出处理=hidden。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.testpoint-authoring-page__body{overflow:hidden}/* .testpoint-authoring-page__content：overscroll-behavior=contain；scrollbar-gutter=stable。 */
.testpoint-authoring-page__content{overscroll-behavior:contain;scrollbar-gutter:stable;-webkit-overflow-scrolling:touch}/* .testpoint-authoring-page__section：contain=layout paint style。 */
.testpoint-authoring-page__section{contain:layout paint style}/* .testpoint-authoring-page__fault-groups details：状态过渡=none。 */
.testpoint-authoring-page__fault-groups details{transition:none}/* .testpoint-authoring-page__fault-groups details[open]：阴影=none。 */
.testpoint-authoring-page__fault-groups details[open]{box-shadow:none}
/* .testpoint-authoring-page__fault-context：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；元素间距=16px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__fault-context{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:11px 16px;border-bottom:1px solid #e4edf6;background:#f7fbff}/* .testpoint-authoring-page__scenario-picker：定位方式=relative；最小宽度=min(420px,48vw)。 */
.testpoint-authoring-page__scenario-picker{position:relative;min-width:min(420px,48vw)}/* .testpoint-authoring-page__scenario-picker summary：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；元素间距=12px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.testpoint-authoring-page__scenario-picker summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:34px;padding:0 10px;border:1px solid #c8d9ec;border-radius:6px;background:#fff;color:#58718b;cursor:pointer;list-style:none}/* .testpoint-authoring-page__scenario-picker summary::-webkit-details-marker：布局方式=none。 */
.testpoint-authoring-page__scenario-picker summary::-webkit-details-marker{display:none}/* .testpoint-authoring-page__scenario-picker summary::after：文字颜色=#47729f；字号=14px。 */
.testpoint-authoring-page__scenario-picker summary::after{content:'⌄';color:#47729f;font-size:14px}/* .testpoint-authoring-page__scenario-picker summary span：字号=11px；字重=700。 */
.testpoint-authoring-page__scenario-picker summary span{font-size:11px;font-weight:700}/* .testpoint-authoring-page__scenario-picker summary strong：文字颜色=#294f78；字号=11px；字重=600。 */
.testpoint-authoring-page__scenario-picker summary strong{margin-left:auto;color:#294f78;font-size:11px;font-weight:600}/* .testpoint-authoring-page__scenario-options：定位方式=absolute；叠放顺序=3；顶部偏移=calc(100% + 5px)；左侧偏移=0。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 叠放层级设为 3；比较范围受所在层叠上下文限制。 */
.testpoint-authoring-page__scenario-options{position:absolute;z-index:3;top:calc(100% + 5px);left:0;display:grid;width:100%;max-height:230px;overflow:auto;padding:8px;border:1px solid #c8d9ec;border-radius:7px;background:#fff;box-shadow:0 10px 24px rgba(31,68,108,.16)}/* .testpoint-authoring-page__scenario-options .testpoint-authoring-page__choice：最小高度=30px。 */
.testpoint-authoring-page__scenario-options .testpoint-authoring-page__choice{min-height:30px}/* .testpoint-authoring-page__fault-context p：外边距=0；文字颜色=#6a819a；字号=10px；行高=1.5。 */
.testpoint-authoring-page__fault-context p{margin:0;color:#6a819a;font-size:10px;line-height:1.5;text-align:right}@media (max-width:760px){/* .testpoint-authoring-page__fault-context：交叉轴对齐=flex-start；主轴方向=column。 */
.testpoint-authoring-page__fault-context{align-items:flex-start;flex-direction:column}/* .testpoint-authoring-page__scenario-picker：宽度=min(420px,100%)。 */
.testpoint-authoring-page__scenario-picker{width:min(420px,100%)}/* .testpoint-authoring-page__fault-context p：text-align=left。 */
.testpoint-authoring-page__fault-context p{text-align:left}}
</style>
