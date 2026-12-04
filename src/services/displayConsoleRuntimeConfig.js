// 模块定位：src/services/displayConsoleRuntimeConfig.js。
// 公开接口：DISPLAY_CONSOLE_CONFIG_URL、validateDisplayConsolePresets、validateDisplayConsoleRuntimeConfiguration、loadDisplayConsoleRuntimeConfig。
// 依赖入口：../constants/displayConsoleConfig.js。
import {
  DISPLAY_CONSOLE_COLUMNS,
  DISPLAY_CONSOLE_INPUTS,
  DISPLAY_CONSOLE_PRESETS,
  DISPLAY_CONSOLE_VECTOR_PORT_ID,
  applyDisplayConsoleConfiguration
} from '../constants/displayConsoleConfig.js';

/**
 * 默认配置（DEFAULT_CONFIGURATION）。
 * 初始化来源：JSON.parse；调用结果作为该变量的初始值。
 */
const DEFAULT_CONFIGURATION = JSON.parse(JSON.stringify({
  DISPLAY_CONSOLE_INPUTS,
  DISPLAY_CONSOLE_VECTOR_PORT_ID,
  DISPLAY_CONSOLE_COLUMNS,
  DISPLAY_CONSOLE_PRESETS
}));
/**
 * 显示控制台配置地址（DISPLAY_CONSOLE_CONFIG_URL）。
 * 初始值：`${import.meta.env?.BASE_URL ?? './'}config/display-console.json`。
 */
export const DISPLAY_CONSOLE_CONFIG_URL = `${import.meta.env?.BASE_URL ?? './'}config/display-console.json`;

/**
 * 检查（check）。
 * @param condition condition。
 * @param path 路径。
 * @param message 消息。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!condition；满足时进入对应处理路径。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
function check(condition, path, message) {
  /**
   * Coordinate check.
   * Throws new Error(`${path}：${message}`).
   */
  if (!condition) throw new Error(`${path}：${message}`);
}

/**
 * 对象（object）。
 * @param value 值。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function object(value, path) {
  /**
   * Coordinate object.
   * Delegates to check.
   */
  check(value !== null && typeof value === 'object' && !Array.isArray(value), path, '必须是对象');
}

/**
 * 文本（text）。
 * @param value 值。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function text(value, path) {
  /**
   * Coordinate text.
   * Delegates to check, value.trim.
   */
  check(typeof value === 'string' && value.trim().length > 0, path, '必须是非空字符串');
}

/**
 * 键集合（keys）。
 * @param value 值。
 * @param allowed 允许的。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function keys(value, allowed, path) {
  /**
   * Coordinate keys.
   * Delegates to object, check, allowed.includes.
   */
  object(value, path);
  for (const key of Object.keys(value)) {
    check(allowed.includes(key), `${path}.${key}`, '不支持的配置项');
  }
}

/**
 * 数组（array）。
 * @param value 值。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function array(value, path) {
  /**
   * Coordinate array.
   * Delegates to check.
   */
  check(Array.isArray(value), path, '必须是数组');
}

/**
 * 唯一（unique）。
 * @param values 值集合。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function unique(values, path) {
  /**
   * Coordinate unique.
   * Delegates to check.
   */
  check(new Set(values).size === values.length, path, '存在重复标识');
}

/**
 * identifier（identifier）。
 * @param value 值。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function identifier(value, path) {
  /**
   * Coordinate identifier.
   * Delegates to text, check.
   */
  text(value, path);
  check(/^[A-Za-z_][A-Za-z0-9_]*$/.test(value) && !Object.hasOwn(Object.prototype, value) && value !== 'prototype', path, '必须是有效且非保留的字段标识');
}

/**
 * 校验输入属性集合（validateInputProperties）。
 * @param value 值。
 * @param location location。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：'label' in value；满足时进入对应处理路径。
 * 分支条件：'type' in value；满足时进入对应处理路径。
 * 后续分支条件：'unit' in value；按函数中的先后顺序参与处理。
 * 后续分支条件：'displayScale' in value；按函数中的先后顺序参与处理。
 * 后续分支条件：'generateMeasurementPoint' in value；按函数中的先后顺序参与处理。
 */
function validateInputProperties(value, location) {
  /**
   * Validate input properties.
   * Delegates to text, check.
   */
  if ('label' in value) text(value.label, `${location}.label`);
  if ('type' in value) check(value.type === 'float', `${location}.type`, '当前仅支持 float');
  if ('unit' in value) check(typeof value.unit === 'string', `${location}.unit`, '必须是字符串');
  if ('displayScale' in value) check(typeof value.displayScale === 'number' && Number.isFinite(value.displayScale), `${location}.displayScale`, '必须是有限数值');
  if ('generateMeasurementPoint' in value) check(typeof value.generateMeasurementPoint === 'boolean', `${location}.generateMeasurementPoint`, '必须是布尔值');
}

/**
 * 校验输入集合（validateInputs）。
 * @param inputs 输入集合。
 * @param path 路径。
 * @param definitions 定义集合。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：typeof value === 'string'；满足时进入对应处理路径。
 */
function validateInputs(inputs, path, definitions) {
  /**
   * Validate inputs.
   * Delegates to keys, definitions.map, text.
   * Delegates to validateInputProperties.
   */
  keys(inputs, definitions.map((input) => input.key), path);
  for (const [key, value] of Object.entries(inputs)) {
    const location = `${path}.${key}`;
    if (typeof value === 'string') {
      text(value, location);
      continue;
    }
    keys(value, ['label', 'type', 'unit', 'displayScale', 'generateMeasurementPoint'], location);
    validateInputProperties(value, location);
  }
}

/**
 * 校验列（validateColumn）。
 * @param column 列。
 * @param path 路径。
 * @param inputCount 输入数量。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：'label' in column；满足时进入对应处理路径。
 * 分支条件：'value' in column；满足时进入对应处理路径。
 * 后续分支条件：typeof column.value === 'number'；按函数中的先后顺序参与处理。
 * 后续分支条件：'source' in column；按函数中的先后顺序参与处理。
 * 后续分支条件：'inputIndex' in column；按函数中的先后顺序参与处理。
 */
function validateColumn(column, path, inputCount) {
  /**
   * Validate column.
   * Delegates to text, check.
   */
  if ('label' in column) text(column.label, `${path}.label`);
  if ('value' in column) {
    check(column.value === null || ['string', 'number', 'boolean'].includes(typeof column.value), `${path}.value`, '必须是字符串、数值、布尔值或 null');
    if (typeof column.value === 'number') check(Number.isFinite(column.value), `${path}.value`, '必须是有限数值');
  }
  if ('source' in column) check(['input', 'status', 'time', 'static'].includes(column.source), `${path}.source`, '必须是 input、status、time 或 static');
  if ('inputIndex' in column) check(Number.isInteger(column.inputIndex) && column.inputIndex >= 0 && column.inputIndex < inputCount, `${path}.inputIndex`, `必须是 0–${inputCount - 1} 的整数`);
  if (column.source === 'input') check(Number.isInteger(column.inputIndex), path, '读取输入时必须指定 inputIndex');
}

// Validate the entire document before touching the live configuration. A failed
// edit must never partially change port layouts or control permissions.
/**
 * 校验显示控制台Presets（validateDisplayConsolePresets）。
 * @param presets presets。
 * @param { inputs = DISPLAY_CONSOLE_INPUTS, columns = DISPLAY_CONSOLE_COLUMNS } 按字段解构的输入；省略时使用 {}。
 * 返回路径：JSON.parse(JSON.stringify(presets))。
 * 分支条件：'name' in preset；满足时进入对应处理路径。
 * 分支条件：'inputs' in preset；满足时进入对应处理路径。
 * 后续分支条件：'fields' in preset；按函数中的先后顺序参与处理。
 * 后续分支条件：'ports' in preset；按函数中的先后顺序参与处理。
 * 后续分支条件：'controls' in preset；按函数中的先后顺序参与处理。
 */
export function validateDisplayConsolePresets(presets, {
  inputs = DISPLAY_CONSOLE_INPUTS,
  columns = DISPLAY_CONSOLE_COLUMNS
} = {}) {
  /**
   * Validate display console presets.
   * Return case: the result of JSON.parse.
   * Delegates to object, check, keys.
   * Delegates to text, validateInputs, columns.map.
   * Delegates to validateColumn, columns.find, array.
   */
  object(presets, '配置');
  for (const [id, preset] of Object.entries(presets)) {
    check(/^display_console_[A-Za-z0-9_]+$/.test(id), id, '显控台标识必须以 display_console_ 开头');
    keys(preset, ['name', 'inputs', 'fields', 'ports', 'controls', 'sharedParameters'], id);
    if ('name' in preset) text(preset.name, `${id}.name`);
    if ('inputs' in preset) validateInputs(preset.inputs, `${id}.inputs`, inputs);
    if ('fields' in preset) {
      keys(preset.fields, columns.map((column) => column.key), `${id}.fields`);
      for (const [key, field] of Object.entries(preset.fields)) {
        const path = `${id}.fields.${key}`;
        keys(field, ['label', 'value', 'source', 'inputIndex'], path);
        validateColumn({ ...columns.find((column) => column.key === key), ...field }, path, inputs.length);
      }
    }
    if ('ports' in preset) {
      array(preset.ports, `${id}.ports`);
      check(preset.ports.length > 0, `${id}.ports`, '至少需要一个向量输入端口');
      preset.ports.forEach((port, index) => {
        /**
         * Callback for preset.ports.forEach within validateDisplayConsolePresets.
         * @param port Port metadata for the selected component interface.
         * @param index Zero-based position in the current sequence.
         * Delegates to keys, text, validateInputs.
         */
        const path = `${id}.ports[${index}]`;
        keys(port, ['id', 'name', 'inputs'], path);
        text(port.id, `${path}.id`);
        if ('name' in port) text(port.name, `${path}.name`);
        if ('inputs' in port) validateInputs(port.inputs, `${path}.inputs`, inputs);
      });
      unique(preset.ports.map((port) => port.id), `${id}.ports`);
    }
    if ('controls' in preset) {
      array(preset.controls, `${id}.controls`);
      preset.controls.forEach((control, index) => {
        /**
         * Callback for preset.controls.forEach within validateDisplayConsolePresets.
         * @param control Control supplied by the caller.
         * @param index Zero-based position in the current sequence.
         * Delegates to keys, text, array.
         */
        const path = `${id}.controls[${index}]`;
        keys(control, ['componentType', 'label', 'parameterKeys'], path);
        text(control.componentType, `${path}.componentType`);
        if ('label' in control) text(control.label, `${path}.label`);
        array(control.parameterKeys, `${path}.parameterKeys`);
        check(control.parameterKeys.length > 0, `${path}.parameterKeys`, '至少指定一个参数');
        control.parameterKeys.forEach((key) => text(key, `${path}.parameterKeys`));
        unique(control.parameterKeys, `${path}.parameterKeys`);
      });
      unique(preset.controls.map((control) => control.componentType), `${id}.controls`);
    }
    if ('sharedParameters' in preset) {
      array(preset.sharedParameters, `${id}.sharedParameters`);
      preset.sharedParameters.forEach((parameter, index) => {
        /**
         * Callback for preset.sharedParameters.forEach within validateDisplayConsolePresets.
         * @param parameter Parameter supplied by the caller.
         * @param index Zero-based position in the current sequence.
         * Delegates to keys, text, array.
         */
        const path = `${id}.sharedParameters[${index}]`;
        keys(parameter, ['key', 'label', 'bindings'], path);
        text(parameter.key, `${path}.key`);
        if ('label' in parameter) text(parameter.label, `${path}.label`);
        array(parameter.bindings, `${path}.bindings`);
        check(parameter.bindings.length > 0, `${path}.bindings`, '至少指定一个绑定');
        parameter.bindings.forEach((binding, bindingIndex) => {
          /**
           * Callback for parameter.bindings.forEach within validateDisplayConsolePresets.
           * @param binding Binding supplied by the caller.
           * @param bindingIndex Zero-based binding index.
           * Delegates to keys, text.
           */
          const location = `${path}.bindings[${bindingIndex}]`;
          keys(binding, ['componentType', 'parameterKey'], location);
          text(binding.componentType, `${location}.componentType`);
          text(binding.parameterKey, `${location}.parameterKey`);
        });
        unique(parameter.bindings.map((binding) => JSON.stringify([binding.componentType, binding.parameterKey])), `${path}.bindings`);
      });
      unique(preset.sharedParameters.map((parameter) => parameter.key), `${id}.sharedParameters`);
    }
  }
  return JSON.parse(JSON.stringify(presets));
}

/**
 * 校验显示控制台运行态配置（validateDisplayConsoleRuntimeConfiguration）。
 * @param document 文档。
 * 返回路径：JSON.parse(JSON.stringify(configuration))。
 * 分支条件：isFullConfiguration；满足时进入对应处理路径。
 * 成员写入：configuration.DISPLAY_CONSOLE_PRESETS；调用时需考虑这些状态变更。
 */
export function validateDisplayConsoleRuntimeConfiguration(document) {
  /**
   * Validate display console runtime configuration.
   * Return case: the result of JSON.parse.
   * Updates member state: configuration.DISPLAY_CONSOLE_PRESETS.
   * Delegates to object, keys, array.
   * Delegates to check, inputs.forEach, unique.
   * Delegates to inputs.map, text, columns.forEach.
   */
  object(document, '配置');
  const configuration = JSON.parse(JSON.stringify(DEFAULT_CONFIGURATION));
  // Keep accepting the original JSON that only contained a preset mapping.
  const isFullConfiguration = Object.keys(document).some((key) => key.startsWith('DISPLAY_CONSOLE_'));
  if (isFullConfiguration) {
    keys(document, Object.keys(DEFAULT_CONFIGURATION), '配置');
    Object.assign(configuration, document);
  } else {
    configuration.DISPLAY_CONSOLE_PRESETS = document;
  }

  const inputs = configuration.DISPLAY_CONSOLE_INPUTS;
  array(inputs, 'DISPLAY_CONSOLE_INPUTS');
  check(inputs.length > 0, 'DISPLAY_CONSOLE_INPUTS', '至少需要一个向量元素');
  inputs.forEach((input, index) => {
    /**
     * Callback for inputs.forEach within validateDisplayConsoleRuntimeConfiguration.
     * @param input Input supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * Delegates to keys, identifier, text.
     */
    const path = `DISPLAY_CONSOLE_INPUTS[${index}]`;
    keys(input, ['key', 'label', 'type', 'unit', 'displayScale', 'generateMeasurementPoint'], path);
    identifier(input.key, `${path}.key`);
    text(input.label, `${path}.label`);
    validateInputProperties(input, path);
  });
  unique(inputs.map((input) => input.key), 'DISPLAY_CONSOLE_INPUTS');
  text(configuration.DISPLAY_CONSOLE_VECTOR_PORT_ID, 'DISPLAY_CONSOLE_VECTOR_PORT_ID');

  const columns = configuration.DISPLAY_CONSOLE_COLUMNS;
  array(columns, 'DISPLAY_CONSOLE_COLUMNS');
  check(columns.length > 0, 'DISPLAY_CONSOLE_COLUMNS', '至少需要一列');
  columns.forEach((column, index) => {
    /**
     * Callback for columns.forEach within validateDisplayConsoleRuntimeConfiguration.
     * @param column Column supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * Delegates to keys, identifier, text.
     */
    const path = `DISPLAY_CONSOLE_COLUMNS[${index}]`;
    keys(column, ['key', 'label', 'value', 'source', 'inputIndex'], path);
    identifier(column.key, `${path}.key`);
    text(column.label, `${path}.label`);
    validateColumn(column, path, inputs.length);
  });
  unique(columns.map((column) => column.key), 'DISPLAY_CONSOLE_COLUMNS');
  validateDisplayConsolePresets(configuration.DISPLAY_CONSOLE_PRESETS, { inputs, columns });
  return JSON.parse(JSON.stringify(configuration));
}

/**
 * 加载显示控制台运行态配置（loadDisplayConsoleRuntimeConfig）。
 * @param { fetchImpl = globalThis.fetch, url = DISPLAY_CONSOLE_CONFIG_URL, timeoutMs = 5000 } 按字段解构的输入；省略时使用 {}。
 * 返回字段：source（源）、error（错误）。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：async () => { const response = await fetchImpl(url, { cache:。
 */
export async function loadDisplayConsoleRuntimeConfig({
  fetchImpl = globalThis.fetch,
  url = DISPLAY_CONSOLE_CONFIG_URL,
  timeoutMs = 5000
} = {}) {
  /**
   * Load display console runtime config.
   * Return case: an object with source, error.
   * Delegates to Promise.race, applyDisplayConsoleConfiguration, clearTimeout.
   */
  const controller = new AbortController();
  let timeout;
  try {
    const configuration = await Promise.race([
      (async () => {
        /**
         * Callback within loadDisplayConsoleRuntimeConfig for the enclosing operation.
         * @returns the result of validateDisplayConsoleRuntimeConfiguration.
         * Delegates to fetchImpl, validateDisplayConsoleRuntimeConfiguration, response.json.
         * Throws new Error(`HTTP ${response.status}`).
         */
        const response = await fetchImpl(url, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return validateDisplayConsoleRuntimeConfiguration(await response.json());
      })(),
      new Promise((_, reject) => {
        /**
         * Callback for Promise.race within loadDisplayConsoleRuntimeConfig.
         * @param _ Unused element value; the callback relies on the accompanying index.
         * @param reject Reject supplied by the caller.
         * Delegates to setTimeout.
         */
        timeout = setTimeout(() => {
          controller.abort();
          reject(new Error('读取配置超时'));
        }, timeoutMs);
      })
    ]);
    applyDisplayConsoleConfiguration(configuration);
    return { source: 'external', error: '' };
  } catch (error) {
    applyDisplayConsoleConfiguration(DEFAULT_CONFIGURATION);
    return { source: 'builtin', error: `显控台配置加载失败，已使用内置默认配置。${error.message}。请修正配置后刷新页面。` };
  } finally {
    clearTimeout(timeout);
  }
}
