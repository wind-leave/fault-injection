// 模块定位：src/services/faultBindingRuntimeService.js。
// 公开接口：getFaultSlotVectorLength、createFaultRemovalRef、faultRecordMatchesRemovalRef、syncFaultPayloadFromBindings、refreshFaultCancellationState、createFaultInstanceRecord、getCompatibleFaultOptionsForTarget、getCompatibleFaultModelsForTarget、getCompatibleSlotForFault、createFaultInstancePlan、createRuntimePayloadFromInstance、createRuntimePayloadWithAdapter、createFaultTagRecord、createFaultTagLinkRecord、createFaultBindingRecord、restoreFaultBindingsFromInstances、createRuntimeFaultBindingWithAdapter、upsertFaultInstanceRecord、upsertFaultRuntimeRecord、upsertInjectedFaultMap、upsertFaultTagRecord、upsertFaultTagLinkRecord、applyFaultBindingToState、removeFaultRuntimeArtifactsFromState。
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
 * 安全故障标识（safeFaultId）。
 * @param value 值；省略时使用 'fault'。
 * 返回路径：String(value || 'fault').replace(/[^A-Za-z0-9_-]/g, '-')。
 */
function safeFaultId(value = 'fault') {
  /**
   * Coordinate safe fault id.
   * Return case: String(value || 'fault').replace(/[^A-Za-z0-9_-]/g, '-').
   */
  return String(value || 'fault').replace(/[^A-Za-z0-9_-]/g, '-');
}

/**
 * 首个文本（firstText）。
 * @param ...values 按字段解构的输入。
 * 返回路径：values.find((value) => value !== null && value !== undefined && String(value) !== '') ?? ''。
 */
function firstText(...values) {
  /**
   * Coordinate first text.
   * Return case: values.find((value) => value !== null && value !== undefined && String(value) !== '') ?? ''.
   * Delegates to values.find.
   */
  return values.find((value) => value !== null && value !== undefined && String(value) !== '') ?? '';
}

/**
 * 获取槽位标识（getSlotId）。
 * @param slot 槽位；省略时使用 {}。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：firstText(slot.slotId, slot.id, fallback)。
 */
function getSlotId(slot = {}, fallback = '') {
  /**
   * Resolve slot id.
   * Return case: the result of firstText.
   * Delegates to firstText.
   */
  return firstText(slot.slotId, slot.id, fallback);
}

/**
 * 获取槽位名称（getSlotName）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：firstText(slot.slotName, slot.name, slot.label)。
 */
function getSlotName(slot = {}) {
  /**
   * Resolve slot name.
   * Return case: the result of firstText.
   * Delegates to firstText.
   */
  return firstText(slot.slotName, slot.name, slot.label);
}

/**
 * infer目标类别（inferTargetKind）。
 * @param target 目标；省略时使用 {}。
 * 返回路径：target?.sourceNodeId && target?.targetNodeId ? 'edge' : 'node'。
 */
function inferTargetKind(target = {}) {
  /**
   * Coordinate infer target kind.
   * Return case: "edge" or "node".
   */
  return target?.sourceNodeId && target?.targetNodeId ? 'edge' : 'node';
}

/**
 * 规范化故障层（normalizeFaultLayer）。
 * @param value 值；省略时使用 ''。
 * 返回路径：raw。
 * 返回路径：''。
 * 分支条件：raw === 'physical' || raw === 'electrical' || raw === 'protocol'；满足时进入对应处理路径。
 */
function normalizeFaultLayer(value = '') {
  /**
   * Normalize fault layer.
   * Return case: the raw value.
   * Return case: "".
   * Early exit when raw === 'physical' || raw === 'electrical' || raw === 'protocol': the raw value.
   */
  const raw = String(value || '').trim();
  if (raw === 'physical' || raw === 'electrical' || raw === 'protocol') {
    return raw;
  }
  return '';
}

/**
 * 规范化故障目标类别滤波（normalizeFaultTargetKindFilter）。
 * @param value 值；省略时使用 ''。
 * 返回路径：'edge'。
 * 返回路径：'node'。
 * 分支条件：raw === 'edge' || raw === 'line'；满足时进入对应处理路径。
 * 分支条件：raw === 'node' || raw === 'module' || raw === 'component'；满足时进入对应处理路径。
 */
function normalizeFaultTargetKindFilter(value = '') {
  /**
   * Normalize fault target kind filter.
   * Return case: "edge".
   * Return case: "node".
   * Return case: "any" or "".
   * Early exit when raw === 'edge' || raw === 'line': "edge".
   * Early exit when raw === 'node' || raw === 'module' || raw === 'component': "node".
   */
  const raw = String(value || '').trim();
  if (raw === 'edge' || raw === 'line') {
    return 'edge';
  }
  if (raw === 'node' || raw === 'module' || raw === 'component') {
    return 'node';
  }
  return raw === 'any' ? 'any' : '';
}

/**
 * 规范化故障选项Filters（normalizeFaultOptionFilters）。
 * @param filters filters；省略时使用 {}。
 * 返回字段：layer（layer）、targetKind（目标类别）。
 */
function normalizeFaultOptionFilters(filters = {}) {
  /**
   * Normalize fault option filters.
   * Return case: an object with layer, targetKind.
   * Delegates to normalizeFaultLayer, normalizeFaultTargetKindFilter.
   */
  const source = typeof filters === 'string' ? { layer: filters } : (filters || {});
  return {
    layer: normalizeFaultLayer(source.layer || source.layerKey || source.injectorLayer || source.faultLayer),
    targetKind: normalizeFaultTargetKindFilter(source.targetKind || source.kind || source.targetKindFilter)
  };
}

/**
 * 获取绑定对象（getBindingObject）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：firstText(slot.bindingObject, slot.targetVariable, slot.variableKey, slot.parameterKey, slot.varName, slot.key)。
 */
function getBindingObject(slot = {}) {
  /**
   * Resolve binding object.
   * Return case: the result of firstText.
   * Delegates to firstText.
   */
  return firstText(slot.bindingObject, slot.targetVariable, slot.variableKey, slot.parameterKey, slot.varName, slot.key);
}

/**
 * 规范化向量注入示波器（normalizeVectorInjectionScope）。
 * @param value 值；省略时使用 ''。
 * 返回路径：'item'。
 * 返回路径：['items', 'selected', 'partial'].includes(scope) ? 'items' : 'all'。
 * 分支条件：scope === 'item'；满足时进入对应处理路径。
 */
function normalizeVectorInjectionScope(value = '') {
  /**
   * Normalize vector injection scope.
   * Return case: "item".
   * Return case: "items" or "all".
   * Early exit when scope === 'item': "item".
   */
  const scope = String(value || '').trim().toLowerCase();
  if (scope === 'item') return 'item';
  return ['items', 'selected', 'partial'].includes(scope) ? 'items' : 'all';
}

/**
 * 规范化向量索引（normalizeVectorIndex）。
 * @param value 值。
 * @param vectorLength 向量长度；省略时使用 0。
 * 返回路径：0。
 * 返回路径：Math.min(length - 1, Math.max(0, Math.trunc(Number(value) || 0)))。
 * 分支条件：length < 1；满足时进入对应处理路径。
 */
function normalizeVectorIndex(value, vectorLength = 0) {
  /**
   * Normalize vector index.
   * Return case: 0.
   * Return case: the result of Math.min.
   * Early exit when length < 1: 0.
   */
  const length = Math.max(0, Math.trunc(Number(vectorLength) || 0));
  if (length < 1) {
    return 0;
  }
  return Math.min(length - 1, Math.max(0, Math.trunc(Number(value) || 0)));
}

/**
 * 规范化向量Indices（normalizeVectorIndices）。
 * @param value 值。
 * @param vectorLength 向量长度；省略时使用 0。
 * 返回路径：[...new Set(values.map((index) => normalizeVectorIndex(index, vectorLength)))]。
 */
function normalizeVectorIndices(value, vectorLength = 0) {
  /**
   * Normalize vector indices.
   * Return case: an array of 1 entries.
   * Delegates to values.map.
   */
  const values = Array.isArray(value)
    ? value
    : String(value ?? '').split(',').filter(Boolean);
  return [...new Set(values.map((index) => normalizeVectorIndex(index, vectorLength)))];
}

/**
 * 获取故障槽位向量长度（getFaultSlotVectorLength）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：isVector && Number.isInteger(vectorLength) && vectorLength > 1 ? vectorLength : 0。
 */
export function getFaultSlotVectorLength(slot = {}) {
  /**
   * Resolve fault slot vector length.
   * Return case: the vector length value or 0.
   */
  const shapeLength = Array.isArray(slot.shape) ? Number(slot.shape[0]) : NaN;
  const literalValue = slot.default ?? slot.value ?? slot.initialValue;
  const parsedLiteral = typeof literalValue === 'string'
    ? (() => { try { return JSON.parse(literalValue); } catch { return null; } })()
    : literalValue;
  const literalLength = Array.isArray(parsedLiteral) ? parsedLiteral.length : NaN;
  const vectorLength = [slot.vectorLength, slot.length, shapeLength, literalLength]
    .map(Number)
    .find(Number.isFinite);
  const type = String(slot.dataType ?? slot.type ?? slot.format ?? '').trim().toLowerCase();
  const isScalar = ['scalar', 'number', 'float', 'int', 'integer', 'boolean', 'bool', '标量', '数值', '浮点'].includes(type);
  const isVectorType = ['vector', 'array', 'list', 'tuple', 'sequence', 'number[]', '向量', '数组'].includes(type);
  // Length metadata may be retained from an earlier interface declaration.
  // An explicitly scalar port must never turn into a vector injection target
  // merely because that stale metadata is greater than one.
  const isVector = !isScalar && (
    isVectorType
    || Array.isArray(slot.shape)
    || Array.isArray(parsedLiteral)
    || (!type && Number.isFinite(vectorLength))
  );
  return isVector && Number.isInteger(vectorLength) && vectorLength > 1 ? vectorLength : 0;
}

/**
 * 获取故障注入表单（getFaultInjectionForm）。
 * @param target 目标；省略时使用 {}。
 * @param layer 层；省略时使用 ''。
 * 返回路径：'protocol-bus'。
 * 返回路径：'signal-edge'。
 * 分支条件：targetKind === 'edge' && normalizedLayer === 'protocol'；满足时进入对应处理路径。
 * 分支条件：targetKind === 'edge'；满足时进入对应处理路径。
 */
function getFaultInjectionForm(target = {}, layer = '') {
  /**
   * Resolve fault injection form.
   * Return case: "protocol-bus".
   * Return case: "signal-edge".
   * Return case: "module-variable".
   * Early exit when targetKind === 'edge' && normalizedLayer === 'protocol': "protocol-bus".
   * Early exit when targetKind === 'edge': "signal-edge".
   * Delegates to inferTargetKind, normalizeFaultLayer.
   */
  const targetKind = inferTargetKind(target);
  const normalizedLayer = normalizeFaultLayer(layer);
  if (targetKind === 'edge' && normalizedLayer === 'protocol') {
    return 'protocol-bus';
  }
  if (targetKind === 'edge') {
    return 'signal-edge';
  }
  return 'module-variable';
}

/**
 * 列表（list）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function list(value) {
  /**
   * Coordinate list.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
}

/**
 * 获取能力槽位集合（getCapabilitySlots）。
 * @param entry 条目；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：list(entry.faultSlots)。
 * 分支条件：!entry；满足时进入对应处理路径。
 * 分支条件：list(entry.faultSlots).length；满足时进入对应处理路径。
 * 后续分支条件：entry.slotId || list(entry.allowedFaultIds).length || list(entry.allowedFaultTypeIds).length；按函数中的先后顺序参与处理。
 */
function getCapabilitySlots(entry = {}) {
  /**
   * Resolve capability slots.
   * Return case: an empty array.
   * Return case: the result of list.
   * Return case: an array of 1 entries.
   * Early exit when !entry: an empty array.
   * Early exit when list(entry.faultSlots).length: the result of list.
   * Early exit when entry.slotId || list(entry.allowedFaultIds).length || list(entry.allowedFaultTypeIds).length: an array of 1 entries.
   * Delegates to list.
   */
  if (!entry) {
    return [];
  }
  if (list(entry.faultSlots).length) {
    return list(entry.faultSlots);
  }
  if (entry.slotId || list(entry.allowedFaultIds).length || list(entry.allowedFaultTypeIds).length) {
    return [entry];
  }
  return [];
}

/**
 * 获取允许的故障标识集合（getAllowedFaultIds）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：list(slot.allowedFaultIds).length ? list(slot.allowedFaultIds) : list(slot.allowedFaultTypeIds)。
 */
function getAllowedFaultIds(slot = {}) {
  /**
   * Resolve allowed fault ids.
   * Return case: the result of list or the result of list.
   * Delegates to list.
   */
  return list(slot.allowedFaultIds).length ? list(slot.allowedFaultIds) : list(slot.allowedFaultTypeIds);
}

/**
 * 获取能力槽位层（getCapabilitySlotLayer）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：layer || 'electrical'。
 */
function getCapabilitySlotLayer(slot = {}) {
  /**
   * Resolve capability slot layer.
   * Return case: layer || 'electrical'.
   */
  const layer = String(slot.layer || slot.layerKey || '').trim();
  return layer || 'electrical';
}

/**
 * 规范化后的故障文本（normalizedFaultText）。
 * @param value 值；省略时使用 ''。
 * 返回路径：String(value || '').trim().toLowerCase()。
 */
function normalizedFaultText(value = '') {
  /**
   * Coordinate normalized fault text.
   * Return case: String(value || '').trim().toLowerCase().
   */
  return String(value || '').trim().toLowerCase();
}

/**
 * 获取能力槽位模型令牌集合（getCapabilitySlotModelTokens）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：[ ...list(slot.allowedModels), ...list(slot.allowedFaultModels), ...list(slot.runtimeBehaviors) ].map(normalizedFaultTex。
 */
function getCapabilitySlotModelTokens(slot = {}) {
  /**
   * Resolve capability slot model tokens.
   * Return case: [ ...list(slot.allowedModels), ...list(slot.allowedFaultModels), ...list(slot.runtimeBehaviors) ].ma.
   * Delegates to list.
   */
  return [
    ...list(slot.allowedModels),
    ...list(slot.allowedFaultModels),
    ...list(slot.runtimeBehaviors)
  ].map(normalizedFaultText).filter(Boolean);
}

/**
 * 获取故障模型令牌集合（getFaultModelTokens）。
 * @param model 模型；省略时使用 {}。
 * 返回路径：[...new Set(tokens)]。
 * 分支条件：tokens.includes('additive_bias') || tokens.includes('parameter_bias')；满足时进入对应处理路径。
 * 分支条件：tokens.includes('packet_loss')；满足时进入对应处理路径。
 * 后续分支条件：tokens.includes('fixed_delay') || tokens.includes('jitter_delay')；按函数中的先后顺序参与处理。
 * 后续分支条件：tokens.includes('freeze')；按函数中的先后顺序参与处理。
 * 后续分支条件：tokens.includes('tamper')；按函数中的先后顺序参与处理。
 */
function getFaultModelTokens(model = {}) {
  /**
   * Resolve fault model tokens.
   * Return case: an array of 1 entries.
   * Updates member state: tokens.
   * Delegates to tokens.includes, tokens.push.
   */
  const tokens = [
    model.id,
    model.faultTypeId,
    model.runtimeBehavior,
    model.modelClass,
    model.faultClass,
    model.faultKind
  ].map(normalizedFaultText).filter(Boolean);
  if (tokens.includes('additive_bias') || tokens.includes('parameter_bias')) {
    tokens.push('bias');
  }
  if (tokens.includes('packet_loss')) {
    tokens.push('dropout');
  }
  if (tokens.includes('fixed_delay') || tokens.includes('jitter_delay')) {
    tokens.push('delay');
  }
  if (tokens.includes('freeze')) {
    tokens.push('stale');
  }
  if (tokens.includes('tamper')) {
    tokens.push('tamper');
  }
  return [...new Set(tokens)];
}

/**
 * 能力槽位Allows模型（capabilitySlotAllowsModel）。
 * @param slot 槽位；省略时使用 {}。
 * @param model 模型；省略时使用 {}。
 * 返回路径：allowedIds.includes(modelId)。
 * 返回路径：false。
 * 分支条件：allowedIds.length；满足时进入对应处理路径。
 * 分支条件：slotLayer !== modelLayer；满足时进入对应处理路径。
 * 后续分支条件：!allowedModelTokens.length；按函数中的先后顺序参与处理。
 */
function capabilitySlotAllowsModel(slot = {}, model = {}) {
  /**
   * Coordinate capability slot allows model.
   * Return case: the boolean match result.
   * Return case: false.
   * Return case: true.
   * Early exit when allowedIds.length: the boolean match result.
   * Early exit when slotLayer !== modelLayer: false.
   * Early exit when !allowedModelTokens.length: true.
   * Delegates to getAllowedFaultIds, allowedIds.includes, getCapabilitySlotLayer.
   * Delegates to getCapabilitySlotModelTokens, getFaultModelTokens, allowedModelTokens.some.
   */
  const modelId = model.id || model.faultTypeId || '';
  const allowedIds = getAllowedFaultIds(slot);
  if (allowedIds.length) {
    return allowedIds.includes(modelId);
  }
  const slotLayer = getCapabilitySlotLayer(slot);
  const modelLayer = model.layer || model.layerKey || 'electrical';
  if (slotLayer !== modelLayer) {
    return false;
  }
  const allowedModelTokens = getCapabilitySlotModelTokens(slot);
  if (!allowedModelTokens.length) {
    return true;
  }
  const modelTokens = getFaultModelTokens(model);
  return allowedModelTokens.some((token) => modelTokens.includes(token));
}

/**
 * 故障选项MatchesFilters（faultOptionMatchesFilters）。
 * @param option 选项；省略时使用 {}。
 * @param target 目标；省略时使用 {}。
 * @param filters filters；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：slotLayer === normalized.layer && (!modelLayer || modelLayer === normalized.layer)。
 * 分支条件：normalized.targetKind && normalized.targetKind !== 'any' && inferTargetKind(target) !== normalized.targetKind；满足时进入对应处理路径。
 * 分支条件：normalized.layer；满足时进入对应处理路径。
 */
function faultOptionMatchesFilters(option = {}, target = {}, filters = {}) {
  /**
   * Coordinate fault option matches filters.
   * Return case: false.
   * Return case: slotLayer === normalized.layer && (!modelLayer || modelLayer === normalized.layer).
   * Return case: true.
   * Early exit when normalized.targetKind && normalized.targetKind !== 'any' && inferTargetKind(target) !== normalized.t: false.
   * Delegates to normalizeFaultOptionFilters, inferTargetKind, normalizeFaultLayer.
   * Delegates to getCapabilitySlotLayer.
   */
  const normalized = normalizeFaultOptionFilters(filters);
  if (normalized.targetKind && normalized.targetKind !== 'any' && inferTargetKind(target) !== normalized.targetKind) {
    return false;
  }
  if (normalized.layer) {
    const slotLayer = inferTargetKind(target) === 'edge'
      ? normalizeFaultLayer(option.model?.layer || option.model?.layerKey)
      : normalizeFaultLayer(getCapabilitySlotLayer(option.slot));
    const modelLayer = normalizeFaultLayer(option.model?.layer || option.model?.layerKey || slotLayer);
    return slotLayer === normalized.layer && (!modelLayer || modelLayer === normalized.layer);
  }
  return true;
}

/**
 * 默认值集合从参数结构定义（defaultsFromParameterSchema）。
 * @param parameters 参数；省略时使用 {}。
 * 返回路径：Object.fromEntries(Object.entries(parameters || {}).map(([key, value]) => [ key, value && typeof value === 'object' && O。
 */
function defaultsFromParameterSchema(parameters = {}) {
  /**
   * Coordinate defaults from parameter schema.
   * Return case: the result of Object.fromEntries.
   */
  return Object.fromEntries(Object.entries(parameters || {}).map(([key, value]) => [
    key,
    value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'default') ? value.default : value
  ]));
}

/**
 * 规范化能力故障模型（normalizeCapabilityFaultModel）。
 * @param model 模型；省略时使用 {}。
 * 返回字段：id（标识）、name（名称）、displayName（显示名称）、defaultParameters（默认参数）。
 * 返回路径：null。
 * 分支条件：!model；满足时进入对应处理路径。
 */
function normalizeCapabilityFaultModel(model = {}) {
  /**
   * Normalize capability fault model.
   * Return case: null.
   * Return case: an object with id, name, displayName, defaultParameters; spread fields preserve the supplied base record.
   * Early exit when !model: null.
   * Delegates to defaultsFromParameterSchema, clone.
   */
  if (!model) {
    return null;
  }
  const id = model.id || model.faultTypeId || '';
  const defaultParameters = Object.keys(model.defaultParameters || {}).length
    ? model.defaultParameters
    : defaultsFromParameterSchema(model.parameters);
  return {
    ...model,
    id,
    name: model.name || model.displayName || id,
    displayName: model.displayName || model.name || id,
    defaultParameters: clone(defaultParameters || {})
  };
}

/**
 * 故障模型标识Of（faultModelIdOf）。
 * @param value 值；省略时使用 {}。
 * 返回路径：value.faultModelId || value.faultTypeId || value.modelId || value.faultId || ''。
 */
function faultModelIdOf(value = {}) {
  /**
   * Coordinate fault model id of.
   * Return case: value.faultModelId || value.faultTypeId || value.modelId || value.faultId || ''.
   */
  return value.faultModelId || value.faultTypeId || value.modelId || value.faultId || '';
}

/**
 * 实例Matches（instanceMatches）。
 * @param left 左侧；省略时使用 {}。
 * @param right 右侧；省略时使用 {}。
 * 返回路径：true。
 * 返回路径：Boolean(left.faultTypeId && right.faultTypeId && left.faultTypeId === right.faultTypeId) && (left.targetKind || '') === 。
 * 分支条件：left.instanceId && right.instanceId && left.instanceId === right.instanceId；满足时进入对应处理路径。
 */
function instanceMatches(left = {}, right = {}) {
  /**
   * Coordinate instance matches.
   * Return case: true.
   * Return case: Boolean(left.faultTypeId && right.faultTypeId && left.faultTypeId === right.faultTypeId) && (left.ta.
   * Early exit when left.instanceId && right.instanceId && left.instanceId === right.instanceId: true.
   */
  if (left.instanceId && right.instanceId && left.instanceId === right.instanceId) {
    return true;
  }
  return Boolean(left.faultTypeId && right.faultTypeId && left.faultTypeId === right.faultTypeId)
    && (left.targetKind || '') === (right.targetKind || '')
    && (left.targetId || '') === (right.targetId || '')
    && (left.slotId || '') === (right.slotId || '');
}

/**
 * 运行态记录Matches（runtimeRecordMatches）。
 * @param record 记录；省略时使用 {}。
 * @param payload 载荷；省略时使用 {}。
 * 返回路径：Boolean(record.instanceId && payload.instanceId && record.instanceId === payload.instanceId) || Boolean(record.modelId &。
 */
function runtimeRecordMatches(record = {}, payload = {}) {
  /**
   * Coordinate runtime record matches.
   * Return case: Boolean(record.instanceId && payload.instanceId && record.instanceId === payload.instanceId) || Bool.
   */
  return Boolean(record.instanceId && payload.instanceId && record.instanceId === payload.instanceId)
    || Boolean(record.modelId && payload.modelId && record.modelId === payload.modelId)
    || Boolean(record.faultModelId && payload.modelId && record.faultModelId === payload.modelId)
    || Boolean(record.faultTypeId && payload.modelId && record.faultTypeId === payload.modelId);
}

/**
 * removal标识Of（removalIdOf）。
 * @param value 值；省略时使用 {}。
 * 返回路径：value?.faultModelId || value?.faultTypeId || value?.modelId || value?.faultId || value?.id || value?.injectedFault?.faul。
 */
function removalIdOf(value = {}) {
  /**
   * Coordinate removal id of.
   * Return case: value?.faultModelId || value?.faultTypeId || value?.modelId || value?.faultId || value?.id || value?.
   */
  return value?.faultModelId
    || value?.faultTypeId
    || value?.modelId
    || value?.faultId
    || value?.id
    || value?.injectedFault?.faultModelId
    || value?.injectedFault?.faultTypeId
    || value?.injectedFault?.modelId
    || value?.injectedFault?.faultId
    || '';
}

/**
 * removal实例标识Of（removalInstanceIdOf）。
 * @param value 值；省略时使用 {}。
 * 返回路径：value?.instanceId || value?.injectedFault?.instanceId || ''。
 */
function removalInstanceIdOf(value = {}) {
  /**
   * Coordinate removal instance id of.
   * Return case: value?.instanceId || value?.injectedFault?.instanceId || ''.
   */
  return value?.instanceId || value?.injectedFault?.instanceId || '';
}

/**
 * removal槽位标识Of（removalSlotIdOf）。
 * @param value 值；省略时使用 {}。
 * 返回路径：value?.slotId || value?.targetSlotId || value?.injectedFault?.slotId || value?.target?.slotId || ''。
 */
function removalSlotIdOf(value = {}) {
  /**
   * Coordinate removal slot id of.
   * Return case: value?.slotId || value?.targetSlotId || value?.injectedFault?.slotId || value?.target?.slotId || ''.
   */
  return value?.slotId || value?.targetSlotId || value?.injectedFault?.slotId || value?.target?.slotId || '';
}

/**
 * removal目标类别Of（removalTargetKindOf）。
 * @param value 值；省略时使用 {}。
 * @param fallback 回退值；省略时使用 'node'。
 * 返回路径：value?.targetKind || value?.target?.targetKind || value?.target?.kind || value?.injectedFault?.targetKind || fallback。
 */
function removalTargetKindOf(value = {}, fallback = 'node') {
  /**
   * Coordinate removal target kind of.
   * Return case: value?.targetKind || value?.target?.targetKind || value?.target?.kind || value?.injectedFault?.targe.
   */
  return value?.targetKind || value?.target?.targetKind || value?.target?.kind || value?.injectedFault?.targetKind || fallback;
}

/**
 * removal目标标识Of（removalTargetIdOf）。
 * @param value 值；省略时使用 {}。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：value?.targetId || value?.target?.targetId || value?.target?.id || value?.injectedFault?.targetId || value?.targetNodeId。
 */
function removalTargetIdOf(value = {}, fallback = '') {
  /**
   * Coordinate removal target id of.
   * Return case: value?.targetId || value?.target?.targetId || value?.target?.id || value?.injectedFault?.targetId ||.
   */
  return value?.targetId
    || value?.target?.targetId
    || value?.target?.id
    || value?.injectedFault?.targetId
    || value?.targetNodeId
    || value?.targetEdgeId
    || fallback;
}

/**
 * 创建故障Removal引用（createFaultRemovalRef）。
 * @param targetKind 目标类别；省略时使用 'node'。
 * @param target 目标；省略时使用 {}。
 * @param binding 绑定；省略时使用 null。
 * @param index 索引；省略时使用 0。
 * 返回字段：targetKind（目标类别）、targetId（目标标识）、bindingId（绑定标识）、instanceId（instance标识）、faultId（故障标识）、slotId（slot标识）。
 */
export function createFaultRemovalRef(targetKind = 'node', target = {}, binding = null, index = 0) {
  /**
   * Create fault removal ref.
   * Return case: an object with targetKind, targetId, bindingId, instanceId, faultId, slotId.
   * Delegates to removalIdOf, removalInstanceIdOf, removalSlotIdOf.
   */
  const source = binding || target?.injectedFault || {};
  const bindingId = binding ? (binding.bindingId || `legacy-${removalIdOf(binding) || index}`) : '';

  return {
    targetKind,
    targetId: target?.id || '',
    bindingId,
    instanceId: removalInstanceIdOf(source),
    faultId: removalIdOf(source),
    slotId: removalSlotIdOf(source)
  };
}

/**
 * 故障记录MatchesRemoval引用（faultRecordMatchesRemovalRef）。
 * @param record 记录；省略时使用 {}。
 * @param ref 引用；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!record || !ref；满足时进入对应处理路径。
 * 分支条件：recordTargetId && recordTargetId !== ref.targetId；满足时进入对应处理路径。
 * 后续分支条件：recordTargetKind && recordTargetKind !== ref.targetKind；按函数中的先后顺序参与处理。
 * 后续分支条件：ref.instanceId && recordInstanceId && recordInstanceId === ref.instanceId；按函数中的先后顺序参与处理。
 * 后续分支条件：ref.faultId && recordFaultId && recordFaultId === ref.faultId；按函数中的先后顺序参与处理。
 */
export function faultRecordMatchesRemovalRef(record = {}, ref = {}) {
  /**
   * Coordinate fault record matches removal ref.
   * Return case: false.
   * Return case: true.
   * Return case: !ref.slotId || !recordSlotId || recordSlotId === ref.slotId.
   * Early exit when !record || !ref: false.
   * Early exit when recordTargetId && recordTargetId !== ref.targetId: false.
   * Early exit when recordTargetKind && recordTargetKind !== ref.targetKind: false.
   * Delegates to removalTargetKindOf, removalTargetIdOf, removalInstanceIdOf.
   * Delegates to removalIdOf, removalSlotIdOf.
   */
  if (!record || !ref) {
    return false;
  }
  const recordTargetKind = removalTargetKindOf(record, ref.targetKind);
  const recordTargetId = removalTargetIdOf(record, ref.targetId);
  if (recordTargetId && recordTargetId !== ref.targetId) {
    return false;
  }
  if (recordTargetKind && recordTargetKind !== ref.targetKind) {
    return false;
  }

  const recordInstanceId = removalInstanceIdOf(record);
  if (ref.instanceId && recordInstanceId && recordInstanceId === ref.instanceId) {
    return true;
  }

  const recordFaultId = removalIdOf(record);
  if (ref.faultId && recordFaultId && recordFaultId === ref.faultId) {
    const recordSlotId = removalSlotIdOf(record);
    return !ref.slotId || !recordSlotId || recordSlotId === ref.slotId;
  }

  return false;
}

/**
 * 记录Matches任意Removal引用（recordMatchesAnyRemovalRef）。
 * @param record 记录；省略时使用 {}。
 * @param refs refs；省略时使用 []。
 * 返回路径：refs.some((ref) => faultRecordMatchesRemovalRef(record, ref))。
 */
function recordMatchesAnyRemovalRef(record = {}, refs = []) {
  /**
   * Record matches any removal ref.
   * Return case: the boolean match result.
   * Delegates to refs.some.
   */
  return refs.some((ref) => faultRecordMatchesRemovalRef(record, ref));
}

/**
 * 检查Remaining激活状态故障标识（hasRemainingActiveFaultId）。
 * @param state 状态；省略时使用 {}。
 * @param faultId 故障标识；省略时使用 ''。
 * 返回路径：false。
 * 返回路径：[ ...list(state.faultInstances), ...list(state.activeFaults), ...list(state.injectedFaults), ...list(state.appliedFaults。
 * 分支条件：!faultId；满足时进入对应处理路径。
 */
function hasRemainingActiveFaultId(state = {}, faultId = '') {
  /**
   * Check for remaining active fault id.
   * Return case: false.
   * Return case: [ ...list(state.faultInstances), ...list(state.activeFaults), ...list(state.injectedFaults), ...list.
   * Early exit when !faultId: false.
   * Delegates to list.
   */
  if (!faultId) {
    return false;
  }

  return [
    ...list(state.faultInstances),
    ...list(state.activeFaults),
    ...list(state.injectedFaults),
    ...list(state.appliedFaults)
  ].some((item) => item?.active !== false && removalIdOf(item) === faultId);
}

/**
 * 同步故障载荷从绑定集合（syncFaultPayloadFromBindings）。
 * @param target 目标；省略时使用 {}。
 * 返回字段：target（目标）、changed（changed）。
 * 分支条件：activeBindings.length > 0；满足时进入对应处理路径。
 * 成员写入：nextTarget.injectedFault；调用时需考虑这些状态变更。
 */
export function syncFaultPayloadFromBindings(target = {}) {
  /**
   * Synchronize fault payload from bindings.
   * Return case: an object with target, changed.
   * Updates member state: nextTarget.injectedFault.
   * Delegates to target.faultBindings.filter, clone.
   */
  const nextTarget = { ...(target || {}) };
  const activeBindings = Array.isArray(target?.faultBindings)
    ? target.faultBindings.filter((binding) => binding && binding.active !== false)
    : [];

  if (activeBindings.length > 0) {
    const binding = activeBindings[0];
    const nextPayload = binding.injectedFault || target.injectedFault || {
      modelId: binding.faultModelId,
      name: binding.name,
      layer: binding.layer,
      runtimeBehavior: binding.runtimeBehavior,
      parameters: binding.parameters || {}
    };

    const previous = JSON.stringify(nextTarget.injectedFault ?? null);
    const next = JSON.stringify(nextPayload ?? null);
    nextTarget.injectedFault = clone(nextPayload);

    return {
      target: nextTarget,
      changed: previous !== next
    };
  }

  const hadInjectedFault = Object.prototype.hasOwnProperty.call(nextTarget, 'injectedFault');
  delete nextTarget.injectedFault;

  return {
    target: nextTarget,
    changed: hadInjectedFault
  };
}

/**
 * 刷新故障Cancellation状态（refreshFaultCancellationState）。
 * @param state 状态；省略时使用 {}。
 * @param simulation 仿真；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回字段：target（目标）、state（状态）、simulation（仿真）、changed（changed）。
 * 分支条件：targetKind === 'node' && targetId && !hasActiveFault；满足时进入对应处理路径。
 * 分支条件：Array.isArray(nextState.faultedBlks)；满足时进入对应处理路径。
 * 后续分支条件：nextFaultedBlks.length !== nextState.faultedBlks.length；按函数中的先后顺序参与处理。
 * 后续分支条件：simulation?.actual?.nodeStates?.[targetId]?.bindingStates；按函数中的先后顺序参与处理。
 * 后续分支条件：targetKind === 'edge' && targetId && simulation?.actual?.edgeStates?.[targetId]；按函数中的先后顺序参与处理。
 * 成员写入：nextState.faultedBlks、nextSimulation.actual.nodeStates、nextSimulation.actual.edgeStates；调用时需考虑这些状态变更。
 */
export function refreshFaultCancellationState(state = {}, simulation = {}, options = {}) {
  /**
   * Refresh fault cancellation state.
   * Return case: an object with target, state, simulation, changed.
   * Updates member state: nextState.faultedBlks, nextSimulation.actual.nodeStates, nextSimulation.actual.edgeStates.
   * Delegates to syncFaultPayloadFromBindings, targetSync.target.faultBindings.some, nextState.faultedBlks.filter.
   */
  const target = options.target || {};
  const targetKind = options.targetKind || 'node';
  const targetId = target?.id || '';
  const targetSync = syncFaultPayloadFromBindings(target);
  const nextState = { ...(state || {}) };
  const nextSimulation = {
    ...(simulation || {}),
    actual: {
      ...(simulation?.actual || {})
    }
  };
  let changed = targetSync.changed;
  const hasActiveFault = options.hasActiveFault ?? (
    Boolean(targetSync.target?.injectedFault)
    || (Array.isArray(targetSync.target?.faultBindings)
      && targetSync.target.faultBindings.some((binding) => binding && binding.active !== false))
  );

  if (targetKind === 'node' && targetId && !hasActiveFault) {
    if (Array.isArray(nextState.faultedBlks)) {
      const nextFaultedBlks = nextState.faultedBlks.filter((id) => id !== targetId);
      if (nextFaultedBlks.length !== nextState.faultedBlks.length) {
        nextState.faultedBlks = nextFaultedBlks;
        changed = true;
      }
    }

    if (simulation?.actual?.nodeStates?.[targetId]?.bindingStates) {
      nextSimulation.actual.nodeStates = {
        ...(simulation.actual.nodeStates || {}),
        [targetId]: {
          ...(simulation.actual.nodeStates[targetId] || {})
        }
      };
      delete nextSimulation.actual.nodeStates[targetId].bindingStates;
      changed = true;
    }
  }

  if (targetKind === 'edge' && targetId && simulation?.actual?.edgeStates?.[targetId]) {
    nextSimulation.actual.edgeStates = { ...(simulation.actual.edgeStates || {}) };
    delete nextSimulation.actual.edgeStates[targetId];
    changed = true;
  }

  return {
    target: targetSync.target,
    state: nextState,
    simulation: nextSimulation,
    changed
  };
}

/**
 * 创建故障实例记录（createFaultInstanceRecord）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：instanceId（instance标识）、faultTypeId（故障类型标识）、targetKind（目标类别）、targetId（目标标识）、slotId（slot标识）、slotName（slot名称）、layer（layer）、injectionForm（注入Form）、bindingObject（绑定对象）、targetVariable（目标Variable）、targetField（目标字段）、displayName（显示名称）、parameters（参数）、active（激活状态）。
 */
export function createFaultInstanceRecord(options = {}) {
  /**
   * Create fault instance record.
   * Return case: an object with instanceId, faultTypeId, targetKind, targetId, slotId, slotName, layer, injectionForm, bindingObject, targetVariable, targetField, displayName and additional fields; spread fields preserve the supplied base recor
   * Delegates to clone, getFaultSlotVectorLength, normalizeVectorInjectionScope.
   * Delegates to normalizeVectorIndex, normalizeVectorIndices, Date.now.
   * Delegates to getSlotId, getSlotName.
   */
  const target = options.target || {};
  const model = options.model || {};
  const slot = options.slot || {};
  const parameters = clone(options.parameters || {});
  const bindingObject = options.bindingObject || slot.bindingObject || slot.targetVariable || slot.varName || slot.variableKey || slot.key || '';

  const vectorLength = getFaultSlotVectorLength(slot);
  const vectorInjectionScope = normalizeVectorInjectionScope(options.vectorInjectionScope ?? options.vectorScope);
  const vectorInjection = vectorLength > 1 ? {
    vectorInjectionScope,
    ...(vectorInjectionScope === 'item'
      ? { vectorIndex: normalizeVectorIndex(options.vectorIndex, vectorLength) }
      : vectorInjectionScope === 'items'
        ? { vectorIndices: normalizeVectorIndices(options.vectorIndices ?? options.vectorIndex, vectorLength) }
      : {})
  } : {};

  return {
    instanceId: options.instanceId || `fault-inst-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    faultTypeId: model.id || model.faultTypeId || model.modelId || '',
    targetKind: options.targetKind || (target.sourceNodeId && target.targetNodeId ? 'edge' : 'node'),
    targetId: target.id || '',
    slotId: getSlotId(slot, options.slotId || ''),
    slotName: getSlotName(slot),
    layer: model.layer || slot.layer || 'electrical',
    injectionForm: options.injectionForm || '',
    bindingObject,
    targetVariable: options.targetVariable || bindingObject,
    targetField: options.targetField || slot.targetField || '',
    ...vectorInjection,
    displayName: model.displayName || model.name || model.id || model.faultTypeId || '',
    parameters,
    active: options.active ?? true,
    visual: clone(options.visual || { expanded: false })
  };
}

/**
 * 获取兼容性故障选项面向目标（getCompatibleFaultOptionsForTarget）。
 * @param target 目标；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：slots.flatMap((slot, index) => { const slotId = getSlotId(slot, `slot-${index + 1}`); return models .filter((model) => (。
 * 分支条件：!target?.id；满足时进入对应处理路径。
 * 分支条件：!capability；满足时进入对应处理路径。
 */
export function getCompatibleFaultOptionsForTarget(target = {}, options = {}) {
  /**
   * Resolve compatible fault options for target.
   * Return case: an empty array.
   * Return case: slots.flatMap((slot, index) => { const slotId = getSlotId(slot, `slot-${index + 1}`); return models .
   * Early exit when !target?.id: an empty array.
   * Early exit when !capability: an empty array.
   * Delegates to inferTargetKind, list, getCapabilitySlots.
   * Delegates to slots.flatMap.
   */
  if (!target?.id) {
    return [];
  }
  const targetKind = inferTargetKind(target);
  const capability = list(options.capabilityMap).find((entry) => (
    entry?.targetId === target.id && (entry.targetKind || targetKind) === targetKind
  )) || null;
  if (!capability) {
    return [];
  }

  const slots = getCapabilitySlots(capability);
  const models = list(options.faultModels)
    .map(normalizeCapabilityFaultModel)
    .filter(Boolean);
  const seen = new Set();

  return slots.flatMap((slot, index) => {
    /**
     * Callback for slots.flatMap within getCompatibleFaultOptionsForTarget.
     * @param slot Slot supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns models .filter((model) => ( (targetKind !== 'edge' || normalizeFaultLayer(model.layer || model.layer.
     * Delegates to getSlotId, models.filter.
     */
    const slotId = getSlotId(slot, `slot-${index + 1}`);
    return models
      .filter((model) => (
        (targetKind !== 'edge' || normalizeFaultLayer(model.layer || model.layerKey) === 'protocol')
        && capabilitySlotAllowsModel(slot, model)
      ))
      .map((model) => {
        /**
         * Callback within getCompatibleFaultOptionsForTarget for the enclosing operation.
         * @param model Model supplied by the caller.
         * @returns null.
         * @returns an object with model, slot, slotId.
         * Early exit when seen.has(key): null.
         * Updates member state: seen.
         * Delegates to seen.has, seen.add.
         */
        const key = `${model.id}::${slotId}`;
        if (seen.has(key)) {
          return null;
        }
        seen.add(key);
        return { model, slot, slotId };
      })
      .filter(Boolean);
  }).filter((option) => faultOptionMatchesFilters(option, target, options.filters));
}

/**
 * 获取兼容性故障模型集合面向目标（getCompatibleFaultModelsForTarget）。
 * @param target 目标；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回路径：getCompatibleFaultOptionsForTarget(target, options) .map((option) => option.model) .filter((model) => { if (!model?.id |。
 */
export function getCompatibleFaultModelsForTarget(target = {}, options = {}) {
  /**
   * Resolve compatible fault models for target.
   * Return case: getCompatibleFaultOptionsForTarget(target, options) .map((option) => option.model) .filter((model) =.
   * Delegates to getCompatibleFaultOptionsForTarget.
   */
  const seen = new Set();
  return getCompatibleFaultOptionsForTarget(target, options)
    .map((option) => option.model)
    .filter((model) => {
      /**
       * Callback within getCompatibleFaultModelsForTarget for the enclosing operation.
       * @param model Model supplied by the caller.
       * @returns false.
       * @returns true.
       * Early exit when !model?.id || seen.has(model.id): false.
       * Updates member state: seen.
       * Delegates to seen.has, seen.add.
       */
      if (!model?.id || seen.has(model.id)) {
        return false;
      }
      seen.add(model.id);
      return true;
    });
}

/**
 * 获取兼容性槽位面向故障（getCompatibleSlotForFault）。
 * @param target 目标；省略时使用 {}。
 * @param faultTypeId 故障类型标识；省略时使用 ''。
 * @param slotId 槽位标识；省略时使用 ''。
 * @param options 选项；省略时使用 {}。
 * 返回路径：matches.find((option) => option.slotId === slotId)?.slot || null。
 * 返回路径：matches[0]?.slot || null。
 * 分支条件：slotId；满足时进入对应处理路径。
 */
export function getCompatibleSlotForFault(target = {}, faultTypeId = '', slotId = '', options = {}) {
  /**
   * Resolve compatible slot for fault.
   * Return case: matches.find((option) => option.slotId === slotId)?.slot || null.
   * Return case: matches[0]?.slot || null.
   * Early exit when slotId: matches.find((option) => option.slotId === slotId)?.slot || null.
   * Delegates to getCompatibleFaultOptionsForTarget, matches.find.
   */
  const matches = getCompatibleFaultOptionsForTarget(target, options)
    .filter((option) => option.model?.id === faultTypeId);
  if (slotId) {
    return matches.find((option) => option.slotId === slotId)?.slot || null;
  }
  return matches[0]?.slot || null;
}

/**
 * 创建故障实例Plan（createFaultInstancePlan）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：ok（ok）、error（错误）、instance（instance）、model（模型）、slot（slot）、targetKind（目标类别）、slotId（slot标识）、parameters（参数）、bindingObject（绑定对象）、injectionForm（注入Form）。
 * 分支条件：!target?.id || !model || !slot；满足时进入对应处理路径。
 * 分支条件：targetKind === 'edge' && ( normalizeFaultLayer(model.layer || model.layerKey) !== 'protocol' )；满足时进入对应处理路径。
 * 后续分支条件：duplicate；按函数中的先后顺序参与处理。
 */
export function createFaultInstancePlan(options = {}) {
  /**
   * Create fault instance plan.
   * Return case: an object with ok, error.
   * Return case: an object with ok, error, instance, model, slot.
   * Return case: an object with ok, instance, model, slot, targetKind, slotId, parameters, bindingObject, injectionForm.
   * Early exit when !target?.id || !model || !slot: an object with ok, error.
   * Early exit when targetKind === 'edge' && ( normalizeFaultLayer(model.layer || model.layerKey) !== 'protocol' ): an object with ok, error.
   * Early exit when duplicate: an object with ok, error, instance, model, slot.
   * Delegates to inferTargetKind, normalizeFaultLayer, getSlotId.
   * Delegates to list, getBindingObject, getFaultInjectionForm.
   * Delegates to createFaultInstanceRecord.
   */
  const target = options.target || {};
  const model = options.model || null;
  const slot = options.slot || null;
  if (!target?.id || !model || !slot) {
    return { ok: false, error: 'incompatible-target' };
  }

  const targetKind = options.targetKind || inferTargetKind(target);
  if (targetKind === 'edge' && (
    normalizeFaultLayer(model.layer || model.layerKey) !== 'protocol'
  )) {
    return { ok: false, error: 'incompatible-target' };
  }
  const slotId = getSlotId(slot, options.slotId || '');
  const faultTypeId = model.id || model.faultTypeId || model.modelId || '';
  const duplicate = list(options.existingInstances).find((instance) => (
    instance?.active !== false
    && instance.targetKind === targetKind
    && instance.targetId === target.id
    && instance.faultTypeId === faultTypeId
    && (!slotId || instance.slotId === slotId)
  )) || null;

  if (duplicate) {
    return {
      ok: false,
      error: 'duplicate-fault-instance',
      instance: duplicate,
      model,
      slot
    };
  }

  const parameters = {
    ...(model.defaultParameters || {}),
    ...(options.parameterOverrides || {})
  };
  const bindingObject = options.bindingObject || getBindingObject(slot);
  const injectionForm = options.injectionForm || getFaultInjectionForm(target, model.layer || slot.layer || options.layer);
  const instance = createFaultInstanceRecord({
    target,
    model,
    slot,
    targetKind,
    slotId,
    parameters,
    bindingObject,
    injectionForm,
    vectorInjectionScope: options.vectorInjectionScope ?? options.vectorScope,
    vectorIndex: options.vectorIndex,
    vectorIndices: options.vectorIndices,
    instanceId: options.instanceId
  });

  return {
    ok: true,
    instance,
    model,
    slot,
    targetKind,
    slotId,
    parameters,
    bindingObject,
    injectionForm
  };
}

/**
 * 创建运行态载荷从实例（createRuntimePayloadFromInstance）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：modelId（模型标识）、faultTypeId（故障类型标识）、instanceId（instance标识）、name（名称）、layer（layer）、runtimeBehavior（运行态行为）、faultKind（故障类别）、modelClass（模型Class）、parameters（参数）、slotId（slot标识）、slotName（slot名称）、bindingObject（绑定对象）、targetVariable（目标Variable）、targetField（目标字段）。
 */
export function createRuntimePayloadFromInstance(options = {}) {
  /**
   * Create runtime payload from instance.
   * Return case: an object with modelId, faultTypeId, instanceId, name, layer, runtimeBehavior, faultKind, modelClass, parameters, slotId, slotName, bindingObject and additional fields; spread fields preserve the supplied base record.
   * Delegates to clone.
   */
  const model = options.model || {};
  const instance = options.instance || {};
  const basePayload = clone(options.basePayload || {});
  const parameters = clone(options.parameters || instance.parameters || basePayload.parameters || {});
  const modelId = instance.faultTypeId || model.id || model.faultTypeId || basePayload.modelId || '';

  return {
    ...basePayload,
    modelId,
    faultTypeId: modelId,
    instanceId: instance.instanceId || basePayload.instanceId || '',
    name: instance.displayName || model.displayName || model.name || basePayload.name || modelId,
    layer: basePayload.layer || instance.layer || model.layer || 'electrical',
    runtimeBehavior: basePayload.runtimeBehavior || model.runtimeBehavior || '',
    faultKind: basePayload.faultKind || model.faultClass || model.modelClass || '',
    modelClass: basePayload.modelClass || model.modelClass || model.faultClass || '',
    parameters,
    slotId: instance.slotId || basePayload.slotId || '',
    slotName: instance.slotName || basePayload.slotName || '',
    bindingObject: instance.bindingObject || basePayload.bindingObject || '',
    targetVariable: instance.targetVariable || basePayload.targetVariable || instance.bindingObject || basePayload.bindingObject || '',
    targetField: instance.targetField || basePayload.targetField || '',
    injectionForm: instance.injectionForm || basePayload.injectionForm || '',
    ...(instance.vectorInjectionScope || basePayload.vectorInjectionScope
      ? { vectorInjectionScope: instance.vectorInjectionScope || basePayload.vectorInjectionScope || 'all' }
      : {}),
    ...(instance.vectorInjectionScope === 'item' || basePayload.vectorInjectionScope === 'item'
      ? { vectorIndex: instance.vectorIndex ?? basePayload.vectorIndex ?? 0 }
      : {}),
    ...(instance.vectorInjectionScope === 'items' || basePayload.vectorInjectionScope === 'items'
      ? { vectorIndices: clone(instance.vectorIndices ?? basePayload.vectorIndices ?? []) }
      : {})
  };
}

/**
 * 创建运行态载荷With适配器（createRuntimePayloadWithAdapter）。
 * @param options 选项；省略时使用 {}。
 * 返回路径：createRuntimePayloadFromInstance({ model, instance: { faultTypeId: model?.id || model?.faultTypeId || '', displayName: m。
 * 分支条件：adapter?.createInjectedFaultPayload；满足时进入对应处理路径。
 */
export function createRuntimePayloadWithAdapter(options = {}) {
  /**
   * Create runtime payload with adapter.
   * Return case: the result of createRuntimePayloadFromInstance.
   * Delegates to clone, adapter.createInjectedFaultPayload, createRuntimePayloadFromInstance.
   */
  const adapter = options.adapter || null;
  const model = options.model || {};
  const parameters = clone(options.parameters || {});
  const instance = options.instance || {};

  if (adapter?.createInjectedFaultPayload) {
    const payload = adapter.createInjectedFaultPayload(model, parameters);
    return createRuntimePayloadFromInstance({
      model,
      instance: {
        faultTypeId: model?.id || model?.faultTypeId || '',
        displayName: model?.displayName || model?.name || model?.id || '',
        ...instance
      },
      parameters,
      basePayload: {
        ...payload,
        parameters
      }
    });
  }

  return createRuntimePayloadFromInstance({
    model,
    instance: {
      faultTypeId: model?.id || model?.faultTypeId || '',
      displayName: model?.displayName || model?.name || model?.id || '',
      ...instance
    },
    parameters,
    basePayload: {
      modelId: model?.id || model?.faultTypeId || '',
      faultTypeId: model?.id || model?.faultTypeId || '',
      name: model?.displayName || model?.name || model?.id || '鏁呴殰妯″瀷',
      layer: model?.layer || 'electrical',
      runtimeBehavior: model?.runtimeBehavior || '',
      faultKind: model?.faultClass || model?.modelClass || '',
      modelClass: model?.modelClass || model?.faultClass || '',
      parameters
    }
  });
}

/**
 * 创建故障标签记录（createFaultTagRecord）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：id（标识）、type（类型）、faultModelId（故障模型标识）、faultModelName（故障模型名称）、name（名称）、layer（layer）、modelClass（模型Class）、runtimeBehavior（运行态行为）、targetKind（目标类别）、targetId（目标标识）、hostNodeId（host节点标识）、targetName（目标名称）、slotId（slot标识）、slotName（slot名称）。
 */
export function createFaultTagRecord(options = {}) {
  /**
   * Create fault tag record.
   * Return case: an object with id, type, faultModelId, faultModelName, name, layer, modelClass, runtimeBehavior, targetKind, targetId, hostNodeId, targetName and additional fields; spread fields preserve the supplied base record.
   * Delegates to clone, safeFaultId.
   */
  const instance = options.instance || {};
  const model = options.model || {};
  const target = options.target || {};
  const payload = clone(options.payload || {});
  const faultModelId = instance.faultTypeId || payload.modelId || model.id || model.faultTypeId || '';
  const targetKind = instance.targetKind || (target.sourceNodeId && target.targetNodeId ? 'edge' : 'node');
  const box = options.box || {};
  const fallbackName = instance.displayName || model.displayName || model.name || faultModelId;

  return {
    id: options.tagId || `fault-tag-${safeFaultId(faultModelId)}`,
    type: 'fault_tag',
    faultModelId,
    faultModelName: fallbackName,
    name: fallbackName,
    layer: options.layerLabel || model.layer || instance.layer || payload.layer || '',
    modelClass: model.modelClass || model.faultClass || options.fallbackModelClass || '故障',
    runtimeBehavior: model.runtimeBehavior || payload.runtimeBehavior || '',
    targetKind,
    targetId: instance.targetId || target.id || '',
    hostNodeId: options.hostNodeId || (targetKind === 'node' ? (target.id || '') : (target.sourceNodeId || '')),
    targetName: options.targetName || target.props?.name || target.name || target.label || target.id || '',
    slotId: instance.slotId || payload.slotId || '',
    slotName: instance.slotName || payload.slotName || '',
    bindingObject: instance.bindingObject || payload.bindingObject || '',
    targetVariable: instance.targetVariable || payload.targetVariable || instance.bindingObject || payload.bindingObject || '',
    targetField: instance.targetField || payload.targetField || '',
    injectionForm: instance.injectionForm || payload.injectionForm || '',
    ...(instance.vectorInjectionScope || payload.vectorInjectionScope
      ? { vectorInjectionScope: instance.vectorInjectionScope || payload.vectorInjectionScope || 'all' }
      : {}),
    ...(instance.vectorInjectionScope === 'item' || payload.vectorInjectionScope === 'item'
      ? { vectorIndex: instance.vectorIndex ?? payload.vectorIndex ?? 0 }
      : {}),
    ...(instance.vectorInjectionScope === 'items' || payload.vectorInjectionScope === 'items'
      ? { vectorIndices: clone(instance.vectorIndices ?? payload.vectorIndices ?? []) }
      : {}),
    active: options.active ?? true,
    positionMode: options.positionMode || 'manual',
    expanded: options.expanded ?? false,
    collapsed: options.collapsed ?? true,
    parameters: clone(instance.parameters || payload.parameters || {}),
    injectedFault: payload,
    x: box.x || 0,
    y: box.y || 0,
    w: box.w || 204,
    h: box.h || 76
  };
}

/**
 * 创建故障标签Link记录（createFaultTagLinkRecord）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：id（标识）、faultModelId（故障模型标识）、sourceTagId（源Tag标识）、targetNodeId（目标节点标识）、targetEdgeId（目标连线标识）、role（role）、label（标签）。
 */
export function createFaultTagLinkRecord(options = {}) {
  /**
   * Create fault tag link record.
   * Return case: an object with id, faultModelId, sourceTagId, targetNodeId, targetEdgeId, role, label.
   * Delegates to safeFaultId.
   */
  const instance = options.instance || {};
  const tag = options.tag || {};
  const faultModelId = tag.faultModelId || instance.faultTypeId || '';
  const targetKind = instance.targetKind || tag.targetKind || 'node';

  return {
    id: options.id || `fault-link-${safeFaultId(faultModelId)}-target`,
    faultModelId,
    sourceTagId: tag.id || '',
    targetNodeId: targetKind === 'edge' ? null : (instance.targetId || tag.targetId || null),
    targetEdgeId: targetKind === 'edge' ? (instance.targetId || tag.targetId || null) : null,
    role: 'fault-tag-attachment',
    label: options.label || '故障注入'
  };
}

/**
 * 创建故障绑定记录（createFaultBindingRecord）。
 * @param options 选项；省略时使用 {}。
 * 返回字段：bindingId（绑定标识）、faultModelId（故障模型标识）、faultTypeId（故障类型标识）、name（名称）、layer（layer）、runtimeBehavior（运行态行为）、parameters（参数）、targetKind（目标类别）、targetId（目标标识）、slotId（slot标识）、slotName（slot名称）、bindingObject（绑定对象）、targetVariable（目标Variable）、targetField（目标字段）。
 */
export function createFaultBindingRecord(options = {}) {
  /**
   * Create fault binding record.
   * Return case: an object with bindingId, faultModelId, faultTypeId, name, layer, runtimeBehavior, parameters, targetKind, targetId, slotId, slotName, bindingObject and additional fields; spread fields preserve the supplied base record.
   * Delegates to clone.
   */
  const target = options.target || {};
  const model = options.model || {};
  const instance = options.instance || {};
  const payload = clone(options.payload || {});
  const targetKind = instance.targetKind || options.targetKind || (target.sourceNodeId && target.targetNodeId ? 'edge' : 'node');
  const propagationMode = options.propagationMode || (payload.layer === 'protocol' ? 'protocolEdge' : 'signalTransform');

  return {
    bindingId: options.bindingId || `${payload.instanceId || payload.modelId || payload.name || 'fault'}::${target.id || ''}`,
    faultModelId: payload.modelId || instance.faultTypeId || model.id || '',
    faultTypeId: payload.faultTypeId || payload.modelId || instance.faultTypeId || model.id || '',
    name: payload.name || instance.displayName || model.displayName || model.name || model.id || '鏁呴殰妯″瀷',
    layer: payload.layer || instance.layer || model.layer || 'electrical',
    runtimeBehavior: payload.runtimeBehavior || model.runtimeBehavior || '',
    parameters: clone(payload.parameters || instance.parameters || {}),
    targetKind,
    targetId: target.id || instance.targetId || '',
    slotId: payload.slotId || instance.slotId || '',
    slotName: payload.slotName || instance.slotName || '',
    bindingObject: payload.bindingObject || instance.bindingObject || '',
    targetVariable: payload.targetVariable || instance.targetVariable || payload.bindingObject || instance.bindingObject || '',
    targetField: payload.targetField || instance.targetField || '',
    injectionForm: payload.injectionForm || instance.injectionForm || '',
    ...(payload.vectorInjectionScope || instance.vectorInjectionScope
      ? { vectorInjectionScope: payload.vectorInjectionScope || instance.vectorInjectionScope || 'all' }
      : {}),
    ...(payload.vectorInjectionScope === 'item' || instance.vectorInjectionScope === 'item'
      ? { vectorIndex: payload.vectorIndex ?? instance.vectorIndex ?? 0 }
      : {}),
    ...(payload.vectorInjectionScope === 'items' || instance.vectorInjectionScope === 'items'
      ? { vectorIndices: clone(payload.vectorIndices ?? instance.vectorIndices ?? []) }
      : {}),
    visualRole: options.visualRole || 'fault-source',
    propagationMode,
    canPropagate: options.canPropagate ?? propagationMode !== 'localOnly',
    active: options.active ?? true,
    injectedFault: payload
  };
}

/**
 * 故障实例目标标识（faultInstanceTargetId）。
 * @param instance 实例；省略时使用 {}。
 * 返回路径：instance.targetId || instance.target?.targetId || instance.target?.id || instance.targetNodeId || instance.targetEdgeId 。
 */
function faultInstanceTargetId(instance = {}) {
  /**
   * Coordinate fault instance target id.
   * Return case: instance.targetId || instance.target?.targetId || instance.target?.id || instance.targetNodeId || in.
   */
  return instance.targetId
    || instance.target?.targetId
    || instance.target?.id
    || instance.targetNodeId
    || instance.targetEdgeId
    || '';
}

/**
 * 故障实例目标类别（faultInstanceTargetKind）。
 * @param instance 实例；省略时使用 {}。
 * @param target 目标；省略时使用 {}。
 * 返回路径：'edge'。
 * 返回路径：'node'。
 * 分支条件：kind === 'edge' || kind === 'wire' || kind === 'line'；满足时进入对应处理路径。
 * 分支条件：kind === 'node' || kind === 'component' || kind === 'module'；满足时进入对应处理路径。
 */
function faultInstanceTargetKind(instance = {}, target = {}) {
  /**
   * Coordinate fault instance target kind.
   * Return case: "edge".
   * Return case: "node".
   * Return case: the result of inferTargetKind.
   * Early exit when kind === 'edge' || kind === 'wire' || kind === 'line': "edge".
   * Early exit when kind === 'node' || kind === 'component' || kind === 'module': "node".
   * Delegates to inferTargetKind.
   */
  const kind = instance.targetKind || instance.target?.targetKind || instance.target?.kind || '';
  if (kind === 'edge' || kind === 'wire' || kind === 'line') {
    return 'edge';
  }
  if (kind === 'node' || kind === 'component' || kind === 'module') {
    return 'node';
  }
  return inferTargetKind(target);
}

/**
 * 判断激活状态故障实例（isActiveFaultInstance）。
 * @param instance 实例；省略时使用 {}。
 * 返回路径：Boolean(instance) && instance.active !== false && instance.enabled !== false。
 */
function isActiveFaultInstance(instance = {}) {
  /**
   * Determine active fault instance.
   * Return case: Boolean(instance) && instance.active !== false && instance.enabled !== false.
   */
  return Boolean(instance) && instance.active !== false && instance.enabled !== false;
}

/**
 * 绑定Matches故障实例（bindingMatchesFaultInstance）。
 * @param binding 绑定；省略时使用 {}。
 * @param instance 实例；省略时使用 {}。
 * 返回路径：true。
 * 返回路径：Boolean(bindingFaultId && instanceFaultId && bindingFaultId === instanceFaultId) && (!bindingSlotId || !instanceSlotId |。
 * 分支条件：bindingInstanceId && instance.instanceId && bindingInstanceId === instance.instanceId；满足时进入对应处理路径。
 */
function bindingMatchesFaultInstance(binding = {}, instance = {}) {
  /**
   * Coordinate binding matches fault instance.
   * Return case: true.
   * Return case: Boolean(bindingFaultId && instanceFaultId && bindingFaultId === instanceFaultId) && (!bindingSlotId .
   * Early exit when bindingInstanceId && instance.instanceId && bindingInstanceId === instance.instanceId: true.
   * Delegates to faultModelIdOf.
   */
  const bindingInstanceId = binding.instanceId || binding.injectedFault?.instanceId || '';
  if (bindingInstanceId && instance.instanceId && bindingInstanceId === instance.instanceId) {
    return true;
  }

  const bindingFaultId = faultModelIdOf(binding);
  const instanceFaultId = instance.faultTypeId || instance.faultModelId || instance.modelId || instance.faultId || '';
  const bindingSlotId = binding.slotId || binding.targetSlotId || binding.injectedFault?.slotId || '';
  const instanceSlotId = instance.slotId || instance.targetSlotId || '';
  return Boolean(bindingFaultId && instanceFaultId && bindingFaultId === instanceFaultId)
    && (!bindingSlotId || !instanceSlotId || bindingSlotId === instanceSlotId);
}

/**
 * 回退值故障模型从实例（fallbackFaultModelFromInstance）。
 * @param instance 实例；省略时使用 {}。
 * 返回字段：id（标识）、name（名称）、displayName（显示名称）、layer（layer）、runtimeBehavior（运行态行为）、modelClass（模型Class）、defaultParameters（默认参数）。
 */
function fallbackFaultModelFromInstance(instance = {}) {
  /**
   * Coordinate fallback fault model from instance.
   * Return case: an object with id, name, displayName, layer, runtimeBehavior, modelClass, defaultParameters.
   * Delegates to clone.
   */
  const id = instance.faultTypeId || instance.faultModelId || instance.modelId || instance.faultId || '';
  return {
    id,
    name: instance.displayName || instance.name || id,
    displayName: instance.displayName || instance.name || id,
    layer: instance.layer || 'electrical',
    runtimeBehavior: instance.runtimeBehavior || '',
    modelClass: instance.modelClass || instance.faultClass || '',
    defaultParameters: clone(instance.parameters || {})
  };
}

/**
 * Older exports (and authored packages) may retain a top-level fault instance
 * without retaining its target's runtime binding.  The D matrix can use that
 * instance directly, whereas the property panel reads target.faultBindings.
 * Rebuild only the missing bindings so both views are restored consistently.
 */
export function restoreFaultBindingsFromInstances(snapshot = {}, faultModels = []) {
  /**
   * Restore fault bindings from instances.
   * Return case: the next snapshot value.
   * Early exit when !instances.length: the next snapshot value.
   * Updates member state: nextSnapshot.modelNodes, nextSnapshot.modelEdges.
   * Delegates to clone, list, restoreTargets.
   */
  const nextSnapshot = clone(snapshot || {});
  const instances = list(nextSnapshot.faultInstances).filter(isActiveFaultInstance);
  if (!instances.length) {
    return nextSnapshot;
  }

  const modelsById = new Map();
  list(faultModels).forEach((model) => {
    /**
     * Callback within restoreFaultBindingsFromInstances for the enclosing operation.
     * @param model Model supplied by the caller.
     * Updates member state: modelsById.
     * Delegates to modelsById.set.
     */
    const id = model?.id || model?.faultTypeId || model?.modelId || '';
    if (id) {
      modelsById.set(id, model);
    }
  });

  /**
   * restore目标（restoreTarget）。
   * @param target 目标。
   * @param targetKind 目标类别。
   * 返回字段：faultBindings（故障绑定集合）。
   * 返回路径：target。
   * 分支条件：!target?.id；满足时进入对应处理路径。
   * 分支条件：!matchingInstances.length；满足时进入对应处理路径。
   * 后续分支条件：restoredBindings.length === bindings.length；按函数中的先后顺序参与处理。
   */
  const restoreTarget = (target, targetKind) => {
    /**
     * Restore target.
     * @param target Target object selected by the caller.
     * @param targetKind Target kind supplied by the caller.
     * @returns the target value.
     * @returns an object with faultBindings; spread fields preserve the supplied base record.
     * Early exit when !target?.id: the target value.
     * Early exit when !matchingInstances.length: the target value.
     * Early exit when restoredBindings.length === bindings.length: the target value.
     * Delegates to instances.filter, list, matchingInstances.forEach.
     * Delegates to restoredBindings.filter, clone.
     */
    if (!target?.id) {
      return target;
    }

    const matchingInstances = instances.filter((instance) => (
      faultInstanceTargetId(instance) === target.id
      && faultInstanceTargetKind(instance, target) === targetKind
    ));
    if (!matchingInstances.length) {
      return target;
    }

    const bindings = list(target.faultBindings);
    const restoredBindings = [...bindings];
    matchingInstances.forEach((instance) => {
      /**
       * Callback for matchingInstances.forEach within restoreFaultBindingsFromInstances.
       * @param instance Instance supplied by the caller.
       * @returns undefined.
       * Early exit when restoredBindings.some((binding) => bindingMatchesFaultInstance(binding, instance)): undefined.
       * Updates member state: restoredBindings.
       * Delegates to restoredBindings.some, modelsById.get, fallbackFaultModelFromInstance.
       */
      if (restoredBindings.some((binding) => bindingMatchesFaultInstance(binding, instance))) {
        return;
      }

      const faultId = instance.faultTypeId || instance.faultModelId || instance.modelId || instance.faultId || '';
      const model = modelsById.get(faultId) || fallbackFaultModelFromInstance(instance);
      const payload = createRuntimePayloadFromInstance({ model, instance });
      restoredBindings.push(createFaultBindingRecord({
        target,
        targetKind,
        model,
        instance,
        payload,
        bindingId: instance.bindingId || `${instance.instanceId || faultId || 'fault'}::${target.id}::${instance.slotId || ''}`
      }));
    });

    if (restoredBindings.length === bindings.length) {
      return target;
    }

    const activeBindings = restoredBindings.filter((binding) => binding?.active !== false);
    return {
      ...target,
      faultBindings: restoredBindings,
      ...(target.injectedFault || !activeBindings.length
        ? {}
        : { injectedFault: clone(activeBindings[0].injectedFault) })
    };
  };

  /**
   * restore目标集合（restoreTargets）。
   * @param targets 目标集合。
   * @param targetKind 目标类别。
   * 返回路径：list(targets) .map((target) => restoreTarget(target, targetKind))。
   */
  const restoreTargets = (targets, targetKind) => list(targets)
    .map((target) => restoreTarget(target, targetKind));

  nextSnapshot.modelNodes = restoreTargets(nextSnapshot.modelNodes, 'node');
  nextSnapshot.modelEdges = restoreTargets(nextSnapshot.modelEdges, 'edge');
  if (nextSnapshot.canvases && typeof nextSnapshot.canvases === 'object' && !Array.isArray(nextSnapshot.canvases)) {
    Object.entries(nextSnapshot.canvases).forEach(([canvasId, canvas]) => {
      /**
       * Callback within restoreFaultBindingsFromInstances for the enclosing operation.
       * @param [canvasId, canvas] [canvas id, canvas] supplied by the caller.
       * @returns undefined.
       * Early exit when !canvas || typeof canvas !== 'object' || Array.isArray(canvas): undefined.
       * Updates member state: nextSnapshot.canvases[].
       * Delegates to restoreTargets.
       */
      if (!canvas || typeof canvas !== 'object' || Array.isArray(canvas)) {
        return;
      }
      nextSnapshot.canvases[canvasId] = {
        ...canvas,
        nodes: restoreTargets(canvas.nodes, 'node'),
        edges: restoreTargets(canvas.edges, 'edge')
      };
    });
  }

  return nextSnapshot;
}

/**
 * 创建运行态故障绑定With适配器（createRuntimeFaultBindingWithAdapter）。
 * @param options 选项；省略时使用 {}。
 * 返回路径：binding。
 * 分支条件：adapter?.createFaultBinding && adapter?.appendFaultBinding；满足时进入对应处理路径。
 * 分支条件：payload.vectorInjectionScope；满足时进入对应处理路径。
 * 后续分支条件：payload.vectorInjectionScope === 'item'；按函数中的先后顺序参与处理。
 * 后续分支条件：payload.vectorInjectionScope === 'items'；按函数中的先后顺序参与处理。
 * 成员写入：binding.slotId、binding.slotName、binding.bindingObject、binding.targetVariable、binding.targetField、binding.injectionForm、binding.vectorInjectionScope、binding.vectorIndex、binding.vectorIndices、target.faultBindings；调用时需考虑这些状态变更。
 */
export function createRuntimeFaultBindingWithAdapter(options = {}) {
  /**
   * Create runtime fault binding with adapter.
   * Return case: the binding value.
   * Updates member state: binding.slotId, binding.slotName, binding.bindingObject.
   * Updates member state: binding.targetVariable, binding.targetField, binding.injectionForm.
   * Updates member state: binding.vectorInjectionScope, binding.vectorIndex, binding.vectorIndices.
   * Delegates to clone, adapter.createFaultBinding, adapter.appendFaultBinding.
   * Delegates to createFaultBindingRecord, list, currentBindings.findIndex.
   * Delegates to currentBindings.map.
   */
  const adapter = options.adapter || null;
  const target = options.target || {};
  const model = options.model || {};
  const payload = clone(options.payload || {});
  const targetKind = options.targetKind || (target.sourceNodeId && target.targetNodeId ? 'edge' : 'node');

  if (adapter?.createFaultBinding && adapter?.appendFaultBinding) {
    const binding = adapter.createFaultBinding(model || payload, payload, {
      targetId: target.id || '',
      targetKind
    });
    binding.slotId = payload.slotId || binding.slotId || '';
    binding.slotName = payload.slotName || binding.slotName || '';
    binding.bindingObject = payload.bindingObject || binding.bindingObject || '';
    binding.targetVariable = payload.targetVariable || binding.targetVariable || binding.bindingObject || '';
    binding.targetField = payload.targetField || binding.targetField || '';
    binding.injectionForm = payload.injectionForm || binding.injectionForm || '';
    if (payload.vectorInjectionScope) {
      binding.vectorInjectionScope = payload.vectorInjectionScope;
      if (payload.vectorInjectionScope === 'item') binding.vectorIndex = payload.vectorIndex ?? 0;
      if (payload.vectorInjectionScope === 'items') binding.vectorIndices = clone(payload.vectorIndices ?? []);
    }
    adapter.appendFaultBinding(target, binding);
    return binding;
  }

  const binding = createFaultBindingRecord({
    target,
    model,
    payload,
    targetKind,
    propagationMode: options.propagationMode,
    canPropagate: options.canPropagate,
    visualRole: options.visualRole
  });
  const currentBindings = list(target.faultBindings);
  const index = currentBindings.findIndex((item) => item.bindingId === binding.bindingId || item.faultModelId === binding.faultModelId);
  target.faultBindings = index >= 0
    ? currentBindings.map((item, itemIndex) => (itemIndex === index ? binding : item))
    : [...currentBindings, binding];
  return binding;
}

/**
 * upsert故障实例记录（upsertFaultInstanceRecord）。
 * @param records 记录集合；省略时使用 []。
 * @param instance 实例；省略时使用 {}。
 * 返回路径：[ ...list(records).filter((item) => !instanceMatches(item, instance)), clone(instance) ]。
 */
export function upsertFaultInstanceRecord(records = [], instance = {}) {
  /**
   * Coordinate upsert fault instance record.
   * Return case: an array of 2 entries.
   * Delegates to list, clone.
   */
  return [
    ...list(records).filter((item) => !instanceMatches(item, instance)),
    clone(instance)
  ];
}

/**
 * upsert故障运行态记录（upsertFaultRuntimeRecord）。
 * @param records 记录集合；省略时使用 []。
 * @param payload 载荷；省略时使用 {}。
 * 返回路径：[ ...list(records).filter((item) => !runtimeRecordMatches(item, { ...payload, modelId })), record ]。
 */
export function upsertFaultRuntimeRecord(records = [], payload = {}) {
  /**
   * Coordinate upsert fault runtime record.
   * Return case: an array of 2 entries.
   * Delegates to clone, list.
   */
  const modelId = payload.modelId || payload.faultTypeId || payload.faultModelId || '';
  const record = {
    ...clone(payload),
    faultId: modelId,
    faultTypeId: modelId,
    status: 'active'
  };

  return [
    ...list(records).filter((item) => !runtimeRecordMatches(item, { ...payload, modelId })),
    record
  ];
}

/**
 * upsert已注入故障映射（upsertInjectedFaultMap）。
 * @param map 映射；省略时使用 {}。
 * @param payload 载荷；省略时使用 {}。
 * 返回字段：modelId（模型标识）。
 * 分支条件：!modelId；满足时进入对应处理路径。
 */
export function upsertInjectedFaultMap(map = {}, payload = {}) {
  /**
   * Coordinate upsert injected fault map.
   * Return case: an object with ; spread fields preserve the supplied base record.
   * Return case: an object with modelId; spread fields preserve the supplied base record.
   * Early exit when !modelId: an object with ; spread fields preserve the supplied base record.
   * Delegates to clone.
   */
  const modelId = payload.modelId || payload.faultTypeId || payload.faultModelId || '';
  if (!modelId) {
    return { ...(map || {}) };
  }
  return {
    ...(map || {}),
    [modelId]: {
      ...clone(payload),
      status: 'active'
    }
  };
}

/**
 * upsert故障标签记录（upsertFaultTagRecord）。
 * @param records 记录集合；省略时使用 []。
 * @param tag 标签；省略时使用 {}。
 * 返回路径：[ ...list(records).filter((item) => !modelId || faultModelIdOf(item) !== modelId), clone(tag) ]。
 */
export function upsertFaultTagRecord(records = [], tag = {}) {
  /**
   * Coordinate upsert fault tag record.
   * Return case: an array of 2 entries.
   * Delegates to faultModelIdOf, list, clone.
   */
  const modelId = faultModelIdOf(tag);
  return [
    ...list(records).filter((item) => !modelId || faultModelIdOf(item) !== modelId),
    clone(tag)
  ];
}

/**
 * upsert故障标签Link记录（upsertFaultTagLinkRecord）。
 * @param records 记录集合；省略时使用 []。
 * @param link link；省略时使用 {}。
 * 返回路径：[ ...list(records).filter((item) => !modelId || faultModelIdOf(item) !== modelId), clone(link) ]。
 */
export function upsertFaultTagLinkRecord(records = [], link = {}) {
  /**
   * Coordinate upsert fault tag link record.
   * Return case: an array of 2 entries.
   * Delegates to faultModelIdOf, list, clone.
   */
  const modelId = faultModelIdOf(link);
  return [
    ...list(records).filter((item) => !modelId || faultModelIdOf(item) !== modelId),
    clone(link)
  ];
}

/**
 * 应用故障绑定转换为状态（applyFaultBindingToState）。
 * @param state 状态；省略时使用 {}。
 * @param target 目标；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回字段：target（目标）、state（状态）、payload（载荷）、binding（绑定）。
 * 分支条件：nextState.activeModelPackage；满足时进入对应处理路径。
 * 分支条件：targetKind !== 'edge' && hostNodeId；满足时进入对应处理路径。
 * 后续分支条件：options.tag !== false；按函数中的先后顺序参与处理。
 * 成员写入：nextTarget.faultBindings、nextState.faultInstances、nextState.injectedFaults、nextState.activeFaults、nextState.appliedFaults、nextState.injectedFaultMap、nextState.activeModelPackage、nextState.faultedBlks、nextState.faultTags、nextState.faultInjectionLinks；调用时需考虑这些状态变更。
 */
export function applyFaultBindingToState(state = {}, target = {}, options = {}) {
  /**
   * Apply fault binding to state.
   * Return case: an object with target, state, payload, binding.
   * Updates member state: nextTarget.faultBindings, nextState.faultInstances, nextState.injectedFaults.
   * Updates member state: nextState.activeFaults, nextState.appliedFaults, nextState.injectedFaultMap.
   * Updates member state: nextState.activeModelPackage, nextState.faultedBlks, nextState.faultTags.
   * Delegates to createRuntimePayloadFromInstance, clone, createFaultBindingRecord.
   * Delegates to list, currentBindings.findIndex, currentBindings.map.
   * Delegates to upsertFaultInstanceRecord, upsertFaultRuntimeRecord, upsertInjectedFaultMap.
   */
  const model = options.model || {};
  const instance = options.instance || {};
  const payload = options.payload || createRuntimePayloadFromInstance({
    model,
    instance,
    parameters: instance.parameters || model.defaultParameters || {},
    basePayload: options.basePayload || {}
  });
  const nextTarget = {
    ...(target || {}),
    injectedFault: clone(payload)
  };
  const binding = options.binding || createFaultBindingRecord({
    target,
    model,
    instance,
    payload,
    targetKind: options.targetKind,
    bindingId: options.bindingId,
    propagationMode: options.propagationMode,
    canPropagate: options.canPropagate,
    visualRole: options.visualRole
  });
  const currentBindings = list(target.faultBindings);
  const bindingIndex = currentBindings.findIndex((item) => item.bindingId === binding.bindingId || item.faultModelId === binding.faultModelId);
  nextTarget.faultBindings = bindingIndex >= 0
    ? currentBindings.map((item, index) => (index === bindingIndex ? clone(binding) : item))
    : [...currentBindings, clone(binding)];

  const nextState = { ...(state || {}) };
  nextState.faultInstances = upsertFaultInstanceRecord(nextState.faultInstances, instance);
  nextState.injectedFaults = upsertFaultRuntimeRecord(nextState.injectedFaults, payload);
  nextState.activeFaults = upsertFaultRuntimeRecord(nextState.activeFaults, payload);
  nextState.appliedFaults = upsertFaultRuntimeRecord(nextState.appliedFaults, payload);
  nextState.injectedFaultMap = upsertInjectedFaultMap(nextState.injectedFaultMap, payload);

  if (nextState.activeModelPackage) {
    nextState.activeModelPackage = {
      ...nextState.activeModelPackage,
      faultInstances: clone(nextState.faultInstances)
    };
  }

  const targetKind = binding.targetKind || instance.targetKind || options.targetKind || 'node';
  const hostNodeId = options.tag?.hostNodeId || (targetKind === 'node' ? (target.id || instance.targetId || '') : (target.sourceNodeId || ''));
  if (targetKind !== 'edge' && hostNodeId) {
    const faultedBlks = list(nextState.faultedBlks);
    nextState.faultedBlks = faultedBlks.includes(hostNodeId) ? faultedBlks : [...faultedBlks, hostNodeId];
  }

  if (options.tag !== false) {
    const tag = options.tagRecord || createFaultTagRecord({
      instance,
      model,
      target,
      payload,
      box: options.tag?.box,
      hostNodeId,
      targetName: options.tag?.targetName,
      layerLabel: options.tag?.layerLabel,
      fallbackModelClass: options.tag?.fallbackModelClass,
      tagId: options.tag?.tagId
    });
    const link = options.linkRecord || createFaultTagLinkRecord({
      instance,
      tag,
      id: options.link?.id,
      label: options.link?.label
    });
    nextState.faultTags = upsertFaultTagRecord(nextState.faultTags, tag);
    nextState.faultInjectionLinks = upsertFaultTagLinkRecord(nextState.faultInjectionLinks, link);
  }

  return {
    target: nextTarget,
    state: nextState,
    payload,
    binding
  };
}

/**
 * 移除故障运行态Artifacts从状态（removeFaultRuntimeArtifactsFromState）。
 * @param state 状态；省略时使用 {}。
 * @param refs refs；省略时使用 []。
 * @param options 选项；省略时使用 {}。
 * 返回字段：state（状态）、changed（changed）、removedTagIds（removedTag标识集合）。
 * 分支条件：!normalizedRefs.length；满足时进入对应处理路径。
 * 分支条件：Array.isArray(nextState.faultInstances)；满足时进入对应处理路径。
 * 后续分支条件：Array.isArray(nextState.faultTags)；按函数中的先后顺序参与处理。
 * 后续分支条件：filteredTags.length !== nextState.faultTags.length；按函数中的先后顺序参与处理。
 * 后续分支条件：Array.isArray(nextState.faultInjectionLinks) && removedTagIds.size；按函数中的先后顺序参与处理。
 * 成员写入：nextState.faultInstances、nextState.faultTags、nextState.faultInjectionLinks、nextState.injectedFaultMap；调用时需考虑这些状态变更。
 */
export function removeFaultRuntimeArtifactsFromState(state = {}, refs = [], options = {}) {
  /**
   * Remove fault runtime artifacts from state.
   * Return case: an object with state, changed, removedTagIds.
   * Early exit when !normalizedRefs.length: an object with state, changed, removedTagIds.
   * Updates member state: nextState.faultInstances, nextState.faultTags, nextState.faultInjectionLinks.
   * Updates member state: nextState.injectedFaultMap.
   * Delegates to list, nextState.faultInstances.map, nextState.faultTags.filter.
   * Delegates to nextState.faultInjectionLinks.filter, normalizedRefs.forEach.
   */
  const normalizedRefs = list(refs).filter((ref) => ref && (ref.instanceId || ref.faultId || ref.bindingId));
  const nextState = { ...(state || {}) };
  const removedTagIds = new Set();
  let changed = false;

  if (!normalizedRefs.length) {
    return { state: nextState, changed, removedTagIds: [] };
  }

  ['activeFaults', 'injectedFaults', 'appliedFaults', 'selectedFaults', 'faultInjectionResults'].forEach((key) => {
    /**
     * Callback within removeFaultRuntimeArtifactsFromState for the enclosing operation.
     * @param key Lookup key within the relevant configuration or cache.
     * @returns undefined.
     * Early exit when !Array.isArray(nextState[key]): undefined.
     * Updates member state: nextState[].
     * Delegates to nextState[].filter.
     */
    if (!Array.isArray(nextState[key])) {
      return;
    }
    const filtered = nextState[key].filter((item) => !recordMatchesAnyRemovalRef(item, normalizedRefs));
    if (filtered.length !== nextState[key].length) {
      nextState[key] = filtered;
      changed = true;
    }
  });

  if (Array.isArray(nextState.faultInstances)) {
    const disabledAt = options.now || new Date().toISOString();
    const disabledReason = options.disabledReason || 'fault-cleared-from-property-panel';
    nextState.faultInstances = nextState.faultInstances.map((instance) => {
      /**
       * Callback for nextState.faultInstances.map within removeFaultRuntimeArtifactsFromState.
       * @param instance Instance supplied by the caller.
       * @returns the instance value.
       * @returns an object with active, enabled, disabledAt, disabledReason; spread fields preserve the supplied base record.
       * Early exit when !recordMatchesAnyRemovalRef(instance, normalizedRefs) || instance.active === false: the instance value.
       * Delegates to recordMatchesAnyRemovalRef.
       */
      if (!recordMatchesAnyRemovalRef(instance, normalizedRefs) || instance.active === false) {
        return instance;
      }
      changed = true;
      return {
        ...instance,
        active: false,
        enabled: false,
        disabledAt,
        disabledReason
      };
    });
  }

  if (Array.isArray(nextState.faultTags)) {
    nextState.faultTags
      .filter((tag) => recordMatchesAnyRemovalRef(tag, normalizedRefs))
      .map((tag) => tag.id)
      .filter(Boolean)
      .forEach((tagId) => removedTagIds.add(tagId));

    const filteredTags = nextState.faultTags.filter((tag) => !recordMatchesAnyRemovalRef(tag, normalizedRefs));
    if (filteredTags.length !== nextState.faultTags.length) {
      nextState.faultTags = filteredTags;
      changed = true;
    }
  }

  if (Array.isArray(nextState.faultInjectionLinks) && removedTagIds.size) {
    const targetId = options.target?.id || '';
    const filteredLinks = nextState.faultInjectionLinks.filter((link) => {
      /**
       * Callback for nextState.faultInjectionLinks.filter within removeFaultRuntimeArtifactsFromState.
       * @param link Link supplied by the caller.
       * @returns false.
       * @returns a boolean indicating whether the condition is absent.
       * Early exit when removedTagIds.has(link.sourceTagId): false.
       * Delegates to removedTagIds.has, normalizedRefs.some.
       */
      if (removedTagIds.has(link.sourceTagId)) {
        return false;
      }
      if (targetId && (link.targetNodeId === targetId || link.targetEdgeId === targetId)) {
        return !normalizedRefs.some((ref) => ref.faultId && removalIdOf(link) === ref.faultId);
      }
      return true;
    });
    if (filteredLinks.length !== nextState.faultInjectionLinks.length) {
      nextState.faultInjectionLinks = filteredLinks;
      changed = true;
    }
  }

  if (nextState.injectedFaultMap && typeof nextState.injectedFaultMap === 'object') {
    const nextMap = { ...nextState.injectedFaultMap };
    normalizedRefs.forEach((ref) => {
      /**
       * Callback for normalizedRefs.forEach within removeFaultRuntimeArtifactsFromState.
       * @param ref Ref supplied by the caller.
       * Delegates to hasRemainingActiveFaultId.
       */
      if (
        ref.faultId
        && !hasRemainingActiveFaultId(nextState, ref.faultId)
        && Object.prototype.hasOwnProperty.call(nextMap, ref.faultId)
      ) {
        delete nextMap[ref.faultId];
        changed = true;
      }
    });
    nextState.injectedFaultMap = nextMap;
  }

  return { state: nextState, changed, removedTagIds: [...removedTagIds] };
}
