// 模块定位：src/services/signalComponentRuntime.js。
// 公开接口：sanitizeSignalValue、parseSignalScalar、isSignalUtilityType、normalizeSignalUtilityNode、evaluateFlowBlockOutputs、evaluateSignalUtilityOutputs。
/**
 * 最小值MULTI输入数量（MIN_MULTI_INPUT_COUNT）。
 * 初始值：2。
 */
const MIN_MULTI_INPUT_COUNT = 2;

/**
 * 清洗信号值（sanitizeSignalValue）。
 * @param value 值。
 * 返回路径：value.map(sanitizeSignalValue)。
 * 返回路径：Number.isFinite(numeric) ? numeric : 0。
 * 分支条件：Array.isArray(value)；满足时进入对应处理路径。
 */
export function sanitizeSignalValue(value) {
  /**
   * Sanitize signal value.
   * Return case: the mapped collection.
   * Return case: the numeric value or 0.
   * Early exit when Array.isArray(value): the mapped collection.
   * Delegates to value.map.
   */
  if (Array.isArray(value)) {
    return value.map(sanitizeSignalValue);
  }

  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

/**
 * 解析信号标量（parseSignalScalar）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：Number.isFinite(numeric) ? numeric : fallback。
 */
export function parseSignalScalar(value, fallback = 0) {
  /**
   * Parse signal scalar.
   * Return case: the numeric value or the fallback value.
   */
  const numeric = Number.parseFloat(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/**
 * 限制输入数量（clampInputCount）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 MIN_MULTI_INPUT_COUNT。
 * 返回路径：fallback。
 * 返回路径：Math.max(MIN_MULTI_INPUT_COUNT, parsed)。
 * 分支条件：!Number.isFinite(parsed)；满足时进入对应处理路径。
 */
function clampInputCount(value, fallback = MIN_MULTI_INPUT_COUNT) {
  /**
   * Coordinate clamp input count.
   * Return case: the fallback value.
   * Return case: the result of Math.max.
   * Early exit when !Number.isFinite(parsed): the fallback value.
   */
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.max(MIN_MULTI_INPUT_COUNT, parsed);
}

/**
 * 规范化Signs（normalizeSigns）。
 * @param signs signs。
 * @param inputCount 输入数量。
 * 返回路径：Array.from({ length: inputCount }, (_, index) => ( source[index] === '-' ? '-' : '+' ))。
 */
function normalizeSigns(signs, inputCount) {
  /**
   * Normalize signs.
   * Return case: the result of Array.from.
   */
  const source = Array.isArray(signs) ? signs : String(signs || '').split('');
  return Array.from({ length: inputCount }, (_, index) => (
    source[index] === '-' ? '-' : '+'
  ));
}

/**
 * 判断信号Utility类型（isSignalUtilityType）。
 * @param type 类型。
 * 返回路径：type === 'gain_block' || type === 'sum_block' || type === 'mux_block'。
 */
export function isSignalUtilityType(type) {
  /**
   * Determine signal utility type.
   * Return case: type === 'gain_block' || type === 'sum_block' || type === 'mux_block'.
   */
  return type === 'gain_block' || type === 'sum_block' || type === 'mux_block';
}

/**
 * 规范化信号Utility节点（normalizeSignalUtilityNode）。
 * @param node 节点。
 * 返回路径：node。
 * 分支条件：!node || !isSignalUtilityType(node.type)；满足时进入对应处理路径。
 * 分支条件：node.type === 'gain_block'；满足时进入对应处理路径。
 * 后续分支条件：node.type === 'sum_block'；按函数中的先后顺序参与处理。
 * 后续分支条件：node.type === 'mux_block'；按函数中的先后顺序参与处理。
 * 成员写入：node.props、node.props.gain、node.props.inputFormat、node.props.outputFormat、node.props.inputCount、node.props.signs；调用时需考虑这些状态变更。
 */
export function normalizeSignalUtilityNode(node) {
  /**
   * Normalize signal utility node.
   * Return case: the node value.
   * Early exit when !node || !isSignalUtilityType(node.type): the node value.
   * Updates member state: node.props, node.props.gain, node.props.inputFormat.
   * Updates member state: node.props.outputFormat, node.props.inputCount, node.props.signs.
   * Delegates to isSignalUtilityType, clampInputCount, normalizeSigns.
   */
  if (!node || !isSignalUtilityType(node.type)) {
    return node;
  }

  node.props = node.props && typeof node.props === 'object' ? node.props : {};

  if (node.type === 'gain_block') {
    node.props.gain = String(node.props.gain ?? '1.0');
    node.props.inputFormat = node.props.inputFormat || '标量';
    node.props.outputFormat = node.props.outputFormat || '标量';
  }

  if (node.type === 'sum_block') {
    node.props.inputCount = clampInputCount(node.props.inputCount);
    node.props.signs = normalizeSigns(node.props.signs, node.props.inputCount);
    node.props.outputFormat = node.props.outputFormat || '标量';
  }

  if (node.type === 'mux_block') {
    node.props.inputCount = clampInputCount(node.props.inputCount);
    node.props.outputFormat = node.props.outputFormat || '向量';
  }

  return node;
}

/**
 * 求值流程块输出集合（evaluateFlowBlockOutputs）。
 * @param inputValues 输入值集合；省略时使用 []。
 * 返回字段：outputs（输出集合）、middleValues（middle值集合）。
 */
export function evaluateFlowBlockOutputs(inputValues = []) {
  /**
   * Evaluate flow block outputs.
   * Return case: an object with outputs, middleValues.
   * Delegates to sanitizeSignalValue.
   */
  return {
    outputs: [sanitizeSignalValue(inputValues[0] ?? 0)],
    middleValues: []
  };
}

/**
 * 求值信号Utility输出集合（evaluateSignalUtilityOutputs）。
 * @param node 节点。
 * @param inputValues 输入值集合；省略时使用 []。
 * 返回字段：outputs（输出集合）、middleValues（middle值集合）。
 * 返回路径：null。
 * 分支条件：!node || !isSignalUtilityType(node.type)；满足时进入对应处理路径。
 * 分支条件：node.type === 'gain_block'；满足时进入对应处理路径。
 * 后续分支条件：node.type === 'sum_block'；按函数中的先后顺序参与处理。
 */
export function evaluateSignalUtilityOutputs(node, inputValues = []) {
  /**
   * Evaluate signal utility outputs.
   * Return case: null.
   * Return case: an object with outputs, middleValues.
   * Early exit when !node || !isSignalUtilityType(node.type): null.
   * Delegates to isSignalUtilityType, normalizeSignalUtilityNode, sanitizeSignalValue.
   * Delegates to parseSignalScalar.
   */
  if (!node || !isSignalUtilityType(node.type)) {
    return null;
  }

  normalizeSignalUtilityNode(node);

  if (node.type === 'gain_block') {
    const inputValue = sanitizeSignalValue(inputValues[0] ?? 0);
    const gain = parseSignalScalar(node.props?.gain, 1);
    return {
      outputs: [sanitizeSignalValue(inputValue * gain)],
      middleValues: []
    };
  }

  if (node.type === 'sum_block') {
    let total = 0;
    for (let index = 0; index < node.props.inputCount; index += 1) {
      const value = sanitizeSignalValue(inputValues[index] ?? 0);
      const sign = node.props.signs?.[index] === '-' ? -1 : 1;
      total += sign * value;
    }

    return {
      outputs: [sanitizeSignalValue(total)],
      middleValues: []
    };
  }

  const packed = Array.from(
    { length: node.props.inputCount },
    (_, index) => sanitizeSignalValue(inputValues[index] ?? 0)
  );

  return {
    outputs: [packed],
    middleValues: []
  };
}
