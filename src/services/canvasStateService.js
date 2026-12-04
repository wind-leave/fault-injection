// 模块定位：src/services/canvasStateService.js。
// 公开接口：DEFAULT_ROOT_CANVAS_ID、DEFAULT_ROOT_CANVAS_NAME、createEmptyCanvasRecord、ensureWorkbenchCanvasState、getCanvasRecord、getActiveCanvasRecord、syncActiveCanvasViewportFromState、restoreActiveCanvasViewport、setActiveCanvasRecord、getSubsystemCanvasId、createSubsystemCanvas、openCanvasRecord。
/**
 * 默认根画布标识（DEFAULT_ROOT_CANVAS_ID）。
 * 初始值：'canvas-root'。
 */
export const DEFAULT_ROOT_CANVAS_ID = 'canvas-root';
/**
 * 默认根画布名称（DEFAULT_ROOT_CANVAS_NAME）。
 * 初始值：'顶层'。
 */
export const DEFAULT_ROOT_CANVAS_NAME = '顶层';

/**
 * 有限数值（finiteNumber）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：Number.isFinite(value) ? value : fallback。
 */
function finiteNumber(value, fallback = 0) {
  /**
   * Coordinate finite number.
   * Return case: the value value or the fallback value.
   */
  return Number.isFinite(value) ? value : fallback;
}

/**
 * 确保状态默认值集合（ensureStateDefaults）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：state。
 * 成员写入：state.rootCanvasId、state.activeCanvasId；调用时需考虑这些状态变更。
 */
function ensureStateDefaults(state = {}) {
  /**
   * Ensure state defaults.
   * Return case: the state value.
   * Updates member state: state.rootCanvasId, state.activeCanvasId.
   */
  state.rootCanvasId = state.rootCanvasId || DEFAULT_ROOT_CANVAS_ID;
  state.activeCanvasId = state.activeCanvasId || state.rootCanvasId;
  return state;
}

/**
 * 创建空画布记录（createEmptyCanvasRecord）。
 * @param id 标识。
 * @param name 名称。
 * @param parentSubsystemNodeId 父级子系统节点标识；省略时使用 null。
 * 返回字段：id（标识）、name（名称）、parentSubsystemNodeId（父级子系统节点标识）、viewport（视口）、nodes（节点集合）、edges（连线集合）。
 */
export function createEmptyCanvasRecord(id, name, parentSubsystemNodeId = null) {
  /**
   * Create empty canvas record.
   * Return case: an object with id, name, parentSubsystemNodeId, viewport, nodes, edges.
   */
  return {
    id,
    name,
    parentSubsystemNodeId,
    viewport: { scale: 1, offsetX: 0, offsetY: 0 },
    nodes: [],
    edges: []
  };
}

/**
 * 确保工作台画布状态（ensureWorkbenchCanvasState）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：state。
 * 分支条件：!state.canvases || typeof state.canvases !== 'object'；满足时进入对应处理路径。
 * 分支条件：!state.canvases[state.rootCanvasId]；满足时进入对应处理路径。
 * 后续分支条件：!state.activeCanvasId || !state.canvases[state.activeCanvasId]；按函数中的先后顺序参与处理。
 * 后续分支条件：!Array.isArray(state.canvasTrail) || state.canvasTrail.length === 0；按函数中的先后顺序参与处理。
 * 后续分支条件：state.canvasTrail[state.canvasTrail.length - 1] !== state.activeCanvasId；按函数中的先后顺序参与处理。
 * 成员写入：state.canvases、state.canvases[state.rootCanvasId]、state.activeCanvasId、state.canvasTrail、state.canvases[state.activeCanvasId]；调用时需考虑这些状态变更。
 */
export function ensureWorkbenchCanvasState(state = {}) {
  /**
   * Restore the root canvas and reconcile the active canvas with stored records.
   * Return case: the state value.
   * Updates member state: state.canvases, state.canvases[], state.activeCanvasId.
   * Updates member state: state.canvasTrail.
   * Delegates to ensureStateDefaults, createEmptyCanvasRecord, state.canvasTrail.filter.
   * Delegates to existingTrail.filter.
   */
  ensureStateDefaults(state);

  if (!state.canvases || typeof state.canvases !== 'object') {
    state.canvases = {};
  }
  if (!state.canvases[state.rootCanvasId]) {
    state.canvases[state.rootCanvasId] = createEmptyCanvasRecord(state.rootCanvasId, DEFAULT_ROOT_CANVAS_NAME, null);
  }
  if (!state.activeCanvasId || !state.canvases[state.activeCanvasId]) {
    state.activeCanvasId = state.rootCanvasId;
  }
  if (!Array.isArray(state.canvasTrail) || state.canvasTrail.length === 0) {
    state.canvasTrail = [state.rootCanvasId];
  }

  const existingTrail = state.canvasTrail
    .filter(Boolean)
    .filter((canvasId) => state.canvases[canvasId]);
  const withoutRoot = existingTrail.filter((canvasId) => canvasId !== state.rootCanvasId);
  state.canvasTrail = [state.rootCanvasId, ...withoutRoot];

  if (state.canvasTrail[state.canvasTrail.length - 1] !== state.activeCanvasId) {
    state.canvasTrail = [
      ...state.canvasTrail.filter((canvasId) => canvasId !== state.activeCanvasId),
      state.activeCanvasId
    ];
  }

  if (!state.canvases[state.activeCanvasId]) {
    state.canvases[state.activeCanvasId] = createEmptyCanvasRecord(
      state.activeCanvasId,
      state.activeCanvasId === state.rootCanvasId ? DEFAULT_ROOT_CANVAS_NAME : '未命名画布',
      null
    );
  }

  return state;
}

/**
 * 获取画布记录（getCanvasRecord）。
 * @param state 状态；省略时使用 {}。
 * @param canvasId 画布标识；省略时使用 state.activeCanvasId。
 * 返回路径：state.canvases[canvasId] || null。
 */
export function getCanvasRecord(state = {}, canvasId = state.activeCanvasId) {
  /**
   * Resolve canvas record.
   * Return case: state.canvases[canvasId] || null.
   * Delegates to ensureWorkbenchCanvasState.
   */
  ensureWorkbenchCanvasState(state);
  return state.canvases[canvasId] || null;
}

/**
 * 获取激活状态画布记录（getActiveCanvasRecord）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：getCanvasRecord(state, state.activeCanvasId)。
 */
export function getActiveCanvasRecord(state = {}) {
  /**
   * Resolve active canvas record.
   * Return case: the result of getCanvasRecord.
   * Delegates to getCanvasRecord.
   */
  return getCanvasRecord(state, state.activeCanvasId);
}

/**
 * 同步激活状态画布视口从状态（syncActiveCanvasViewportFromState）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：null。
 * 返回路径：canvas.viewport。
 * 分支条件：!canvas；满足时进入对应处理路径。
 * 成员写入：canvas.viewport；调用时需考虑这些状态变更。
 */
export function syncActiveCanvasViewportFromState(state = {}) {
  /**
   * Synchronize active canvas viewport from state.
   * Return case: null.
   * Return case: canvas.viewport.
   * Early exit when !canvas: null.
   * Updates member state: canvas.viewport.
   * Delegates to ensureWorkbenchCanvasState, getActiveCanvasRecord.
   */
  ensureWorkbenchCanvasState(state);
  const canvas = getActiveCanvasRecord(state);
  if (!canvas) {
    return null;
  }
  canvas.viewport = {
    scale: state.canvasScale,
    offsetX: state.canvasOffsetX,
    offsetY: state.canvasOffsetY
  };
  return canvas.viewport;
}

/**
 * restore激活状态画布视口（restoreActiveCanvasViewport）。
 * @param state 状态；省略时使用 {}。
 * @param canvasId 画布标识；省略时使用 state.activeCanvasId。
 * 返回字段：scale（缩放）、offsetX（偏移X）、offsetY（偏移Y）。
 * 成员写入：state.canvasScale、state.canvasOffsetX、state.canvasOffsetY；调用时需考虑这些状态变更。
 */
export function restoreActiveCanvasViewport(state = {}, canvasId = state.activeCanvasId) {
  /**
   * Restore active canvas viewport.
   * Return case: an object with scale, offsetX, offsetY.
   * Updates member state: state.canvasScale, state.canvasOffsetX, state.canvasOffsetY.
   * Delegates to ensureWorkbenchCanvasState, getCanvasRecord, finiteNumber.
   */
  ensureWorkbenchCanvasState(state);
  const viewport = getCanvasRecord(state, canvasId)?.viewport || {};
  state.canvasScale = finiteNumber(viewport.scale, 1);
  state.canvasOffsetX = finiteNumber(viewport.offsetX, 0);
  state.canvasOffsetY = finiteNumber(viewport.offsetY, 0);
  return {
    scale: state.canvasScale,
    offsetX: state.canvasOffsetX,
    offsetY: state.canvasOffsetY
  };
}

/**
 * 集合激活状态画布记录（setActiveCanvasRecord）。
 * @param state 状态；省略时使用 {}。
 * @param canvasId 画布标识。
 * @param trail trail；省略时使用 null。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!state.canvases[canvasId]；满足时进入对应处理路径。
 * 分支条件：Array.isArray(trail) && trail.length；满足时进入对应处理路径。
 * 后续分支条件：normalizedTrail[0] !== state.rootCanvasId；按函数中的先后顺序参与处理。
 * 成员写入：state.activeCanvasId、state.canvasTrail；调用时需考虑这些状态变更。
 */
export function setActiveCanvasRecord(state = {}, canvasId, trail = null) {
  /**
   * Switch the active canvas and restore its viewport and navigation trail.
   * Return case: false.
   * Return case: true.
   * Early exit when !state.canvases[canvasId]: false.
   * Updates member state: state.activeCanvasId, normalizedTrail, state.canvasTrail.
   * Delegates to ensureWorkbenchCanvasState, syncActiveCanvasViewportFromState, trail.filter.
   * Delegates to normalizedTrail.unshift, restoreActiveCanvasViewport.
   */
  ensureWorkbenchCanvasState(state);
  if (!state.canvases[canvasId]) {
    return false;
  }

  syncActiveCanvasViewportFromState(state);
  state.activeCanvasId = canvasId;
  if (Array.isArray(trail) && trail.length) {
    const normalizedTrail = trail.filter(Boolean);
    if (normalizedTrail[0] !== state.rootCanvasId) {
      normalizedTrail.unshift(state.rootCanvasId);
    }
    state.canvasTrail = normalizedTrail;
  } else {
    state.canvasTrail = canvasId === state.rootCanvasId ? [state.rootCanvasId] : [state.rootCanvasId, canvasId];
  }
  restoreActiveCanvasViewport(state, canvasId);
  return true;
}

/**
 * 获取子系统画布标识（getSubsystemCanvasId）。
 * @param nodeId 节点标识。
 * 返回路径：`canvas-${nodeId}`。
 */
export function getSubsystemCanvasId(nodeId) {
  /**
   * Resolve subsystem canvas id.
   * Return case: formatted text assembled from the current values.
   */
  return `canvas-${nodeId}`;
}

/**
 * 创建子系统画布（createSubsystemCanvas）。
 * @param state 状态；省略时使用 {}。
 * @param node 节点；省略时使用 {}。
 * 返回路径：state.canvases[canvasId]。
 * 分支条件：!state.canvases[canvasId]；满足时进入对应处理路径。
 * 成员写入：state.canvases[canvasId]、node.targetCanvasId；调用时需考虑这些状态变更。
 */
export function createSubsystemCanvas(state = {}, node = {}) {
  /**
   * Create subsystem canvas.
   * Return case: state.canvases[canvasId].
   * Updates member state: state.canvases[], node.targetCanvasId.
   * Delegates to ensureWorkbenchCanvasState, getSubsystemCanvasId, createEmptyCanvasRecord.
   */
  ensureWorkbenchCanvasState(state);
  const canvasId = getSubsystemCanvasId(node.id);
  if (!state.canvases[canvasId]) {
    state.canvases[canvasId] = createEmptyCanvasRecord(canvasId, node.props?.name || '子系统', node.id);
  }
  node.targetCanvasId = canvasId;
  return state.canvases[canvasId];
}

/**
 * 打开画布记录（openCanvasRecord）。
 * @param state 状态；省略时使用 {}。
 * @param canvasId 画布标识。
 * @param trail trail；省略时使用 null。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!setActiveCanvasRecord(state, canvasId, trail)；满足时进入对应处理路径。
 * 成员写入：state.selBlk、state.selEdge、state.pendingConnection；调用时需考虑这些状态变更。
 */
export function openCanvasRecord(state = {}, canvasId, trail = null) {
  /**
   * Open canvas record.
   * Return case: false.
   * Return case: true.
   * Early exit when !setActiveCanvasRecord(state, canvasId, trail): false.
   * Updates member state: state.selBlk, state.selEdge, state.pendingConnection.
   * Delegates to setActiveCanvasRecord.
   */
  if (!setActiveCanvasRecord(state, canvasId, trail)) {
    return false;
  }
  state.selBlk = null;
  state.selEdge = null;
  state.pendingConnection = null;
  return true;
}
