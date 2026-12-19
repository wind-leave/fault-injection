// 模块定位：src/services/multimeterMeasurementService.js。
// 公开接口：normalizeMultimeterMode、getMultimeterMeasurementKind、getMultimeterTargetKind、normalizeMultimeterBinding、normalizeMultimeterLead、encodeMultimeterLead、parseMultimeterLead、evaluateMultimeterLeads、readElectricalProperty。
/**
 * 模式别名集合（MODE_ALIASES）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const MODE_ALIASES = Object.freeze({
  // 直流电压（DC Voltage）：映射值为 '直流电压'。
  'DC Voltage': '直流电压',
  // 交流电压（AC Voltage）：映射值为 '交流电压'。
  'AC Voltage': '交流电压',
  // 直流当前（DC Current）：映射值为 '直流电流'。
  'DC Current': '直流电流',
  // 交流当前（AC Current）：映射值为 '交流电流'。
  'AC Current': '交流电流',
  Resistance: '电阻',
  Continuity: '通断'
});

/**
 * 规范化万用表模式（normalizeMultimeterMode）。
 * @param value 值。
 * 返回路径：MODE_ALIASES[mode] || mode || '直流电压'。
 */
export function normalizeMultimeterMode(value) {
  /**
   * Normalize multimeter mode.
   * Return case: MODE_ALIASES[mode] || mode || '直流电压'.
   */
  const mode = String(value ?? '').trim();
  return MODE_ALIASES[mode] || mode || '直流电压';
}

/**
 * 获取万用表测量类别（getMultimeterMeasurementKind）。
 * @param mode 模式。
 * 返回路径：'current'。
 * 返回路径：'resistance'。
 * 分支条件：normalized.includes('电流')；满足时进入对应处理路径。
 * 分支条件：normalized.includes('电阻')；满足时进入对应处理路径。
 * 后续分支条件：normalized.includes('通断')；按函数中的先后顺序参与处理。
 */
export function getMultimeterMeasurementKind(mode) {
  /**
   * Resolve multimeter measurement kind.
   * Return case: "current".
   * Return case: "resistance".
   * Return case: "continuity".
   * Return case: "voltage".
   * Early exit when normalized.includes('电流'): "current".
   * Early exit when normalized.includes('电阻'): "resistance".
   * Early exit when normalized.includes('通断'): "continuity".
   * Delegates to normalizeMultimeterMode, normalized.includes.
   */
  const normalized = normalizeMultimeterMode(mode);
  if (normalized.includes('电流')) return 'current';
  if (normalized.includes('电阻')) return 'resistance';
  if (normalized.includes('通断')) return 'continuity';
  return 'voltage';
}

/**
 * 获取万用表目标类别（getMultimeterTargetKind）。
 * @param mode 模式。
 * 返回路径：getMultimeterMeasurementKind(mode) === 'current' ? 'edge' : 'node'。
 */
export function getMultimeterTargetKind(mode) {
  /**
   * Resolve multimeter target kind.
   * Return case: "edge" or "node".
   * Delegates to getMultimeterMeasurementKind.
   */
  return getMultimeterMeasurementKind(mode) === 'current' ? 'edge' : 'node';
}

/**
 * 规范化万用表绑定（normalizeMultimeterBinding）。
 * @param props 组件属性；省略时使用 {}。
 * 返回字段：measurementTargetKind（测量目标类别）、measurementTargetId（测量目标标识）。
 */
export function normalizeMultimeterBinding(props = {}) {
  /**
   * Normalize multimeter binding.
   * Return case: an object with measurementTargetKind, measurementTargetId.
   * Delegates to getMultimeterTargetKind.
   */
  const expectedTargetKind = getMultimeterTargetKind(props.measurementMode);
  const targetId = String(props.measurementTargetId ?? '').trim();
  const storedKind = String(props.measurementTargetKind ?? '').trim();

  return {
    measurementTargetKind: storedKind === 'node' || storedKind === 'edge'
      ? storedKind
      : expectedTargetKind,
    measurementTargetId: targetId
  };
}

/**
 * 规范化万用表Lead（normalizeMultimeterLead）。
 * @param lead lead；省略时使用 {}。
 * 返回字段：nodeId（节点标识）、direction（direction）、portIndex（端口索引）。
 */
export function normalizeMultimeterLead(lead = {}) {
  /**
   * Normalize multimeter lead.
   * Return case: an object with nodeId, direction, portIndex.
   */
  const direction = String(lead.direction ?? '').trim();
  const portIndex = Number(lead.portIndex);
  return {
    nodeId: String(lead.nodeId ?? '').trim(),
    direction: direction === 'input' || direction === 'output' ? direction : '',
    portIndex: Number.isInteger(portIndex) && portIndex >= 0 ? portIndex : 0
  };
}

/**
 * 编码万用表Lead（encodeMultimeterLead）。
 * @param lead lead；省略时使用 {}。
 * 返回路径：normalized.nodeId && normalized.direction ? `${normalized.nodeId}|${normalized.direction}|${normalized.portIndex}` : ''。
 */
export function encodeMultimeterLead(lead = {}) {
  /**
   * Coordinate encode multimeter lead.
   * Return case: formatted text assembled from the current values or "".
   * Delegates to normalizeMultimeterLead.
   */
  const normalized = normalizeMultimeterLead(lead);
  return normalized.nodeId && normalized.direction
    ? `${normalized.nodeId}|${normalized.direction}|${normalized.portIndex}`
    : '';
}

/**
 * 解析万用表Lead（parseMultimeterLead）。
 * @param value 值；省略时使用 ''。
 * 返回路径：normalizeMultimeterLead({ nodeId, direction, portIndex })。
 */
export function parseMultimeterLead(value = '') {
  /**
   * Parse multimeter lead.
   * Return case: the result of normalizeMultimeterLead.
   * Delegates to normalizeMultimeterLead.
   */
  const [nodeId = '', direction = '', portIndex = '0'] = String(value).split('|');
  return normalizeMultimeterLead({ nodeId, direction, portIndex });
}

/**
 * 求值万用表Leads（evaluateMultimeterLeads）。
 * @param { positiveLead, negativeLead } 按字段解构的输入；省略时使用 {}。
 * @param nodes 节点集合；省略时使用 []。
 * @param edges 连线集合；省略时使用 []。
 * 返回字段：valid（有效）、reason（reason）、targetKind（目标类别）、polarity（polarity）、componentNodeId（组件节点标识）、inputPortIndex（输入端口索引）、edgeId（连线标识）。
 * 分支条件：!positive.nodeId || !negative.nodeId || !positive.direction || !negative.direction；满足时进入对应处理路径。
 * 分支条件：positive.nodeId === negative.nodeId；满足时进入对应处理路径。
 * 后续分支条件：positive.direction === 'input' && negative.direction === 'output'；按函数中的先后顺序参与处理。
 * 后续分支条件：positive.direction === 'output' && negative.direction === 'input'；按函数中的先后顺序参与处理。
 * 后续分支条件：matchingEdge；按函数中的先后顺序参与处理。
 */
export function evaluateMultimeterLeads({ positiveLead, negativeLead } = {}, nodes = [], edges = []) {
  /**
   * Evaluate multimeter leads.
   * Return case: an object with valid, reason.
   * Return case: an object with valid, targetKind, polarity, componentNodeId, inputPortIndex.
   * Return case: an object with valid, targetKind, polarity, edgeId.
   * Early exit when !positive.nodeId || !negative.nodeId || !positive.direction || !negative.direction: an object with valid, reason.
   * Early exit when positive.direction === 'input' && negative.direction === 'output': an object with valid, targetKind, polarity, componentNodeId, inputPortIndex.
   * Early exit when positive.direction === 'output' && negative.direction === 'input': an object with valid, targetKind, polarity, componentNodeId, inputPortIndex.
   * Delegates to normalizeMultimeterLead, edges.find.
   */
  const positive = normalizeMultimeterLead(positiveLead);
  const negative = normalizeMultimeterLead(negativeLead);
  if (!positive.nodeId || !negative.nodeId || !positive.direction || !negative.direction) {
    return { valid: false, reason: 'lead-not-connected' };
  }

  if (positive.nodeId === negative.nodeId) {
    if (positive.direction === 'input' && negative.direction === 'output') {
      return { valid: true, targetKind: 'component', polarity: 1, componentNodeId: positive.nodeId, inputPortIndex: positive.portIndex };
    }
    if (positive.direction === 'output' && negative.direction === 'input') {
      return { valid: true, targetKind: 'component', polarity: -1, componentNodeId: positive.nodeId, inputPortIndex: negative.portIndex };
    }
  }

  const matchingEdge = edges.find((edge) => (
    edge.sourceNodeId === positive.nodeId
    && Number(edge.sourcePortIndex ?? 0) === positive.portIndex
    && edge.targetNodeId === negative.nodeId
    && Number(edge.targetPortIndex ?? 0) === negative.portIndex
    && positive.direction === 'output'
    && negative.direction === 'input'
  ));
  if (matchingEdge) {
    return { valid: true, targetKind: 'edge', polarity: 1, edgeId: matchingEdge.id };
  }

  const reversedEdge = edges.find((edge) => (
    edge.sourceNodeId === negative.nodeId
    && Number(edge.sourcePortIndex ?? 0) === negative.portIndex
    && edge.targetNodeId === positive.nodeId
    && Number(edge.targetPortIndex ?? 0) === positive.portIndex
    && positive.direction === 'input'
    && negative.direction === 'output'
  ));
  if (reversedEdge) {
    return { valid: true, targetKind: 'edge', polarity: -1, edgeId: reversedEdge.id };
  }

  return { valid: false, reason: 'lead-pair-invalid' };
}

/**
 * 读取电气属性（readElectricalProperty）。
 * @param node 节点；省略时使用 {}。
 * @param names 名称集合；省略时使用 []。
 * 返回路径：value。
 * 返回路径：NaN。
 * 分支条件：Number.isFinite(value)；满足时进入对应处理路径。
 */
export function readElectricalProperty(node = {}, names = []) {
  /**
   * Read electrical property.
   * Return case: the value value.
   * Return case: the na n value.
   * Early exit when Number.isFinite(value): the value value.
   */
  const props = node?.props ?? {};
  const candidates = [props, node, ...[props.parameters, props.modelParameters, node.parameters]
    .filter(Array.isArray)
    .map((items) => Object.fromEntries(items.map((item) => [item?.key ?? item?.name, item?.value ?? item?.default])) )];

  for (const source of candidates) {
    for (const name of names) {
      const value = Number(source?.[name]);
      if (Number.isFinite(value)) return value;
    }
  }
  return NaN;
}
