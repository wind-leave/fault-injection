// 模块定位：src/services/canvasSelectionService.js。
// 公开接口：getNode、getEdge、rankCanvasEdgesByClientPoint、chooseCanvasEdgeForClick、clearCanvasSelectionState、normalizeSelectedNodeIds、applyNodeSelection、markTopologyDirty。
/**
 * 列表（list）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function list(value) {
  /**
   * Coordinate list.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
}

/**
 * 获取节点（getNode）。
 * @param state 状态；省略时使用 {}。
 * @param id 标识；省略时使用 ''。
 * 返回路径：list(state.modelNodes).find((node) => node?.id === id)。
 */
export function getNode(state = {}, id = '') {
  /**
   * Resolve node.
   * Return case: list(state.modelNodes).find((node) => node?.id === id).
   * Delegates to list.
   */
  return list(state.modelNodes).find((node) => node?.id === id);
}

/**
 * 获取连线（getEdge）。
 * @param state 状态；省略时使用 {}。
 * @param id 标识；省略时使用 ''。
 * 返回路径：list(state.modelEdges).find((edge) => edge?.id === id)。
 */
export function getEdge(state = {}, id = '') {
  /**
   * Resolve edge.
   * Return case: list(state.modelEdges).find((edge) => edge?.id === id).
   * Delegates to list.
   */
  return list(state.modelEdges).find((edge) => edge?.id === id);
}

/**
 * distance转换为Segment（distanceToSegment）。
 * @param point 点。
 * @param start 启动。
 * @param end 结束。
 * 返回路径：Math.hypot(point.x - start.x - ratio * dx, point.y - start.y - ratio * dy)。
 */
function distanceToSegment(point, start, end) {
  /**
   * Coordinate distance to segment.
   * Return case: the result of Math.hypot.
   */
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const ratio = lengthSquared
    ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
    : 0;
  return Math.hypot(point.x - start.x - ratio * dx, point.y - start.y - ratio * dy);
}

/**
 * rank画布连线集合按客户端点（rankCanvasEdgesByClientPoint）。
 * @param paths paths。
 * @param options 选项；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：[...nearestById].map(([id, distance]) => ({ id, distance })) .sort((a, b) => a.distance - b.distance || a.id.localeCompa。
 * 分支条件：!stagePoint || !Number.isFinite(stagePoint.x) || !Number.isFinite(stagePoint.y)；满足时进入对应处理路径。
 * 分支条件：!id || typeof path.getTotalLength !== 'function' || typeof path.getPointAtLength !== 'function'；满足时进入对应处理路径。
 * 后续分支条件：bounds && (bounds.width > 0 || bounds.height > 0) && ( clientX < bounds.left - threshold || clientX > bounds.right + threshold || clientY < bounds.top；按函数中的先后顺序参与处理。
 * 后续分支条件：!Number.isFinite(total) || total < 0；按函数中的先后顺序参与处理。
 * 后续分支条件：screenDistance <= threshold && screenDistance < (nearestById.get(id) ?? Infinity)；按函数中的先后顺序参与处理。
 */
export function rankCanvasEdgesByClientPoint(paths, options = {}) {
  /**
   * Coordinate rank canvas edges by client point.
   * Return case: an empty array.
   * Return case: [...nearestById].map(([id, distance]) => ({ id, distance })) .sort((a, b) => a.distance - b.distance.
   * Early exit when !stagePoint || !Number.isFinite(stagePoint.x) || !Number.isFinite(stagePoint.y): an empty array.
   * Updates member state: nearestById.
   * Delegates to path.getBoundingClientRect, path.getTotalLength, path.getPointAtLength.
   * Delegates to distanceToSegment, nearestById.get, nearestById.set.
   */
  const { clientX, clientY, stagePoint, scale = 1, threshold = 14 } = options;
  if (!stagePoint || !Number.isFinite(stagePoint.x) || !Number.isFinite(stagePoint.y)) return [];
  const zoom = Math.max(Number(scale) || 1, 0.001);
  const nearestById = new Map();

  for (const path of paths) {
    const id = path?.dataset?.edgeId;
    if (!id || typeof path.getTotalLength !== 'function' || typeof path.getPointAtLength !== 'function') continue;
    const bounds = path.getBoundingClientRect?.();
    if (bounds && (bounds.width > 0 || bounds.height > 0) && (
      clientX < bounds.left - threshold || clientX > bounds.right + threshold ||
      clientY < bounds.top - threshold || clientY > bounds.bottom + threshold
    )) continue;

    try {
      const total = path.getTotalLength();
      if (!Number.isFinite(total) || total < 0) continue;
      const sampleCount = Math.max(1, Math.ceil(total * zoom / 8));
      let previous = path.getPointAtLength(0);
      let distance = Math.hypot(stagePoint.x - previous.x, stagePoint.y - previous.y);
      for (let index = 1; index <= sampleCount; index += 1) {
        const current = path.getPointAtLength(total * index / sampleCount);
        distance = Math.min(distance, distanceToSegment(stagePoint, previous, current));
        previous = current;
      }
      const screenDistance = distance * zoom;
      if (screenDistance <= threshold && screenDistance < (nearestById.get(id) ?? Infinity)) {
        nearestById.set(id, screenDistance);
      }
    } catch {
      // A path being replaced during an incremental render is not selectable.
    }
  }

  return [...nearestById].map(([id, distance]) => ({ id, distance }))
    .sort((a, b) => a.distance - b.distance || a.id.localeCompare(b.id));
}

/**
 * choose画布连线面向Click（chooseCanvasEdgeForClick）。
 * @param nearby nearby。
 * @param previous 前一；省略时使用 {}。
 * @param click click；省略时使用 {}。
 * @param fallbackId 回退值标识；省略时使用 ''。
 * 返回路径：ambiguous[repeated && previousIndex >= 0 ? (previousIndex + 1) % ambiguous.length : 0]?.id || fallbackId。
 */
export function chooseCanvasEdgeForClick(nearby, previous = {}, click = {}, fallbackId = '') {
  /**
   * Coordinate choose canvas edge for click.
   * Return case: ambiguous[repeated && previousIndex >= 0 ? (previousIndex + 1) % ambiguous.length : 0]?.id || fallba.
   * Delegates to nearby.filter, ambiguous.findIndex.
   */
  const closest = nearby[0]?.distance ?? Infinity;
  const ambiguous = nearby.filter((item) => item.distance <= closest + 5);
  const repeated = click.time - previous.time < 1400 &&
    Math.hypot(click.x - previous.x, click.y - previous.y) <= 6;
  const previousIndex = ambiguous.findIndex((item) => item.id === previous.id);
  return ambiguous[repeated && previousIndex >= 0 ? (previousIndex + 1) % ambiguous.length : 0]?.id || fallbackId;
}

/**
 * 清理画布选择状态状态（clearCanvasSelectionState）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：state。
 * 成员写入：state.selBlk、state.selEdge、state.selFaultTag、state.selectedNodeIds、state.selectionAnchorId；调用时需考虑这些状态变更。
 */
export function clearCanvasSelectionState(state = {}) {
  /**
   * Clear canvas selection state.
   * Return case: the state value.
   * Updates member state: state.selBlk, state.selEdge, state.selFaultTag.
   * Updates member state: state.selectedNodeIds, state.selectionAnchorId.
   */
  state.selBlk = null;
  state.selEdge = null;
  state.selFaultTag = null;
  state.selectedNodeIds = [];
  state.selectionAnchorId = '';
  return state;
}

/**
 * 规范化所选节点标识集合（normalizeSelectedNodeIds）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：next。
 * 分支条件：state.selectionAnchorId && !next.includes(state.selectionAnchorId)；满足时进入对应处理路径。
 * 分支条件：!next.length；满足时进入对应处理路径。
 * 后续分支条件：!next.includes(state.selBlk)；按函数中的先后顺序参与处理。
 * 成员写入：state.selectedNodeIds、state.selectionAnchorId、state.selBlk；调用时需考虑这些状态变更。
 */
export function normalizeSelectedNodeIds(state = {}) {
  /**
   * Normalize selected node ids.
   * Return case: the next value.
   * Updates member state: state.selectedNodeIds, state.selectionAnchorId, state.selBlk.
   * Delegates to list, next.includes.
   */
  const next = [
    ...new Set(list(state.selectedNodeIds).filter((id) => typeof id === 'string' && Boolean(getNode(state, id))))
  ];

  state.selectedNodeIds = next;
  if (state.selectionAnchorId && !next.includes(state.selectionAnchorId)) {
    state.selectionAnchorId = next[next.length - 1] || '';
  }
  if (!next.length) {
    state.selBlk = null;
    state.selectionAnchorId = '';
  } else if (!next.includes(state.selBlk)) {
    state.selBlk = next[next.length - 1];
  }

  return next;
}

/**
 * 应用节点选择状态（applyNodeSelection）。
 * @param state 状态；省略时使用 {}。
 * @param ids 标识集合；省略时使用 []。
 * @param focusId focus标识；省略时使用 ''。
 * 返回路径：next。
 * 成员写入：state.selectedNodeIds、state.selectionAnchorId、state.selBlk、state.selEdge；调用时需考虑这些状态变更。
 */
export function applyNodeSelection(state = {}, ids = [], focusId = '') {
  /**
   * Apply node selection.
   * Return case: the next value.
   * Updates member state: state.selectedNodeIds, state.selectionAnchorId, state.selBlk.
   * Updates member state: state.selEdge.
   * Delegates to list, next.includes.
   */
  const next = [
    ...new Set(list(ids).filter((id) => typeof id === 'string' && Boolean(getNode(state, id))))
  ];

  state.selectedNodeIds = next;
  state.selectionAnchorId = focusId && next.includes(focusId) ? focusId : (next[next.length - 1] || '');
  state.selBlk = next.length ? (state.selectionAnchorId || next[next.length - 1]) : null;
  state.selEdge = null;
  return next;
}

/**
 * markTopologyDirty（markTopologyDirty）。
 * @param state 状态；省略时使用 {}。
 * @param simulation 仿真；省略时使用 null。
 * @param scope 示波器；省略时使用 'system'。
 * @param options 选项；省略时使用 {}。
 * 返回路径：state。
 * 分支条件：scope === 'system'；满足时进入对应处理路径。
 * 分支条件：typeof options.clearSimLoop === 'function'；满足时进入对应处理路径。
 * 后续分支条件：simulation && typeof simulation === 'object'；按函数中的先后顺序参与处理。
 * 后续分支条件：simulation.backendSessionId；按函数中的先后顺序参与处理。
 * 后续分支条件：simulation.actual；按函数中的先后顺序参与处理。
 * 成员写入：state.systemSaved、state.simDone、simulation.staleBackendSessionId、simulation.backendSessionId、simulation.backendRunId、simulation.inited、simulation.running、simulation.paused、simulation.hasSamples、simulation.time；调用时需考虑这些状态变更。
 */
export function markTopologyDirty(state = {}, simulation = null, scope = 'system', options = {}) {
  /**
   * Coordinate mark topology dirty.
   * Return case: the state value.
   * Updates member state: state.systemSaved, state.simDone, simulation.staleBackendSessionId.
   * Updates member state: simulation.backendSessionId, simulation.backendRunId, simulation.inited.
   * Updates member state: simulation.running, simulation.paused, simulation.hasSamples.
   * Delegates to options.clearSimLoop.
   */
  if (scope === 'system') {
    state.systemSaved = false;
  }
  state.simDone = false;

  if (typeof options.clearSimLoop === 'function') {
    options.clearSimLoop();
  }

  if (simulation && typeof simulation === 'object') {
    // Backend sessions capture component parameters at creation time.  Keep
    // the old ID for asynchronous cleanup, but invalidate it immediately so
    // a subsequent Run/Step cannot use stale parameters.
    if (simulation.backendSessionId) {
      simulation.staleBackendSessionId = simulation.backendSessionId;
    }
    simulation.backendSessionId = '';
    simulation.backendRunId = '';
    simulation.inited = false;
    simulation.running = false;
    simulation.paused = false;
    simulation.hasSamples = false;
    simulation.time = 0;
    simulation.stepIndex = 0;
    if (simulation.actual) {
      simulation.actual.scopeSamples = {};
      simulation.actual.instrumentSamples = {};
    }
    if (simulation.reference) {
      simulation.reference.scopeSamples = {};
      simulation.reference.instrumentSamples = {};
    }
    simulation.componentOutputs = { time: [], steps: [] };
    simulation.spectrumSampling = {};
    simulation.spectrumAnalyzerTraces = {};
  }

  if (scope === 'system') {
    if (state.step !== 1) {
      state.step = 1;
    }
    return state;
  }

  if (state.systemSaved) {
    state.step = 2;
  }

  return state;
}
