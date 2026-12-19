// 模块定位：src/services/workbenchSnapshotService.js。
// 公开接口：createWorkbenchSnapshot、restoreWorkbenchSnapshot。
// 依赖入口：../composables/useWorkbenchState.js、./simulationInterfaceLockService.js。
import { createDefaultPythonBinding } from '../composables/useWorkbenchState.js';
import { initializeSimulationInterfaceLock } from './simulationInterfaceLockService.js';

/**
 * 根画布标识（ROOT_CANVAS_ID）。
 * 初始值：'canvas-root'。
 */
const ROOT_CANVAS_ID = 'canvas-root';
/**
 * 根画布名称（ROOT_CANVAS_NAME）。
 * 初始值：'顶层'。
 */
const ROOT_CANVAS_NAME = '顶层';
// This analyzer was superseded by the ordinary spectrum analyzer.  Keep only
// this import-time compatibility marker so an old workspace cannot revive it.
/**
 * REMOVED组件类型集合（REMOVED_COMPONENT_TYPES）。
 * 初始值：new Set(['instrument_complex_envelope_spectrum'])。
 */
const REMOVED_COMPONENT_TYPES = new Set(['instrument_complex_envelope_spectrum']);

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
 * 判断普通对象（isPlainObject）。
 * @param value 值。
 * 返回路径：Boolean(value) && typeof value === 'object' && !Array.isArray(value)。
 */
function isPlainObject(value) {
  /**
   * Determine plain object.
   * Return case: Boolean(value) && typeof value === 'object' && !Array.isArray(value).
   */
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 转换为安全数组（toSafeArray）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function toSafeArray(value) {
  /**
   * Coordinate to safe array.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
}

/**
 * Normalize simulation time unit.
 * @param value Value supplied for normalization, formatting or assignment.
 * @returns "us".
 * @returns the unit value or "s".
 * Early exit when unit === 'µs' || unit === 'μs': "us".
 */
function normalizeSimulationTimeUnit(value) {
  const unit = String(value ?? 's').trim().toLowerCase();
  if (unit === 'µs' || unit === 'μs') return 'us';
  return ['s', 'ms', 'us', 'ns', 'ps'].includes(unit) ? unit : 's';
}

/**
 * 规范化仿真配置（normalizeSimulationConfig）。
 * @param value 值。
 * 时间值以秒存储，durationUnit 和 stepSizeUnit 保留界面显示单位。
 */
function normalizeSimulationConfig(value) {
  /**
   * Normalize simulation config.
   * Return case: an object with duration, stepSize, durationUnit, stepSizeUnit.
   * Delegates to isPlainObject, normalizeSimulationTimeUnit.
   */
  const config = isPlainObject(value) ? value : {};
  const duration = Number(config.duration);
  const stepSize = Number(config.stepSize);
  return {
    duration: Number.isFinite(duration) && duration >= 0 ? duration : 10,
    stepSize: Number.isFinite(stepSize) && stepSize > 0 ? stepSize : 0.1,
    durationUnit: normalizeSimulationTimeUnit(config.durationUnit),
    stepSizeUnit: normalizeSimulationTimeUnit(config.stepSizeUnit)
  };
}

/**
 * 规范化仿真请求步数（normalizeSimulationRequestSteps）。
 * @param value 值。
 * 返回路径：1000。
 * 返回路径：Math.min(100000, Math.max(1, requested))。
 * 分支条件：!Number.isFinite(requested)；满足时进入对应处理路径。
 */
function normalizeSimulationRequestSteps(value) {
  /**
   * Normalize simulation request steps.
   * Return case: 1000.
   * Return case: the result of Math.min.
   * Early exit when !Number.isFinite(requested): 1000.
   */
  const requested = Number.parseInt(value, 10);
  if (!Number.isFinite(requested)) {
    return 1000;
  }
  return Math.min(100000, Math.max(1, requested));
}

/**
 * 规范化端口映射（normalizePortMapping）。
 * @param bindingPortMapping 绑定端口映射。
 * 返回字段：inputs（输入集合）、outputs（输出集合）、middleVars（middleVars）。
 */
function normalizePortMapping(bindingPortMapping) {
  /**
   * Normalize port mapping.
   * Return case: an object with inputs, outputs, middleVars.
   * Delegates to clone.
   */
  const safePortMapping = clone(bindingPortMapping ?? {});

  return {
    inputs: Array.isArray(safePortMapping.inputs) ? clone(safePortMapping.inputs) : [],
    outputs: Array.isArray(safePortMapping.outputs) ? clone(safePortMapping.outputs) : [],
    middleVars: Array.isArray(safePortMapping.middleVars) ? clone(safePortMapping.middleVars) : []
  };
}

/**
 * 规范化Python绑定（normalizePythonBinding）。
 * @param binding 绑定。
 * 返回路径：createDefaultPythonBinding()。
 * 返回路径：safeBinding。
 * 分支条件：!binding || typeof binding !== 'object'；满足时进入对应处理路径。
 * 分支条件：isPlainObject(safeBinding.parsedInterface)；满足时进入对应处理路径。
 * 成员写入：safeBinding.portMapping；调用时需考虑这些状态变更。
 */
function normalizePythonBinding(binding) {
  /**
   * Normalize python binding.
   * Return case: the result of createDefaultPythonBinding.
   * Return case: the safe binding value.
   * Early exit when !binding || typeof binding !== 'object': the result of createDefaultPythonBinding.
   * Updates member state: safeBinding.portMapping.
   * Delegates to createDefaultPythonBinding, clone, isPlainObject.
   * Delegates to normalizePortMapping.
   */
  if (!binding || typeof binding !== 'object') {
    return createDefaultPythonBinding();
  }

  const safeBinding = {
    ...createDefaultPythonBinding(),
    ...clone(binding)
  };

  delete safeBinding.executionConfig;
  // Python implementation files are deployed and registered by the backend.
  // Model snapshots persist only the file/entry reference, never source code.
  delete safeBinding.rawSource;
  delete safeBinding.source;
  if (isPlainObject(safeBinding.parsedInterface)) {
    delete safeBinding.parsedInterface.rawSource;
    delete safeBinding.parsedInterface.source;
  }
  safeBinding.portMapping = {
    ...createDefaultPythonBinding().portMapping,
    ...normalizePortMapping(binding.portMapping)
  };

  return safeBinding;
}

/**
 * infer序列（inferSequence）。
 * @param items 项集合。
 * @param prefix prefix。
 * 返回路径：items.reduce((max, item) => { const numeric = Number(String(item?.id ?? '').replace(`${prefix}-`, '')); return Number.is。
 */
function inferSequence(items, prefix) {
  /**
   * Coordinate infer sequence.
   * Return case: the result of items.reduce.
   * Delegates to items.reduce.
   */
  return items.reduce((max, item) => {
    const numeric = Number(String(item?.id ?? '').replace(`${prefix}-`, ''));
    return Number.isFinite(numeric) ? Math.max(max, numeric) : max;
  }, 0);
}

/**
 * 收集画布项集合（collectCanvasItems）。
 * @param canvases 画布集合。
 * @param key 键。
 * 返回路径：Object.values(isPlainObject(canvases) ? canvases : {}).flatMap((canvas) => { if (!isPlainObject(canvas)) { return []; } 。
 */
function collectCanvasItems(canvases, key) {
  /**
   * Collect canvas items.
   * Return case: Object.values(isPlainObject(canvases) ? canvases : {}).flatMap((canvas) => { if (!isPlainObject(canv.
   * Delegates to isPlainObject.
   */
  return Object.values(isPlainObject(canvases) ? canvases : {}).flatMap((canvas) => {
    /**
     * Callback within collectCanvasItems for the enclosing operation.
     * @param canvas Canvas supplied by the caller.
     * @returns an empty array.
     * @returns the result of toSafeArray.
     * Early exit when !isPlainObject(canvas): an empty array.
     * Delegates to isPlainObject, toSafeArray.
     */
    if (!isPlainObject(canvas)) {
      return [];
    }

    return toSafeArray(canvas[key]);
  });
}

/**
 * infer分层序列（inferLayeredSequence）。
 * @param canvases 画布集合。
 * @param key 键。
 * @param prefix prefix。
 * 返回路径：inferSequence(collectCanvasItems(canvases, key), prefix)。
 */
function inferLayeredSequence(canvases, key, prefix) {
  /**
   * Coordinate infer layered sequence.
   * Return case: the result of inferSequence.
   * Delegates to inferSequence, collectCanvasItems.
   */
  return inferSequence(collectCanvasItems(canvases, key), prefix);
}

/**
 * 规范化节点（normalizeNode）。
 * @param node 节点。
 * 返回路径：normalizedNode.type === 'simulation_block' ? initializeSimulationInterfaceLock(normalizedNode) : normalizedNode。
 * 分支条件：normalizedNode.type === 'subsystem_block'；满足时进入对应处理路径。
 * 成员写入：normalizedNode.props；调用时需考虑这些状态变更。
 */
function normalizeNode(node) {
  /**
   * Normalize node.
   * Return case: the result of initializeSimulationInterfaceLock or the normalized node value.
   * Updates member state: normalizedNode.props.
   * Delegates to isPlainObject, clone, normalizePythonBinding.
   * Delegates to initializeSimulationInterfaceLock.
   */
  const safeNode = isPlainObject(node) ? clone(node) : {};
  const normalizedNode = {
    ...safeNode,
    pythonBinding: safeNode.type === 'simulation_block'
      ? normalizePythonBinding(safeNode.pythonBinding)
      : safeNode.pythonBinding ?? null
  };

  if (normalizedNode.type === 'subsystem_block') {
    const props = isPlainObject(normalizedNode.props) ? normalizedNode.props : {};
    normalizedNode.props = {
      ...props,
      subsystemId: String(props.subsystemId ?? normalizedNode.subsystemId ?? normalizedNode.id ?? '').trim()
    };
    delete normalizedNode.subsystemId;
  }

  return normalizedNode.type === 'simulation_block'
    ? initializeSimulationInterfaceLock(normalizedNode)
    : normalizedNode;
}

/**
 * 规范化连线（normalizeEdge）。
 * @param edge 连线。
 * 返回路径：isPlainObject(edge) ? clone(edge) : {}。
 */
function normalizeEdge(edge) {
  /**
   * Normalize edge.
   * Return case: the result of clone or an object with .
   * Delegates to isPlainObject, clone.
   */
  return isPlainObject(edge) ? clone(edge) : {};
}

/**
 * 规范化画布项集合（normalizeCanvasItems）。
 * @param nodes 节点集合。
 * @param edges 连线集合。
 * 返回字段：nodes（节点集合）、edges（连线集合）。
 */
function normalizeCanvasItems(nodes, edges) {
  /**
   * Normalize canvas items.
   * Return case: an object with nodes, edges.
   * Delegates to toSafeArray, allNodes.filter.
   */
  const allNodes = toSafeArray(nodes).map(normalizeNode);
  const removedNodeIds = new Set(allNodes
    .filter((node) => REMOVED_COMPONENT_TYPES.has(node.type))
    .map((node) => node.id));
  const normalizedNodes = allNodes
    .filter((node) => !REMOVED_COMPONENT_TYPES.has(node.type));

  return {
    nodes: normalizedNodes,
    edges: toSafeArray(edges)
      .map(normalizeEdge)
      .filter((edge) => !removedNodeIds.has(edge.sourceNodeId) && !removedNodeIds.has(edge.targetNodeId))
  };
}

/**
 * 创建空画布（createEmptyCanvas）。
 * @param id 标识；省略时使用 ROOT_CANVAS_ID。
 * @param name 名称；省略时使用 ROOT_CANVAS_NAME。
 * 返回字段：id（标识）、name（名称）、parentSubsystemNodeId（父级子系统节点标识）、viewport（视口）、nodes（节点集合）、edges（连线集合）。
 */
function createEmptyCanvas(id = ROOT_CANVAS_ID, name = ROOT_CANVAS_NAME) {
  /**
   * Create empty canvas.
   * Return case: an object with id, name, parentSubsystemNodeId, viewport, nodes, edges.
   */
  return {
    id,
    name,
    parentSubsystemNodeId: null,
    viewport: { scale: 1, offsetX: 0, offsetY: 0 },
    nodes: [],
    edges: []
  };
}

/**
 * 规范化画布（normalizeCanvas）。
 * @param canvas 画布。
 * @param fallbackId 回退值标识；省略时使用 ROOT_CANVAS_ID。
 * 返回字段：id（标识）、name（名称）、parentSubsystemNodeId（父级子系统节点标识）、viewport（视口）。
 */
function normalizeCanvas(canvas, fallbackId = ROOT_CANVAS_ID) {
  /**
   * Normalize canvas.
   * Return case: an object with id, name, parentSubsystemNodeId, viewport; spread fields preserve the supplied base record.
   * Delegates to isPlainObject, clone, normalizeCanvasItems.
   */
  const safeCanvas = isPlainObject(canvas) ? clone(canvas) : {};
  const items = normalizeCanvasItems(safeCanvas.nodes, safeCanvas.edges);

  return {
    id: safeCanvas.id ?? fallbackId,
    name: safeCanvas.name ?? (fallbackId === ROOT_CANVAS_ID ? ROOT_CANVAS_NAME : '未命名画布'),
    parentSubsystemNodeId: safeCanvas.parentSubsystemNodeId ?? null,
    viewport: {
      scale: safeCanvas.viewport?.scale ?? 1,
      offsetX: safeCanvas.viewport?.offsetX ?? 0,
      offsetY: safeCanvas.viewport?.offsetY ?? 0
    },
    ...items
  };
}

/**
 * 构建分层快照字段集合（buildLayeredSnapshotFields）。
 * @param source 源。
 * 返回字段：rootCanvasId（根画布标识）、activeCanvasId（激活状态画布标识）、canvasTrail（画布Trail）、canvases（canvases）。
 * 分支条件：!safeCanvases；满足时进入对应处理路径。
 * 分支条件：!normalizedCanvases[rootCanvasId]；满足时进入对应处理路径。
 * 后续分支条件：normalizedTrail[normalizedTrail.length - 1] !== activeCanvasId；按函数中的先后顺序参与处理。
 * 成员写入：normalizedCanvases[rootCanvasId]；调用时需考虑这些状态变更。
 */
function buildLayeredSnapshotFields(source) {
  /**
   * Build layered snapshot fields.
   * Return case: an object with rootCanvasId, activeCanvasId, canvasTrail, canvases.
   * Updates member state: normalizedCanvases[], normalizedTrail.
   * Delegates to isPlainObject, createEmptyCanvas, normalizeCanvasItems.
   * Delegates to toSafeArray, normalizedTrail.push.
   */
  const safeSource = isPlainObject(source) ? source : {};
  const safeCanvases = isPlainObject(safeSource.canvases) ? safeSource.canvases : null;

  if (!safeCanvases) {
    const rootCanvas = createEmptyCanvas();
    Object.assign(rootCanvas, normalizeCanvasItems(safeSource.modelNodes, safeSource.modelEdges));

    return {
      rootCanvasId: ROOT_CANVAS_ID,
      activeCanvasId: ROOT_CANVAS_ID,
      canvasTrail: [ROOT_CANVAS_ID],
      canvases: {
        [ROOT_CANVAS_ID]: rootCanvas
      }
    };
  }

  const rootCanvasId = safeSource.rootCanvasId ?? ROOT_CANVAS_ID;
  const normalizedCanvases = {};

  Object.entries(safeCanvases).forEach(([canvasId, canvas]) => {
    normalizedCanvases[canvasId] = normalizeCanvas(canvas, canvasId);
  });

  if (!normalizedCanvases[rootCanvasId]) {
    normalizedCanvases[rootCanvasId] = createEmptyCanvas(rootCanvasId);
  }

  const activeCanvasId = normalizedCanvases[safeSource.activeCanvasId]
    ? safeSource.activeCanvasId
    : rootCanvasId;
  const canvasTrail = toSafeArray(safeSource.canvasTrail)
    .filter((canvasId) => typeof canvasId === 'string' && normalizedCanvases[canvasId]);
  const normalizedTrail = canvasTrail.length > 0 ? canvasTrail : [rootCanvasId];

  if (normalizedTrail[normalizedTrail.length - 1] !== activeCanvasId) {
    normalizedTrail.push(activeCanvasId);
  }

  return {
    rootCanvasId,
    activeCanvasId,
    canvasTrail: normalizedTrail,
    canvases: normalizedCanvases
  };
}

/**
 * 创建工作台快照（createWorkbenchSnapshot）。
 * @param state 状态。
 * 返回路径：clone({ version: safeState.version ?? 1, modelNodes, modelEdges, nodeSeq: safeState.nodeSeq ?? inferLayeredSequence(laye。
 * 分支条件：layeredFields.canvases[layeredFields.activeCanvasId]；满足时进入对应处理路径。
 * 成员写入：layeredFields.canvases[layeredFields.activeCanvasId].viewport；调用时需考虑这些状态变更。
 */
export function createWorkbenchSnapshot(state) {
  /**
   * Create workbench snapshot.
   * Return case: the result of clone.
   * Updates member state: layeredFields.canvases[].viewport.
   * Delegates to isPlainObject, clone, buildLayeredSnapshotFields.
   * Delegates to createEmptyCanvas, inferLayeredSequence, normalizeSimulationConfig.
   * Delegates to normalizeSimulationRequestSteps, toSafeArray.
   */
  const safeState = isPlainObject(state) ? clone(state) : {};
  const layeredFields = buildLayeredSnapshotFields(safeState);
  const activeCanvasViewport = layeredFields.canvases[layeredFields.activeCanvasId]?.viewport ?? {};
  if (layeredFields.canvases[layeredFields.activeCanvasId]) {
    layeredFields.canvases[layeredFields.activeCanvasId].viewport = {
      scale: Number.isFinite(safeState.canvasScale) ? safeState.canvasScale : (activeCanvasViewport.scale ?? 1),
      offsetX: Number.isFinite(safeState.canvasOffsetX) ? safeState.canvasOffsetX : (activeCanvasViewport.offsetX ?? 0),
      offsetY: Number.isFinite(safeState.canvasOffsetY) ? safeState.canvasOffsetY : (activeCanvasViewport.offsetY ?? 0)
    };
  }
  const activeCanvas = layeredFields.canvases[layeredFields.activeCanvasId] ?? createEmptyCanvas(
    layeredFields.activeCanvasId,
    layeredFields.activeCanvasId === layeredFields.rootCanvasId ? ROOT_CANVAS_NAME : '未命名画布'
  );
  const modelNodes = activeCanvas.nodes;
  const modelEdges = activeCanvas.edges;

  return clone({
    version: safeState.version ?? 1,
    modelNodes,
    modelEdges,
    nodeSeq: safeState.nodeSeq ?? inferLayeredSequence(layeredFields.canvases, 'nodes', 'node'),
    edgeSeq: safeState.edgeSeq ?? inferLayeredSequence(layeredFields.canvases, 'edges', 'edge'),
    rootCanvasId: layeredFields.rootCanvasId,
    activeCanvasId: layeredFields.activeCanvasId,
    canvasTrail: layeredFields.canvasTrail,
    canvases: layeredFields.canvases,
    activeLineType: safeState.activeLineType ?? 'normal',
    taskName: typeof safeState.taskName === 'string' ? safeState.taskName : '',
    workspaceSource: typeof safeState.workspaceSource === 'string' ? safeState.workspaceSource : '',
    simulationConfig: normalizeSimulationConfig(safeState.simulationConfig),
    simulationRequestSteps: normalizeSimulationRequestSteps(safeState.simulationRequestSteps),
    faultedBlks: toSafeArray(safeState.faultedBlks),
    importedFaultModels: toSafeArray(safeState.importedFaultModels),
    faultInstances: toSafeArray(safeState.faultInstances),
    faultTags: toSafeArray(safeState.faultTags),
    faultInjectionLinks: toSafeArray(safeState.faultInjectionLinks),
    diagnosticModel: isPlainObject(safeState.diagnosticModel) ? clone(safeState.diagnosticModel) : null,
    diagnosticTestPoints: toSafeArray(safeState.diagnosticTestPoints),
    testPoints: toSafeArray(safeState.testPoints),
    manualDiagnosticTestPoints: toSafeArray(safeState.manualDiagnosticTestPoints),
    installedDiagnosticTestPointIds: toSafeArray(safeState.installedDiagnosticTestPointIds),
    diagnosticTestPointManualCleared: Boolean(safeState.diagnosticTestPointManualCleared)
  });
}

/**
 * restore工作台快照（restoreWorkbenchSnapshot）。
 * @param snapshot 快照。
 * 返回路径：clone({ version: safeSnapshot.version ?? 1, modelNodes, modelEdges, nodeSeq: safeSnapshot.nodeSeq ?? inferLayeredSequenc。
 */
export function restoreWorkbenchSnapshot(snapshot) {
  /**
   * Restore workbench snapshot.
   * Return case: the result of clone.
   * Delegates to isPlainObject, clone, buildLayeredSnapshotFields.
   * Delegates to createEmptyCanvas, inferLayeredSequence, normalizeSimulationConfig.
   * Delegates to normalizeSimulationRequestSteps, toSafeArray.
   */
  const safeSnapshot = isPlainObject(snapshot) ? clone(snapshot) : {};
  const layeredFields = buildLayeredSnapshotFields(safeSnapshot);
  const activeCanvas = layeredFields.canvases[layeredFields.activeCanvasId] ?? createEmptyCanvas(
    layeredFields.activeCanvasId,
    layeredFields.activeCanvasId === layeredFields.rootCanvasId ? ROOT_CANVAS_NAME : '未命名画布'
  );
  const modelNodes = activeCanvas.nodes;
  const modelEdges = activeCanvas.edges;

  return clone({
    version: safeSnapshot.version ?? 1,
    modelNodes,
    modelEdges,
    nodeSeq: safeSnapshot.nodeSeq ?? inferLayeredSequence(layeredFields.canvases, 'nodes', 'node'),
    edgeSeq: safeSnapshot.edgeSeq ?? inferLayeredSequence(layeredFields.canvases, 'edges', 'edge'),
    rootCanvasId: layeredFields.rootCanvasId,
    activeCanvasId: layeredFields.activeCanvasId,
    canvasTrail: layeredFields.canvasTrail,
    canvases: layeredFields.canvases,
    activeLineType: safeSnapshot.activeLineType ?? 'normal',
    taskName: typeof safeSnapshot.taskName === 'string' ? safeSnapshot.taskName : '',
    workspaceSource: typeof safeSnapshot.workspaceSource === 'string' ? safeSnapshot.workspaceSource : '',
    simulationConfig: normalizeSimulationConfig(safeSnapshot.simulationConfig),
    simulationRequestSteps: normalizeSimulationRequestSteps(safeSnapshot.simulationRequestSteps),
    faultedBlks: toSafeArray(safeSnapshot.faultedBlks),
    importedFaultModels: toSafeArray(safeSnapshot.importedFaultModels),
    faultInstances: toSafeArray(safeSnapshot.faultInstances),
    faultTags: toSafeArray(safeSnapshot.faultTags),
    faultInjectionLinks: toSafeArray(safeSnapshot.faultInjectionLinks),
    diagnosticModel: isPlainObject(safeSnapshot.diagnosticModel) ? clone(safeSnapshot.diagnosticModel) : null,
    diagnosticTestPoints: toSafeArray(safeSnapshot.diagnosticTestPoints),
    testPoints: toSafeArray(safeSnapshot.testPoints),
    manualDiagnosticTestPoints: toSafeArray(safeSnapshot.manualDiagnosticTestPoints),
    installedDiagnosticTestPointIds: toSafeArray(safeSnapshot.installedDiagnosticTestPointIds),
    diagnosticTestPointManualCleared: Boolean(safeSnapshot.diagnosticTestPointManualCleared)
  });
}
