// 模块定位：src/services/backendStepSimulationRuntime.js。
// 公开接口：appendBackendSimulationChunk、installBackendStepSimulationRuntime。
// 依赖入口：./multimeterMeasurementService.js、./rfComplexEnvelopeWaveform.js。
import {
  getMultimeterMeasurementKind,
  getMultimeterTargetKind,
  normalizeMultimeterBinding,
  evaluateMultimeterLeads
} from './multimeterMeasurementService.js';
import { reconstructRealRfSample } from './rfComplexEnvelopeWaveform.js';

/**
 * 默认采样限制（DEFAULT_SAMPLE_LIMIT）。
 * 初始值：1000。
 */
const DEFAULT_SAMPLE_LIMIT = 1000;
/**
 * 最大值后端阶跃批次（MAX_BACKEND_STEP_BATCH）。
 * 初始值：100000。
 */
const MAX_BACKEND_STEP_BATCH = 100000;
/**
 * 后端视图刷新INTERVALMS（BACKEND_VIEW_REFRESH_INTERVAL_MS）。
 * 初始值：100。
 */
const BACKEND_VIEW_REFRESH_INTERVAL_MS = 100;

/**
 * 获取Requested后端阶跃批次（getRequestedBackendStepBatch）。
 * @param sim 仿真。
 * @param state 状态；省略时使用 {}。
 * 返回路径：1。
 * 返回路径：Math.min(MAX_BACKEND_STEP_BATCH, Math.max(1, requested))。
 * 分支条件：!Number.isFinite(requested)；满足时进入对应处理路径。
 */
function getRequestedBackendStepBatch(sim, state = {}) {
  /**
   * Resolve requested backend step batch.
   * Return case: 1.
   * Return case: the result of Math.min.
   * Early exit when !Number.isFinite(requested): 1.
   */
  const requested = Number.parseInt(sim?.requestSteps ?? state?.simulationRequestSteps, 10);
  if (!Number.isFinite(requested)) {
    return 1;
  }
  return Math.min(MAX_BACKEND_STEP_BATCH, Math.max(1, requested));
}

/**
 * 获取后端Api（getBackendApi）。
 * @param target 目标。
 * 返回路径：target.__GZ_BACKEND_SIMULATION__。
 */
function getBackendApi(target) {
  /**
   * Resolve backend api.
   * Return case: target.__GZ_BACKEND_SIMULATION__.
   */
  return target.__GZ_BACKEND_SIMULATION__;
}

/**
 * 获取仿真状态（getSimulationState）。
 * @param target 目标。
 * 返回路径：target.__GZ_SIM__。
 */
function getSimulationState(target) {
  /**
   * Resolve simulation state.
   * Return case: target.__GZ_SIM__.
   */
  return target.__GZ_SIM__;
}

/**
 * 获取工作台状态（getWorkbenchState）。
 * @param target 目标。
 * 返回路径：target.__GZ_STATE__ ?? {}。
 */
function getWorkbenchState(target) {
  /**
   * Resolve workbench state.
   * Return case: target.__GZ_STATE__ ?? {}.
   */
  return target.__GZ_STATE__ ?? {};
}

/**
 * 观测签名（observationSignature）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：JSON.stringify(points)。
 */
function observationSignature(state = {}) {
  /**
   * Coordinate observation signature.
   * Return case: serialized JSON text.
   * Delegates to pointLists.flatMap.
   */
  const pointLists = [
    state.manualDiagnosticTestPoints,
    state.diagnosticTestPoints,
    state.testPoints,
    state.diagnosticModel?.testPoints,
    state.activeModelPackage?.diagnosticModel?.testPoints
  ];
  const points = pointLists
    .flatMap((items) => Array.isArray(items) ? items : [])
    .map((point) => ({
      id: String(point?.pointId ?? point?.id ?? ''),
      edgeId: String(point?.edgeId ?? point?.edgeID ?? point?.targetEdgeId ?? point?.targetId ?? ''),
      sourceNodeId: String(point?.measurementSourceNodeId ?? point?.sourceNodeId ?? point?.nodeId ?? ''),
      sourcePortIndex: Number(point?.measurementSourcePortIndex ?? point?.sourcePortIndex ?? 0) || 0
    }))
    .filter((point) => point.id || point.edgeId || point.sourceNodeId)
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  return JSON.stringify(points);
}

/**
 * 追加Limited采样（pushLimitedSample）。
 * @param list 列表。
 * @param sample 采样。
 * @param limit 限制；省略时使用 DEFAULT_SAMPLE_LIMIT。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：list.length > limit；满足时进入对应处理路径。
 */
function pushLimitedSample(list, sample, limit = DEFAULT_SAMPLE_LIMIT) {
  /**
   * Coordinate push limited sample.
   * Updates member state: list.
   * Delegates to list.push, list.splice.
   */
  list.push(sample);
  if (list.length > limit) {
    list.splice(0, list.length - limit);
  }
}

/**
 * 追加复数频谱采样（pushComplexSpectrumSample）。
 * @param list 列表。
 * @param sample 采样。
 * @param limit 限制。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：list.length < limit；满足时进入对应处理路径。
 * 成员写入：list[start]；调用时需考虑这些状态变更。
 */
function pushComplexSpectrumSample(list, sample, limit) {
  /**
   * Coordinate push complex spectrum sample.
   * Return case: undefined.
   * Updates member state: list, list[].
   * Delegates to list.push.
   */
  if (list.length < limit) {
    list.push(sample);
    return;
  }
  const start = Number.isInteger(list.__gzComplexSpectrumRingStart)
    ? list.__gzComplexSpectrumRingStart
    : 0;
  list[start] = sample;
  Object.defineProperty(list, '__gzComplexSpectrumRingStart', {
    value: (start + 1) % limit,
    writable: true,
    configurable: true,
    enumerable: false
  });
}

/**
 * 频谱Analysis采样限制（spectrumAnalysisSampleLimit）。
 * @param node 节点。
 * 返回路径：Math.min(Math.max(Number.isFinite(requested) ? requested : 1024, 16), 1048576)。
 */
function spectrumAnalysisSampleLimit(node) {
  /**
   * Coordinate spectrum analysis sample limit.
   * Return case: the result of Math.min.
   */
  const requested = Math.round(Number(node?.props?.fftSize));
  // The spectrum analyzer keeps one FFT-sized ring capture.  This preserves
  // the original simulation timebase without allowing an unbounded history.
  return Math.min(Math.max(Number.isFinite(requested) ? requested : 1024, 16), 1048576);
}

/**
 * 工作台项集合（workbenchItems）。
 * @param state 状态。
 * @param key 键。
 * 返回路径：Array.from(new Map(items.filter((item) => item?.id).map((item) => [item.id, item])).values())。
 */
function workbenchItems(state, key) {
  /**
   * Coordinate workbench items.
   * Return case: the result of Array.from.
   * Delegates to items.filter.
   */
  const fallbackKey = key === 'modelNodes' ? 'nodes' : key === 'modelEdges' ? 'edges' : key;
  const canvasKey = key === 'modelNodes' ? 'nodes' : key === 'modelEdges' ? 'edges' : key;
  const items = [
    ...(Array.isArray(state?.[key]) ? state[key] : []),
    ...(Array.isArray(state?.[fallbackKey]) ? state[fallbackKey] : []),
    ...Object.values(state?.canvases ?? {}).flatMap((canvas) => (
      Array.isArray(canvas?.[canvasKey]) ? canvas[canvasKey] : []
    ))
  ];
  return Array.from(new Map(items.filter((item) => item?.id).map((item) => [item.id, item])).values());
}

/**
 * 输出端口集合面向节点（outputPortsForNode）。
 * @param node 节点。
 * 返回路径：candidates.find((ports) => Array.isArray(ports) && ports.length) ?? []。
 */
function outputPortsForNode(node) {
  /**
   * Coordinate output ports for node.
   * Return case: candidates.find((ports) => Array.isArray(ports) && ports.length) ?? [].
   * Delegates to candidates.find.
   */
  const candidates = [
    node?.outputs,
    node?.props?.outputs,
    node?.pythonBinding?.portMapping?.outputs
  ];
  return candidates.find((ports) => Array.isArray(ports) && ports.length) ?? [];
}

/**
 * 复制运行态信号（cloneRuntimeSignal）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value.map(cloneRuntimeSignal) : value。
 */
function cloneRuntimeSignal(value) {
  /**
   * Copy runtime signal.
   * Return case: the mapped collection or the value value.
   * Delegates to value.map.
   */
  return Array.isArray(value)
    ? value.map(cloneRuntimeSignal)
    : value;
}

/**
 * 输出信号面向端口（outputSignalForPort）。
 * @param outputs 输出集合。
 * @param node 节点。
 * @param portIndex 端口索引；省略时使用 0。
 * 返回路径：index === 0 ? cloneRuntimeSignal(outputs) : undefined。
 * 返回路径：undefined。
 * 分支条件：Array.isArray(outputs) || Number.isFinite(Number(outputs))；满足时进入对应处理路径。
 * 分支条件：!outputs || typeof outputs !== 'object'；满足时进入对应处理路径。
 * 后续分支条件：Object.prototype.hasOwnProperty.call(outputs, key)；按函数中的先后顺序参与处理。
 */
function outputSignalForPort(outputs, node, portIndex = 0) {
  /**
   * Coordinate output signal for port.
   * Return case: the result of cloneRuntimeSignal or the undefined value.
   * Return case: the undefined value.
   * Return case: the result of cloneRuntimeSignal.
   * Early exit when Array.isArray(outputs) || Number.isFinite(Number(outputs)): the result of cloneRuntimeSignal or the undefined value.
   * Early exit when !outputs || typeof outputs !== 'object': the undefined value.
   * Early exit when Object.prototype.hasOwnProperty.call(outputs, key): the result of cloneRuntimeSignal.
   * Delegates to cloneRuntimeSignal, outputPortsForNode.
   */
  const index = Math.max(0, Math.trunc(Number(portIndex) || 0));
  if (Array.isArray(outputs) || Number.isFinite(Number(outputs))) {
    return index === 0 ? cloneRuntimeSignal(outputs) : undefined;
  }
  if (!outputs || typeof outputs !== 'object') {
    return undefined;
  }

  const port = outputPortsForNode(node)[index];
  const candidates = [
    port?.varName,
    port?.name,
    port?.key,
    port?.portId,
    port?.id,
    port?.displayName,
    port?.label,
    port?.pythonVariable,
    index === 0 ? 'output' : `output-${index + 1}`,
    `output-${index}`,
    index === 0 ? 'out' : '',
    index === 0 ? 'value' : ''
  ].filter(Boolean);

  for (const key of candidates) {
    if (Object.prototype.hasOwnProperty.call(outputs, key)) {
      return cloneRuntimeSignal(outputs[key]);
    }
  }
  return cloneRuntimeSignal(Object.values(outputs)[index]);
}

/**
 * ordered后端节点输出集合（orderedBackendNodeOutputs）。
 * @param outputs 输出集合。
 * @param node 节点。
 * 返回路径：[cloneRuntimeSignal(outputs)]。
 * 返回路径：[]。
 * 分支条件：Array.isArray(outputs) || Number.isFinite(Number(outputs))；满足时进入对应处理路径。
 * 分支条件：!outputs || typeof outputs !== 'object'；满足时进入对应处理路径。
 */
function orderedBackendNodeOutputs(outputs, node) {
  /**
   * Coordinate ordered backend node outputs.
   * Return case: an array of 1 entries.
   * Return case: an empty array.
   * Return case: the result of Array.from.
   * Early exit when Array.isArray(outputs) || Number.isFinite(Number(outputs)): an array of 1 entries.
   * Early exit when !outputs || typeof outputs !== 'object': an empty array.
   * Delegates to cloneRuntimeSignal, outputPortsForNode.
   */
  if (Array.isArray(outputs) || Number.isFinite(Number(outputs))) {
    return [cloneRuntimeSignal(outputs)];
  }
  if (!outputs || typeof outputs !== 'object') {
    return [];
  }
  const ports = outputPortsForNode(node);
  const count = ports.length || Object.keys(outputs).length;
  return Array.from({ length: count }, (_, index) => outputSignalForPort(outputs, node, index));
}

/**
 * 同步后端运行态状态（syncBackendRuntimeState）。
 * @param target 目标。
 * @param componentSteps 组件步数。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!sim || !latestStep；满足时进入对应处理路径。
 * 分支条件：!stepOutputs || typeof stepOutputs !== 'object'；满足时进入对应处理路径。
 * 成员写入：sim.actual、runtimeBucket.nodeStates、runtimeBucket.edgeStates；调用时需考虑这些状态变更。
 */
function syncBackendRuntimeState(target, componentSteps) {
  /**
   * Synchronize backend runtime state.
   * Return case: undefined.
   * Early exit when !sim || !latestStep: undefined.
   * Early exit when !stepOutputs || typeof stepOutputs !== 'object': undefined.
   * Updates member state: sim.actual, runtimeBucket.nodeStates, runtimeBucket.edgeStates.
   * Delegates to getSimulationState, componentSteps.at, getWorkbenchState.
   * Delegates to workbenchItems, nodes.map, edges.forEach.
   */
  const sim = getSimulationState(target);
  const latestStep = componentSteps.at(-1);
  if (!sim || !latestStep) {
    return;
  }

  const state = getWorkbenchState(target);
  const nodes = workbenchItems(state, 'modelNodes');
  const edges = workbenchItems(state, 'modelEdges');
  const nodesById = new Map(nodes.map((node) => [node.id, node]));

  const runtimeBucket = sim.actual ??= {};
  runtimeBucket.nodeStates ??= {};
  runtimeBucket.edgeStates ??= {};
  const stepOutputs = latestStep?.actual;
  if (!stepOutputs || typeof stepOutputs !== 'object') {
    return;
  }

  Object.entries(stepOutputs).forEach(([nodeId, outputs]) => {
    /**
     * Callback within syncBackendRuntimeState for the enclosing operation.
     * @param [nodeId, outputs] [node id, outputs] supplied by the caller.
     * @returns undefined.
     * Early exit when !orderedOutputs.length: undefined.
     * Updates member state: runtimeBucket.nodeStates[], nodeState.lastOutputs, nodeState.lastOutput.
     * Delegates to orderedBackendNodeOutputs, nodesById.get, orderedOutputs.map.
     */
    const orderedOutputs = orderedBackendNodeOutputs(outputs, nodesById.get(nodeId));
    if (!orderedOutputs.length) {
      return;
    }
    const nodeState = runtimeBucket.nodeStates[nodeId] ??= {};
    nodeState.lastOutputs = orderedOutputs.map(cloneRuntimeSignal);
    nodeState.lastOutput = cloneRuntimeSignal(orderedOutputs[0]);
  });

  edges.forEach((edge) => {
    /**
     * Callback for edges.forEach within syncBackendRuntimeState.
     * @param edge Connection record joining source and target ports.
     * @returns undefined.
     * Early exit when value === undefined: undefined.
     * Updates member state: runtimeBucket.edgeStates[], edgeState.lastOutput.
     * Delegates to cloneRuntimeSignal.
     */
    const sourceState = runtimeBucket.nodeStates[edge.sourceNodeId];
    const portIndex = Math.max(0, Math.trunc(Number(edge.sourcePortIndex) || 0));
    const value = sourceState?.lastOutputs?.[portIndex];
    if (value === undefined) {
      return;
    }
    const edgeState = runtimeBucket.edgeStates[edge.id] ??= {};
    edgeState.lastOutput = cloneRuntimeSignal(value);
  });
}

/**
 * 输出值面向端口（outputValueForPort）。
 * @param outputs 输出集合。
 * @param node 节点。
 * @param portIndex 端口索引；省略时使用 0。
 * @param vectorIndex 向量索引；省略时使用 null。
 * 返回路径：Number.isFinite(value) ? value : NaN。
 */
function outputValueForPort(outputs, node, portIndex = 0, vectorIndex = null) {
  /**
   * Coordinate output value for port.
   * Return case: the value value or the na n value.
   * Delegates to outputSignalForPort.
   */
  const signal = outputSignalForPort(outputs, node, portIndex);
  const selected = Array.isArray(signal)
    ? signal[Math.max(0, Math.trunc(Number(vectorIndex) || 0))]
    : signal;
  const value = Number(selected);
  return Number.isFinite(value) ? value : NaN;
}

/**
 * 复数包络值面向端口（complexEnvelopeValueForPort）。
 * @param outputs 输出集合。
 * @param node 节点。
 * @param portIndex 端口索引；省略时使用 0。
 * @param vectorIndex 向量索引；省略时使用 0。
 * 返回路径：Array.isArray(signal) ? signal[Math.min(Math.max(0, Math.trunc(Number(vectorIndex) || 0)), Math.max(0, signal.length - 1。
 */
function complexEnvelopeValueForPort(outputs, node, portIndex = 0, vectorIndex = 0) {
  /**
   * Coordinate complex envelope value for port.
   * Return case: signal[Math.min(Math.max(0, Math.trunc(Number(vectorIndex) || 0)), Math.max(0, signal.length - 1))] or the signal value.
   * Delegates to outputSignalForPort.
   */
  const signal = outputSignalForPort(outputs, node, portIndex);
  return Array.isArray(signal)
    ? signal[Math.min(Math.max(0, Math.trunc(Number(vectorIndex) || 0)), Math.max(0, signal.length - 1))]
    : signal;
}

/**
 * 所选Instrument向量索引（selectedInstrumentVectorIndex）。
 * @param node 节点。
 * 返回路径：Number.isFinite(selectedChannel) && selectedChannel > 0 ? selectedChannel - 1 : 0。
 */
function selectedInstrumentVectorIndex(node) {
  /**
   * Coordinate selected instrument vector index.
   * Return case: selectedChannel - 1 or 0.
   */
  const selectedChannel = Math.trunc(Number(node?.props?.vectorChannel));
  return Number.isFinite(selectedChannel) && selectedChannel > 0 ? selectedChannel - 1 : 0;
}

/**
 * 解析Instrument输出源（resolveInstrumentOutputSource）。
 * @param edge 连线。
 * @param state 状态。
 * @param nodesById 节点集合按标识。
 * 返回字段：nodeId（节点标识）、node（节点）、portIndex（端口索引）。
 * 分支条件：node?.type !== 'subsystem_block'；满足时进入对应处理路径。
 * 分支条件：output?.componentNodeId；满足时进入对应处理路径。
 * 后续分支条件：!mapping?.sourceNodeId；按函数中的先后顺序参与处理。
 */
function resolveInstrumentOutputSource(edge, state, nodesById) {
  /**
   * Resolve instrument output source.
   * Return case: an object with nodeId, node, portIndex.
   * Early exit when node?.type !== 'subsystem_block': an object with nodeId, node, portIndex.
   * Early exit when !mapping?.sourceNodeId: an object with nodeId, node, portIndex.
   * Updates member state: visited.
   * Delegates to visited.has, visited.add, nodesById.get.
   */
  let nodeId = String(edge?.sourceNodeId ?? '');
  let portIndex = Math.max(0, Math.trunc(Number(edge?.sourcePortIndex) || 0));
  const visited = new Set();

  // The backend executes the components inside a subsystem, not the visual
  // subsystem shell. Follow its output-interface mapping to the executable
  // component whose output is present in componentOutputs.
  while (nodeId && !visited.has(`${nodeId}:${portIndex}`)) {
    visited.add(`${nodeId}:${portIndex}`);
    const node = nodesById.get(nodeId);
    if (node?.type !== 'subsystem_block') {
      return { nodeId, node, portIndex };
    }

    const output = node?.props?.interface?.outputs?.[portIndex];
    if (output?.componentNodeId) {
      nodeId = String(output.componentNodeId);
      portIndex = Math.max(0, Math.trunc(Number(output.componentPortIndex) || 0));
      continue;
    }

    const childCanvas = state?.canvases?.[node.targetCanvasId];
    const boundary = (childCanvas?.nodes ?? []).find((item) => (
      item?.type === 'subsystem_out_port'
      && (
        String(item?.props?.interfacePortId ?? '') === String(output?.id ?? '')
        || Number(item?.props?.order) === Number(output?.order ?? portIndex)
      )
    ));
    const mapping = boundary && (childCanvas?.edges ?? []).find((item) => item?.targetNodeId === boundary.id);
    if (!mapping?.sourceNodeId) {
      return { nodeId, node, portIndex };
    }
    nodeId = String(mapping.sourceNodeId);
    portIndex = Math.max(0, Math.trunc(Number(mapping.sourcePortIndex) || 0));
  }

  return { nodeId, node: nodesById.get(nodeId), portIndex };
}

/**
 * 万用表目标面向（multimeterTargetFor）。
 * @param node 节点。
 * @param nodesById 节点集合按标识。
 * @param edgesById 连线集合按标识。
 * 返回路径：null。
 * 返回路径：binding.measurementTargetKind === 'edge' ? edgesById.get(binding.measurementTargetId) ?? null : nodesById.get(binding.me。
 * 分支条件：!binding.measurementTargetId；满足时进入对应处理路径。
 */
function multimeterTargetFor(node, nodesById, edgesById) {
  /**
   * Coordinate multimeter target for.
   * Return case: null.
   * Return case: edgesById.get(binding.measurementTargetId) ?? null or nodesById.get(binding.measurementTargetId) ?? null.
   * Early exit when !binding.measurementTargetId: null.
   * Delegates to normalizeMultimeterBinding, edgesById.get, nodesById.get.
   */
  const binding = normalizeMultimeterBinding(node?.props);
  if (!binding.measurementTargetId) return null;
  return binding.measurementTargetKind === 'edge'
    ? edgesById.get(binding.measurementTargetId) ?? null
    : nodesById.get(binding.measurementTargetId) ?? null;
}

/**
 * 万用表节点Reading（multimeterNodeReading）。
 * @param stepOutputs 阶跃输出集合。
 * @param node 节点。
 * @param mode 模式。
 * @param incomingEdges incoming连线集合；省略时使用 []。
 * @param nodesById 节点集合按标识。
 * @param state 状态。
 * 返回路径：1。
 * 返回路径：NaN。
 * 分支条件：kind === 'resistance' || kind === 'continuity'；满足时进入对应处理路径。
 * 分支条件：!incoming；满足时进入对应处理路径。
 */
function multimeterNodeReading(stepOutputs, node, mode, incomingEdges = [], nodesById, state) {
  /**
   * Coordinate multimeter node reading.
   * Return case: 1.
   * Return case: the na n value.
   * Return case: the result of outputValueForPort.
   * Early exit when kind === 'resistance' || kind === 'continuity': 1.
   * Early exit when !incoming: the na n value.
   * Delegates to getMultimeterMeasurementKind, incomingEdges.filter, resolveInstrumentOutputSource.
   * Delegates to outputValueForPort.
   */
  const kind = getMultimeterMeasurementKind(mode);
  if (kind === 'resistance' || kind === 'continuity') {
    return 1;
  }
  const incoming = incomingEdges
    .filter((edge) => edge.targetNodeId === node?.id)
    .sort((left, right) => (left.targetPortIndex ?? 0) - (right.targetPortIndex ?? 0))[0];
  if (!incoming) return NaN;
  const source = resolveInstrumentOutputSource(incoming, state, nodesById);
  return outputValueForPort(
    stepOutputs?.[source.nodeId],
    source.node,
    source.portIndex
  );
}

/**
 * 万用表LeadPair面向（multimeterLeadPairFor）。
 * @param node 节点。
 * @param nodes 节点集合。
 * @param edges 连线集合。
 * 返回路径：evaluateMultimeterLeads({ positiveLead: node?.props?.positiveLead, negativeLead: node?.props?.negativeLead }, nodes, edg。
 */
function multimeterLeadPairFor(node, nodes, edges) {
  /**
   * Coordinate multimeter lead pair for.
   * Return case: the result of evaluateMultimeterLeads.
   * Delegates to evaluateMultimeterLeads.
   */
  return evaluateMultimeterLeads({
    positiveLead: node?.props?.positiveLead,
    negativeLead: node?.props?.negativeLead
  }, nodes, edges);
}

/**
 * 万用表LeadReading（multimeterLeadReading）。
 * @param stepOutputs 阶跃输出集合。
 * @param pair pair。
 * @param mode 模式。
 * @param nodesById 节点集合按标识。
 * @param edges 连线集合。
 * @param state 状态。
 * 返回路径：NaN。
 * 返回路径：Number.isFinite(value) ? value * pair.polarity : NaN。
 * 分支条件：!pair?.valid；满足时进入对应处理路径。
 * 分支条件：kind === 'current'；满足时进入对应处理路径。
 * 后续分支条件：pair.targetKind !== 'edge'；按函数中的先后顺序参与处理。
 * 后续分支条件：pair.targetKind !== 'component'；按函数中的先后顺序参与处理。
 * 后续分支条件：kind === 'resistance' || kind === 'continuity'；按函数中的先后顺序参与处理。
 */
function multimeterLeadReading(stepOutputs, pair, mode, nodesById, edges, state) {
  /**
   * Coordinate multimeter lead reading.
   * Return case: the na n value.
   * Return case: value * pair.polarity or the na n value.
   * Return case: pair.polarity.
   * Early exit when !pair?.valid: the na n value.
   * Early exit when pair.targetKind !== 'edge': the na n value.
   * Early exit when pair.targetKind !== 'component': the na n value.
   * Delegates to getMultimeterMeasurementKind, edges.find, resolveInstrumentOutputSource.
   * Delegates to outputValueForPort, edges.filter.
   */
  if (!pair?.valid) return NaN;
  const kind = getMultimeterMeasurementKind(mode);
  if (kind === 'current') {
    if (pair.targetKind !== 'edge') return NaN;
    const edge = edges.find((item) => item.id === pair.edgeId);
    const source = resolveInstrumentOutputSource(edge, state, nodesById);
    const value = outputValueForPort(stepOutputs?.[source.nodeId], source.node, source.portIndex);
    return Number.isFinite(value) ? value * pair.polarity : NaN;
  }
  if (pair.targetKind !== 'component') return NaN;
  if (kind === 'resistance' || kind === 'continuity') return pair.polarity;
  const incoming = edges
    .filter((edge) => edge.targetNodeId === pair.componentNodeId && Number(edge.targetPortIndex ?? 0) === pair.inputPortIndex)
    .sort((left, right) => (left.id || '').localeCompare(right.id || ''))[0];
  if (!incoming) return NaN;
  const source = resolveInstrumentOutputSource(incoming, state, nodesById);
  const value = outputValueForPort(stepOutputs?.[source.nodeId], source.node, source.portIndex);
  return Number.isFinite(value) ? value * pair.polarity : NaN;
}

/**
 * 追加后端Instrument采样点集合（appendBackendInstrumentSamples）。
 * @param target 目标。
 * @param componentSteps 组件步数。
 * @param componentTimes 组件Times。
 * @param curveTimes curveTimes。
 * @param sampleLimit 采样限制。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!sim || !componentSteps.length；满足时进入对应处理路径。
 * 分支条件：!instruments.length；满足时进入对应处理路径。
 * 成员写入：sim.actual.instrumentSamples；调用时需考虑这些状态变更。
 */
function appendBackendInstrumentSamples(target, componentSteps, componentTimes, curveTimes, sampleLimit) {
  /**
   * Append backend instrument samples.
   * Return case: undefined.
   * Early exit when !sim || !componentSteps.length: undefined.
   * Early exit when !instruments.length: undefined.
   * Updates member state: sim.actual.instrumentSamples.
   * Delegates to getSimulationState, getWorkbenchState, workbenchItems.
   * Delegates to nodes.map, edges.map, nodes.filter.
   * Delegates to instruments.forEach.
   */
  const sim = getSimulationState(target);
  const state = getWorkbenchState(target);
  if (!sim || !componentSteps.length) {
    return;
  }

  const nodes = workbenchItems(state, 'modelNodes');
  const edges = workbenchItems(state, 'modelEdges');
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const edgesById = new Map(edges.map((edge) => [edge.id, edge]));
  const instruments = nodes
    .filter((node) => ['instrument_logger', 'instrument_spectrum', 'instrument_multimeter'].includes(node.type))
    .map((node) => ({
      node,
      incoming: edges
        .filter((edge) => edge.targetNodeId === node.id)
        .sort((left, right) => (left.targetPortIndex ?? 0) - (right.targetPortIndex ?? 0)),
      target: node.type === 'instrument_multimeter' ? multimeterLeadPairFor(node, nodes, edges) : null
    }))
    .filter(({ node, incoming, target }) => {
      /**
       * Callback within appendBackendInstrumentSamples for the enclosing operation.
       * @param { node, incoming, target } { node, incoming, target } supplied by the caller.
       * @returns activeEdges.length > 0 || Boolean(target?.valid) or the comparison result.
       * Delegates to incoming.filter.
       */
      const activeEdges = incoming.filter((edge) => nodesById.has(edge.sourceNodeId));
      return node.type === 'instrument_multimeter'
        ? activeEdges.length > 0 || Boolean(target?.valid)
        : activeEdges.length > 0;
    });

  if (!instruments.length) {
    return;
  }

  sim.actual.instrumentSamples ??= {};

  instruments.forEach(({ node, incoming: incomingEdges, target }) => {
    /**
     * Callback for instruments.forEach within appendBackendInstrumentSamples.
     * @param { node, incoming: incomingEdges, target } { node, incoming: incoming edges, target } supplied by the caller.
     * Updates member state: sim.actual.instrumentSamples[].
     * Delegates to resolveInstrumentOutputSource, componentSteps.forEach.
     */
    const incoming = incomingEdges[0];
    const source = resolveInstrumentOutputSource(incoming, state, nodesById);
    const actualSamples = sim.actual.instrumentSamples[node.id] ??= [];
    const spectrumOnly = node.type === 'instrument_spectrum';

    componentSteps.forEach((step, index) => {
      /**
       * Callback for componentSteps.forEach within appendBackendInstrumentSamples.
       * @param step Step supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns undefined.
       * Early exit when actualSamples.at(-1)?.t === time: undefined.
       * Delegates to actualSamples.at, incomingEdges.some, multimeterNodeReading.
       */
      const time = Number.isFinite(Number(step?.time))
        ? Number(step.time)
        : Number.isFinite(Number(componentTimes[index]))
          ? Number(componentTimes[index])
          : Number.isFinite(Number(curveTimes[index]))
            ? Number(curveTimes[index])
            : Number(sim.time || 0);
      if (actualSamples.at(-1)?.t === time) {
        return;
      }

      if (node.type === 'instrument_multimeter') {
        const hasStandardConnection = incomingEdges.some((edge) => nodesById.has(edge.sourceNodeId));
        const actual = hasStandardConnection
          ? multimeterNodeReading(step?.actual, node, node.props?.measurementMode, incomingEdges, nodesById, state)
          : multimeterLeadReading(step?.actual, target, node.props?.measurementMode, nodesById, edges, state);
        if (!Number.isFinite(actual)) return;
        pushLimitedSample(actualSamples, { t: time, actual }, sampleLimit);
        return;
      }

      const vectorIndex = spectrumOnly ? selectedInstrumentVectorIndex(node) : null;
      const rawActual = spectrumOnly
        ? complexEnvelopeValueForPort(
          step?.actual?.[source.nodeId],
          source.node,
          source.portIndex,
          vectorIndex
        )
        : undefined;
      const validComplexEnvelope = rawActual
        && typeof rawActual === 'object'
        && Number.isFinite(Number(rawActual.i))
        && Number.isFinite(Number(rawActual.q))
        && Number.isFinite(Number(rawActual.referenceFrequencyHz));
      const actual = validComplexEnvelope
        ? rawActual
        : outputValueForPort(
          step?.actual?.[source.nodeId],
          source.node,
          source.portIndex,
          vectorIndex
        );
      if (!validComplexEnvelope && !Number.isFinite(actual)) {
        return;
      }

      if (spectrumOnly) {
        const sample = { t: time, actual };
        const sampleLimit = spectrumAnalysisSampleLimit(node);
        // Every spectrum analyzer captures every simulation step and derives
        // its Fs from that timebase.  The ring retains one coherent FFT window.
        pushComplexSpectrumSample(actualSamples, sample, sampleLimit);
        return;
      }

      pushLimitedSample(actualSamples, { t: time, actual }, sampleLimit);
    });
  });
}

/**
 * 复制组件输出阶跃（cloneComponentOutputStep）。
 * @param step 阶跃。
 * 返回字段：time（时间）、actual（实际）。
 */
function cloneComponentOutputStep(step) {
  /**
   * Copy component output step.
   * Return case: an object with time, actual; spread fields preserve the supplied base record.
   */
  return {
    time: Number(step?.time ?? 0),
    actual: JSON.parse(JSON.stringify(step?.actual ?? {})),
    ...(step?.edgeValues ? { edgeValues: JSON.parse(JSON.stringify(step.edgeValues)) } : {})
  };
}

/**
 * 确保组件输出Trace（ensureComponentOutputTrace）。
 * @param sim 仿真。
 * 返回路径：sim.componentOutputs。
 * 分支条件：!sim.componentOutputs || typeof sim.componentOutputs !== 'object'；满足时进入对应处理路径。
 * 分支条件：!Array.isArray(sim.componentOutputs.time)；满足时进入对应处理路径。
 * 后续分支条件：!Array.isArray(sim.componentOutputs.steps)；按函数中的先后顺序参与处理。
 * 成员写入：sim.componentOutputs、sim.componentOutputs.time、sim.componentOutputs.steps；调用时需考虑这些状态变更。
 */
function ensureComponentOutputTrace(sim) {
  /**
   * Ensure component output trace.
   * Return case: sim.componentOutputs.
   * Updates member state: sim.componentOutputs, sim.componentOutputs.time, sim.componentOutputs.steps.
   */
  if (!sim.componentOutputs || typeof sim.componentOutputs !== 'object') {
    sim.componentOutputs = { time: [], steps: [] };
  }
  if (!Array.isArray(sim.componentOutputs.time)) {
    sim.componentOutputs.time = [];
  }
  if (!Array.isArray(sim.componentOutputs.steps)) {
    sim.componentOutputs.steps = [];
  }
  return sim.componentOutputs;
}

/**
 * 确保示波器通道Bucket（ensureScopeChannelBucket）。
 * @param runtimeBucket 运行态Bucket。
 * @param scopeId 示波器标识。
 * 返回路径：runtimeBucket.scopeSamples[scopeId]。
 * 分支条件：!runtimeBucket.scopeSamples；满足时进入对应处理路径。
 * 分支条件：!current || Array.isArray(current)；满足时进入对应处理路径。
 * 成员写入：runtimeBucket.scopeSamples、runtimeBucket.scopeSamples[scopeId]、current.ch1、current.ch2；调用时需考虑这些状态变更。
 */
function ensureScopeChannelBucket(runtimeBucket, scopeId) {
  /**
   * Ensure scope channel bucket.
   * Return case: runtimeBucket.scopeSamples[scopeId].
   * Updates member state: runtimeBucket.scopeSamples, runtimeBucket.scopeSamples[], current.ch1.
   * Updates member state: current.ch2.
   */
  if (!runtimeBucket.scopeSamples) {
    runtimeBucket.scopeSamples = {};
  }
  const current = runtimeBucket.scopeSamples[scopeId];
  if (!current || Array.isArray(current)) {
    runtimeBucket.scopeSamples[scopeId] = { ch1: [], ch2: [] };
  } else {
    current.ch1 = current.ch1 || [];
    current.ch2 = current.ch2 || [];
  }
  return runtimeBucket.scopeSamples[scopeId];
}

/**
 * 解析通道键（parseChannelKey）。
 * @param key 键。
 * 返回字段：scopeId（示波器标识）、channel（通道）。
 * 返回路径：null。
 * 分支条件：!key.endsWith('.actual')；满足时进入对应处理路径。
 * 分支条件：separatorIndex < 0；满足时进入对应处理路径。
 * 后续分支条件：!scopeId || !['ch1', 'ch2'].includes(channel)；按函数中的先后顺序参与处理。
 */
function parseChannelKey(key) {
  /**
   * Parse channel key.
   * Return case: null.
   * Return case: an object with scopeId, channel.
   * Early exit when !key.endsWith('.actual'): null.
   * Early exit when separatorIndex < 0: null.
   * Early exit when !scopeId || !['ch1', 'ch2'].includes(channel): null.
   * Delegates to key.endsWith, key.slice, measurementId.lastIndexOf.
   * Delegates to measurementId.slice.
   */
  if (!key.endsWith('.actual')) {
    return null;
  }
  const measurementId = key.slice(0, -'.actual'.length);
  const separatorIndex = measurementId.lastIndexOf('.');
  if (separatorIndex < 0) {
    return null;
  }
  const scopeId = measurementId.slice(0, separatorIndex);
  const channel = measurementId.slice(separatorIndex + 1);
  if (!scopeId || !['ch1', 'ch2'].includes(channel)) {
    return null;
  }
  return { scopeId, channel };
}

/**
 * 刷新运行态Views（refreshRuntimeViews）。
 * @param target 目标。
 * @param status 状态；省略时使用 'stepped'。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function refreshRuntimeViews(target, status = 'stepped') {
  /**
   * Refresh runtime views.
   * Delegates to syncSimulationControls, target.renderScopeWindows, target.renderMultimeterWindow.
   * Delegates to target.renderSpectrumInstrument, target.refreshDisplayConsolePanel, target.renderSimulationViewPanel.
   * Delegates to target.updateUI, target.publishSimulationRuntimeSummary.
   */
  syncSimulationControls(target);
  target.renderScopeWindows?.();
  target.renderMultimeterWindow?.();
  target.renderSpectrumInstrument?.();
  target.refreshDisplayConsolePanel?.();
  target.renderSimulationViewPanel?.();
  target.updateUI?.();
  target.publishSimulationRuntimeSummary?.(status);
}

/**
 * 集合Button启用（setButtonEnabled）。
 * @param target 目标。
 * @param id 标识。
 * @param enabled 启用。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!element；满足时进入对应处理路径。
 */
function setButtonEnabled(target, id, enabled) {
  /**
   * Set button enabled.
   * Return case: undefined.
   * Early exit when !element: undefined.
   * Delegates to target.document.getElementById, element.classList.toggle.
   */
  const element = target.document?.getElementById?.(id);
  if (!element) {
    return;
  }
  element.classList.toggle('sim-btn-disabled', !enabled);
}

/**
 * 同步仿真Controls（syncSimulationControls）。
 * @param target 目标。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!sim || !state.sysLoaded；满足时进入对应处理路径。
 * 分支条件：sim.running && !sim.paused；满足时进入对应处理路径。
 * 后续分支条件：sim.paused；按函数中的先后顺序参与处理。
 * 后续分支条件：sim.inited；按函数中的先后顺序参与处理。
 */
function syncSimulationControls(target) {
  /**
   * Synchronize simulation controls.
   * Return case: undefined.
   * Early exit when !sim || !state.sysLoaded: undefined.
   * Delegates to getSimulationState, getWorkbenchState, setButtonEnabled.
   * Delegates to target.document.getElementById.
   */
  const sim = getSimulationState(target);
  const state = getWorkbenchState(target);
  if (!sim || !state.sysLoaded) {
    return;
  }
  if (sim.running && !sim.paused) {
    setButtonEnabled(target, 'sbtn-init', false);
    setButtonEnabled(target, 'sbtn-run', false);
    setButtonEnabled(target, 'sbtn-step', false);
    setButtonEnabled(target, 'sbtn-pause', true);
    setButtonEnabled(target, 'sbtn-stop', true);
    target.document?.getElementById?.('sbtn-run')?.classList.add('active');
    return;
  }
  if (sim.paused) {
    setButtonEnabled(target, 'sbtn-init', false);
    setButtonEnabled(target, 'sbtn-run', true);
    setButtonEnabled(target, 'sbtn-step', true);
    setButtonEnabled(target, 'sbtn-pause', true);
    setButtonEnabled(target, 'sbtn-stop', true);
    target.document?.getElementById?.('sbtn-run')?.classList.remove('active');
    return;
  }
  if (sim.inited) {
    setButtonEnabled(target, 'sbtn-init', true);
    setButtonEnabled(target, 'sbtn-run', true);
    setButtonEnabled(target, 'sbtn-step', true);
    setButtonEnabled(target, 'sbtn-pause', false);
    setButtonEnabled(target, 'sbtn-stop', false);
    target.document?.getElementById?.('sbtn-run')?.classList.remove('active');
  }
}

/**
 * 重置后端运行态采样点集合（resetBackendRuntimeSamples）。
 * @param sim 仿真。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!sim；满足时进入对应处理路径。
 * 分支条件：sim.actual；满足时进入对应处理路径。
 * 后续分支条件：sim.reference；按函数中的先后顺序参与处理。
 * 成员写入：sim.actual.scopeSamples、sim.actual.instrumentSamples、sim.reference.scopeSamples、sim.reference.instrumentSamples、sim.componentOutputs、sim.spectrumSampling、sim.hasSamples；调用时需考虑这些状态变更。
 */
function resetBackendRuntimeSamples(sim) {
  /**
   * Reset backend runtime samples.
   * Return case: undefined.
   * Early exit when !sim: undefined.
   * Updates member state: sim.actual.scopeSamples, sim.actual.instrumentSamples, sim.reference.scopeSamples.
   * Updates member state: sim.reference.instrumentSamples, sim.componentOutputs, sim.spectrumSampling.
   * Updates member state: sim.hasSamples.
   */
  if (!sim) {
    return;
  }
  if (sim.actual) {
    sim.actual.scopeSamples = {};
    sim.actual.instrumentSamples = {};
  }
  if (sim.reference) {
    sim.reference.scopeSamples = {};
    sim.reference.instrumentSamples = {};
  }
  sim.componentOutputs = { time: [], steps: [] };
  sim.spectrumSampling = {};
  sim.hasSamples = false;
}

/**
 * begin后端运行Generation（beginBackendRunGeneration）。
 * @param sim 仿真。
 * 返回路径：0。
 * 返回路径：sim.backendRunGeneration。
 * 分支条件：!sim；满足时进入对应处理路径。
 * 成员写入：sim.backendRunGeneration、sim.backendStepPending；调用时需考虑这些状态变更。
 */
function beginBackendRunGeneration(sim) {
  /**
   * Coordinate begin backend run generation.
   * Return case: 0.
   * Return case: sim.backendRunGeneration.
   * Early exit when !sim: 0.
   * Updates member state: sim.backendRunGeneration, sim.backendStepPending.
   */
  if (!sim) {
    return 0;
  }
  sim.backendRunGeneration = Number(sim.backendRunGeneration || 0) + 1;
  sim.backendStepPending = false;
  return sim.backendRunGeneration;
}

/**
 * wait面向后端会话清理（waitForBackendSessionCleanup）。
 * @param sim 仿真。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!cleanup || typeof cleanup.then !== 'function'；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 */
async function waitForBackendSessionCleanup(sim) {
  /**
   * Coordinate wait for backend session cleanup.
   * Return case: undefined.
   * Early exit when !cleanup || typeof cleanup.then !== 'function': undefined.
   */
  const cleanup = sim?.backendSessionCleanup;
  if (!cleanup || typeof cleanup.then !== 'function') {
    return;
  }
  try {
    await cleanup;
  } catch {
    // Cleanup failures are already reported when the cleanup is queued.
  }
}

/**
 * queue后端会话清理（queueBackendSessionCleanup）。
 * @param sim 仿真。
 * @param api api。
 * @param sessionId 会话标识。
 * @param options 选项；省略时使用 {}。
 * 返回路径：Promise.resolve()。
 * 返回路径：cleanup。
 * 分支条件：!sim || !sessionId || !api?.deleteSession；满足时进入对应处理路径。
 * 成员写入：sim.backendSessionCleanup；调用时需考虑这些状态变更。
 */
function queueBackendSessionCleanup(sim, api, sessionId, options = {}) {
  /**
   * Coordinate queue backend session cleanup.
   * Return case: the result of Promise.resolve.
   * Return case: the cleanup value.
   * Early exit when !sim || !sessionId || !api?.deleteSession: the result of Promise.resolve.
   * Updates member state: sim.backendSessionCleanup.
   * Delegates to Promise.resolve, previousCleanup.then, cleanup.finally.
   */
  if (!sim || !sessionId || !api?.deleteSession) {
    return Promise.resolve();
  }
  const previousCleanup = Promise.resolve(sim.backendSessionCleanup).catch(() => undefined);
  const cleanup = previousCleanup
    .then(() => api.deleteSession(sessionId))
    .catch((error) => {
      options.onError?.(error);
    });
  sim.backendSessionCleanup = cleanup;
  cleanup.finally(() => {
    /**
     * Callback for cleanup.finally within queueBackendSessionCleanup.
     * Updates member state: sim.backendSessionCleanup.
     */
    if (sim.backendSessionCleanup === cleanup) {
      sim.backendSessionCleanup = null;
    }
  });
  return cleanup;
}

/**
 * 追加后端仿真Chunk（appendBackendSimulationChunk）。
 * @param target 目标。
 * @param chunk chunk。
 * @param { sampleLimit = DEFAULT_SAMPLE_LIMIT } 按字段解构的输入；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：times.length > 0。
 * 分支条件：!sim || chunk?.status === 'error'；满足时进入对应处理路径。
 * 分支条件：Number.isFinite(Number(metrics.time))；满足时进入对应处理路径。
 * 后续分支条件：times.length；按函数中的先后顺序参与处理。
 * 后续分支条件：Number.isFinite(Number(metrics.stepIndex))；按函数中的先后顺序参与处理。
 * 后续分支条件：Number(metrics.sampleCount ?? times.length) > 0；按函数中的先后顺序参与处理。
 * 成员写入：sim.time、sim.stepIndex、sim.hasSamples、getWorkbenchState(target).step、getWorkbenchState(target).simDone；调用时需考虑这些状态变更。
 */
export function appendBackendSimulationChunk(target, chunk, { sampleLimit = DEFAULT_SAMPLE_LIMIT } = {}) {
  /**
   * Append backend simulation chunk.
   * Return case: false.
   * Return case: the comparison result.
   * Early exit when !sim || chunk?.status === 'error': false.
   * Updates member state: sim.time, sim.stepIndex, sim.hasSamples.
   * Delegates to getSimulationState, ensureComponentOutputTrace, componentSteps.forEach.
   * Delegates to syncBackendRuntimeState, appendBackendInstrumentSamples, times.at.
   * Delegates to getWorkbenchState.
   */
  const sim = getSimulationState(target);
  if (!sim || chunk?.status === 'error') {
    return false;
  }
  const times = Array.isArray(chunk?.curves?.time) ? chunk.curves.time : [];
  const channels = chunk?.curves?.channels ?? {};
  const componentOutputTrace = ensureComponentOutputTrace(sim);
  const componentOutputs = chunk?.componentOutputs ?? {};
  const componentTimes = Array.isArray(componentOutputs.time) ? componentOutputs.time : [];
  const componentSteps = Array.isArray(componentOutputs.steps) ? componentOutputs.steps : [];

  Object.entries(channels).forEach(([key, values]) => {
    /**
     * Callback within appendBackendSimulationChunk for the enclosing operation.
     * @param [key, values] [key, values] supplied by the caller.
     * @returns undefined.
     * Early exit when !parsed || !Array.isArray(values): undefined.
     * Delegates to parseChannelKey, ensureScopeChannelBucket, values.forEach.
     */
    const parsed = parseChannelKey(key);
    if (!parsed || !Array.isArray(values)) {
      return;
    }
    const scopeBucket = ensureScopeChannelBucket(sim.actual, parsed.scopeId);
    values.forEach((value, index) => {
      /**
       * Callback for values.forEach within appendBackendSimulationChunk.
       * @param value Value supplied for normalization, formatting or assignment.
       * @param index Zero-based position in the current sequence.
       * Delegates to reconstructRealRfSample, pushLimitedSample.
       */
      const time = Number.isFinite(Number(times[index])) ? Number(times[index]) : Number(sim.time || 0);
      const waveformValue = reconstructRealRfSample(value, time);
      pushLimitedSample(scopeBucket[parsed.channel], { t: time, actual: Number(waveformValue) }, sampleLimit);
    });
  });

  componentSteps.forEach((step, index) => {
    /**
     * Callback for componentSteps.forEach within appendBackendSimulationChunk.
     * @param step Step supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * Updates member state: componentOutputTrace.time, componentOutputTrace.steps.
     * Delegates to componentOutputTrace.time.push, componentOutputTrace.steps.push, cloneComponentOutputStep.
     */
    const time = Number.isFinite(Number(step?.time))
      ? Number(step.time)
      : Number.isFinite(Number(componentTimes[index]))
        ? Number(componentTimes[index])
        : Number.isFinite(Number(times[index]))
          ? Number(times[index])
          : Number(sim.time || 0);
    componentOutputTrace.time.push(time);
    componentOutputTrace.steps.push({
      ...cloneComponentOutputStep(step),
      time
    });
  });

  syncBackendRuntimeState(target, componentSteps);
  appendBackendInstrumentSamples(target, componentSteps, componentTimes, times, sampleLimit);

  const metrics = chunk?.metrics ?? {};
  if (Number.isFinite(Number(metrics.time))) {
    sim.time = Number(metrics.time);
  } else if (times.length) {
    sim.time = Number(times.at(-1)) + Number(sim.stepSize || 0);
  }
  if (Number.isFinite(Number(metrics.stepIndex))) {
    sim.stepIndex = Number(metrics.stepIndex);
  } else {
    sim.stepIndex = Number(sim.stepIndex || 0) + times.length;
  }
  if (Number(metrics.sampleCount ?? times.length) > 0) {
    sim.hasSamples = true;
    getWorkbenchState(target).step = 3;
  }
  if (metrics.done) {
    getWorkbenchState(target).simDone = Boolean(sim.hasSamples);
  }

  return times.length > 0;
}

/**
 * 判断后端运行态可用性（isBackendRuntimeAvailable）。
 * @param target 目标。
 * 返回路径：Boolean( api?.buildExecutablePackage && api?.createSession && api?.stepSession && api?.deleteSession )。
 */
function isBackendRuntimeAvailable(target) {
  /**
   * Determine backend runtime available.
   * Return case: the result of Boolean.
   * Delegates to getBackendApi.
   */
  const api = getBackendApi(target);
  return Boolean(
    api?.buildExecutablePackage
    && api?.createSession
    && api?.stepSession
    && api?.deleteSession
  );
}

/**
 * callLegacy（callLegacy）。
 * @param options 选项。
 * @param callback callback。
 * 返回路径：callback?.()。
 * 返回路径：undefined。
 */
function callLegacy(options, callback) {
  /**
   * Coordinate call legacy.
   * Return case: the result of callback.
   * Return case: the undefined value.
   * Delegates to callback, options.onError.
   */
  try {
    return callback?.();
  } catch (error) {
    options.onError?.(error);
    return undefined;
  }
}

/**
 * discard后端会话（discardBackendSession）。
 * @param sim 仿真。
 * @param api api。
 * @param options 选项；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：sim；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 成员写入：sim.backendSessionId、sim.backendRunId、sim.staleBackendSessionId；调用时需考虑这些状态变更。
 */
async function discardBackendSession(sim, api, options = {}) {
  /**
   * Coordinate discard backend session.
   * Updates member state: sim.backendSessionId, sim.backendRunId, sim.staleBackendSessionId.
   * Delegates to waitForBackendSessionCleanup, queueBackendSessionCleanup.
   */
  const sessionId = sim?.backendSessionId || sim?.staleBackendSessionId;
  if (sim) {
    sim.backendSessionId = '';
    sim.backendRunId = '';
    sim.staleBackendSessionId = '';
  }
  await waitForBackendSessionCleanup(sim);
  await queueBackendSessionCleanup(sim, api, sessionId, options);
}

/**
 * 确保后端会话（ensureBackendSession）。
 * @param target 目标。
 * @param legacy legacy。
 * @param options 选项；省略时使用 {}。
 * 返回路径：null。
 * 返回路径：sim.backendSessionId。
 * 分支条件：!sim || !isBackendRuntimeAvailable(target)；满足时进入对应处理路径。
 * 分支条件：sim.backendSessionId && sim.backendObservationSignature !== nextObservationSignature；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 后续分支条件：!sim.inited；按函数中的先后顺序参与处理。
 * 后续分支条件：!sim.inited；按函数中的先后顺序参与处理。
 * 后续分支条件：sim.backendSessionId；按函数中的先后顺序参与处理。
 * 成员写入：sim.backendSessionId、sim.backendRunId、sim.backendObservationSignature；调用时需考虑这些状态变更。
 */
async function ensureBackendSession(target, legacy, options = {}) {
  /**
   * Ensure backend session.
   * Return case: null.
   * Return case: sim.backendSessionId.
   * Early exit when !sim || !isBackendRuntimeAvailable(target): null.
   * Early exit when !sim.inited: null.
   * Early exit when sim.backendSessionId: sim.backendSessionId.
   * Updates member state: sim.backendSessionId, sim.backendRunId, sim.backendObservationSignature.
   * Delegates to getSimulationState, getWorkbenchState, getBackendApi.
   * Delegates to isBackendRuntimeAvailable, waitForBackendSessionCleanup, observationSignature.
   * Delegates to discardBackendSession, beginBackendRunGeneration, legacy.simInit.
   */
  const sim = getSimulationState(target);
  const state = getWorkbenchState(target);
  const api = getBackendApi(target);
  if (!sim || !isBackendRuntimeAvailable(target)) {
    return null;
  }

  await waitForBackendSessionCleanup(sim);

  const nextObservationSignature = observationSignature(state);
  if (sim.backendSessionId && sim.backendObservationSignature !== nextObservationSignature) {
    // A test point can be created after initialization without changing the
    // executable topology.  Its source was absent from the existing response
    // filter, so start a fresh session and sample it from time zero.
    await discardBackendSession(sim, api, options);
    beginBackendRunGeneration(sim);
    legacy.simInit?.(true);
    resetBackendRuntimeSamples(sim);
  }

  if (!sim.inited) {
    // A topology or parameter edit marks the legacy simulation as uninitialized.
    // Its backend session is otherwise still alive and would keep the old
    // executable package (for example, the previous downconverter LO value).
    await discardBackendSession(sim, api, options);
    target.simInit?.(options.silentInit ?? true);
    await waitForBackendSessionCleanup(sim);
  }
  if (!sim.inited) {
    return null;
  }
  if (sim.backendSessionId) {
    return sim.backendSessionId;
  }

  const generation = Number(sim.backendRunGeneration || 0);
  const executablePackage = api.buildExecutablePackage(state);
  resetBackendRuntimeSamples(sim);
  const created = await api.createSession(executablePackage);
  if (generation !== Number(sim.backendRunGeneration || 0)) {
    queueBackendSessionCleanup(sim, api, created?.sessionId, options);
    return null;
  }
  sim.backendSessionId = created.sessionId;
  sim.backendRunId = created.runId || '';
  sim.backendObservationSignature = nextObservationSignature;
  return sim.backendSessionId;
}

/**
 * 清理后端Timer（clearBackendTimer）。
 * @param target 目标。
 * @param sim 仿真。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：sim?.timer != null；满足时进入对应处理路径。
 * 分支条件：sim?.backendViewTimer != null；满足时进入对应处理路径。
 * 后续分支条件：sim；按函数中的先后顺序参与处理。
 * 成员写入：sim.timer、sim.backendViewTimer、sim.backendViewsDirty；调用时需考虑这些状态变更。
 */
function clearBackendTimer(target, sim) {
  /**
   * Clear backend timer.
   * Updates member state: sim.timer, sim.backendViewTimer, sim.backendViewsDirty.
   * Delegates to target.clearInterval.
   */
  if (sim?.timer != null) {
    target.clearInterval?.(sim.timer);
    sim.timer = null;
  }
  if (sim?.backendViewTimer != null) {
    target.clearInterval?.(sim.backendViewTimer);
    sim.backendViewTimer = null;
  }
  if (sim) {
    sim.backendViewsDirty = false;
  }
}

/**
 * 运行后端阶跃（runBackendStep）。
 * @param target 目标。
 * @param legacy legacy。
 * @param steps 步数；省略时使用 1。
 * @param options 选项；省略时使用 {}。
 * @param autoRun auto运行；省略时使用 false。
 * 返回字段：completed（completed）、stale（stale）、chunk（chunk）。
 * 返回路径：autoRun ? { fallback: true } : callLegacy(options, () => legacy.simStep?.())。
 * 分支条件：!sim；满足时进入对应处理路径。
 * 分支条件：sim.time >= sim.duration；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 后续分支条件：!sessionId；按函数中的先后顺序参与处理。
 * 后续分支条件：requestedGeneration !== Number(sim.backendRunGeneration || 0)；按函数中的先后顺序参与处理。
 * 后续分支条件：generation !== Number(sim.backendRunGeneration || 0) || sim.backendSessionId !== sessionId；按函数中的先后顺序参与处理。
 */
async function runBackendStep(target, legacy, steps = 1, options = {}, autoRun = false) {
  /**
   * Coordinate run backend step.
   * Return case: an object with fallback or the result of callLegacy.
   * Return case: an object with completed.
   * Return case: an object with completed, stale.
   * Return case: an object with completed, stale, chunk.
   * Early exit when !sim: an object with fallback or the result of callLegacy.
   * Early exit when sim.time >= sim.duration: an object with completed.
   * Early exit when requestedGeneration !== Number(sim.backendRunGeneration || 0): an object with completed, stale.
   * Delegates to getSimulationState, callLegacy, ensureBackendSession.
   * Delegates to getBackendApi, api.stepSession, appendBackendSimulationChunk.
   * Delegates to refreshRuntimeViews.
   */
  const sim = getSimulationState(target);
  if (!sim) {
    return autoRun ? { fallback: true } : callLegacy(options, () => legacy.simStep?.());
  }
  if (sim.time >= sim.duration) {
    return { completed: true };
  }

  const requestedGeneration = Number(sim.backendRunGeneration || 0);
  const sessionId = await ensureBackendSession(target, legacy, options);
  if (!sessionId) {
    if (requestedGeneration !== Number(sim.backendRunGeneration || 0)) {
      return { completed: false, stale: true };
    }
    return autoRun ? { fallback: true } : callLegacy(options, () => legacy.simStep?.());
  }

  const generation = Number(sim.backendRunGeneration || 0);
  const api = getBackendApi(target);
  const chunk = await api.stepSession(sessionId, { steps, actualOnly: true });
  if (
    generation !== Number(sim.backendRunGeneration || 0)
    || sim.backendSessionId !== sessionId
  ) {
    return { completed: false, stale: true, chunk };
  }
  appendBackendSimulationChunk(target, chunk);
  if (!autoRun) {
    refreshRuntimeViews(target, chunk?.metrics?.done ? 'completed' : 'stepped');
  }
  return { completed: Boolean(chunk?.metrics?.done), chunk };
}

/**
 * 运行后端Batches（runBackendBatches）。
 * @param target 目标。
 * @param legacy legacy。
 * @param sim 仿真。
 * @param generation generation。
 * @param options 选项。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：sim.backendStepPending；满足时进入对应处理路径。
 * 分支条件：generation !== Number(sim.backendRunGeneration || 0) || !sim.running || result?.stale；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 后续分支条件：result?.fallback；按函数中的先后顺序参与处理。
 * 后续分支条件：result?.completed；按函数中的先后顺序参与处理。
 * 后续分支条件：generation === Number(sim.backendRunGeneration || 0) && sim.paused && sim.backendViewsDirty；按函数中的先后顺序参与处理。
 * 成员写入：sim.backendStepPending、sim.backendViewsDirty；调用时需考虑这些状态变更。
 */
async function runBackendBatches(target, legacy, sim, generation, options) {
  /**
   * Coordinate run backend batches.
   * Return case: undefined.
   * Early exit when sim.backendStepPending: undefined.
   * Early exit when generation !== Number(sim.backendRunGeneration || 0) || !sim.running || result?.stale: undefined.
   * Early exit when generation !== Number(sim.backendRunGeneration || 0): undefined.
   * Updates member state: sim.backendStepPending, sim.backendViewsDirty.
   * Delegates to runBackendStep, getRequestedBackendStepBatch, getWorkbenchState.
   * Delegates to clearBackendTimer, callLegacy, target.simStop.
   * Delegates to refreshRuntimeViews, options.onError.
   */
  if (sim.backendStepPending) {
    return;
  }
  sim.backendStepPending = true;
  try {
    while (generation === Number(sim.backendRunGeneration || 0) && sim.running && !sim.paused) {
      const result = await runBackendStep(
        target,
        legacy,
        getRequestedBackendStepBatch(sim, getWorkbenchState(target)),
        options,
        true
      );
      if (generation !== Number(sim.backendRunGeneration || 0) || !sim.running || result?.stale) {
        return;
      }
      if (result?.fallback) {
        clearBackendTimer(target, sim);
        callLegacy(options, () => legacy.simRun?.());
        return;
      }
      if (result?.completed) {
        await target.simStop?.('completed');
        return;
      }
      sim.backendViewsDirty = true;
    }
    if (generation === Number(sim.backendRunGeneration || 0) && sim.paused && sim.backendViewsDirty) {
      sim.backendViewsDirty = false;
      refreshRuntimeViews(target, 'paused');
    }
  } catch (error) {
    if (generation !== Number(sim.backendRunGeneration || 0)) {
      return;
    }
    options.onError?.(error);
    clearBackendTimer(target, sim);
    callLegacy(options, () => legacy.simRun?.());
  } finally {
    if (generation === Number(sim.backendRunGeneration || 0)) {
      sim.backendStepPending = false;
    }
  }
}

/**
 * 启动后端视图Timer（startBackendViewTimer）。
 * @param target 目标。
 * @param sim 仿真。
 * @param generation generation。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：sim.backendViewTimer；调用时需考虑这些状态变更。
 */
function startBackendViewTimer(target, sim, generation) {
  /**
   * Start backend view timer.
   * Updates member state: sim.backendViewTimer.
   * Delegates to target.setInterval.
   */
  sim.backendViewTimer = target.setInterval?.(() => {
    /**
     * Callback within startBackendViewTimer for the enclosing operation.
     * @returns undefined.
     * Early exit when generation !== Number(sim.backendRunGeneration || 0) || !sim.running || sim.paused || !sim.backendVi: undefined.
     * Updates member state: sim.backendViewsDirty.
     * Delegates to refreshRuntimeViews.
     */
    if (
      generation !== Number(sim.backendRunGeneration || 0)
      || !sim.running
      || sim.paused
      || !sim.backendViewsDirty
    ) {
      return;
    }
    sim.backendViewsDirty = false;
    refreshRuntimeViews(target, 'stepped');
  }, BACKEND_VIEW_REFRESH_INTERVAL_MS);
}

/**
 * install后端阶跃仿真运行态（installBackendStepSimulationRuntime）。
 * @param target 目标；省略时使用 globalThis。
 * @param options 选项；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!target || options.enabled === false || target.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__；满足时进入对应处理路径。
 * 成员写入：target.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__、target.simInit、target.simStep、target.simRun、target.simPause、target.simStop；调用时需考虑这些状态变更。
 */
export function installBackendStepSimulationRuntime(target = globalThis, options = {}) {
  /**
   * Install backend step simulation runtime.
   * Return case: false.
   * Return case: true.
   * Early exit when !target || options.enabled === false || target.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__: false.
   * Updates member state: target.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__, target.simInit, target.simStep.
   * Updates member state: target.simRun, target.simPause, target.simStop.
   */
  if (!target || options.enabled === false || target.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__) {
    return false;
  }
  target.__GZ_BACKEND_STEP_RUNTIME_INSTALLED__ = true;

  const legacy = {
    simInit: target.simInit,
    simRun: target.simRun,
    simStep: target.simStep,
    simPause: target.simPause,
    simStop: target.simStop
  };

  target.simInit = function backendSimInit(silent = false) {
    /**
     * Coordinate backend sim init.
     * @param silent Silent supplied by the caller. Defaults to false.
     * @returns the result value.
     * Updates member state: sim.backendSessionId, sim.backendRunId, sim.staleBackendSessionId.
     * Updates member state: sim.componentOutputs.
     * Delegates to getSimulationState, getBackendApi, clearBackendTimer.
     * Delegates to beginBackendRunGeneration, legacy.simInit, queueBackendSessionCleanup.
     */
    const sim = getSimulationState(target);
    const api = getBackendApi(target);
    const staleSessionId = sim?.backendSessionId || sim?.staleBackendSessionId;
    clearBackendTimer(target, sim);
    beginBackendRunGeneration(sim);
    if (sim) {
      sim.backendSessionId = '';
      sim.backendRunId = '';
      sim.staleBackendSessionId = '';
    }
    const result = legacy.simInit?.(silent);
    if (sim) {
      sim.componentOutputs = { time: [], steps: [] };
    }
    queueBackendSessionCleanup(sim, api, staleSessionId, options);
    return result;
  };

  target.simStep = async function backendSimStep() {
    /**
     * Coordinate backend sim step.
     * @returns the result of callLegacy.
     * @returns the result value.
     * Early exit when !isBackendRuntimeAvailable(target) || !sim: the result of callLegacy.
     * Delegates to getSimulationState, isBackendRuntimeAvailable, callLegacy.
     * Delegates to runBackendStep, target.simStop, options.onError.
     */
    const sim = getSimulationState(target);
    if (!isBackendRuntimeAvailable(target) || !sim) {
      return callLegacy(options, () => legacy.simStep?.());
    }
    try {
      const result = await runBackendStep(target, legacy, 1, options);
      if (result?.completed) {
        await target.simStop?.('completed');
      }
      return result;
    } catch (error) {
      options.onError?.(error);
      return callLegacy(options, () => legacy.simStep?.());
    }
  };

  target.simRun = async function backendSimRun() {
    /**
     * Coordinate backend sim run.
     * @returns the result of callLegacy.
     * @returns the undefined value.
     * Early exit when !isBackendRuntimeAvailable(target) || !sim: the result of callLegacy.
     * Early exit when sim.running && !sim.paused && sim.backendViewTimer != null: the undefined value.
     * Early exit when !sim.inited: the undefined value.
     * Updates member state: sim.running, sim.paused.
     * Delegates to getSimulationState, isBackendRuntimeAvailable, callLegacy.
     * Delegates to target.__GZ_STATUS_BAR__.beginLiveStatus, discardBackendSession, getBackendApi.
     * Delegates to target.simInit, clearBackendTimer, startBackendViewTimer.
     */
    const sim = getSimulationState(target);
    if (!isBackendRuntimeAvailable(target) || !sim) {
      return callLegacy(options, () => legacy.simRun?.());
    }
    if (sim.running && !sim.paused && sim.backendViewTimer != null) {
      return undefined;
    }
    if (!sim.running) {
      target.__GZ_STATUS_BAR__?.beginLiveStatus?.({
        key: 'simulation-starting',
        message: '仿真准备运行',
        source: '系统'
      });
    }
    if (!sim.inited) {
      await discardBackendSession(sim, getBackendApi(target), options);
      target.simInit?.();
      if (!sim.inited) {
        return undefined;
      }
    }
    if (sim.time >= sim.duration) {
      await discardBackendSession(sim, getBackendApi(target), options);
      target.simInit?.(true);
    }

    const runGeneration = Number(sim.backendRunGeneration || 0);
    sim.running = true;
    sim.paused = false;
    clearBackendTimer(target, sim);
    startBackendViewTimer(target, sim, runGeneration);
    refreshRuntimeViews(target, 'running');
    void runBackendBatches(target, legacy, sim, runGeneration, options);
    return undefined;
  };

  target.simPause = function backendSimPause() {
    /**
     * Coordinate backend sim pause.
     * @returns the result of callLegacy.
     * @returns the undefined value.
     * Early exit when !isBackendRuntimeAvailable(target) || !sim: the result of callLegacy.
     * Early exit when !sim.running: the undefined value.
     * Updates member state: sim.paused.
     * Delegates to getSimulationState, isBackendRuntimeAvailable, callLegacy.
     * Delegates to clearBackendTimer, target.simRun, refreshRuntimeViews.
     */
    const sim = getSimulationState(target);
    if (!isBackendRuntimeAvailable(target) || !sim) {
      return callLegacy(options, () => legacy.simPause?.());
    }
    if (!sim.running) {
      return undefined;
    }
    sim.paused = !sim.paused;
    if (sim.paused) {
      clearBackendTimer(target, sim);
    } else {
      target.simRun?.();
    }
    refreshRuntimeViews(target, sim.paused ? 'paused' : 'running');
    return undefined;
  };

  target.simStop = async function backendSimStop(mode = 'manual') {
    /**
     * Coordinate backend sim stop.
     * @param mode Execution or display mode selected by the caller. Defaults to 'manual'.
     * @returns the result of callLegacy.
     * @returns the undefined value.
     * Early exit when !isBackendRuntimeAvailable(target) || !sim: the result of callLegacy.
     * Updates member state: sim.backendSessionId, sim.backendRunId, sim.running.
     * Updates member state: sim.paused.
     * Delegates to getSimulationState, getBackendApi, isBackendRuntimeAvailable.
     * Delegates to callLegacy, clearBackendTimer, beginBackendRunGeneration.
     * Delegates to getWorkbenchState, refreshRuntimeViews, queueBackendSessionCleanup.
     */
    const sim = getSimulationState(target);
    const api = getBackendApi(target);
    if (!isBackendRuntimeAvailable(target) || !sim) {
      return callLegacy(options, () => legacy.simStop?.(mode));
    }
    const sessionId = sim?.backendSessionId;
    if (sim) {
      clearBackendTimer(target, sim);
      beginBackendRunGeneration(sim);
      sim.backendSessionId = '';
      sim.backendRunId = '';
      sim.running = false;
      sim.paused = false;
      getWorkbenchState(target).simDone = Boolean(sim.hasSamples);
    }
    callLegacy(options, () => legacy.simStop?.(mode));
    refreshRuntimeViews(target, mode === 'completed' ? 'completed' : 'stopped');
    await queueBackendSessionCleanup(sim, api, sessionId, options);
    return undefined;
  };

  return true;
}
