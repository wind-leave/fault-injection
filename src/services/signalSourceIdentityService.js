// 模块定位：src/services/signalSourceIdentityService.js。
// 公开接口：updateRfSignalSourceIdentity。
/**
 * 组件标识PATTERN（COMPONENT_ID_PATTERN）。
 * 初始值：/^[A-Za-z0-9_-]+$/。
 */
const COMPONENT_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
/**
 * 端口标识PATTERN（PORT_ID_PATTERN）。
 * 初始值：/^[A-Za-z0-9_.:-]+$/。
 */
const PORT_ID_PATTERN = /^[A-Za-z0-9_.:-]+$/;

/**
 * 节点REFERENCE键集合（NODE_REFERENCE_KEYS）。
 * 初始值：new Set([ 'nodeId', 'componentId', 'sourceNodeId', 'targetNodeId', 'componentNodeId', 'sourceComponentId', 'targetComponentId', 'parentSubsystemNodeId。
 */
const NODE_REFERENCE_KEYS = new Set([
  'nodeId', 'componentId', 'sourceNodeId', 'targetNodeId', 'componentNodeId',
  'sourceComponentId', 'targetComponentId', 'parentSubsystemNodeId',
  'hostNodeId', 'measurementMeterId', 'measurementTargetId',
  'controlTargetId', 'deviceId', 'sourceDeviceId', 'targetDeviceId',
  'targetId', 'sourceId'
]);

/**
 * 替换节点References（replaceNodeReferences）。
 * @param value 值。
 * @param oldId old标识。
 * @param newId new标识。
 * @param visited visited；省略时使用 new WeakSet()。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!value || typeof value !== 'object' || visited.has(value)；满足时进入对应处理路径。
 * 分支条件：(NODE_REFERENCE_KEYS.has(key) || /(?:Node|Component|Device)Id$/.test(key)) && item === oldId；满足时进入对应处理路径。
 * 后续分支条件：item && typeof item === 'object'；按函数中的先后顺序参与处理。
 * 成员写入：value[key]；调用时需考虑这些状态变更。
 */
function replaceNodeReferences(value, oldId, newId, visited = new WeakSet()) {
  /**
   * Replace node references.
   * Return case: undefined.
   * Early exit when !value || typeof value !== 'object' || visited.has(value): undefined.
   * Updates member state: visited, value[].
   * Delegates to visited.has, visited.add, NODE_REFERENCE_KEYS.has.
   * Delegates to replaceNodeReferences.
   */
  if (!value || typeof value !== 'object' || visited.has(value)) return;
  visited.add(value);
  for (const [key, item] of Object.entries(value)) {
    if ((NODE_REFERENCE_KEYS.has(key) || /(?:Node|Component|Device)Id$/.test(key)) && item === oldId) {
      value[key] = newId;
    } else if (item && typeof item === 'object') {
      replaceNodeReferences(item, oldId, newId, visited);
    }
  }
}

/**
 * 替换所选标识（replaceSelectedId）。
 * @param state 状态。
 * @param key 键。
 * @param oldId old标识。
 * @param newId new标识。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：state[key] === oldId；满足时进入对应处理路径。
 * 成员写入：state[key]；调用时需考虑这些状态变更。
 */
function replaceSelectedId(state, key, oldId, newId) {
  /**
   * Replace selected id.
   * Updates member state: state[].
   */
  if (state[key] === oldId) state[key] = newId;
}

/**
 * 更新Connected端口标识集合（updateConnectedPortIds）。
 * @param canvas 画布。
 * @param sourceId 源标识。
 * @param portId 端口标识。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：edge.sourceNodeId !== sourceId || Number(edge.sourcePortIndex || 0) !== 0；满足时进入对应处理路径。
 * 分支条件：!edge[key] || typeof edge[key] !== 'object'；满足时进入对应处理路径。
 * 后续分支条件：'sourcePortId' in edge；按函数中的先后顺序参与处理。
 * 成员写入：edge[key]、edge[key].portId、edge.sourcePortId；调用时需考虑这些状态变更。
 */
function updateConnectedPortIds(canvas, sourceId, portId) {
  /**
   * Update connected port ids.
   * Updates member state: edge[], edge[].portId, edge.sourcePortId.
   */
  for (const edge of canvas.edges || []) {
    if (edge.sourceNodeId !== sourceId || Number(edge.sourcePortIndex || 0) !== 0) continue;
    for (const key of ['sourcePortMeta', 'sourcePort']) {
      if (!edge[key] || typeof edge[key] !== 'object') edge[key] = {};
      edge[key].portId = portId;
    }
    if ('sourcePortId' in edge) edge.sourcePortId = portId;
  }
}

/**
 * 更新射频信号源Identity（updateRfSignalSourceIdentity）。
 * @param state 状态。
 * @param node 节点。
 * @param requested requested；省略时使用 {}。
 * 返回字段：ok（ok）、error（错误）、componentId（组件标识）、outputPortId（输出端口标识）。
 * 分支条件：node?.type !== 'signal_source' || node.props?.signalDomain !== 'rf'；满足时进入对应处理路径。
 * 分支条件：!COMPONENT_ID_PATTERN.test(componentId)；满足时进入对应处理路径。
 * 外部交互：String(requested.componentId ?? oldId).trim、String(requested.outputPortId ?? node.props?.outputPortId ??。
 * 后续分支条件：!PORT_ID_PATTERN.test(portId)；按函数中的先后顺序参与处理。
 * 后续分支条件：componentId !== oldId && canvases.some((canvas) => (canvas.nodes || []).some((other) => other !== node && other?.id === componentId))；按函数中的先后顺序参与处理。
 * 后续分支条件：componentId !== oldId；按函数中的先后顺序参与处理。
 * 成员写入：node.props.outputPortId、state[key]、node.id、state.nodeSeq；调用时需考虑这些状态变更。
 */
export function updateRfSignalSourceIdentity(state, node, requested = {}) {
  /**
   * Update rf signal source identity.
   * Return case: an object with ok, error.
   * Return case: an object with ok, componentId, outputPortId.
   * Early exit when node?.type !== 'signal_source' || node.props?.signalDomain !== 'rf': an object with ok, error.
   * Early exit when !COMPONENT_ID_PATTERN.test(componentId): an object with ok, error.
   * Early exit when !PORT_ID_PATTERN.test(portId): an object with ok, error.
   * Updates member state: node.props.outputPortId, state[], node.id.
   * Updates member state: state.nodeSeq.
   * Delegates to COMPONENT_ID_PATTERN.test, PORT_ID_PATTERN.test, canvases.some.
   * Delegates to updateConnectedPortIds, replaceNodeReferences, replaceSelectedId.
   * Delegates to state[].map.
   */
  if (node?.type !== 'signal_source' || node.props?.signalDomain !== 'rf') {
    return { ok: false, error: '当前组件不是射频信号源' };
  }

  const canvases = Object.values(state?.canvases || {});
  const oldId = node.id;
  const componentId = String(requested.componentId ?? oldId).trim();
  const portId = String(requested.outputPortId ?? node.props?.outputPortId ?? 'signal').trim();
  if (!COMPONENT_ID_PATTERN.test(componentId)) {
    return { ok: false, error: '组件 ID 只能包含英文字母、数字、下划线和连字符，且不能为空' };
  }
  if (!PORT_ID_PATTERN.test(portId)) {
    return { ok: false, error: '端口 ID 只能包含英文字母、数字、下划线、连字符、点和冒号，且不能为空' };
  }
  if (componentId !== oldId && canvases.some((canvas) =>
    (canvas.nodes || []).some((other) => other !== node && other?.id === componentId))) {
    return { ok: false, error: '组件 ID 已存在，请使用其他 ID' };
  }

  for (const canvas of canvases) updateConnectedPortIds(canvas, oldId, portId);
  node.props.outputPortId = portId;

  if (componentId !== oldId) {
    for (const canvas of canvases) replaceNodeReferences(canvas, oldId, componentId);
    for (const key of [
      'faultTags', 'faultInjectionLinks', 'diagnosticModel', 'diagnosticTestPoints',
      'testPoints', 'manualDiagnosticTestPoints', 'pendingConnection',
      'measurementScenario', 'measurementResponse'
    ]) replaceNodeReferences(state[key], oldId, componentId);
    for (const key of [
      'selBlk', 'selectionAnchorId', 'injectTargetId', 'injectSelectionId',
      'protocolInjectTargetId', 'protocolInjectSelectionId'
    ]) replaceSelectedId(state, key, oldId, componentId);
    for (const key of ['selectedNodeIds', 'faultedBlks']) {
      if (Array.isArray(state[key])) {
        state[key] = state[key].map((id) => id === oldId ? componentId : id);
      }
    }
    node.id = componentId;
    const sequence = /^node-(\d+)$/.exec(componentId);
    if (sequence) state.nodeSeq = Math.max(Number(state.nodeSeq) || 0, Number(sequence[1]));
  }

  return { ok: true, componentId, outputPortId: portId };
}
