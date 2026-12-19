// 模块定位：src/services/pythonFlowBindingRuntime.js。
// 公开接口：getPythonBindingDefaultValue、executeFlowBlockPythonBindingSync、executeSimulationBlockPythonBindingSync。
// 依赖入口：./pythonExecutionAdapter.js。
import { executePythonBindingSync } from './pythonExecutionAdapter.js';

/**
 * 规范化类型（normalizeType）。
 * @param type 类型。
 * 返回路径：String(type ?? 'any').trim().toLowerCase()。
 */
function normalizeType(type) {
  /**
   * Normalize type.
   * Return case: String(type ?? 'any').trim().toLowerCase().
   */
  return String(type ?? 'any').trim().toLowerCase();
}

/**
 * 读取Named值（readNamedValue）。
 * @param collection 集合。
 * @param item 项。
 * @param index 索引。
 * 返回路径：collection[index]。
 * 返回路径：undefined。
 * 分支条件：Array.isArray(collection)；满足时进入对应处理路径。
 * 分支条件：!collection || typeof collection !== 'object'；满足时进入对应处理路径。
 * 后续分支条件：item?.varName && Object.prototype.hasOwnProperty.call(collection, item.varName)；按函数中的先后顺序参与处理。
 * 后续分支条件：item?.displayName && Object.prototype.hasOwnProperty.call(collection, item.displayName)；按函数中的先后顺序参与处理。
 */
function readNamedValue(collection, item, index) {
  /**
   * Read named value.
   * Return case: collection[index].
   * Return case: the undefined value.
   * Return case: collection[item.varName].
   * Return case: collection[item.displayName].
   * Early exit when Array.isArray(collection): collection[index].
   * Early exit when !collection || typeof collection !== 'object': the undefined value.
   * Early exit when item?.varName && Object.prototype.hasOwnProperty.call(collection, item.varName): collection[item.varName].
   */
  if (Array.isArray(collection)) {
    return collection[index];
  }
  if (!collection || typeof collection !== 'object') {
    return undefined;
  }
  if (item?.varName && Object.prototype.hasOwnProperty.call(collection, item.varName)) {
    return collection[item.varName];
  }
  if (item?.displayName && Object.prototype.hasOwnProperty.call(collection, item.displayName)) {
    return collection[item.displayName];
  }
  return undefined;
}

/**
 * 清洗数值（sanitizeNumber）。
 * @param value 值。
 * 返回路径：0。
 * 返回路径：numeric。
 * 分支条件：Number.isNaN(numeric) || !Number.isFinite(numeric)；满足时进入对应处理路径。
 */
function sanitizeNumber(value) {
  /**
   * Sanitize number.
   * Return case: 0.
   * Return case: the numeric value.
   * Early exit when Number.isNaN(numeric) || !Number.isFinite(numeric): 0.
   */
  const numeric = Number(value);
  if (Number.isNaN(numeric) || !Number.isFinite(numeric)) {
    return 0;
  }
  return numeric;
}

/**
 * 清洗信号值（sanitizeSignalValue）。
 * @param value 值。
 * 返回路径：value.map(sanitizeNumber)。
 * 返回路径：sanitizeNumber(value)。
 * 分支条件：Array.isArray(value)；满足时进入对应处理路径。
 */
function sanitizeSignalValue(value) {
  /**
   * Sanitize signal value.
   * Return case: the mapped collection.
   * Return case: the result of sanitizeNumber.
   * Early exit when Array.isArray(value): the mapped collection.
   * Delegates to value.map, sanitizeNumber.
   */
  if (Array.isArray(value)) {
    return value.map(sanitizeNumber);
  }
  return sanitizeNumber(value);
}

/**
 * 获取Python绑定默认值（getPythonBindingDefaultValue）。
 * @param port 端口。
 * 返回路径：type === 'vector' || type === 'number[]' ? [] : 0。
 * 返回路径：fallback ? 1 : 0。
 * 分支条件：fallback === null || fallback === undefined || fallback === ''；满足时进入对应处理路径。
 * 分支条件：type === 'bool' || type === 'boolean'；满足时进入对应处理路径。
 * 后续分支条件：typeof fallback === 'boolean'；按函数中的先后顺序参与处理。
 * 后续分支条件：type === 'str' || type === 'string'；按函数中的先后顺序参与处理。
 */
export function getPythonBindingDefaultValue(port) {
  /**
   * Resolve python binding default value.
   * Return case: an empty array or 0.
   * Return case: 1 or 0.
   * Return case: the fallback value.
   * Return case: the result of sanitizeSignalValue.
   * Early exit when fallback === null || fallback === undefined || fallback === '': an empty array or 0.
   * Early exit when typeof fallback === 'boolean': 1 or 0.
   * Early exit when type === 'str' || type === 'string': the fallback value.
   * Delegates to normalizeType, sanitizeSignalValue.
   */
  const type = normalizeType(port?.type);
  const fallback = port?.default;

  if (fallback === null || fallback === undefined || fallback === '') {
    return type === 'vector' || type === 'number[]' ? [] : 0;
  }

  if (type === 'bool' || type === 'boolean') {
    if (typeof fallback === 'boolean') {
      return fallback ? 1 : 0;
    }
    const normalized = String(fallback).trim().toLowerCase();
    return ['true', '1', 'yes', 'on'].includes(normalized) ? 1 : 0;
  }

  if (type === 'str' || type === 'string') {
    return fallback;
  }

  return sanitizeSignalValue(fallback);
}

/**
 * 执行流程块Python绑定同步（executeFlowBlockPythonBindingSync）。
 * @param { nodeId, binding, inputValues = [], mode = 'actual', time = 0, dt = 0.1, adapterMode, exe 按字段解构的输入。
 * 返回字段：outputs（输出集合）、middleValues（middle值集合）、payload（载荷）、response（响应）。
 * 分支条件：mode === 'actual' && typeof applyElectricalFault === 'function' && resolvedOutputs.length && !Array.isArray(resolvedOutputs[0])；满足时进入对应处理路径。
 * 成员写入：resolvedOutputs[0]；调用时需考虑这些状态变更。
 */
export function executeFlowBlockPythonBindingSync({
  nodeId,
  binding,
  inputValues = [],
  mode = 'actual',
  time = 0,
  dt = 0.1,
  adapterMode,
  executeSync = executePythonBindingSync,
  applyElectricalFault
}) {
  /**
   * Coordinate execute flow block python binding sync.
   * Return case: an object with outputs, middleValues, payload, response.
   * Updates member state: resolvedOutputs[].
   * Delegates to inputs.map, outputs.map, middleVars.map.
   * Delegates to executeSync, sanitizeNumber, applyElectricalFault.
   */
  const inputs = binding?.portMapping?.inputs ?? [];
  const outputs = binding?.portMapping?.outputs ?? [];
  const middleVars = binding?.portMapping?.middleVars ?? [];

  const payloadInputs = Object.fromEntries(
    inputs.map((item, index) => {
      /**
       * Callback for inputs.map within executeFlowBlockPythonBindingSync.
       * @param item Item supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns an array of 2 entries.
       * Delegates to getPythonBindingDefaultValue, sanitizeSignalValue.
       */
      const upstreamValue = inputValues[index];
      const value = upstreamValue === undefined
        ? getPythonBindingDefaultValue(item)
        : sanitizeSignalValue(upstreamValue);
      return [item.varName, value];
    })
  );

  const payload = {
    nodeId,
    moduleName: binding?.moduleName ?? null,
    fileName: binding?.fileName ?? null,
    entryFunction: binding?.entryFunction ?? 'process',
    mode,
    time,
    dt,
    inputs: payloadInputs,
    inputNames: inputs.map((item) => item.varName),
    outputNames: outputs.map((item) => item.varName),
    middleVarNames: middleVars.map((item) => item.varName),
    source: binding?.rawSource ?? ''
  };

  const response = executeSync({
    adapterMode: adapterMode ?? binding?.executionMode ?? 'mock',
    payload
  }) ?? {};

  const resolvedOutputs = outputs.map((item, index) => {
    const rawValue = readNamedValue(response.outputs, item, index);
    return sanitizeSignalValue(rawValue);
  });

  const resolvedMiddleValues = middleVars.map((item, index) => {
    const rawValue = readNamedValue(response.middleVars, item, index);
    return sanitizeSignalValue(rawValue);
  });

  if (mode === 'actual' && typeof applyElectricalFault === 'function' && resolvedOutputs.length && !Array.isArray(resolvedOutputs[0])) {
    resolvedOutputs[0] = sanitizeNumber(applyElectricalFault(resolvedOutputs[0], payload));
  }

  return {
    outputs: resolvedOutputs,
    middleValues: resolvedMiddleValues,
    payload,
    response
  };
}

/**
 * 执行仿真块Python绑定同步（executeSimulationBlockPythonBindingSync）。
 * 初始值：executeFlowBlockPythonBindingSync。
 */
export const executeSimulationBlockPythonBindingSync = executeFlowBlockPythonBindingSync;
