// 模块定位：src/services/pythonExecutionAdapter.js。
// 公开接口：executePythonBindingSync。
/**
 * 清洗数值（sanitizeNumber）。
 * @param value 值。
 * 返回路径：Number.isFinite(numeric) ? numeric : 0。
 */
function sanitizeNumber(value) {
  /**
   * Sanitize number.
   * Return case: the numeric value or 0.
   */
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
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
 * 读取输入Environment（readInputEnvironment）。
 * @param payload 载荷。
 * 返回路径：Object.fromEntries( Object.entries(payload.inputs ?? {}).map(([key, value]) => [key, sanitizeSignalValue(value)]) )。
 */
function readInputEnvironment(payload) {
  /**
   * Read input environment.
   * Return case: the result of Object.fromEntries.
   */
  return Object.fromEntries(
    Object.entries(payload.inputs ?? {}).map(([key, value]) => [key, sanitizeSignalValue(value)])
  );
}

/**
 * 规范化PythonExpression（normalizePythonExpression）。
 * @param expression expression。
 * 返回路径：String(expression ?? '') .replace(/#.*$/g, '') .replace(/\bfloat\s*\(/g, '(') .replace(/\bint\s*\(/g, '(') .replace(/\ba。
 */
function normalizePythonExpression(expression) {
  /**
   * Normalize python expression.
   * Return case: String(expression ?? '') .replace(/#.*$/g, '') .replace(/\bfloat\s*\(/g, '(') .replace(/\bint\s*\(/g.
   */
  return String(expression ?? '')
    .replace(/#.*$/g, '')
    .replace(/\bfloat\s*\(/g, '(')
    .replace(/\bint\s*\(/g, '(')
    .replace(/\babs\s*\(/g, 'abs(')
    .trim();
}

/**
 * 求值PythonExpression（evaluatePythonExpression）。
 * @param expression expression。
 * @param env env。
 * 返回路径：null。
 * 返回路径：sanitizeNumber(fn( ...variableNames.map((name) => env[name]), Math.max, Math.min, Math.abs ))。
 * 分支条件：!normalized || !/^[\w\s+\-* /().,]+$/.test(normalized)；满足时进入对应处理路径。
 * 分支条件：variableNames.some((name) => !Object.prototype.hasOwnProperty.call(env, name))；满足时进入对应处理路径。
 */
function evaluatePythonExpression(expression, env) {
  /**
   * Evaluate python expression.
   * Return case: null.
   * Return case: the result of sanitizeNumber.
   * Early exit when !normalized || !/^[\w\s+\-* /().,]+$/.test(normalized): null.
   * Early exit when variableNames.some((name) => !Object.prototype.hasOwnProperty.call(env, name)): null.
   * Delegates to normalizePythonExpression, normalized.match, identifiers.filter.
   * Delegates to variableNames.some, sanitizeNumber, fn.
   * Delegates to variableNames.map.
   */
  const normalized = normalizePythonExpression(expression);
  if (!normalized || !/^[\w\s+\-*/().,]+$/.test(normalized)) {
    return null;
  }

  const identifiers = Array.from(new Set(normalized.match(/\b[A-Za-z_]\w*\b/g) ?? []));
  const allowedFunctions = new Set(['max', 'min', 'abs']);
  const variableNames = identifiers.filter((name) => !allowedFunctions.has(name));

  if (variableNames.some((name) => !Object.prototype.hasOwnProperty.call(env, name))) {
    return null;
  }

  try {
    const fn = new Function(
      ...variableNames,
      'max',
      'min',
      'abs',
      `"use strict"; return (${normalized});`
    );
    return sanitizeNumber(fn(
      ...variableNames.map((name) => env[name]),
      Math.max,
      Math.min,
      Math.abs
    ));
  } catch {
    return null;
  }
}

/**
 * 构建源执行结果（buildSourceExecutionResult）。
 * @param payload 载荷。
 * 返回字段：outputs（输出集合）、middleVars（middleVars）。
 * 返回路径：null。
 * 分支条件：!source；满足时进入对应处理路径。
 * 分支条件：!match；满足时进入对应处理路径。
 * 后续分支条件：value === null；按函数中的先后顺序参与处理。
 * 后续分支条件：!canResolveOutputs || !canResolveMiddleVars；按函数中的先后顺序参与处理。
 * 成员写入：env[name]；调用时需考虑这些状态变更。
 */
function buildSourceExecutionResult(payload) {
  /**
   * Build source execution result.
   * Return case: null.
   * Return case: an object with outputs, middleVars.
   * Early exit when !source: null.
   * Early exit when value === null: null.
   * Early exit when !canResolveOutputs || !canResolveMiddleVars: null.
   * Updates member state: env[].
   * Delegates to readInputEnvironment, source.split, line.match.
   * Delegates to evaluatePythonExpression, outputNames.every, middleVarNames.every.
   * Delegates to outputNames.map, middleVarNames.map.
   */
  const source = String(payload.source ?? '').trim();
  if (!source) {
    return null;
  }

  const env = readInputEnvironment(payload);
  const assignments = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('def ') && !line.startsWith('return '));

  for (const line of assignments) {
    const match = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (!match) {
      continue;
    }
    const [, name, expression] = match;
    const value = evaluatePythonExpression(expression, env);
    if (value === null) {
      return null;
    }
    env[name] = value;
  }

  const outputNames = payload.outputNames ?? [];
  const middleVarNames = payload.middleVarNames ?? [];
  const canResolveOutputs = outputNames.length > 0 && outputNames.every((name) => Object.prototype.hasOwnProperty.call(env, name));
  const canResolveMiddleVars = middleVarNames.every((name) => Object.prototype.hasOwnProperty.call(env, name));

  if (!canResolveOutputs || !canResolveMiddleVars) {
    return null;
  }

  return {
    outputs: Object.fromEntries(outputNames.map((name) => [name, sanitizeSignalValue(env[name])])),
    middleVars: Object.fromEntries(middleVarNames.map((name) => [name, sanitizeSignalValue(env[name])]))
  };
}

/**
 * 构建Mock执行结果（buildMockExecutionResult）。
 * @param payload 载荷。
 * 返回字段：outputs（输出集合）、middleVars（middleVars）。
 * 返回路径：sourceResult。
 * 分支条件：sourceResult；满足时进入对应处理路径。
 */
function buildMockExecutionResult(payload) {
  /**
   * Build mock execution result.
   * Return case: the source result value.
   * Return case: an object with outputs, middleVars.
   * Early exit when sourceResult: the source result value.
   * Delegates to buildSourceExecutionResult, sanitizeSignalValue.
   */
  const sourceResult = buildSourceExecutionResult(payload);
  if (sourceResult) {
    return sourceResult;
  }

  const values = Object.values(payload.inputs ?? {});
  const baseValue = sanitizeSignalValue(values[0] ?? 0);

  return {
    outputs: Object.fromEntries(
      (payload.outputNames ?? []).map((name) => [
        name,
        baseValue
      ])
    ),
    middleVars: Object.fromEntries(
      (payload.middleVarNames ?? []).map((name) => [
        name,
        0
      ])
    )
  };
}

/**
 * 执行Python绑定同步（executePythonBindingSync）。
 * @param { adapterMode = 'mock', payload } 按字段解构的输入。
 * 返回路径：window.__GZ_PYTHON_BACKEND_SYNC__(payload)。
 * 返回路径：buildMockExecutionResult(payload)。
 * 分支条件：adapterMode === 'backend' && typeof window !== 'undefined' && typeof window.__GZ_PYTHON_BACKEND_SYNC__ === 'function'；满足时进入对应处理路径。
 */
export function executePythonBindingSync({ adapterMode = 'mock', payload }) {
  /**
   * Coordinate execute python binding sync.
   * Return case: the result of window.__GZ_PYTHON_BACKEND_SYNC__.
   * Return case: the result of buildMockExecutionResult.
   * Early exit when adapterMode === 'backend' && typeof window !== 'undefined' && typeof window.__GZ_PYTHON_BACKEND_SYNC: the result of window.__GZ_PYTHON_BACKEND_SYNC__.
   * Delegates to window.__GZ_PYTHON_BACKEND_SYNC__, buildMockExecutionResult.
   */
  if (adapterMode === 'backend' && typeof window !== 'undefined' && typeof window.__GZ_PYTHON_BACKEND_SYNC__ === 'function') {
    return window.__GZ_PYTHON_BACKEND_SYNC__(payload);
  }

  return buildMockExecutionResult(payload);
}
