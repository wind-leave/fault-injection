// 模块定位：src/services/practiceTaskPackageService.js。
// 公开接口：buildPracticeTaskPackage。
const TIME_UNIT_SECONDS = { s: 1, ms: 1e-3, us: 1e-6, ns: 1e-9, ps: 1e-12 };

/**
 * Normalize time unit.
 * @param value Value supplied for normalization, formatting or assignment.
 * @returns "us".
 * @returns the unit value or "s".
 * Early exit when unit === 'µs' || unit === 'μs': "us".
 */
function normalizeTimeUnit(value) {
  const unit = String(value ?? 's').trim().toLowerCase();
  if (unit === 'µs' || unit === 'μs') return 'us';
  return Object.hasOwn(TIME_UNIT_SECONDS, unit) ? unit : 's';
}

/**
 * Coordinate display time.
 * @param seconds Time interval expressed in seconds.
 * @param timeUnit Time unit supplied by the caller.
 * @returns the seconds value or the result of Number.
 * Delegates to finiteNumber.
 */
function displayTime(seconds, timeUnit) {
  const number = finiteNumber(seconds);
  return number === null ? seconds : Number((number / TIME_UNIT_SECONDS[timeUnit]).toPrecision(15));
}

// Convert only public time axes; executable parameters and signal values stay in their base units.
function convertSampleTimes(samples, timeUnit, key) {
  /**
   * Coordinate convert sample times.
   * Return case: (Array.isArray(samples) ? samples : []).map((sample) => ({ ...sample, [key]: displayTime(sample[key].
   */
  return (Array.isArray(samples) ? samples : []).map((sample) => ({
    ...sample, [key]: displayTime(sample[key], timeUnit)
  }));
}

/**
 * 复制（clone）。
 * @param value 值。
 * @param fallback 回退值。
 * 返回路径：fallback。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 * 分支条件：value === undefined || value === null；满足时进入对应处理路径。
 */
function clone(value, fallback) {
  /**
   * Copy .
   * Return case: the fallback value.
   * Return case: the result of JSON.parse.
   * Early exit when value === undefined || value === null: the fallback value.
   */
  if (value === undefined || value === null) {
    return fallback;
  }
  return JSON.parse(JSON.stringify(value));
}

/**
 * 判断测量Instrument（isMeasurementInstrument）。
 * @param device 设备。
 * 返回路径：typeof device?.type === 'string' && device.type.startsWith('instrument_')。
 */
function isMeasurementInstrument(device) {
  /**
   * Determine measurement instrument.
   * Return case: typeof device?.type === 'string' && device.type.startsWith('instrument_').
   * Delegates to device.type.startsWith.
   */
  return typeof device?.type === 'string' && device.type.startsWith('instrument_');
}

/**
 * 构建公开渲染数据（buildPublicRenderData）。
 * @param renderData 渲染数据。
 * 返回字段：devices（devices）、connections（连接集合）。
 */
function buildPublicRenderData(renderData) {
  /**
   * Build public render data.
   * Return case: an object with devices, connections; spread fields preserve the supplied base record.
   * Delegates to clone, source.devices.filter, devices.map.
   * Delegates to source.connections.filter.
   */
  const source = clone(renderData, { devices: [], connections: [] });
  const devices = Array.isArray(source?.devices)
    ? source.devices.filter((device) => !isMeasurementInstrument(device))
    : [];
  const deviceIds = new Set(devices.map((device) => device?.id).filter(Boolean));
  const connectionKeys = new Set();
  const connections = Array.isArray(source?.connections)
    ? source.connections.filter((connection) => {
      /**
       * Callback for source.connections.filter within buildPublicRenderData.
       * @param connection Connection supplied by the caller.
       * @returns false.
       * @returns true.
       * Early exit when !deviceIds.has(connection?.sourceDeviceId) || !deviceIds.has(connection?.targetDeviceId): false.
       * Updates member state: connectionKeys.
       * Delegates to deviceIds.has, connectionKeys.has, connectionKeys.add.
       */
      if (!deviceIds.has(connection?.sourceDeviceId) || !deviceIds.has(connection?.targetDeviceId)) {
        return false;
      }
      const key = JSON.stringify([
        String(connection?.sourceDeviceId ?? ''),
        String(connection?.sourcePort ?? ''),
        String(connection?.targetDeviceId ?? ''),
        String(connection?.targetPort ?? '')
      ]);
      if (connectionKeys.has(key)) return false;
      connectionKeys.add(key);
      return true;
    })
    : [];

  return { ...source, devices, connections };
}

/**
 * 构建测量端口Declarations（buildMeasurementPortDeclarations）。
 * @param renderData 渲染数据。
 * @param initialMeasurementData 初始测量数据。
 * 返回字段：devices（devices）。
 */
function buildMeasurementPortDeclarations(renderData, initialMeasurementData) {
  /**
   * Build measurement port declarations.
   * Return case: an object with devices; spread fields preserve the supplied base record.
   * Delegates to buildPublicRenderData, publicRenderData.devices.map, measurements.forEach.
   */
  const publicRenderData = buildPublicRenderData(renderData);
  const deviceIds = new Set(publicRenderData.devices.map((device) => String(device?.id ?? '')).filter(Boolean));
  const portsByDeviceId = new Map();
  /**
   * 确保设备端口集合（ensureDevicePorts）。
   * @param deviceId 设备标识。
   * 返回路径：portsByDeviceId.get(deviceId)。
   * 分支条件：!portsByDeviceId.has(deviceId)；满足时进入对应处理路径。
   */
  const ensureDevicePorts = (deviceId) => {
    /**
     * Ensure device ports.
     * @param deviceId Stable identifier for the device.
     * @returns the result of portsByDeviceId.get.
     * Updates member state: portsByDeviceId.
     * Delegates to portsByDeviceId.has, portsByDeviceId.set, portsByDeviceId.get.
     */
    if (!portsByDeviceId.has(deviceId)) {
      portsByDeviceId.set(deviceId, { inputs: new Map(), outputs: new Map() });
    }
    return portsByDeviceId.get(deviceId);
  };
  /**
   * 添加端口（addPort）。
   * @param deviceIdValue 设备标识值。
   * @param direction 方向。
   * @param portIdValue 端口标识值。
   * @param elementNameValue 元素名称值。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!deviceId || !portId || !deviceIds.has(deviceId)；满足时进入对应处理路径。
   * 分支条件：!ports.has(portId)；满足时进入对应处理路径。
   */
  const addPort = (deviceIdValue, direction, portIdValue, elementNameValue) => {
    /**
     * Add port.
     * @param deviceIdValue Device id value supplied by the caller.
     * @param direction Port or connection direction selected by the caller.
     * @param portIdValue Port id value supplied by the caller.
     * @param elementNameValue Element name value supplied by the caller.
     * @returns undefined.
     * Early exit when !deviceId || !portId || !deviceIds.has(deviceId): undefined.
     * Updates member state: ports.
     * Delegates to deviceIds.has, ensureDevicePorts, ports.has.
     * Delegates to ports.set, ports.get.
     */
    const deviceId = String(deviceIdValue ?? '').trim();
    const portId = String(portIdValue ?? '').trim();
    const elementName = String(elementNameValue ?? '').trim() || '元素 1';
    if (!deviceId || !portId || !deviceIds.has(deviceId)) return;
    const ports = ensureDevicePorts(deviceId)[direction];
    if (!ports.has(portId)) {
      ports.set(portId, new Set());
    }
    ports.get(portId).add(elementName);
  };
  const measurements = [
    ...(Array.isArray(initialMeasurementData?.physicalMeasurements)
      ? initialMeasurementData.physicalMeasurements
      : []),
    ...(Array.isArray(initialMeasurementData?.virtualMeasurements)
      ? initialMeasurementData.virtualMeasurements
      : [])
  ];
  measurements.forEach((measurement) => {
    /**
     * Callback for measurements.forEach within buildMeasurementPortDeclarations.
     * @param measurement Measurement supplied by the caller.
     * Delegates to addPort.
     */
    const source = measurement?.source ?? measurement;
    const target = measurement?.target ?? measurement;
    addPort(
      source?.sourceDeviceId,
      'outputs',
      source?.sourcePort,
      source?.sourceElementName ?? source?.sourceVectorElementName
    );
    addPort(
      target?.targetDeviceId,
      'inputs',
      target?.targetPort,
      target?.targetElementName ?? target?.targetVectorElementName
    );
  });
  /**
   * 序列化端口集合（serializePorts）。
   * @param ports 端口集合。
   * 返回路径：[...ports.entries()].map(([portId, elementNames]) => ({ portId, elementNames: [...elementNames] }))。
   */
  const serializePorts = (ports) => [...ports.entries()].map(([portId, elementNames]) => ({
    portId,
    elementNames: [...elementNames]
  }));

  return {
    ...publicRenderData,
    devices: publicRenderData.devices.map((device) => {
      /**
       * Callback for publicRenderData.devices.map within buildMeasurementPortDeclarations.
       * @param device Device supplied by the caller.
       * @returns the base device value.
       * @returns an object with measurementPorts; spread fields preserve the supplied base record.
       * Early exit when !ports: the base device value.
       * Delegates to portsByDeviceId.get, serializePorts.
       */
      const { measurementPorts: _measurementPorts, ...baseDevice } = device;
      const ports = portsByDeviceId.get(String(device?.id ?? ''));
      if (!ports) return baseDevice;
      return {
        ...baseDevice,
        measurementPorts: {
          inputs: serializePorts(ports.inputs),
          outputs: serializePorts(ports.outputs)
        }
      };
    })
  };
}

/**
 * 构建显示控制台Controls（buildDisplayConsoleControls）。
 * @param renderData 渲染数据。
 * 返回路径：devices .filter((device) => device?.type === 'display_console') .flatMap((device) => { const states = Array.isArray(devi。
 */
function buildDisplayConsoleControls(renderData) {
  /**
   * Build display console controls.
   * Return case: devices .filter((device) => device?.type === 'display_console') .flatMap((device) => { const states .
   * Delegates to devices.filter.
   */
  const devices = Array.isArray(renderData?.devices) ? renderData.devices : [];
  return devices
    .filter((device) => device?.type === 'display_console')
    .flatMap((device) => {
      /**
       * Callback within buildDisplayConsoleControls for the enclosing operation.
       * @param device Device supplied by the caller.
       * @returns the mapped collection.
       * Delegates to states.map.
       */
      const states = Array.isArray(device?.controlState?.targets)
        ? device.controlState.targets
        : [device?.controlState];
      return states.map((state) => ({
        displayConsoleId: String(device.id ?? ''),
        displayConsoleName: String(device.displayName ?? device.id ?? ''),
        targetComponentId: String(state?.targetComponentId ?? ''),
        componentType: String(state?.componentType ?? ''),
        parameterKeys: (Array.isArray(state?.parameters) ? state.parameters : [])
          .map((parameter) => String(parameter?.key ?? '').trim())
          .filter(Boolean)
      }));
    })
    .filter((control) => control.displayConsoleId && control.parameterKeys.length);
}

/**
 * 点类型（pointType）。
 * @param point 点。
 * 返回路径：value === 'virtual' ? 'virtual' : 'physical'。
 */
function pointType(point) {
  /**
   * Coordinate point type.
   * Return case: "virtual" or "physical".
   */
  const value = String(point?.pointType ?? point?.type ?? '').toLowerCase();
  return value === 'virtual' ? 'virtual' : 'physical';
}

/**
 * 有限数值（finiteNumber）。
 * @param value 值。
 * 返回路径：null。
 * 返回路径：Number.isFinite(number) ? number : null。
 * 分支条件：value === null || value === undefined || value === ''；满足时进入对应处理路径。
 */
function finiteNumber(value) {
  /**
   * Coordinate finite number.
   * Return case: null.
   * Return case: the number value or null.
   * Early exit when value === null || value === undefined || value === '': null.
   */
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * 仿真输出值（simulationOutputValue）。
 * @param value 值。
 * 返回字段：i（i）、q（q）、referenceFrequencyHz（reference频率Hz）。
 * 返回路径：value.map((item) => simulationOutputValue(item))。
 * 返回路径：finiteNumber(value)。
 * 分支条件：Array.isArray(value)；满足时进入对应处理路径。
 * 分支条件：value && typeof value === 'object'；满足时进入对应处理路径。
 * 后续分支条件：i !== null && q !== null && referenceFrequencyHz !== null；按函数中的先后顺序参与处理。
 */
function simulationOutputValue(value) {
  /**
   * Coordinate simulation output value.
   * Return case: the mapped collection.
   * Return case: an object with i, q, referenceFrequencyHz.
   * Return case: the result of finiteNumber.
   * Early exit when Array.isArray(value): the mapped collection.
   * Early exit when i !== null && q !== null && referenceFrequencyHz !== null: an object with i, q, referenceFrequencyHz.
   * Delegates to value.map, finiteNumber.
   */
  if (Array.isArray(value)) {
    return value.map((item) => simulationOutputValue(item));
  }
  if (value && typeof value === 'object') {
    const i = finiteNumber(value.i ?? value.re);
    const q = finiteNumber(value.q ?? value.im);
    const referenceFrequencyHz = finiteNumber(value.referenceFrequencyHz);
    if (i !== null && q !== null && referenceFrequencyHz !== null) {
      return { i, q, referenceFrequencyHz };
    }
  }
  return finiteNumber(value);
}

/**
 * 检查仿真输出值（hasSimulationOutputValue）。
 * @param value 值。
 * 返回路径：value.length > 0。
 * 返回路径：value !== null。
 * 分支条件：Array.isArray(value)；满足时进入对应处理路径。
 */
function hasSimulationOutputValue(value) {
  /**
   * Check for simulation output value.
   * Return case: the comparison result.
   * Early exit when Array.isArray(value): the comparison result.
   */
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  return value !== null;
}

/**
 * 输出端口面向节点（outputPortForNode）。
 * @param nodes 节点集合。
 * @param nodeId 节点标识。
 * @param portIndex 端口索引。
 * 返回路径：outputs[portIndex] ?? null。
 */
function outputPortForNode(nodes, nodeId, portIndex) {
  /**
   * Coordinate output port for node.
   * Return case: outputs[portIndex] ?? null.
   * Delegates to nodes.find.
   */
  const node = nodes.find((item) => String(item?.id ?? '') === String(nodeId ?? ''));
  const outputs = Array.isArray(node?.outputs) ? node.outputs : [];
  return outputs[portIndex] ?? null;
}

/**
 * 输入端口面向节点（inputPortForNode）。
 * @param nodes 节点集合。
 * @param nodeId 节点标识。
 * @param portIndex 端口索引。
 * 返回路径：inputs[portIndex] ?? null。
 */
function inputPortForNode(nodes, nodeId, portIndex) {
  /**
   * Coordinate input port for node.
   * Return case: inputs[portIndex] ?? null.
   * Delegates to nodes.find.
   */
  const node = nodes.find((item) => String(item?.id ?? '') === String(nodeId ?? ''));
  const inputs = Array.isArray(node?.inputs) ? node.inputs : [];
  return inputs[portIndex] ?? null;
}

/**
 * 构建诊断Conditions（buildDiagnosticConditions）。
 * @param dMatrix d矩阵。
 * @param suppliedConditions suppliedConditions。
 * 返回路径：supplied.map((condition) => { const key = String(condition?.key ?? '').trim(); if (!key) return null; const keyParts = k。
 */
function buildDiagnosticConditions(dMatrix, suppliedConditions) {
  /**
   * Build diagnostic conditions.
   * Return case: supplied.map((condition) => { const key = String(condition?.key ?? '').trim(); if (!key) return null.
   * Delegates to contextEntries.map, supplied.map.
   */
  const supplied = Array.isArray(suppliedConditions) ? suppliedConditions : [];
  const contextValues = dMatrix?.diagnosticContext?.values && typeof dMatrix.diagnosticContext.values === 'object'
    ? dMatrix.diagnosticContext.values
    : {};
  const contextEntries = Array.isArray(dMatrix?.diagnosticContext?.entries) ? dMatrix.diagnosticContext.entries : [];
  const entryByKey = new Map(contextEntries.map((entry) => [String(entry?.key ?? ''), entry]));
  return supplied.map((condition) => {
    /**
     * Callback for supplied.map within buildDiagnosticConditions.
     * @param condition Condition supplied by the caller.
     * @returns null.
     * @returns an object with key, componentId, parameterKey, label, options, currentValue.
     * Early exit when !key: null.
     * Delegates to key.match, entryByKey.get, clone.
     */
    const key = String(condition?.key ?? '').trim();
    if (!key) return null;
    const keyParts = key.match(/^component:([^:]+):(.+)$/);
    const contextEntry = entryByKey.get(key) ?? {};
    return {
      key,
      componentId: String(condition?.componentId ?? keyParts?.[1] ?? ''),
      parameterKey: String(condition?.parameterKey ?? keyParts?.[2] ?? ''),
      label: String(condition?.label ?? contextEntry?.label ?? key),
      options: clone(condition?.options, []),
      currentValue: contextValues[key] ?? condition?.currentValue ?? contextEntry?.value ?? null
    };
  }).filter(Boolean);
}

/**
 * 源节点标识面向点（sourceNodeIdForPoint）。
 * @param point 点。
 * @param edge 连线。
 * @param nodes 节点集合。
 * 返回路径：candidates.find((id) => nodeIds.has(id)) || String(edge?.sourceNodeId ?? '').trim() || candidates[0] || ''。
 */
function sourceNodeIdForPoint(point, edge, nodes) {
  /**
   * Coordinate source node id for point.
   * Return case: candidates.find((id) => nodeIds.has(id)) || String(edge?.sourceNodeId ?? '').trim() || candidates[0].
   * Delegates to nodes.map, candidates.find.
   */
  const candidates = [
    point?.measurementSourceNodeId,
    point?.sourceNodeId,
    point?.nodeId,
    edge?.sourceNodeId,
    point?.sourceDeviceId
  ].map((value) => String(value ?? '').trim()).filter(Boolean);
  const nodeIds = new Set(nodes.map((node) => String(node?.id ?? '')).filter(Boolean));

  // Older measurement records can keep the canvas ID in a source field.
  // Only persist an ID that identifies an executable component when one is
  // available; the flattened edge is the authoritative fallback.
  return candidates.find((id) => nodeIds.has(id))
    || String(edge?.sourceNodeId ?? '').trim()
    || candidates[0]
    || '';
}

/**
 * 仿真结果设备标识（simulationResultDeviceId）。
 * @param node 节点。
 * @param nodeId 节点标识。
 * @param nodes 节点集合。
 * 返回路径：nodeId。
 * 返回路径：moduleCount === 1 ? moduleId : nodeId。
 * 分支条件：!moduleId；满足时进入对应处理路径。
 */
function simulationResultDeviceId(node, nodeId, nodes) {
  /**
   * Coordinate simulation result device id.
   * Return case: the node id value.
   * Return case: the module id value or the node id value.
   * Early exit when !moduleId: the node id value.
   * Delegates to nodes.filter.
   */
  if (node?.publicDeviceId) return node.publicDeviceId;
  const moduleId = String(node?.pythonBinding?.moduleId ?? node?.componentId ?? node?.templateId ?? '').trim();
  if (!moduleId) return nodeId;
  const moduleCount = nodes.filter((candidate) => (
    String(candidate?.pythonBinding?.moduleId ?? candidate?.componentId ?? candidate?.templateId ?? '').trim() === moduleId
  )).length;
  return moduleCount === 1 && !nodes.some((item) => item.id === moduleId) ? moduleId : nodeId;
}

/**
 * 公开连接面向点（publicConnectionForPoint）。
 * @param point 点。
 * @param connections 连接集合。
 * @param connectionBindings 连接绑定集合。
 * 返回路径：direct。
 * 返回路径：null。
 * 分支条件：direct；满足时进入对应处理路径。
 * 分支条件：!binding；满足时进入对应处理路径。
 */
function publicConnectionForPoint(point, connections, connectionBindings) {
  /**
   * Coordinate public connection for point.
   * Return case: the direct value.
   * Return case: null.
   * Return case: connections.find((item) => ( String(item?.sourceDeviceId ?? '') === String(binding.sourceDeviceId ??.
   * Early exit when direct: the direct value.
   * Early exit when !binding: null.
   * Delegates to connections.find, connectionBindings.find.
   */
  const edgeId = String(point?.edgeId ?? point?.edgeID ?? point?.targetEdgeId ?? point?.targetId ?? '');
  const direct = connections.find((item) => String(item?.id ?? '') === edgeId);
  if (direct) return direct;
  const binding = connectionBindings.find((item) => (
    Array.isArray(item?.backingEdgeIds)
    && item.backingEdgeIds.some((candidate) => String(candidate ?? '') === edgeId)
  ));
  if (!binding) return null;
  return connections.find((item) => (
    String(item?.sourceDeviceId ?? '') === String(binding.sourceDeviceId ?? '')
    && String(item?.sourcePort ?? '') === String(binding.sourcePort ?? '')
    && String(item?.targetDeviceId ?? '') === String(binding.targetDeviceId ?? '')
    && String(item?.targetPort ?? '') === String(binding.targetPort ?? '')
  )) ?? binding;
}

/**
 * 源面向点（sourceForPoint）。
 * @param point 点。
 * @param edges 连线集合。
 * @param connections 连接集合。
 * @param nodes 节点集合。
 * @param connectionBindings 连接绑定集合。
 * 返回字段：edge（连线）、nodeId（节点标识）、nodePort（节点端口）、channel（通道）、sourceDeviceId（源Device标识）、sourcePort（源端口）。
 */
function sourceForPoint(point, edges, connections, nodes, connectionBindings) {
  /**
   * Coordinate source for point.
   * Return case: an object with edge, nodeId, nodePort, channel, sourceDeviceId, sourcePort.
   * Delegates to edges.find, publicConnectionForPoint, sourceNodeIdForPoint.
   * Delegates to outputPortForNode, nodes.find, simulationResultDeviceId.
   */
  const edgeId = point?.edgeId ?? point?.edgeID ?? point?.targetEdgeId ?? point?.targetId;
  const edge = edges.find((item) => item?.id === edgeId) ?? null;
  const connection = publicConnectionForPoint(point, connections, connectionBindings);
  const nodeId = sourceNodeIdForPoint(point, edge, nodes);
  const sourcePortIndex = Number.isInteger(Number(point?.measurementSourcePortIndex))
    ? Number(point.measurementSourcePortIndex)
    : Number(edge?.sourcePortIndex) || 0;
  const nodePort = outputPortForNode(nodes, nodeId, sourcePortIndex);
  const sourcePort = String(
    connection?.sourcePort
    ?? point?.sourcePortId
    ?? point?.portId
    ?? edge?.sourcePortMeta?.portId
    ?? edge?.sourcePortMeta?.id
    ?? edge?.sourcePort?.portId
    ?? edge?.sourcePort?.id
    ?? point?.sourcePort
    ?? edge?.sourcePort?.name
    ?? edge?.sourcePort?.key
    ?? nodePort?.id
    ?? nodePort?.name
    ?? (sourcePortIndex ? `output-${sourcePortIndex + 1}` : 'output')
  );
  const node = nodes.find((item) => String(item?.id ?? '') === nodeId);
  const componentDeviceId = simulationResultDeviceId(node, nodeId, nodes);
  return {
    edge,
    nodeId,
    nodePort,
    channel: String(point?.channel ?? edgeId ?? ''),
    // The private node remains the sampling source, but the saved endpoint
    // belongs to the public connection (not the internal subsystem node).
    sourceDeviceId: String(connection?.sourceDeviceId ?? '') || componentDeviceId || nodeId,
    sourcePort
  };
}

/**
 * 目标面向点（targetForPoint）。
 * @param point 点。
 * @param edges 连线集合。
 * @param connections 连接集合。
 * @param nodes 节点集合。
 * @param connectionBindings 连接绑定集合。
 * 返回字段：targetDeviceId（目标Device标识）、targetPort（目标端口）。
 */
function targetForPoint(point, edges, connections, nodes, connectionBindings) {
  /**
   * Coordinate target for point.
   * Return case: an object with targetDeviceId, targetPort.
   * Delegates to edges.find, publicConnectionForPoint, nodes.map.
   * Delegates to candidates.find, inputPortForNode, nodes.find.
   * Delegates to simulationResultDeviceId.
   */
  const edgeId = point?.edgeId ?? point?.edgeID ?? point?.targetEdgeId ?? point?.targetId;
  const edge = edges.find((item) => item?.id === edgeId) ?? null;
  const connection = publicConnectionForPoint(point, connections, connectionBindings);
  const nodeIds = new Set(nodes.map((node) => String(node?.id ?? '')).filter(Boolean));
  const candidates = [
    point?.measurementTargetNodeId,
    point?.targetNodeId,
    edge?.targetNodeId,
    point?.targetDeviceId,
    connection?.targetDeviceId
  ].map((value) => String(value ?? '').trim()).filter(Boolean);
  const nodeId = candidates.find((id) => nodeIds.has(id)) || '';
  const targetPortIndex = Number.isInteger(Number(point?.measurementTargetPortIndex))
    ? Number(point.measurementTargetPortIndex)
    : Number(edge?.targetPortIndex) || 0;
  const nodePort = inputPortForNode(nodes, nodeId, targetPortIndex);
  const targetPort = String(
    connection?.targetPort
    ?? point?.targetPortId
    ?? edge?.targetPortMeta?.portId
    ?? edge?.targetPortMeta?.id
    ?? edge?.targetPort?.portId
    ?? edge?.targetPort?.id
    ?? point?.targetPort
    ?? edge?.targetPort?.varName
    ?? edge?.targetPort?.name
    ?? edge?.targetPort?.key
    ?? nodePort?.id
    ?? nodePort?.varName
    ?? nodePort?.name
    ?? nodePort?.key
    ?? ''
  );
  const node = nodes.find((item) => String(item?.id ?? '') === nodeId);
  const componentDeviceId = simulationResultDeviceId(node, nodeId, nodes);
  const targetDeviceId = String(connection?.targetDeviceId ?? '') || componentDeviceId || nodeId;

  return { targetDeviceId, targetPort };
}

/**
 * 输出键集合（outputKeys）。
 * @param point 点。
 * @param edge 连线。
 * @param nodePort 节点端口。
 * 返回路径：[...new Set(values.filter((value) => typeof value === 'string' && value))]。
 */
function outputKeys(point, edge, nodePort) {
  /**
   * Coordinate output keys.
   * Return case: an array of 1 entries.
   * Delegates to values.filter.
   */
  const index = Number.isInteger(Number(point?.measurementSourcePortIndex))
    ? Number(point.measurementSourcePortIndex)
    : Number.isInteger(Number(edge?.sourcePortIndex)) ? Number(edge.sourcePortIndex) : 0;
  const values = [
    point?.outputKey,
    point?.portName,
    edge?.sourcePortMeta?.varName,
    edge?.sourcePortMeta?.name,
    edge?.sourcePort?.varName,
    edge?.sourcePort?.name,
    edge?.sourcePort?.key,
    nodePort?.varName,
    nodePort?.name,
    nodePort?.key,
    nodePort?.id,
    index === 0 ? 'output' : `output-${index + 1}`,
    `output-${index}`
  ];
  return [...new Set(values.filter((value) => typeof value === 'string' && value))];
}

/**
 * 读取输出值（readOutputValue）。
 * @param outputs 输出集合。
 * @param nodeId 节点标识。
 * @param keys 键集合。
 * 返回路径：null。
 * 返回路径：value。
 * 分支条件：!nodeOutputs || typeof nodeOutputs !== 'object'；满足时进入对应处理路径。
 * 分支条件：hasSimulationOutputValue(value)；满足时进入对应处理路径。
 */
function readOutputValue(outputs, nodeId, keys) {
  /**
   * Read output value.
   * Return case: null.
   * Return case: the value value.
   * Return case: Object.values(nodeOutputs) .map(simulationOutputValue) .find(hasSimulationOutputValue) ?? null.
   * Early exit when !nodeOutputs || typeof nodeOutputs !== 'object': null.
   * Early exit when hasSimulationOutputValue(value): the value value.
   * Delegates to simulationOutputValue, hasSimulationOutputValue.
   */
  const nodeOutputs = outputs?.[nodeId];
  if (!nodeOutputs || typeof nodeOutputs !== 'object') {
    return null;
  }
  for (const key of keys) {
    const value = simulationOutputValue(nodeOutputs[key]);
    if (hasSimulationOutputValue(value)) {
      return value;
    }
  }
  return Object.values(nodeOutputs)
    .map(simulationOutputValue)
    .find(hasSimulationOutputValue) ?? null;
}

/**
 * 点采样点集合（pointSamples）。
 * @param point 点。
 * @param edge 连线。
 * @param nodeId 节点标识。
 * @param nodePort 节点端口。
 * @param componentOutputs 组件输出集合。
 * 返回路径：(Array.isArray(componentOutputs?.steps) ? componentOutputs.steps : []) .map((step, index) => ({ time: finiteNumber(step?。
 */
function pointSamples(point, edge, nodeId, nodePort, componentOutputs) {
  /**
   * Coordinate point samples.
   * Return case: (Array.isArray(componentOutputs?.steps) ? componentOutputs.steps : []) .map((step, index) => ({ time.
   */
  const traceTimes = Array.isArray(componentOutputs?.time) ? componentOutputs.time : [];
  return (Array.isArray(componentOutputs?.steps) ? componentOutputs.steps : [])
    .map((step, index) => ({
      time: finiteNumber(step?.time) ?? finiteNumber(traceTimes[index]) ?? index,
      actual: readOutputValue(step?.actual, nodeId, outputKeys(point, edge, nodePort))
    }));
}

/**
 * are测量值集合Equal（areMeasurementValuesEqual）。
 * @param left 左侧。
 * @param right 右侧。
 * 返回路径：Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => areMeasureme。
 * 返回路径：Boolean(left && right && typeof left === 'object' && typeof right === 'object') && Object.is(left.i, right.i) && Object.。
 * 分支条件：Array.isArray(left) || Array.isArray(right)；满足时进入对应处理路径。
 * 分支条件：left && typeof left === 'object' || right && typeof right === 'object'；满足时进入对应处理路径。
 */
function areMeasurementValuesEqual(left, right) {
  /**
   * Coordinate are measurement values equal.
   * Return case: Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, in.
   * Return case: Boolean(left && right && typeof left === 'object' && typeof right === 'object') && Object.is(left.i,.
   * Return case: the result of Object.is.
   * Early exit when Array.isArray(left) || Array.isArray(right): Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, in.
   * Early exit when left && typeof left === 'object' || right && typeof right === 'object': Boolean(left && right && typeof left === 'object' && typeof right === 'object') && Object.is(left.i,.
   * Delegates to left.every.
   */
  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left)
      && Array.isArray(right)
      && left.length === right.length
      && left.every((value, index) => areMeasurementValuesEqual(value, right[index]));
  }
  if (left && typeof left === 'object' || right && typeof right === 'object') {
    return Boolean(left && right && typeof left === 'object' && typeof right === 'object')
      && Object.is(left.i, right.i)
      && Object.is(left.q, right.q)
      && Object.is(left.referenceFrequencyHz, right.referenceFrequencyHz);
  }
  return Object.is(left, right);
}

// Keep the first and last sample of every unchanged interval.  The exported
// data remains sufficient to reconstruct the interval while avoiding one
// record per simulation step for constant measurement values.
/**
 * compact测量采样点集合（compactMeasurementSamples）。
 * @param samples 采样点集合。
 * 返回路径：samples。
 * 返回路径：compact。
 * 分支条件：!Array.isArray(samples) || samples.length < 3；满足时进入对应处理路径。
 * 分支条件：areMeasurementValuesEqual(samples[index]?.actual, samples[index - 1]?.actual)；满足时进入对应处理路径。
 */
function compactMeasurementSamples(samples) {
  /**
   * Coordinate compact measurement samples.
   * Return case: the samples value.
   * Return case: the compact value.
   * Early exit when !Array.isArray(samples) || samples.length < 3: the samples value.
   * Delegates to areMeasurementValuesEqual, appendRun.
   */
  if (!Array.isArray(samples) || samples.length < 3) {
    return samples;
  }
  const compact = [];
  let runStart = 0;
  /**
   * 追加运行（appendRun）。
   * @param start 启动。
   * @param end 结束。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：end === start；满足时进入对应处理路径。
   */
  const appendRun = (start, end) => {
    /**
     * Append run.
     * @param start Start supplied by the caller.
     * @param end End supplied by the caller.
     * @returns undefined.
     * Updates member state: compact.
     * Delegates to compact.push.
     */
    if (end === start) {
      compact.push({ ...samples[start], constantRangeBoundary: 'single' });
      return;
    }
    compact.push({ ...samples[start], constantRangeBoundary: 'start' });
    compact.push({ ...samples[end], constantRangeBoundary: 'end' });
  };
  for (let index = 1; index < samples.length; index += 1) {
    if (areMeasurementValuesEqual(samples[index]?.actual, samples[index - 1]?.actual)) {
      continue;
    }
    appendRun(runStart, index - 1);
    runStart = index;
  }
  appendRun(runStart, samples.length - 1);
  return compact;
}

/**
 * 向量元素元数据（vectorElementMetadata）。
 * @param point 点。
 * @param edge 连线。
 * @param nodePort 节点端口。
 * @param nodes 节点集合。
 * @param samples 采样点集合。
 * 返回字段：names（names）、sourceNames（源Names）、targetNames（目标Names）。
 * 分支条件：!length；满足时进入对应处理路径。
 */
function vectorElementMetadata(point, edge, nodePort, nodes, samples) {
  /**
   * Coordinate vector element metadata.
   * Return case: an object with names, sourceNames, targetNames.
   * Early exit when !length: an object with names, sourceNames, targetNames.
   * Delegates to inputPortForNode, portCandidates.map, samples.reduce.
   * Delegates to namesFrom.
   */
  const targetPortIndex = Number(edge?.targetPortIndex) || 0;
  const targetNodePort = inputPortForNode(nodes, edge?.targetNodeId, targetPortIndex);
  const sourceCandidates = [
    edge?.sourcePortMeta,
    edge?.sourcePort,
    nodePort?.meta,
    nodePort
  ].filter(Boolean);
  const targetCandidates = [
    edge?.targetPortMeta,
    edge?.targetPort,
    targetNodePort?.meta,
    targetNodePort
  ].filter(Boolean);
  const portCandidates = [...sourceCandidates, ...targetCandidates];
  const declaredLength = Math.max(0, ...portCandidates.map((port) => {
    const length = Number(port?.vectorLength ?? port?.length ?? port?.shape?.[0]);
    return Number.isInteger(length) && length > 0 ? length : 0;
  }));
  const observedLength = samples.reduce((length, sample) => (
    Array.isArray(sample?.actual) ? Math.max(length, sample.actual.length) : length
  ), 0);
  const length = Math.max(
    Number.isInteger(declaredLength) && declaredLength > 0 ? declaredLength : 0,
    observedLength
  );
  if (!length) return { names: [], sourceNames: [], targetNames: [] };
  /**
   * 名称集合从（namesFrom）。
   * @param candidates candidates。
   * 返回路径：Array.from({ length }, (_, index) => ( candidates .map((port) => String(port?.vectorElementNames?.[index] ?? '').trim())。
   */
  const namesFrom = (candidates) => Array.from({ length }, (_, index) => (
    candidates
      .map((port) => String(port?.vectorElementNames?.[index] ?? '').trim())
      .find(Boolean) || ''
  ));
  const sourceNames = namesFrom(sourceCandidates);
  const targetNames = namesFrom(targetCandidates);
  const savedNames = Array.isArray(point?.vectorElementNames) ? point.vectorElementNames : [];
  const names = Array.from({ length }, (_, index) => (
    String(savedNames[index] ?? '').trim()
    || sourceNames[index]
    || targetNames[index]
    || `第 ${index + 1} 路`
  ));
  return { names, sourceNames, targetNames };
}

/**
 * 向量元素索引（vectorElementIndex）。
 * @param point 点。
 * @param names 名称集合。
 * 返回路径：null。
 * 返回路径：Number.isInteger(requested) ? Math.max(0, Math.min(requested, names.length - 1)) : 0。
 * 分支条件：!names.length；满足时进入对应处理路径。
 */
function vectorElementIndex(point, names) {
  /**
   * Coordinate vector element index.
   * Return case: null.
   * Return case: the result of Math.max or 0.
   * Early exit when !names.length: null.
   */
  if (!names.length) return null;
  const requested = Number.parseInt(point?.vectorIndex, 10);
  return Number.isInteger(requested)
    ? Math.max(0, Math.min(requested, names.length - 1))
    : 0;
}

/**
 * 标量元素元数据（scalarElementMetadata）。
 * @param edge 连线。
 * @param nodePort 节点端口。
 * @param nodes 节点集合。
 * 返回字段：sourceElementName（源Element名称）、targetElementName（目标Element名称）。
 */
function scalarElementMetadata(edge, nodePort, nodes) {
  /**
   * Coordinate scalar element metadata.
   * Return case: an object with sourceElementName, targetElementName.
   * Delegates to inputPortForNode, nameFrom.
   */
  const targetPortIndex = Number(edge?.targetPortIndex) || 0;
  const targetNodePort = inputPortForNode(nodes, edge?.targetNodeId, targetPortIndex);
  const sourceCandidates = [edge?.sourcePortMeta, edge?.sourcePort, nodePort?.meta, nodePort].filter(Boolean);
  const targetCandidates = [edge?.targetPortMeta, edge?.targetPort, targetNodePort?.meta, targetNodePort].filter(Boolean);
  /**
   * 名称从（nameFrom）。
   * @param candidates candidates。
   * 返回路径：candidates .map((port) => String(port?.elementNames?.[0] ?? port?.elementName ?? '').trim()) .find(Boolean) || ''。
   */
  const nameFrom = (candidates) => candidates
    .map((port) => String(port?.elementNames?.[0] ?? port?.elementName ?? '').trim())
    .find(Boolean) || '';
  return {
    sourceElementName: nameFrom(sourceCandidates),
    targetElementName: nameFrom(targetCandidates)
  };
}

/**
 * 矩阵Cell（matrixCell）。
 * @param row 行。
 * @param pointCode 点代码。
 * 返回路径：Array.isArray(row?.cells) ? row.cells.find((cell) => String(cell?.pointCode ?? cell?.pointId ?? '') === pointCode) : nul。
 */
function matrixCell(row, pointCode) {
  /**
   * Coordinate matrix cell.
   * Return case: the matching entry, or undefined or null.
   * Delegates to row.cells.find.
   */
  return Array.isArray(row?.cells)
    ? row.cells.find((cell) => String(cell?.pointCode ?? cell?.pointId ?? '') === pointCode)
    : null;
}

/**
 * 点Observed状态（pointObservedState）。
 * @param point 点。
 * @param dMatrix d矩阵。
 * @param enabledFaultIds 启用故障标识集合。
 * 返回路径：'unknown'。
 * 返回路径：activeCells.some((cell) => cell.detectable) ? 'abnormal' : 'normal'。
 * 分支条件：!activeRows.length；满足时进入对应处理路径。
 * 分支条件：!activeCells.length；满足时进入对应处理路径。
 */
function pointObservedState(point, dMatrix, enabledFaultIds) {
  /**
   * Coordinate point observed state.
   * Return case: "unknown".
   * Return case: "abnormal" or "normal".
   * Early exit when !activeRows.length: "unknown".
   * Early exit when !activeCells.length: "unknown".
   * Delegates to activeRows.map, activeCells.some.
   */
  const pointCode = String(point?.shortName ?? point?.pointCode ?? point?.pointId ?? '');
  const activeRows = (Array.isArray(dMatrix?.rows) ? dMatrix.rows : [])
    .filter((row) => enabledFaultIds.has(String(row?.faultId ?? row?.faultTypeId ?? row?.caseId ?? row?.id ?? '')));
  if (!activeRows.length) {
    return 'unknown';
  }
  const activeCells = activeRows.map((row) => matrixCell(row, pointCode)).filter(Boolean);
  if (!activeCells.length) {
    return 'unknown';
  }
  return activeCells.some((cell) => cell.detectable)
    ? 'abnormal'
    : 'normal';
}

/**
 * 构建测量点（buildMeasurementPoint）。
 * @param point 点。
 * @param edges 连线集合。
 * @param connections 连接集合。
 * @param nodes 节点集合。
 * @param componentOutputs 组件输出集合。
 * @param connectionBindings 连接绑定集合。
 * 返回字段：pointCode（点代码）、pointId（点标识）、pointName（点名称）、channel（通道）、sourceDeviceId（源Device标识）、sourcePort（源端口）、samples（samples）。
 */
function buildMeasurementPoint(point, edges, connections, nodes, componentOutputs, connectionBindings) {
  /**
   * Build measurement point.
   * Return case: an object with pointCode, pointId, pointName, channel, hasWireFault, sourceDeviceId, sourcePort, samples; spread fields preserve the supplied base record.
   * Delegates to sourceForPoint, targetForPoint, pointSamples.
   * Delegates to vectorElementMetadata, vectorElementIndex, scalarElementMetadata.
   * Delegates to rawSamples.some, rawSamples.map, compactMeasurementSamples.
   */
  const { edge, nodeId, nodePort, channel, sourceDeviceId, sourcePort } = sourceForPoint(point, edges, connections, nodes, connectionBindings);
  const { targetDeviceId, targetPort } = targetForPoint(point, edges, connections, nodes, connectionBindings);
  const rawSamples = pointSamples(point, edge, nodeId, nodePort, componentOutputs);
  const { names, sourceNames, targetNames } = vectorElementMetadata(point, edge, nodePort, nodes, rawSamples);
  const index = vectorElementIndex(point, names);
  const scalarElements = scalarElementMetadata(edge, nodePort, nodes);
  const sourceVectorElementName = index === null
    ? ''
    : (String(point?.sourceVectorElementName ?? '').trim() || sourceNames[index] || names[index]);
  const declaredTargetVectorElementName = index === null
    ? ''
    : (String(point?.targetVectorElementName ?? '').trim() || targetNames[index] || sourceVectorElementName);
  const targetVectorElementName = declaredTargetVectorElementName;
  const isScalarMeasurement = index === null
    && !rawSamples.some((sample) => Array.isArray(sample?.actual));
  const sourceElementName = index === null
    ? (String(point?.sourceElementName ?? '').trim() || scalarElements.sourceElementName || (isScalarMeasurement ? '元素 1' : ''))
    : '';
  const targetElementName = index === null
    ? (String(point?.targetElementName ?? '').trim() || scalarElements.targetElementName || sourceElementName || (isScalarMeasurement ? '元素 1' : ''))
    : '';
  const displayElementName = sourceVectorElementName
    || targetVectorElementName
    || scalarElements.sourceElementName
    || scalarElements.targetElementName;
  const pointName = String(point?.name ?? '');
  const selectedSamples = index === null
    ? rawSamples
    : rawSamples.map((sample) => ({
      time: sample.time,
      actual: Array.isArray(sample.actual) ? sample.actual[index] ?? null : null
    }));
  return {
    pointCode: String(point?.shortName ?? point?.pointCode ?? point?.pointId ?? ''),
    pointId: String(point?.pointId ?? ''),
    pointName: index === null || !displayElementName
      ? pointName
      : (pointName ? `${pointName} · ${displayElementName}` : displayElementName),
    channel,
    hasWireFault: false,
    sourceDeviceId,
    sourcePort,
    // Persist the receiving endpoint only when it can be represented as a
    // complete component/port pair.  This avoids exporting a misleading
    // component ID for legacy records that have no target-port metadata.
    ...(targetDeviceId && targetPort ? { targetDeviceId, targetPort } : {}),
    samples: compactMeasurementSamples(selectedSamples),
    ...(index === null
      ? (sourceElementName || targetElementName ? { sourceElementName, targetElementName } : {})
      : { sourceVectorElementName, targetVectorElementName })
  };
}

// Fault flags describe enabled faults on the wire, not faults propagated from upstream.
function buildMeasurementRecord(point, edges, connections, nodes, componentOutputs, connectionBindings, faults) {
  /**
   * Build measurement record.
   * Return case: the base value.
   * Return case: an object with pointCode, pointId, pointName, channel, hasWireFault, source, target; spread fields preserve the supplied base record.
   * Early exit when !hasWireFault: the base value.
   * Delegates to buildMeasurementPoint, sourceForPoint, connectionBindings.find.
   * Delegates to faults.filter, enabledFaults.some, pointSamples.
   * Delegates to vectorElementMetadata, vectorElementIndex, samplesFor.
   * Throws new Error('故障连线测点缺少完整的两端端口信息：' + base.pointCode).
   */
  const base = buildMeasurementPoint(point, edges, connections, nodes, componentOutputs, connectionBindings);
  const { edge, nodeId, nodePort } = sourceForPoint(point, edges, connections, nodes, connectionBindings);
  const edgeId = String(edge?.id ?? point?.edgeId ?? point?.edgeID ?? point?.targetEdgeId ?? point?.targetId ?? '');
  const binding = connectionBindings.find((item) => item.backingEdgeIds.includes(edgeId));
  const wireEdgeIds = new Set((binding?.backingEdgeIds ?? [edgeId]).filter(Boolean));
  const enabledFaults = faults.filter((fault) => fault?.enabled !== false);
  const hasWireFault = enabledFaults.some((fault) => wireEdgeIds.has(String(fault?.targetId ?? '')));
  if (!hasWireFault) return base;

  if (!edge || !base.sourceDeviceId || !base.sourcePort || !base.targetDeviceId || !base.targetPort) {
    throw new Error('故障连线测点缺少完整的两端端口信息：' + base.pointCode);
  }
  const rawSamples = pointSamples(point, edge, nodeId, nodePort, componentOutputs);
  const metadata = vectorElementMetadata(point, edge, nodePort, nodes, rawSamples);
  const index = vectorElementIndex(point, metadata.names);
  const sourceName = index === null ? base.sourceElementName
    : point?.sourceVectorElementName || metadata.sourceNames[index] || metadata.names[index];
  const targetName = index === null ? base.targetElementName
    : point?.targetVectorElementName || metadata.targetNames[index] || sourceName;
  const localHasFault = enabledFaults.some((fault) => String(fault?.targetId ?? '') === edgeId);
  const steps = Array.isArray(componentOutputs?.steps) ? componentOutputs.steps : [];
  const samplesFor = (side) => compactMeasurementSamples(rawSamples.map((sample, sampleIndex) => {
    /**
     * Callback for rawSamples.map within buildMeasurementRecord.
     * @param sample Sample supplied by the caller.
     * @param sampleIndex Zero-based sample index.
     * @returns an object with time, actual.
     * Throws new Error('故障连线缺少两端采样数据，请重新运行仿真后再导出实践任务：' + base.pointCode).
     */
    const trace = steps[sampleIndex]?.edgeValues?.[edgeId];
    if (side === 'target' && localHasFault && !trace) {
      throw new Error('故障连线缺少两端采样数据，请重新运行仿真后再导出实践任务：' + base.pointCode);
    }
    const value = trace ? trace[side] : sample.actual;
    return { time: sample.time, actual: index === null ? value : (Array.isArray(value) ? value[index] ?? null : null) };
  }));
  return {
    pointCode: base.pointCode,
    pointId: base.pointId,
    pointName: base.pointName,
    channel: base.channel,
    hasWireFault: true,
    ...(index === null ? {} : { vectorIndex: index }),
    source: {
      sourceDeviceId: base.sourceDeviceId,
      sourcePort: base.sourcePort,
      sourceElementName: sourceName,
      samples: samplesFor('source')
    },
    target: {
      targetDeviceId: base.targetDeviceId,
      targetPort: base.targetPort,
      targetElementName: targetName,
      samples: samplesFor('target')
    }
  };
}

/**
 * 初始点状态集合（initialPointStates）。
 * @param dMatrix d矩阵。
 * @param executableModel 可执行模型。
 * 返回路径：points.map((point) => ({ pointCode: String(point?.shortName ?? point?.pointCode ?? point?.pointId ?? ''), observed: poin。
 */
function initialPointStates(dMatrix, executableModel) {
  /**
   * Coordinate initial point states.
   * Return case: the mapped collection.
   * Delegates to points.map.
   */
  const points = Array.isArray(dMatrix?.points) ? dMatrix.points : [];
  const enabledFaultIds = new Set((Array.isArray(executableModel?.faultInstances) ? executableModel.faultInstances : [])
    .filter((fault) => fault?.enabled !== false)
    .map((fault) => String(fault?.faultId ?? ''))
    .filter(Boolean));
  return points.map((point) => ({
    pointCode: String(point?.shortName ?? point?.pointCode ?? point?.pointId ?? ''),
    observed: pointObservedState(point, dMatrix, enabledFaultIds)
  }));
}

/**
 * 构建初始测量数据（buildInitialMeasurementData）。
 * @param dMatrix d矩阵。
 * @param executableModel 可执行模型。
 * @param renderData 渲染数据。
 * @param componentOutputs 组件输出集合。
 * @param exportMeasurementPoints 导出测量点集合。
 * @param connectionBindings 连接绑定集合。
 * 返回字段：physicalMeasurements（物理Measurements）、virtualMeasurements（virtualMeasurements）。
 */
function buildInitialMeasurementData(dMatrix, executableModel, renderData, componentOutputs, exportMeasurementPoints, connectionBindings, faults) {
  // Diagnostic activation controls the D matrix, but a created measurement
  // point is still a simulation result channel.  Preserve all configured
  // points during export (including points on a subsystem boundary) while
  // keeping the D matrix restricted to activated diagnostic points.
  /**
   * Build initial measurement data.
   * Return case: an object with physicalMeasurements, virtualMeasurements.
   * Delegates to pointsById.values, points.filter.
   */
  const pointsById = new Map();
  [
    ...(Array.isArray(dMatrix?.points) ? dMatrix.points : []),
    ...(Array.isArray(exportMeasurementPoints) ? exportMeasurementPoints : [])
  ].forEach((point) => {
    /**
     * Callback within buildInitialMeasurementData for the enclosing operation.
     * @param point Measurement-point metadata.
     * @returns undefined.
     * Early exit when !id: undefined.
     * Updates member state: pointsById.
     * Delegates to pointsById.set, pointsById.get.
     */
    const id = String(point?.pointId ?? point?.id ?? '');
    if (!id) return;
    pointsById.set(id, { ...(pointsById.get(id) ?? {}), ...point, pointId: id });
  });
  const points = [...pointsById.values()];
  const nodes = Array.isArray(executableModel?.nodes) ? executableModel.nodes : [];
  const edges = Array.isArray(executableModel?.edges) ? executableModel.edges : [];
  const connections = Array.isArray(renderData?.connections) ? renderData.connections : [];
  const physicalMeasurements = points
    .filter((point) => pointType(point) === 'physical')
    .map((point) => buildMeasurementRecord(point, edges, connections, nodes, componentOutputs, connectionBindings, faults));
  const virtualMeasurements = points
    .filter((point) => pointType(point) === 'virtual')
    .map((point) => buildMeasurementRecord(point, edges, connections, nodes, componentOutputs, connectionBindings, faults));
  return {
    physicalMeasurements,
    virtualMeasurements
  };
}

/**
 * 规范化实训动作类型（normalizePracticeActionType）。
 * @param step 阶跃。
 * 返回路径：'measurePoint'。
 * 返回路径：'adjustDisplayConsoleParameter'。
 * 分支条件：action === 'measure' || (!action && (step?.pointId || step?.pointCode))；满足时进入对应处理路径。
 * 分支条件：action === 'setCondition' || action === 'displayConsoleParameter'；满足时进入对应处理路径。
 */
function normalizePracticeActionType(step) {
  /**
   * Normalize practice action type.
   * Return case: "measurePoint".
   * Return case: "adjustDisplayConsoleParameter".
   * Return case: the action value.
   * Early exit when action === 'measure' || (!action && (step?.pointId || step?.pointCode)): "measurePoint".
   * Early exit when action === 'setCondition' || action === 'displayConsoleParameter': "adjustDisplayConsoleParameter".
   */
  const action = String(step?.actionType ?? step?.action ?? '');
  if (action === 'measure' || (!action && (step?.pointId || step?.pointCode))) {
    return 'measurePoint';
  }
  if (action === 'setCondition' || action === 'displayConsoleParameter') {
    return 'adjustDisplayConsoleParameter';
  }
  return action;
}

/**
 * 将初始排故路径的更换目标转换为公开设备或连线 ID。
 * @param path 后端生成或人工编辑的路径。
 * @param nodes 可执行模型中的节点。
 * @param bindings 按公开端点分组的连线。
 */
function normalizeInitialRecommendedPath(path, nodes, bindings) {
  /**
   * Normalize initial recommended path.
   * Return case: null.
   * Return case: an object with steps; spread fields preserve the supplied base record.
   * Early exit when !path || typeof path !== 'object': null.
   * Delegates to path.steps.flatMap.
   */
  if (!path || typeof path !== 'object') {
    return null;
  }
  const steps = Array.isArray(path.steps) ? path.steps.flatMap((step) => {
    /**
     * Callback for path.steps.flatMap within normalizeInitialRecommendedPath.
     * @param step Step supplied by the caller.
     * @returns the mapped collection.
     * @returns an object with actionType; spread fields preserve the supplied base record.
     * Delegates to normalizePracticeActionType, conditionChanges.filter, parameterEntries.map.
     */
    const actionType = normalizePracticeActionType(step);
    const targetId = String(
      step?.target?.id
      ?? (actionType === 'adjustDisplayConsoleParameter' ? (step?.consoleNodeId ?? step?.displayConsoleId) : undefined)
      ?? step?.targetId
      ?? step?.pointId
      ?? step?.pointCode
      ?? ''
    );
    const targetType = actionType === 'measurePoint'
      ? 'testPoint'
      : actionType === 'replaceWire'
        ? 'wire'
        : actionType === 'replaceComponent'
          ? 'component'
          : actionType === 'adjustDisplayConsoleParameter'
            ? 'displayConsole'
            : step?.target?.type;
    const conditionChanges = Array.isArray(step?.conditionChanges) ? step.conditionChanges : [];
    const componentId = String(
      step?.componentId
      ?? step?.targetComponentId
      ?? conditionChanges[0]?.componentId
      ?? ''
    );
    if (actionType === 'adjustDisplayConsoleParameter') {
      const explicitParameter = String(step?.parameter ?? step?.parameterName ?? '').trim();
      const parameterEntries = explicitParameter && Object.hasOwn(step ?? {}, 'value')
        ? [{ parameter: explicitParameter, value: step.value, componentId }]
        : step?.parameters && typeof step.parameters === 'object'
          ? Object.entries(step.parameters).map(([parameter, value]) => ({
            parameter,
            value,
            componentId: conditionChanges.find((change) => change?.parameterKey === parameter)?.componentId ?? componentId
          }))
          : conditionChanges
            .filter((change) => String(change?.parameterKey ?? '').trim())
            .map((change) => ({
              parameter: String(change.parameterKey),
              value: change.value,
              componentId: String(change.componentId ?? componentId)
            }));
      const {
        parameters: _parameters,
        conditionChanges: _conditionChanges,
        parameter: _parameter,
        parameterName: _parameterName,
        value: _value,
        ...baseStep
      } = step ?? {};
      return parameterEntries.map(({ parameter, value, componentId: entryComponentId }) => ({
        ...baseStep,
        actionType,
        ...(targetType && targetId ? { target: { ...(step?.target ?? {}), type: targetType, id: targetId } } : {}),
        ...(entryComponentId ? { componentId: entryComponentId } : {}),
        parameter,
        value
      }));
    }
    return {
      ...step,
      actionType,
      ...((!step?.actionType || actionType === 'adjustDisplayConsoleParameter') && targetType && targetId
        ? { target: { ...(step?.target ?? {}), type: targetType, id: targetId } }
        : {}),
      ...(actionType === 'adjustDisplayConsoleParameter' && componentId ? { componentId } : {})
    };
  }) : [];
  // Local fallback plans and saved overrides can still refer to canvas IDs.
  // Leave the D matrix, graph and test-point IDs in executable coordinates.
  const devices = new Map(nodes.map((node) => [node.id, simulationResultDeviceId(node, node.id, nodes)]));
  const wires = new Map(bindings.flatMap(({ backingEdgeIds }) =>
    backingEdgeIds.map((id) => [id, backingEdgeIds[0]])));
  const result = { ...path, steps };
  for (const field of ['steps', 'keySteps', 'confirmedRepairTargets']) {
    if (!Array.isArray(result[field])) continue;
    result[field] = result[field].map((step) => {
      const action = normalizePracticeActionType(step);
      if (action !== 'replaceComponent' && action !== 'replaceWire') return step;
      const id = step.target?.id ?? step.targetId;
      const publicId = (action === 'replaceWire' ? wires : devices).get(id);
      if (!publicId) return step;
      return {
        ...step,
        ...(step.target ? { target: { ...step.target, id: publicId } } : {}),
        ...(step.targetId != null ? { targetId: publicId } : {}),
        ...(step.id === `${action}-${id}` ? { id: `${action}-${publicId}` } : {})
      };
    });
  }
  return result;
}

/**
 * 规范化连接绑定集合（normalizeConnectionBindings）。
 * @param bindings 绑定集合。
 * 返回路径：[...grouped.values()]。
 */
function normalizeConnectionBindings(bindings) {
  /**
   * Normalize connection bindings.
   * Return case: an array of 1 entries.
   * Delegates to grouped.values.
   */
  const grouped = new Map();
  (Array.isArray(bindings) ? bindings : []).forEach((binding) => {
    /**
     * Callback within normalizeConnectionBindings for the enclosing operation.
     * @param binding Binding supplied by the caller.
     * @returns undefined.
     * Early exit when Object.values(normalized).some((value) => !value): undefined.
     * Updates member state: grouped.
     * Delegates to grouped.get, grouped.set.
     */
    const normalized = {
      sourceDeviceId: String(binding?.sourceDeviceId ?? '').trim(),
      targetDeviceId: String(binding?.targetDeviceId ?? '').trim(),
      sourcePort: String(binding?.sourcePort ?? '').trim(),
      targetPort: String(binding?.targetPort ?? '').trim()
    };
    if (Object.values(normalized).some((value) => !value)) return;
    const key = `${normalized.sourceDeviceId}\u0000${normalized.sourcePort}\u0000${normalized.targetDeviceId}\u0000${normalized.targetPort}`;
    const current = grouped.get(key) ?? { ...normalized, backingEdgeIds: [] };
    (Array.isArray(binding?.backingEdgeIds) ? binding.backingEdgeIds : [])
      .map((edgeId) => String(edgeId ?? '').trim())
      .filter(Boolean)
      .forEach((edgeId) => {
        if (!current.backingEdgeIds.includes(edgeId)) current.backingEdgeIds.push(edgeId);
      });
    if (current.backingEdgeIds.length) grouped.set(key, current);
  });
  return [...grouped.values()];
}

/**
 * 构建实训任务包（buildPracticeTaskPackage）。
 * @param input 输入；省略时使用 {}。
 * 返回字段：schemaVersion（结构定义版本）、kind（类别）、exportedAt（exportedAt）、taskId（任务标识）、meta（meta）、publicData（公开数据）、privateData（内部数据）。
 * 分支条件：connectionBindings.length > 0；满足时进入对应处理路径。
 * 分支条件：displayConsoleDevices.length；满足时进入对应处理路径。
 * 成员写入：executableModel.connectionBindings、executableModel.displayConsoleDevices；调用时需考虑这些状态变更。
 */
export function buildPracticeTaskPackage(input = {}) {
  /**
   * Assemble the public task package and private scoring data from the current workbench.
   * Return case: an object with schemaVersion, kind, exportedAt, taskId, meta, publicData, privateData.
   * Updates member state: executableModel.simulationConfig, executableModel.connectionBindings, renderData.timeUnit.
   * Updates member state: executableModel.displayConsoleDevices.
   * Delegates to clone, normalizeTimeUnit, normalizeInitialRecommendedPath.
   * Delegates to normalizeConnectionBindings, buildDiagnosticConditions, diagnosticConditions.map.
   * Delegates to buildInitialMeasurementData, points.forEach, buildMeasurementPortDeclarations.
   */
  const meta = clone(input.meta, {});
  const executableModel = clone(input.executableModel, {
    schemaVersion: 1,
    packageId: 'frontend-package',
    simulationConfig: {},
    nodes: [],
    edges: [],
    faultInstances: [],
    measurementPoints: []
  });
  const measurementExecutableModel = clone(input.measurementExecutableModel, executableModel);
  const dMatrix = clone(input.dMatrix, null);
  const simulationConfig = executableModel.simulationConfig ?? {};
  const timeUnit = normalizeTimeUnit(meta.timeUnit ?? simulationConfig.timeUnit ?? simulationConfig.durationUnit);
  executableModel.simulationConfig = { ...simulationConfig, timeUnit };
  const savedSimulationConfig = {
    duration: simulationConfig.duration ?? meta.duration ?? null,
    stepSize: simulationConfig.stepSize ?? meta.stepSize ?? null,
    timeUnit
  };
  const savedMeta = {
    ...meta,
    duration: savedSimulationConfig.duration,
    stepSize: savedSimulationConfig.stepSize,
    timeUnit
  };
  const practiceFaults = clone(input.practiceFaults, []);
  const targetFault = practiceFaults[0] ?? null;
  const connectionBindings = normalizeConnectionBindings(input.connectionBindings);
  const initialRecommendedPath = normalizeInitialRecommendedPath(
    input.combinedTroubleshootingPath ?? targetFault?.troubleshootingPath, executableModel.nodes ?? [], connectionBindings
  );
  const targetFaultIds = Array.from(new Set((Array.isArray(input.targetFaultIds)
    ? input.targetFaultIds
    : Array.isArray(initialRecommendedPath?.faultIds)
      ? initialRecommendedPath.faultIds
      : targetFault?.faultIds ?? [targetFault?.faultId])
    .map((faultId) => String(faultId ?? '').trim())
    .filter(Boolean)));
  const keyMeasurementPoints = clone(input.keyMeasurementPoints, []);
  if (connectionBindings.length > 0) {
    executableModel.connectionBindings = clone(connectionBindings);
  }
  const diagnosticConditions = buildDiagnosticConditions(dMatrix, input.diagnosticConditions);
  const diagnosticContext = {
    values: Object.fromEntries(diagnosticConditions.map((condition) => [condition.key, condition.currentValue]))
  };
  const initialMeasurementData = buildInitialMeasurementData(
    dMatrix,
    measurementExecutableModel,
    input.renderData,
    input.componentOutputs,
    input.exportMeasurementPoints,
    connectionBindings,
    Array.isArray(executableModel.faultInstances) ? executableModel.faultInstances : []
  );
  for (const points of [initialMeasurementData.physicalMeasurements, initialMeasurementData.virtualMeasurements]) {
    points.forEach((point) => {
      /**
       * Callback for points.forEach within buildPracticeTaskPackage.
       * @param point Measurement-point metadata.
       * Updates member state: point.source.samples, point.target.samples, point.samples.
       * Delegates to convertSampleTimes.
       */
      if (point.hasWireFault) {
        point.source.samples = convertSampleTimes(point.source.samples, timeUnit, 'time');
        point.target.samples = convertSampleTimes(point.target.samples, timeUnit, 'time');
      } else {
        point.samples = convertSampleTimes(point.samples, timeUnit, 'time');
      }
    });
  }
  const renderData = buildMeasurementPortDeclarations(input.renderData, initialMeasurementData);
  renderData.timeUnit = timeUnit;
  renderData.devices.filter((device) => device.type === 'display_console').forEach((device) => {
    /**
     * Callback within buildPracticeTaskPackage for the enclosing operation.
     * @param device Device supplied by the caller.
     */
    Object.values(device.channels ?? {}).forEach((channel) => {
      if (Array.isArray(channel?.series)) channel.series = convertSampleTimes(channel.series, timeUnit, 't');
    });
  });
  const displayConsoleDevices = renderData.devices
    .filter((device) => device.type === 'display_console')
    .map((device) => ({
      ...device,
      channels: Object.fromEntries(Object.entries(device.channels ?? {}).map(([id, channel]) => {
        const { series, ...definition } = channel;
        return [id, definition];
      }))
    }));
  if (displayConsoleDevices.length) {
    executableModel.displayConsoleDevices = displayConsoleDevices;
  }

  return {
    schemaVersion: 1,
    kind: '3d-practice-task-package',
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    taskId: String(input.taskId ?? meta.resultId ?? `practice-${Date.now()}`),
    meta: savedMeta,
    publicData: {
      modelRevision: Number.isInteger(input.modelRevision) ? input.modelRevision : 0,
      renderData,
      initialSimulationResult: {
        status: savedMeta.status ?? 'completed',
        simulationConfig: clone(savedSimulationConfig),
        ...initialMeasurementData,
        diagnosticContext,
        summary: clone(input.summary, {})
      }
    },
    privateData: {
      executableModel,
      connectionBindings,
      targetFaultId: targetFaultIds[0] ?? null,
      targetFaultIds,
      dMatrix,
      displayConsoleControls: buildDisplayConsoleControls(input.renderData),
      diagnosticConditions,
      initialPointStates: initialPointStates(dMatrix, executableModel),
      initialRecommendedPath,
      keyMeasurementPoints
    }
  };
}
