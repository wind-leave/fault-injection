// 模块定位：src/services/modelStore.js。
// 公开接口：FAULT_MATH_MODEL_DEFINITIONS、getComponentFaultVariables、buildComponentFaultSlotsFromDeclaration、isProtocolEdge、normalizeModelNode、normalizeModelEdge、normalizeModelStoreSnapshot。
// 依赖入口：./signalSourceDomainService.js。
import { normalizeSignalSourceProps } from './signalSourceDomainService.js';

/**
 * 故障数学模型定义集合（FAULT_MATH_MODEL_DEFINITIONS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const FAULT_MATH_MODEL_DEFINITIONS = Object.freeze({
  // 物理（physical）：以数组保存对应的 1 项配置。
  physical: [
    {
      id: 'degradation',
      name: '衰减模型',
      formula: 'p_fault = p * scale(t)',
      defaultParameters: { scale: 0.85, start: 0, duration: '' }
    }
  ],
  // 电气（electrical）：以数组保存对应的 2 项配置。
  electrical: [
    {
      id: 'attenuation',
      name: '信号衰减',
      formula: 'y_fault = y * 10 ^ (-attenuation_db / 20)',
      defaultParameters: { attenuation_db: 6, start: 0, duration: '' }
    },
    {
      id: 'data_cutoff',
      name: '数据通断',
      formula: 'y_fault = 0',
      defaultParameters: { start: 0, duration: '' }
    }
  ],
  // 协议（protocol）：以数组保存对应的 2 项配置。
  protocol: [
    {
      id: 'attenuation',
      name: '衰减模型',
      formula: 'payload_fault = payload * scale',
      defaultParameters: { scale: 0.5, start: 0, duration: '' }
    },
    {
      id: 'data_cutoff',
      name: '通断模型',
      formula: 'payload_fault = 0',
      defaultParameters: { start: 0, duration: '' }
    }
  ]
});

/**
 * 连线电气模型集合（EDGE_ELECTRICAL_MODELS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const EDGE_ELECTRICAL_MODELS = Object.freeze(
  FAULT_MATH_MODEL_DEFINITIONS.electrical.map((model) => model.id)
);
/**
 * 连线协议模型集合（EDGE_PROTOCOL_MODELS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const EDGE_PROTOCOL_MODELS = Object.freeze(['attenuation', 'data_cutoff']);
/**
 * 故障层集合（FAULT_LAYERS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const FAULT_LAYERS = Object.freeze(['physical', 'electrical', 'protocol']);
/**
 * 节点层模型集合（NODE_LAYER_MODELS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const NODE_LAYER_MODELS = Object.freeze({
  // 物理（physical）：由 FAULT_MATH_MODEL_DEFINITIONS.physical.map((model) => model.id) 提供。
  physical: FAULT_MATH_MODEL_DEFINITIONS.physical.map((model) => model.id),
  // 电气（electrical）：由 EDGE_ELECTRICAL_MODELS.slice() 提供。
  electrical: EDGE_ELECTRICAL_MODELS.slice(),
  // 协议（protocol）：由 EDGE_PROTOCOL_MODELS.slice() 提供。
  protocol: EDGE_PROTOCOL_MODELS.slice()
});

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value ?? null))。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value ?? null));
}

/**
 * 数组或空（arrayOrEmpty）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function arrayOrEmpty(value) {
  /**
   * Coordinate array or empty.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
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
 * 文本（text）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：typeof value === 'string' && value.trim() ? value.trim() : fallback。
 */
function text(value, fallback = '') {
  /**
   * Coordinate text.
   * Return case: the result of value.trim or the fallback value.
   * Delegates to value.trim.
   */
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

/**
 * 值文本（valueText）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：stringValue || fallback。
 */
function valueText(value, fallback = '') {
  /**
   * Coordinate value text.
   * Return case: stringValue || fallback.
   */
  const raw = value === undefined || value === null || value === '' ? fallback : value;
  const stringValue = String(raw ?? '').trim();
  return stringValue || fallback;
}

/**
 * 下界文本（lowerText）。
 * @param value 值。
 * 返回路径：text(value).toLowerCase()。
 */
function lowerText(value) {
  /**
   * Coordinate lower text.
   * Return case: text(value).toLowerCase().
   * Delegates to text.
   */
  return text(value).toLowerCase();
}

/**
 * 唯一文本数组（uniqueTextArray）。
 * @param value 值。
 * 返回路径：Array.from(new Set(arrayOrEmpty(value).map((item) => text(item)).filter(Boolean)))。
 */
function uniqueTextArray(value) {
  /**
   * Coordinate unique text array.
   * Return case: the result of Array.from.
   * Delegates to arrayOrEmpty.
   */
  return Array.from(new Set(arrayOrEmpty(value).map((item) => text(item)).filter(Boolean)));
}

/**
 * 规范化槽位层（normalizeSlotLayer）。
 * @param slot 槽位；省略时使用 {}。
 * @param fallback 回退值；省略时使用 'electrical'。
 * 返回路径：FAULT_LAYERS.includes(layer) ? layer : fallback。
 */
function normalizeSlotLayer(slot = {}, fallback = 'electrical') {
  /**
   * Normalize slot layer.
   * Return case: the layer value or the fallback value.
   * Delegates to text, FAULT_LAYERS.includes.
   */
  const layer = text(slot.layer ?? slot.layerKey, fallback);
  return FAULT_LAYERS.includes(layer) ? layer : fallback;
}

/**
 * 规范化故障槽位（normalizeFaultSlot）。
 * @param slot 槽位；省略时使用 {}。
 * @param target 目标；省略时使用 {}。
 * @param fallback 回退值；省略时使用 {}。
 * 返回字段：slotId（slot标识）、slotName（slot名称）、layer（layer）、targetField（目标字段）、allowedModels（允许的模型集合）。
 */
function normalizeFaultSlot(slot = {}, target = {}, fallback = {}) {
  /**
   * Normalize fault slot.
   * Return case: an object with slotId, slotName, layer, targetField, allowedModels; spread fields preserve the supplied base record.
   * Delegates to isProtocolEdge, normalizeSlotLayer, text.
   * Delegates to uniqueTextArray, clone.
   */
  const fallbackLayer = fallback.layer
    ?? (target.sourceNodeId && target.targetNodeId && isProtocolEdge(target) ? 'protocol' : 'electrical');
  const layer = normalizeSlotLayer(slot, fallbackLayer);
  const slotId = text(
    slot.slotId ?? slot.id,
    fallback.slotId ?? `${layer}:${target.id || 'target'}:${fallback.index ?? 0}`
  );
  const allowedModels = uniqueTextArray(slot.allowedModels).length
    ? uniqueTextArray(slot.allowedModels)
    : uniqueTextArray(fallback.allowedModels);

  return {
    ...clone(slot),
    slotId,
    slotName: text(slot.slotName ?? slot.name ?? slot.label, fallback.slotName ?? slotId),
    layer,
    targetField: text(slot.targetField, fallback.targetField ?? ''),
    allowedModels
  };
}

/**
 * 向量长度Of（vectorLengthOf）。
 * @param item 项；省略时使用 {}。
 * 返回路径：[item?.vectorLength, item?.length, shapeLength, literalLength] .map(Number) .find((value) => Number.isInteger(value) && 。
 * 分支条件：Array.isArray(literal)；满足时进入对应处理路径。
 * 分支条件：typeof literal === 'string'；满足时进入对应处理路径。
 */
function vectorLengthOf(item = {}) {
  /**
   * Coordinate vector length of.
   * Return case: [item?.vectorLength, item?.length, shapeLength, literalLength] .map(Number) .find((value) => Number..
   */
  const shapeLength = Array.isArray(item?.shape) ? Number(item.shape[0]) : NaN;
  const literal = item?.default ?? item?.value ?? item?.initialValue;
  let literalLength = NaN;
  if (Array.isArray(literal)) {
    literalLength = literal.length;
  } else if (typeof literal === 'string') {
    try {
      const parsed = JSON.parse(literal);
      literalLength = Array.isArray(parsed) ? parsed.length : NaN;
    } catch {
      // A non-JSON default is not a fixed-length vector declaration.
    }
  }
  return [item?.vectorLength, item?.length, shapeLength, literalLength]
    .map(Number)
    .find((value) => Number.isInteger(value) && value > 1) ?? 0;
}

/**
 * 判断显式标量类型（isExplicitScalarType）。
 * @param value 值。
 * 返回路径：['scalar', 'number', 'float', 'int', 'integer', 'boolean', 'bool', '标量', '数值', '浮点'] .includes(text(value).toLowerCase()。
 */
function isExplicitScalarType(value) {
  /**
   * Determine explicit scalar type.
   * Return case: ['scalar', 'number', 'float', 'int', 'integer', 'boolean', 'bool', '标量', '数值', '浮点'] .includes(text(.
   * Delegates to text.
   */
  return ['scalar', 'number', 'float', 'int', 'integer', 'boolean', 'bool', '标量', '数值', '浮点']
    .includes(text(value).toLowerCase());
}

/**
 * 向量元数据Of（vectorMetadataOf）。
 * @param item 项；省略时使用 {}。
 * 返回字段：dataType（数据类型）。
 * 返回路径：vectorLength > 1 ? { dataType: dataType || 'vector', vectorLength, ...(vectorElementNames.length ? { vectorElementNames 。
 * 分支条件：isExplicitScalarType(dataType)；满足时进入对应处理路径。
 */
function vectorMetadataOf(item = {}) {
  /**
   * Coordinate vector metadata of.
   * Return case: an object with dataType.
   * Return case: an object with dataType, vectorLength; spread fields preserve the supplied base record or an object with .
   * Early exit when isExplicitScalarType(dataType): an object with dataType.
   * Delegates to text, isExplicitScalarType, vectorLengthOf.
   * Delegates to item.vectorElementNames.map.
   */
  const dataType = text(item?.dataType ?? item?.type ?? item?.format);
  // Saved interface declarations can retain an obsolete vectorLength after a
  // port has been changed to scalar.  Its explicit type takes precedence.
  if (isExplicitScalarType(dataType)) {
    return { dataType };
  }
  const vectorLength = vectorLengthOf(item);
  const vectorElementNames = vectorLength > 0 && Array.isArray(item?.vectorElementNames)
    ? item.vectorElementNames
      .map((name) => text(name))
      .slice(0, vectorLength)
    : [];
  return vectorLength > 1
    ? {
        dataType: dataType || 'vector',
        vectorLength,
        ...(vectorElementNames.length ? { vectorElementNames } : {})
      }
    : {};
}

/**
 * 创建端口槽位（createPortSlot）。
 * @param layer 层。
 * @param role 角色。
 * @param item 项；省略时使用 {}。
 * @param index 索引；省略时使用 0。
 * 返回字段：slotId（slot标识）、slotName（slot名称）、layer（layer）、targetField（目标字段）、bindingObject（绑定对象）、targetVariable（目标Variable）、allowedModels（允许的模型集合）、parameterKey（参数键）、unit（单位）。
 */
function createPortSlot(layer, role, item = {}, index = 0) {
  /**
   * Create port slot.
   * Return case: an object with slotId, slotName, layer, targetField, bindingObject, targetVariable, allowedModels, parameterKey, unit; spread fields preserve the supplied base record.
   * Delegates to text, FAULT_MATH_MODEL_DEFINITIONS.physical.map, EDGE_ELECTRICAL_MODELS.slice.
   * Delegates to vectorMetadataOf.
   */
  const key = text(item.varName ?? item.key ?? item.id ?? item.name, `${role}_${index + 1}`)
    .replace(/\s+/g, '_');
  const targetGroup = role === 'middle' ? 'middleVars' : `${role}s`;
  const bindingObject = text(item.varName ?? item.key ?? item.id ?? item.name, key);

  return {
    slotId: `${layer}:${role}:${key}`,
    slotName: text(item.name ?? item.label ?? item.varName, `${role} ${index + 1}`),
    layer,
    targetField: text(item.targetField, `${targetGroup}.${key}`),
    bindingObject,
    targetVariable: bindingObject,
    allowedModels: layer === 'physical'
      ? FAULT_MATH_MODEL_DEFINITIONS.physical.map((model) => model.id)
      : EDGE_ELECTRICAL_MODELS.slice(),
    parameterKey: text(item.key ?? item.id ?? item.name ?? item.varName),
    unit: text(item.unit),
    ...vectorMetadataOf(item)
  };
}

/**
 * 规范化变量键（normalizeVariableKey）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：valueText(value, fallback).replace(/\s+/g, '_')。
 */
function normalizeVariableKey(value, fallback = '') {
  /**
   * Normalize variable key.
   * Return case: valueText(value, fallback).replace(/\s+/g, '_').
   * Delegates to valueText.
   */
  return valueText(value, fallback).replace(/\s+/g, '_');
}

/**
 * 默认变量目标字段（defaultVariableTargetField）。
 * @param role 角色。
 * @param key 键。
 * 返回路径：`params.${key}`。
 * 返回路径：`inputs.${key}`。
 * 分支条件：role === 'parameter'；满足时进入对应处理路径。
 * 分支条件：role === 'input'；满足时进入对应处理路径。
 * 后续分支条件：role === 'output'；按函数中的先后顺序参与处理。
 * 后续分支条件：role === 'middle'；按函数中的先后顺序参与处理。
 * 后续分支条件：role === 'protocol'；按函数中的先后顺序参与处理。
 */
function defaultVariableTargetField(role, key) {
  /**
   * Coordinate default variable target field.
   * Return case: formatted text assembled from the current values.
   * Return case: the key value.
   * Early exit when role === 'parameter': formatted text assembled from the current values.
   * Early exit when role === 'input': formatted text assembled from the current values.
   * Early exit when role === 'output': formatted text assembled from the current values.
   */
  if (role === 'parameter') {
    return `params.${key}`;
  }
  if (role === 'input') {
    return `inputs.${key}`;
  }
  if (role === 'output') {
    return `outputs.${key}`;
  }
  if (role === 'middle') {
    return `middleVars.${key}`;
  }
  if (role === 'protocol') {
    return `protocol.${key}`;
  }
  return key;
}

/**
 * 创建组件故障变量（createComponentFaultVariable）。
 * @param role 角色。
 * @param item 项；省略时使用 {}。
 * @param index 索引；省略时使用 0。
 * 返回字段：key（键）、name（名称）、role（role）、targetField（目标字段）、bindingObject（绑定对象）、targetVariable（目标Variable）、signalId（信号标识）、unit（单位）、type（类型）、parameterKey（参数键）、default（默认）。
 */
function createComponentFaultVariable(role, item = {}, index = 0) {
  /**
   * Create component fault variable.
   * Return case: an object with key, name, role, targetField, bindingObject, targetVariable, signalId, unit, type, parameterKey, default; spread fields preserve the supplied base record.
   * Delegates to isPlainObject, valueText, normalizeVariableKey.
   * Delegates to text, defaultVariableTargetField, vectorMetadataOf.
   */
  const source = isPlainObject(item) ? item : {};
  const rawKey = valueText(
    source.key ?? source.id ?? source.varName ?? source.name,
    `${role}_${index + 1}`
  );
  const key = normalizeVariableKey(
    rawKey,
    `${role}_${index + 1}`
  );
  const name = text(
    source.displayName ?? source.name ?? source.label ?? source.varName ?? source.key ?? source.id,
    key
  );
  const bindingObject = valueText(
    source.bindingObject ?? source.targetVariable ?? source.varName ?? source.key ?? source.id ?? source.name,
    key
  );

  return {
    key,
    name,
    role,
    targetField: text(source.targetField, defaultVariableTargetField(role, key)),
    bindingObject,
    targetVariable: valueText(source.targetVariable, bindingObject),
    signalId: text(source.signalId),
    unit: text(source.unit),
    type: text(source.dataType ?? source.type ?? source.format),
    parameterKey: role === 'parameter' ? key : '',
    default: source.default,
    ...vectorMetadataOf(source)
  };
}

/**
 * 追加唯一变量（pushUniqueVariable）。
 * @param list 列表。
 * @param seen seen。
 * @param role 角色。
 * @param item 项。
 * @param index 索引。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!isPlainObject(item)；满足时进入对应处理路径。
 * 分支条件：!variable.key || seen.has(identity)；满足时进入对应处理路径。
 */
function pushUniqueVariable(list, seen, role, item, index) {
  /**
   * Coordinate push unique variable.
   * Return case: undefined.
   * Early exit when !isPlainObject(item): undefined.
   * Early exit when !variable.key || seen.has(identity): undefined.
   * Updates member state: seen, list.
   * Delegates to isPlainObject, createComponentFaultVariable, seen.has.
   * Delegates to seen.add, list.push.
   */
  if (!isPlainObject(item)) {
    return;
  }
  const variable = createComponentFaultVariable(role, item, index);
  const identity = variable.key;
  if (!variable.key || seen.has(identity)) {
    return;
  }
  seen.add(identity);
  list.push(variable);
}

/**
 * 检查默认参数值（hasDefaultParameterValue）。
 * @param item 项；省略时使用 {}。
 * 返回路径：isPlainObject(item) && Object.prototype.hasOwnProperty.call(item, 'default') && item.default !== null && item.default !=。
 */
function hasDefaultParameterValue(item = {}) {
  /**
   * Check for default parameter value.
   * Return case: isPlainObject(item) && Object.prototype.hasOwnProperty.call(item, 'default') && item.default !== nul.
   * Delegates to isPlainObject.
   */
  return isPlainObject(item)
    && Object.prototype.hasOwnProperty.call(item, 'default')
    && item.default !== null
    && item.default !== undefined;
}

/**
 * Python绑定参数输入集合（pythonBindingParameterInputs）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：source.filter(hasDefaultParameterValue)。
 */
function pythonBindingParameterInputs(node = {}) {
  /**
   * Coordinate python binding parameter inputs.
   * Return case: the entries that satisfy the filter.
   * Delegates to isPlainObject, arrayOrEmpty, source.filter.
   */
  const binding = isPlainObject(node.pythonBinding) ? node.pythonBinding : {};
  const parsedInputs = arrayOrEmpty(binding.parsedInterface?.inputs);
  const source = parsedInputs.length ? parsedInputs : arrayOrEmpty(binding.portMapping?.inputs);

  return source.filter(hasDefaultParameterValue);
}

/**
 * 变量Alias值集合（variableAliasValues）。
 * @param item 项；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：[ item.key, item.id, item.varName, item.name, item.displayName, item.label, item.comment ].map((value) => text(value)).f。
 * 分支条件：!isPlainObject(item)；满足时进入对应处理路径。
 */
function variableAliasValues(item = {}) {
  /**
   * Coordinate variable alias values.
   * Return case: an empty array.
   * Return case: [ item.key, item.id, item.varName, item.name, item.displayName, item.label, item.comment ].map((valu.
   * Early exit when !isPlainObject(item): an empty array.
   * Delegates to isPlainObject.
   */
  if (!isPlainObject(item)) {
    return [];
  }
  return [
    item.key,
    item.id,
    item.varName,
    item.name,
    item.displayName,
    item.label,
    item.comment
  ].map((value) => text(value)).filter(Boolean);
}

/**
 * Python绑定接口项集合（pythonBindingInterfaceItems）。
 * @param node 节点；省略时使用 {}。
 * @param group 分组；省略时使用 'inputs'。
 * 返回路径：parsedItems.length ? parsedItems : arrayOrEmpty(binding.portMapping?.[group])。
 */
function pythonBindingInterfaceItems(node = {}, group = 'inputs') {
  /**
   * Coordinate python binding interface items.
   * Return case: the parsed items value or the result of arrayOrEmpty.
   * Delegates to isPlainObject, arrayOrEmpty.
   */
  const binding = isPlainObject(node.pythonBinding) ? node.pythonBinding : {};
  const parsedItems = arrayOrEmpty(binding.parsedInterface?.[group]);
  return parsedItems.length ? parsedItems : arrayOrEmpty(binding.portMapping?.[group]);
}

/**
 * 获取组件故障Variables（getComponentFaultVariables）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：variables。
 */
export function getComponentFaultVariables(node = {}) {
  /**
   * Resolve component fault variables.
   * Return case: the variables value.
   * Delegates to isPlainObject, arrayOrEmpty, pythonBindingParameterInputs.
   * Delegates to pythonBindingInterfaceItems.
   */
  const props = isPlainObject(node.props) ? node.props : {};
  const variables = [];
  const seen = new Set();
  const inputItems = arrayOrEmpty(props.inputs);
  const outputItems = arrayOrEmpty(props.outputs);
  const middleItems = arrayOrEmpty(props.middleVars);
  const interfaceAliases = new Set([...inputItems, ...outputItems, ...middleItems].flatMap(variableAliasValues));
  const pythonParameterItems = pythonBindingParameterInputs(node)
    .filter((item) => !variableAliasValues(item).some((alias) => interfaceAliases.has(alias)));
  [
    ['parameter', arrayOrEmpty(props.parameters)],
    ['parameter', arrayOrEmpty(props.modelParameters)],
    ['parameter', arrayOrEmpty(props.physicalParameters)],
    ['parameter', arrayOrEmpty(node.parameters)],
    ['parameter', arrayOrEmpty(node.physicalParameters)],
    ['parameter', pythonParameterItems],
    ['input', inputItems.length ? inputItems : pythonBindingInterfaceItems(node, 'inputs')],
    ['output', outputItems.length ? outputItems : pythonBindingInterfaceItems(node, 'outputs')],
    ['middle', middleItems.length ? middleItems : pythonBindingInterfaceItems(node, 'middleVars')]
  ].forEach(([role, items]) => {
    items.forEach((item, index) => pushUniqueVariable(variables, seen, role, item, index));
  });
  return variables;
}

/**
 * 获取组件故障Declaration（getComponentFaultDeclaration）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：isPlainObject(declaration) ? declaration : null。
 */
function getComponentFaultDeclaration(node = {}) {
  /**
   * Resolve component fault declaration.
   * Return case: the declaration value or null.
   * Delegates to isPlainObject.
   */
  const props = isPlainObject(node.props) ? node.props : {};
  const declaration = props.faultInjection ?? node.faultInjection ?? props.injectableFaultVariables ?? node.injectableFaultVariables;
  return isPlainObject(declaration) ? declaration : null;
}

/**
 * 检查组件故障Declaration（hasComponentFaultDeclaration）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：Boolean(declaration && FAULT_LAYERS.some((layer) => Object.prototype.hasOwnProperty.call(declaration, layer)))。
 */
function hasComponentFaultDeclaration(node = {}) {
  /**
   * Check for component fault declaration.
   * Return case: the result of Boolean.
   * Delegates to getComponentFaultDeclaration, FAULT_LAYERS.some.
   */
  const declaration = getComponentFaultDeclaration(node);
  return Boolean(declaration && FAULT_LAYERS.some((layer) => Object.prototype.hasOwnProperty.call(declaration, layer)));
}

/**
 * declaration变量键（declarationVariableKey）。
 * @param item 项。
 * @param index 索引；省略时使用 0。
 * 返回路径：normalizeVariableKey(item.variableKey ?? item.key ?? item.id ?? item.varName ?? item.name, `slot_${index + 1}`)。
 * 返回路径：normalizeVariableKey(item, `slot_${index + 1}`)。
 * 分支条件：isPlainObject(item)；满足时进入对应处理路径。
 */
function declarationVariableKey(item, index = 0) {
  /**
   * Coordinate declaration variable key.
   * Return case: the result of normalizeVariableKey.
   * Early exit when isPlainObject(item): the result of normalizeVariableKey.
   * Delegates to isPlainObject, normalizeVariableKey.
   */
  if (isPlainObject(item)) {
    return normalizeVariableKey(item.variableKey ?? item.key ?? item.id ?? item.varName ?? item.name, `slot_${index + 1}`);
  }
  return normalizeVariableKey(item, `slot_${index + 1}`);
}

/**
 * declaration项集合面向层（declarationItemsForLayer）。
 * @param declaration declaration；省略时使用 {}。
 * @param layer 层；省略时使用 'electrical'。
 * 返回路径：value。
 * 返回路径：[value]。
 * 分支条件：Array.isArray(value)；满足时进入对应处理路径。
 * 分支条件：typeof value === 'string'；满足时进入对应处理路径。
 * 后续分支条件：isPlainObject(value)；按函数中的先后顺序参与处理。
 */
function declarationItemsForLayer(declaration = {}, layer = 'electrical') {
  /**
   * Coordinate declaration items for layer.
   * Return case: the value value.
   * Return case: an array of 1 entries.
   * Return case: Object.entries(value) .filter(([, enabled]) => Boolean(enabled)) .map(([key]) => key).
   * Return case: an empty array.
   * Early exit when Array.isArray(value): the value value.
   * Early exit when typeof value === 'string': an array of 1 entries.
   * Early exit when isPlainObject(value): Object.entries(value) .filter(([, enabled]) => Boolean(enabled)) .map(([key]) => key).
   * Delegates to isPlainObject.
   */
  const value = declaration[layer];
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === 'string') {
    return [value];
  }
  if (isPlainObject(value)) {
    return Object.entries(value)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([key]) => key);
  }
  return [];
}

/**
 * 创建Declared组件槽位（createDeclaredComponentSlot）。
 * @param layer 层。
 * @param item 项。
 * @param variable 变量。
 * @param index 索引。
 * 返回字段：slotId（slot标识）、slotName（slot名称）、layer（layer）、targetField（目标字段）、bindingObject（绑定对象）、targetVariable（目标Variable）、allowedModels（允许的模型集合）、variableKey（variable键）、variableRole（variableRole）、signalId（信号标识）、unit（单位）、parameterKey（参数键）。
 */
function createDeclaredComponentSlot(layer, item, variable, index) {
  /**
   * Create declared component slot.
   * Return case: an object with slotId, slotName, layer, targetField, bindingObject, targetVariable, allowedModels, variableKey, variableRole, signalId, unit, parameterKey; spread fields preserve the supplied base record.
   * Delegates to isPlainObject, clone, declarationVariableKey.
   * Delegates to text, uniqueTextArray, NODE_LAYER_MODELS[].slice.
   * Delegates to defaultVariableTargetField, vectorMetadataOf.
   */
  const extra = isPlainObject(item) ? clone(item) : {};
  const variableKey = variable?.key || declarationVariableKey(item, index);
  const variableRole = variable?.role || text(extra.variableRole ?? extra.role ?? extra.kind, '');
  const fallbackRole = variableRole || layer;
  const allowedModels = uniqueTextArray(extra.allowedModels).length
    ? uniqueTextArray(extra.allowedModels)
    : NODE_LAYER_MODELS[layer].slice();

  return {
    ...extra,
    slotId: text(extra.slotId ?? extra.id, `${layer}:${variableKey}`),
    slotName: text(extra.slotName ?? extra.displayName ?? extra.name ?? extra.label, variable?.name || variableKey),
    layer,
    targetField: text(extra.targetField, variable?.targetField || defaultVariableTargetField(fallbackRole, variableKey)),
    bindingObject: text(extra.bindingObject ?? extra.targetVariable, variable?.bindingObject || variableKey),
    targetVariable: text(extra.targetVariable, extra.bindingObject || variable?.targetVariable || variable?.bindingObject || variableKey),
    allowedModels,
    variableKey,
    variableRole,
    signalId: text(extra.signalId, variable?.signalId || ''),
    unit: text(extra.unit, variable?.unit || ''),
    parameterKey: text(extra.parameterKey, variable?.parameterKey || ''),
    ...vectorMetadataOf({ ...variable, ...extra })
  };
}

/**
 * 查找Declared变量（findDeclaredVariable）。
 * @param variables variables；省略时使用 []。
 * @param item 项。
 * @param variableKey 变量键。
 * 返回路径：roleMatch。
 * 返回路径：matches.length === 1 ? matches[0] : matches[0] || null。
 * 分支条件：role；满足时进入对应处理路径。
 * 分支条件：roleMatch；满足时进入对应处理路径。
 */
function findDeclaredVariable(variables = [], item, variableKey) {
  /**
   * Find declared variable.
   * Return case: the role match value.
   * Return case: matches[0] or matches[0] || null.
   * Early exit when roleMatch: the role match value.
   * Delegates to isPlainObject, text, variables.find.
   * Delegates to variables.filter.
   */
  const role = isPlainObject(item) ? text(item.variableRole ?? item.role ?? item.kind, '') : '';
  if (role) {
    const roleMatch = variables.find((variable) => variable.key === variableKey && variable.role === role);
    if (roleMatch) {
      return roleMatch;
    }
  }
  const matches = variables.filter((variable) => variable.key === variableKey);
  return matches.length === 1 ? matches[0] : matches[0] || null;
}

/**
 * 构建组件故障槽位集合从Declaration（buildComponentFaultSlotsFromDeclaration）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：FAULT_LAYERS.flatMap((layer) => ( declarationItemsForLayer(declaration, layer) .map((item, index) => { const variableKey。
 * 分支条件：!declaration；满足时进入对应处理路径。
 */
export function buildComponentFaultSlotsFromDeclaration(node = {}) {
  /**
   * Build component fault slots from declaration.
   * Return case: an empty array.
   * Return case: the result of FAULT_LAYERS.flatMap.
   * Early exit when !declaration: an empty array.
   * Delegates to getComponentFaultDeclaration, getComponentFaultVariables, FAULT_LAYERS.flatMap.
   */
  const declaration = getComponentFaultDeclaration(node);
  if (!declaration) {
    return [];
  }
  const variables = getComponentFaultVariables(node);
  return FAULT_LAYERS.flatMap((layer) => (
    declarationItemsForLayer(declaration, layer)
      .map((item, index) => {
        /**
         * Callback within buildComponentFaultSlotsFromDeclaration for the enclosing operation.
         * @param item Item supplied by the caller.
         * @param index Zero-based position in the current sequence.
         * @returns null.
         * @returns the result of createDeclaredComponentSlot.
         * Early exit when !variable && !isPlainObject(item): null.
         * Delegates to declarationVariableKey, findDeclaredVariable, isPlainObject.
         */
        const variableKey = declarationVariableKey(item, index);
        const variable = findDeclaredVariable(variables, item, variableKey);
        if (!variable && !isPlainObject(item)) {
          return null;
        }
        return createDeclaredComponentSlot(layer, item, variable, index);
      })
      .filter(Boolean)
  ));
}

/**
 * 故障槽位Identity（faultSlotIdentity）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：`${slot.layer || ''}:${slot.slotId || slot.id || ''}`。
 */
function faultSlotIdentity(slot = {}) {
  /**
   * Coordinate fault slot identity.
   * Return case: formatted text assembled from the current values.
   */
  return `${slot.layer || ''}:${slot.slotId || slot.id || ''}`;
}

/**
 * 合并Declared故障槽位元数据（mergeDeclaredFaultSlotMetadata）。
 * @param slots 槽位集合；省略时使用 []。
 * @param extraSlots extra槽位集合；省略时使用 []。
 * @param target 目标；省略时使用 {}。
 * 返回路径：slots.map((slot, index) => { const normalized = normalizeFaultSlot(slot, target, { index }); const extra = extraByIdenti。
 */
function mergeDeclaredFaultSlotMetadata(slots = [], extraSlots = [], target = {}) {
  /**
   * Coordinate merge declared fault slot metadata.
   * Return case: the mapped collection.
   * Delegates to extraSlots.forEach, slots.map.
   */
  const extraByIdentity = new Map();
  extraSlots.forEach((slot, index) => {
    /**
     * Callback for extraSlots.forEach within mergeDeclaredFaultSlotMetadata.
     * @param slot Slot supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns undefined.
     * Early exit when !isPlainObject(slot): undefined.
     * Updates member state: extraByIdentity.
     * Delegates to isPlainObject, normalizeFaultSlot, extraByIdentity.set.
     */
    if (!isPlainObject(slot)) {
      return;
    }
    const normalized = normalizeFaultSlot(slot, target, { index });
    extraByIdentity.set(faultSlotIdentity(normalized), normalized);
  });

  return slots.map((slot, index) => {
    /**
     * Callback for slots.map within mergeDeclaredFaultSlotMetadata.
     * @param slot Slot supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns the normalized value.
     * @returns the result of normalizeFaultSlot.
     * Early exit when !extra: the normalized value.
     * Delegates to normalizeFaultSlot, extraByIdentity.get, faultSlotIdentity.
     */
    const normalized = normalizeFaultSlot(slot, target, { index });
    const extra = extraByIdentity.get(faultSlotIdentity(normalized));
    if (!extra) {
      return normalized;
    }
    return normalizeFaultSlot({
      ...extra,
      ...normalized,
      allowedFaultIds: uniqueTextArray(normalized.allowedFaultIds).length
        ? normalized.allowedFaultIds
        : extra.allowedFaultIds,
      allowedFaultTypeIds: uniqueTextArray(normalized.allowedFaultTypeIds).length
        ? normalized.allowedFaultTypeIds
        : extra.allowedFaultTypeIds
    }, target, { index });
  });
}

/**
 * 判断协议连线（isProtocolEdge）。
 * @param edge 连线；省略时使用 {}。
 * 返回路径：Boolean(lowerText(edge.lineType ?? edge.type) === 'can' || lowerText(edge.bus) === 'can' || lowerText(edge.protocol) ===。
 */
export function isProtocolEdge(edge = {}) {
  /**
   * Determine protocol edge.
   * Return case: the result of Boolean.
   * Delegates to lowerText, text.
   */
  return Boolean(lowerText(edge.lineType ?? edge.type) === 'can'
    || lowerText(edge.bus) === 'can'
    || lowerText(edge.protocol) === 'can'
    || text(edge.channelId).toUpperCase().includes('CAN')
    || text(edge.messageId)
    || text(edge.canMessageId));
}

/**
 * 创建默认连线故障槽位集合（createDefaultEdgeFaultSlots）。
 * @param edge 连线；省略时使用 {}。
 * 返回路径：[{ slotId: 'protocol:message', slotName: text(edge.messageId ?? edge.canMessageId ?? edge.channelId ?? edge.label ?? edg。
 */
function createDefaultEdgeFaultSlots(edge = {}) {
  /**
   * Create default edge fault slots.
   * Return case: an array of 1 entries.
   * Delegates to text, EDGE_PROTOCOL_MODELS.slice.
   */
  return [{
    slotId: 'protocol:message',
    slotName: text(edge.messageId ?? edge.canMessageId ?? edge.channelId ?? edge.label ?? edge.signalName ?? edge.signalId, '连线消息'),
    layer: 'protocol',
    targetField: 'protocol.payload',
    allowedModels: EDGE_PROTOCOL_MODELS.slice(),
    signalId: text(edge.signalId),
    channelId: text(edge.channelId),
    messageId: text(edge.messageId ?? edge.canMessageId)
  }];
}

/**
 * 创建默认节点故障槽位集合（createDefaultNodeFaultSlots）。
 * @param node 节点；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回路径：[ ...physicalItems.map((item, index) => createPortSlot('physical', 'parameter', item, index)), ...electricalItems.map(({。
 */
function createDefaultNodeFaultSlots(node = {}, options = {}) {
  /**
   * Create default node fault slots.
   * Return case: an array of 2 entries.
   * Delegates to isPlainObject, getComponentFaultVariables, arrayOrEmpty.
   * Delegates to physicalItems.map, electricalItems.map.
   */
  const props = isPlainObject(node.props) ? node.props : {};
  const physicalItems = options.skipPhysical
    ? []
    // Use the same parameter discovery path as the property panel.  Standard
    // Python simulation components keep their configurable parameters in
    // props.parameters, so looking only at modelParameters/physicalParameters
    // made them invisible to the physical-fault runtime.
    : getComponentFaultVariables(node).filter((variable) => variable.role === 'parameter');
  const electricalItems = [
    ...arrayOrEmpty(props.inputs).map((item, index) => ({ role: 'input', item, index })),
    ...arrayOrEmpty(props.outputs).map((item, index) => ({ role: 'output', item, index })),
    ...arrayOrEmpty(props.middleVars).map((item, index) => ({ role: 'middle', item, index }))
  ];

  return [
    ...physicalItems.map((item, index) => createPortSlot('physical', 'parameter', item, index)),
    ...electricalItems.map(({ role, item, index }) => createPortSlot('electrical', role, item, index))
  ];
}

/**
 * 槽位合并键（slotMergeKey）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：`${slot.layer || ''}:${slot.slotId || ''}:${slot.targetField || ''}`。
 */
function slotMergeKey(slot = {}) {
  /**
   * Coordinate slot merge key.
   * Return case: formatted text assembled from the current values.
   */
  return `${slot.layer || ''}:${slot.slotId || ''}:${slot.targetField || ''}`;
}

/**
 * 合并故障槽位集合（mergeFaultSlots）。
 * @param target 目标；省略时使用 {}。
 * @param defaults 默认值集合；省略时使用 []。
 * 返回路径：merged。
 */
function mergeFaultSlots(target = {}, defaults = []) {
  /**
   * Coordinate merge fault slots.
   * Return case: the merged value.
   * Delegates to arrayOrEmpty.
   */
  const merged = [];
  const seen = new Set();

  [...arrayOrEmpty(target.faultSlots), ...defaults].forEach((slot, index) => {
    /**
     * Callback within mergeFaultSlots for the enclosing operation.
     * @param slot Slot supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns undefined.
     * Early exit when !isPlainObject(slot): undefined.
     * Updates member state: seen, merged.
     * Delegates to isPlainObject, normalizeFaultSlot, slotMergeKey.
     */
    if (!isPlainObject(slot)) {
      return;
    }
    const normalized = normalizeFaultSlot(slot, target, { index });
    const key = slotMergeKey(normalized);
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    merged.push(normalized);
  });

  return merged;
}

/**
 * 查找组件变量面向故障槽位（findComponentVariableForFaultSlot）。
 * @param variables variables；省略时使用 []。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：variables.find((variable) => ( (!role || variable.role === role) && (keys.has(variable.key) || (targetField && variable.。
 */
function findComponentVariableForFaultSlot(variables = [], slot = {}) {
  /**
   * Find component variable for fault slot.
   * Return case: variables.find((variable) => ( (!role || variable.role === role) && (keys.has(variable.key) || (targ.
   * Delegates to text, variables.find.
   */
  const role = text(slot.variableRole);
  const keys = new Set([
    slot.variableKey,
    slot.parameterKey,
    slot.bindingObject,
    slot.targetVariable
  ].map((value) => text(value)).filter(Boolean));
  const targetField = text(slot.targetField);
  return variables.find((variable) => (
    (!role || variable.role === role)
    && (keys.has(variable.key) || (targetField && variable.targetField === targetField))
  )) ?? null;
}

/**
 * reconcile故障槽位Shapes（reconcileFaultSlotShapes）。
 * @param node 节点；省略时使用 {}。
 * @param slots 槽位集合；省略时使用 []。
 * 返回路径：slots.map((slot) => { const variable = findComponentVariableForFaultSlot(variables, slot); if (!variable) { return slot;。
 */
function reconcileFaultSlotShapes(node = {}, slots = []) {
  /**
   * Reconcile fault slot shapes.
   * Return case: the mapped collection.
   * Delegates to getComponentFaultVariables, slots.map.
   */
  const variables = getComponentFaultVariables(node);
  return slots.map((slot) => {
    /**
     * Callback for slots.map within reconcileFaultSlotShapes.
     * @param slot Slot supplied by the caller.
     * @returns the slot value.
     * @returns the normalized value or an object with ; spread fields preserve the supplied base record.
     * Early exit when !variable: the slot value.
     * Delegates to findComponentVariableForFaultSlot, isExplicitScalarType, vectorMetadataOf.
     */
    const variable = findComponentVariableForFaultSlot(variables, slot);
    if (!variable) {
      return slot;
    }
    const normalized = { ...slot, dataType: variable.type };
    // A saved fault slot is derived metadata.  Do not allow an obsolete
    // vector declaration to make a scalar component ask for injection paths.
    delete normalized.vectorLength;
    delete normalized.length;
    delete normalized.shape;
    delete normalized.vectorElementNames;
    return isExplicitScalarType(variable.type)
      ? normalized
      : { ...normalized, ...vectorMetadataOf(variable) };
  });
}

/**
 * 能力槽位集合面向目标（capabilitySlotsForTarget）。
 * @param target 目标；省略时使用 {}。
 * @param targetKind 目标类别；省略时使用 'node'。
 * @param capabilityMap 能力映射；省略时使用 []。
 * 返回路径：arrayOrEmpty(entry?.faultSlots)。
 */
function capabilitySlotsForTarget(target = {}, targetKind = 'node', capabilityMap = []) {
  /**
   * Coordinate capability slots for target.
   * Return case: the result of arrayOrEmpty.
   * Delegates to arrayOrEmpty.
   */
  const entry = arrayOrEmpty(capabilityMap).find((item) => (
    item?.targetId === target.id && (item.targetKind || targetKind) === targetKind
  ));
  return arrayOrEmpty(entry?.faultSlots);
}

/**
 * 规范化模型节点（normalizeModelNode）。
 * @param node 节点；省略时使用 {}。
 * @param { faultCapabilityMap = [] } 按字段解构的输入；省略时使用 {}。
 * 返回字段：faultSlots（故障Slots）。
 * 分支条件：safeNode.type === 'signal_source'；满足时进入对应处理路径。
 * 分支条件：hasComponentFaultDeclaration(safeNode)；满足时进入对应处理路径。
 * 成员写入：safeNode.props；调用时需考虑这些状态变更。
 */
export function normalizeModelNode(node = {}, { faultCapabilityMap = [] } = {}) {
  /**
   * Normalize model node.
   * Return case: an object with faultSlots; spread fields preserve the supplied base record.
   * Updates member state: safeNode.props.
   * Delegates to isPlainObject, clone, normalizeSignalSourceProps.
   * Delegates to hasComponentFaultDeclaration, mergeDeclaredFaultSlotMetadata, buildComponentFaultSlotsFromDeclaration.
   * Delegates to arrayOrEmpty, capabilitySlotsForTarget, reconcileFaultSlotShapes.
   */
  const safeNode = isPlainObject(node) ? clone(node) : {};
  if (safeNode.type === 'signal_source') {
    safeNode.props = normalizeSignalSourceProps(safeNode.props ?? {});
  }

  if (hasComponentFaultDeclaration(safeNode)) {
    const faultSlots = mergeDeclaredFaultSlotMetadata(
      buildComponentFaultSlotsFromDeclaration(safeNode),
      [
        ...arrayOrEmpty(safeNode.faultSlots),
        ...capabilitySlotsForTarget(safeNode, 'node', faultCapabilityMap)
      ],
      safeNode
    );
    return {
      ...safeNode,
      faultSlots: reconcileFaultSlotShapes(safeNode, faultSlots)
    };
  }

  const hasDeclaredPhysical = arrayOrEmpty(safeNode.faultSlots)
    .some((slot) => normalizeSlotLayer(slot) === 'physical');
  const defaults = [
    ...capabilitySlotsForTarget(safeNode, 'node', faultCapabilityMap),
    ...createDefaultNodeFaultSlots(safeNode, { skipPhysical: hasDeclaredPhysical })
  ];

  const faultSlots = mergeFaultSlots(safeNode, defaults);
  return {
    ...safeNode,
    faultSlots: reconcileFaultSlotShapes(safeNode, faultSlots)
  };
}

/**
 * 规范化模型连线（normalizeModelEdge）。
 * @param edge 连线；省略时使用 {}。
 * @param { faultCapabilityMap = [] } 按字段解构的输入；省略时使用 {}。
 * 返回字段：lineType（line类型）、faultSlots（故障Slots）。
 */
export function normalizeModelEdge(edge = {}, { faultCapabilityMap = [] } = {}) {
  /**
   * Normalize model edge.
   * Return case: an object with lineType, faultSlots; spread fields preserve the supplied base record.
   * Delegates to isPlainObject, clone, arrayOrEmpty.
   * Delegates to capabilitySlotsForTarget, createDefaultEdgeFaultSlots, text.
   * Delegates to mergeFaultSlots.
   */
  const safeEdge = isPlainObject(edge) ? clone(edge) : {};
  const normalizedEdge = {
    ...safeEdge,
    // A connection represents a protocol transport boundary only.  Signal
    // faults belong on the connected component input or output instead.
    faultSlots: arrayOrEmpty(safeEdge.faultSlots).filter((slot) => normalizeSlotLayer(slot) === 'protocol')
  };
  const defaults = [
    ...capabilitySlotsForTarget(safeEdge, 'edge', faultCapabilityMap)
      .filter((slot) => normalizeSlotLayer(slot) === 'protocol'),
    ...createDefaultEdgeFaultSlots(safeEdge)
  ];

  return {
    ...normalizedEdge,
    lineType: text(safeEdge.lineType ?? safeEdge.type, 'normal'),
    faultSlots: mergeFaultSlots(normalizedEdge, defaults)
  };
}

/**
 * 规范化模型Store快照（normalizeModelStoreSnapshot）。
 * @param snapshot 快照；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回路径：safeSnapshot。
 * 分支条件：isPlainObject(safeSnapshot.canvases)；满足时进入对应处理路径。
 * 成员写入：safeSnapshot.modelNodes、safeSnapshot.modelEdges；调用时需考虑这些状态变更。
 */
export function normalizeModelStoreSnapshot(snapshot = {}, options = {}) {
  /**
   * Normalize model store snapshot.
   * Return case: the safe snapshot value.
   * Updates member state: safeSnapshot.modelNodes, safeSnapshot.modelEdges.
   * Delegates to isPlainObject, clone, arrayOrEmpty.
   * Delegates to normalizeLayer.
   */
  const safeSnapshot = isPlainObject(snapshot) ? clone(snapshot) : {};
  const faultCapabilityMap = arrayOrEmpty(options.faultCapabilityMap);
  const removedComponentTypes = new Set(['instrument_complex_envelope_spectrum']);
  /**
   * 规范化节点集合（normalizeNodes）。
   * @param nodes 节点集合。
   * 返回路径：arrayOrEmpty(nodes) .map((node) => normalizeModelNode(node, { faultCapabilityMap }))。
   */
  const normalizeNodes = (nodes) => arrayOrEmpty(nodes)
    .map((node) => normalizeModelNode(node, { faultCapabilityMap }));
  /**
   * 规范化层（normalizeLayer）。
   * @param nodes 节点集合。
   * @param edges 连线集合。
   * 返回字段：nodes（节点集合）、edges（连线集合）。
   */
  const normalizeLayer = (nodes, edges) => {
    /**
     * Normalize layer.
     * @param nodes Nodes supplied by the caller.
     * @param edges Edges supplied by the caller.
     * @returns an object with nodes, edges.
     * Delegates to normalizeNodes, allNodes.filter, arrayOrEmpty.
     */
    const allNodes = normalizeNodes(nodes);
    const removedNodeIds = new Set(allNodes
      .filter((node) => removedComponentTypes.has(node.type))
      .map((node) => node.id));
    const activeNodes = allNodes.filter((node) => !removedComponentTypes.has(node.type));
    return {
      nodes: activeNodes,
      edges: arrayOrEmpty(edges)
        .map((edge) => normalizeModelEdge(edge, { faultCapabilityMap }))
        .filter((edge) => !removedNodeIds.has(edge.sourceNodeId) && !removedNodeIds.has(edge.targetNodeId))
    };
  };

  const rootLayer = normalizeLayer(safeSnapshot.modelNodes, safeSnapshot.modelEdges);
  safeSnapshot.modelNodes = rootLayer.nodes;
  safeSnapshot.modelEdges = rootLayer.edges;

  if (isPlainObject(safeSnapshot.canvases)) {
    Object.entries(safeSnapshot.canvases).forEach(([canvasId, canvas]) => {
      /**
       * Callback within normalizeModelStoreSnapshot for the enclosing operation.
       * @param [canvasId, canvas] [canvas id, canvas] supplied by the caller.
       * @returns undefined.
       * Early exit when !isPlainObject(canvas): undefined.
       * Updates member state: safeSnapshot.canvases[].
       * Delegates to isPlainObject, normalizeLayer.
       */
      if (!isPlainObject(canvas)) {
        return;
      }
      const layer = normalizeLayer(canvas.nodes, canvas.edges);
      safeSnapshot.canvases[canvasId] = {
        ...canvas,
        ...layer
      };
    });
  }

  return safeSnapshot;
}
