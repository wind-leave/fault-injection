// 模块定位：src/services/faultAuthoringService.js。
// 公开接口：createFaultType、attachFaultTypeToTargetSlot、createFaultInstance、removeFaultInstance。
// 依赖入口：./authoringModelService.js。
import { normalizeAuthoringPackage } from './authoringModelService.js';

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
 * 返回路径：Array.isArray(value) ? clone(value) : []。
 */
function arrayOrEmpty(value) {
  /**
   * Coordinate array or empty.
   * Return case: the result of clone or an empty array.
   * Delegates to clone.
   */
  return Array.isArray(value) ? clone(value) : [];
}

/**
 * 对象或空（objectOrEmpty）。
 * @param value 值。
 * 返回路径：value && typeof value === 'object' && !Array.isArray(value) ? clone(value) : {}。
 */
function objectOrEmpty(value) {
  /**
   * Coordinate object or empty.
   * Return case: the result of clone or an object with .
   * Delegates to clone.
   */
  return value && typeof value === 'object' && !Array.isArray(value) ? clone(value) : {};
}

/**
 * 检查Own（hasOwn）。
 * @param value 值。
 * @param key 键。
 * 返回路径：Object.prototype.hasOwnProperty.call(value, key)。
 */
function hasOwn(value, key) {
  /**
   * Check for own.
   * Return case: the result of Object.prototype.hasOwnProperty.call.
   */
  return Object.prototype.hasOwnProperty.call(value, key);
}

/**
 * 默认值集合从参数结构定义（defaultsFromParameterSchema）。
 * @param parameters 参数。
 * 返回路径：Object.fromEntries( Object.entries(objectOrEmpty(parameters)).map(([key, schema]) => [ key, schema && typeof schema === 。
 */
function defaultsFromParameterSchema(parameters) {
  /**
   * Coordinate defaults from parameter schema.
   * Return case: the result of Object.fromEntries.
   * Delegates to objectOrEmpty.
   */
  return Object.fromEntries(
    Object.entries(objectOrEmpty(parameters)).map(([key, schema]) => [
      key,
      schema && typeof schema === 'object' && hasOwn(schema, 'default') ? clone(schema.default) : ''
    ])
  );
}

/**
 * 获取目标列表（getTargetList）。
 * @param pkg 包。
 * @param targetKind 目标类别。
 * 返回字段：section（section）、targets（targets）。
 * 分支条件：targetKind === 'edge'；满足时进入对应处理路径。
 */
function getTargetList(pkg, targetKind) {
  /**
   * Resolve target list.
   * Return case: an object with section, targets.
   * Early exit when targetKind === 'edge': an object with section, targets.
   * Delegates to arrayOrEmpty.
   */
  if (targetKind === 'edge') {
    return {
      section: 'edges',
      targets: arrayOrEmpty(pkg.systemModel?.edges)
    };
  }

  return {
    section: 'nodes',
    targets: arrayOrEmpty(pkg.systemModel?.nodes)
  };
}

/**
 * 槽位允许的故障标识集合（slotAllowedFaultIds）。
 * @param slot 槽位。
 * 返回路径：arrayOrEmpty(slot?.allowedFaultTypeIds ?? slot?.allowedFaultIds)。
 */
function slotAllowedFaultIds(slot) {
  /**
   * Coordinate slot allowed fault ids.
   * Return case: the result of arrayOrEmpty.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(slot?.allowedFaultTypeIds ?? slot?.allowedFaultIds);
}

/**
 * 查找系统目标槽位（findSystemTargetSlot）。
 * @param pkg 包。
 * @param { targetKind, targetId, slotId } 按字段解构的输入。
 * 返回字段：section（section）、targets（targets）、targetIndex（目标索引）、faultSlots（故障Slots）、slotIndex（slot索引）、slot（slot）。
 * 返回路径：null。
 * 分支条件：targetIndex === -1；满足时进入对应处理路径。
 * 分支条件：slotIndex === -1；满足时进入对应处理路径。
 */
function findSystemTargetSlot(pkg, { targetKind, targetId, slotId }) {
  /**
   * Find system target slot.
   * Return case: null.
   * Return case: an object with section, targets, targetIndex, faultSlots, slotIndex, slot.
   * Early exit when targetIndex === -1: null.
   * Early exit when slotIndex === -1: null.
   * Delegates to getTargetList, targets.findIndex, arrayOrEmpty.
   * Delegates to faultSlots.findIndex.
   */
  const { section, targets } = getTargetList(pkg, targetKind);
  const targetIndex = targets.findIndex((target) => target?.id === targetId);
  if (targetIndex === -1) {
    return null;
  }

  const target = targets[targetIndex];
  const faultSlots = arrayOrEmpty(target.faultSlots);
  const slotIndex = faultSlots.findIndex((slot) => slot?.slotId === slotId);
  if (slotIndex === -1) {
    return null;
  }

  return { section, targets, targetIndex, faultSlots, slotIndex, slot: faultSlots[slotIndex] };
}

/**
 * 查找能力槽位（findCapabilitySlot）。
 * @param pkg 包。
 * @param { targetKind, targetId, slotId } 按字段解构的输入。
 * 返回字段：capabilityMap（capability映射）、capabilityIndex（capability索引）、faultSlots（故障Slots）、slotIndex（slot索引）、slot（slot）。
 * 返回路径：null。
 * 分支条件：capabilityIndex === -1；满足时进入对应处理路径。
 * 分支条件：slotIndex === -1；满足时进入对应处理路径。
 */
function findCapabilitySlot(pkg, { targetKind, targetId, slotId }) {
  /**
   * Find capability slot.
   * Return case: null.
   * Return case: an object with capabilityMap, capabilityIndex, faultSlots, slotIndex, slot.
   * Early exit when capabilityIndex === -1: null.
   * Early exit when slotIndex === -1: null.
   * Delegates to arrayOrEmpty, capabilityMap.findIndex, faultSlots.findIndex.
   */
  const capabilityMap = arrayOrEmpty(pkg.faultCapabilityMap);
  const capabilityIndex = capabilityMap.findIndex(
    (entry) => entry?.targetId === targetId && (entry.targetKind || targetKind) === targetKind
  );
  if (capabilityIndex === -1) {
    return null;
  }

  const faultSlots = arrayOrEmpty(capabilityMap[capabilityIndex].faultSlots);
  const slotIndex = faultSlots.findIndex((slot) => slot?.slotId === slotId);
  if (slotIndex === -1) {
    return null;
  }

  return { capabilityMap, capabilityIndex, faultSlots, slotIndex, slot: faultSlots[slotIndex] };
}

/**
 * 查找目标槽位（findTargetSlot）。
 * @param pkg 包。
 * @param target 目标。
 * 返回字段：systemSlot（系统Slot）、capabilitySlot（capabilitySlot）。
 */
function findTargetSlot(pkg, target) {
  /**
   * Find target slot.
   * Return case: an object with systemSlot, capabilitySlot.
   * Delegates to findSystemTargetSlot, findCapabilitySlot.
   */
  return {
    systemSlot: findSystemTargetSlot(pkg, target),
    capabilitySlot: findCapabilitySlot(pkg, target)
  };
}

/**
 * 更新槽位允许的故障类型集合（updateSlotAllowedFaultTypes）。
 * @param slot 槽位。
 * @param faultTypeId 故障类型标识。
 * 返回字段：allowedFaultTypeIds（允许的故障类型标识集合）。
 */
function updateSlotAllowedFaultTypes(slot, faultTypeId) {
  /**
   * Update slot allowed fault types.
   * Return case: an object with allowedFaultTypeIds; spread fields preserve the supplied base record.
   * Delegates to slotAllowedFaultIds.
   */
  return {
    ...slot,
    allowedFaultTypeIds: [...new Set([...slotAllowedFaultIds(slot), faultTypeId])]
  };
}

/**
 * 更新系统槽位（updateSystemSlot）。
 * @param pkg 包。
 * @param slotRef 槽位引用。
 * @param faultTypeId 故障类型标识。
 * 返回字段：systemModel（系统模型）。
 */
function updateSystemSlot(pkg, slotRef, faultTypeId) {
  /**
   * Update system slot.
   * Return case: an object with systemModel; spread fields preserve the supplied base record.
   * Delegates to updateSlotAllowedFaultTypes, slotRef.faultSlots.map, slotRef.targets.map.
   */
  const nextSlot = updateSlotAllowedFaultTypes(slotRef.slot, faultTypeId);
  const nextFaultSlots = slotRef.faultSlots.map((slot, index) =>
    index === slotRef.slotIndex ? nextSlot : slot
  );
  const nextTargets = slotRef.targets.map((target, index) =>
    index === slotRef.targetIndex ? { ...target, faultSlots: nextFaultSlots } : target
  );

  return {
    ...pkg,
    systemModel: {
      ...pkg.systemModel,
      [slotRef.section]: nextTargets
    }
  };
}

/**
 * 更新能力槽位（updateCapabilitySlot）。
 * @param pkg 包。
 * @param slotRef 槽位引用。
 * @param faultTypeId 故障类型标识。
 * 返回字段：faultCapabilityMap（故障Capability映射）。
 */
function updateCapabilitySlot(pkg, slotRef, faultTypeId) {
  /**
   * Update capability slot.
   * Return case: an object with faultCapabilityMap; spread fields preserve the supplied base record.
   * Delegates to updateSlotAllowedFaultTypes, slotRef.faultSlots.map, slotRef.capabilityMap.map.
   */
  const nextSlot = updateSlotAllowedFaultTypes(slotRef.slot, faultTypeId);
  const nextFaultSlots = slotRef.faultSlots.map((slot, index) =>
    index === slotRef.slotIndex ? nextSlot : slot
  );

  return {
    ...pkg,
    faultCapabilityMap: slotRef.capabilityMap.map((entry, index) =>
      index === slotRef.capabilityIndex ? { ...entry, faultSlots: nextFaultSlots } : entry
    )
  };
}

/**
 * 检查允许的故障（hasAllowedFault）。
 * @param slot 槽位。
 * @param faultTypeId 故障类型标识。
 * 返回路径：slotAllowedFaultIds(slot).includes(faultTypeId)。
 */
function hasAllowedFault(slot, faultTypeId) {
  /**
   * Check for allowed fault.
   * Return case: slotAllowedFaultIds(slot).includes(faultTypeId).
   * Delegates to slotAllowedFaultIds.
   */
  return slotAllowedFaultIds(slot).includes(faultTypeId);
}

/**
 * 检查兼容性槽位（hasCompatibleSlot）。
 * @param pkg 包。
 * @param target 目标。
 * 返回路径：Boolean( (systemSlot && hasAllowedFault(systemSlot.slot, target.faultTypeId)) || (capabilitySlot && hasAllowedFault(capa。
 */
function hasCompatibleSlot(pkg, target) {
  /**
   * Check for compatible slot.
   * Return case: the result of Boolean.
   * Delegates to findTargetSlot, hasAllowedFault.
   */
  const { systemSlot, capabilitySlot } = findTargetSlot(pkg, target);
  return Boolean(
    (systemSlot && hasAllowedFault(systemSlot.slot, target.faultTypeId)) ||
      (capabilitySlot && hasAllowedFault(capabilitySlot.slot, target.faultTypeId))
  );
}

/**
 * 检查Duplicate激活状态实例（hasDuplicateActiveInstance）。
 * @param pkg 包。
 * @param target 目标。
 * 返回路径：arrayOrEmpty(pkg.faultInstances).some( (instance) => instance?.active !== false && instance.targetKind === target.target。
 */
function hasDuplicateActiveInstance(pkg, target) {
  /**
   * Check for duplicate active instance.
   * Return case: arrayOrEmpty(pkg.faultInstances).some( (instance) => instance?.active !== false && instance.targetKi.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(pkg.faultInstances).some(
    (instance) =>
      instance?.active !== false &&
      instance.targetKind === target.targetKind &&
      instance.targetId === target.targetId &&
      instance.slotId === target.slotId &&
      instance.faultTypeId === target.faultTypeId
  );
}

/**
 * 创建实例标识（createInstanceId）。
 * 返回路径：`fault-inst-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`。
 */
function createInstanceId() {
  /**
   * Create instance id.
   * Return case: formatted text assembled from the current values.
   * Delegates to Date.now.
   */
  return `fault-inst-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 创建故障类型（createFaultType）。
 * @param { id, displayName, layer = 'electrical', faultClass = '故障', runtimeBehavior, formula = '', 按字段解构的输入；省略时使用 {}。
 * 返回字段：id（标识）、displayName（显示名称）、name（名称）、layer（layer）、faultClass（故障Class）、modelClass（模型Class）、runtimeBehavior（运行态行为）、formula（formula）、parameters（参数）、defaultParameters（默认参数）。
 * 分支条件：!id；满足时进入对应处理路径。
 * 分支条件：!runtimeBehavior；满足时进入对应处理路径。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function createFaultType({
  id,
  displayName,
  layer = 'electrical',
  faultClass = '故障',
  runtimeBehavior,
  formula = '',
  parameters = {}
} = {}) {
  /**
   * Create fault type.
   * Return case: an object with id, displayName, name, layer, faultClass, modelClass, runtimeBehavior, formula, parameters, defaultParameters.
   * Delegates to objectOrEmpty, defaultsFromParameterSchema.
   * Throws new Error('Missing fault type id').
   * Throws new Error('Missing runtime behavior').
   */
  if (!id) {
    throw new Error('Missing fault type id');
  }
  if (!runtimeBehavior) {
    throw new Error('Missing runtime behavior');
  }

  return {
    id,
    displayName: displayName || id,
    name: displayName || id,
    layer,
    faultClass,
    modelClass: faultClass,
    runtimeBehavior,
    formula,
    parameters: objectOrEmpty(parameters),
    defaultParameters: defaultsFromParameterSchema(parameters)
  };
}

/**
 * 关联故障类型转换为目标槽位（attachFaultTypeToTargetSlot）。
 * @param modelPackage 模型包。
 * @param { targetKind, targetId, slotId, faultTypeId } 按字段解构的输入；省略时使用 {}。
 * 返回路径：nextPkg。
 * 分支条件：!systemSlot && !capabilitySlot；满足时进入对应处理路径。
 * 分支条件：systemSlot；满足时进入对应处理路径。
 * 后续分支条件：capabilitySlot；按函数中的先后顺序参与处理。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function attachFaultTypeToTargetSlot(modelPackage, { targetKind, targetId, slotId, faultTypeId } = {}) {
  /**
   * Coordinate attach fault type to target slot.
   * Return case: the next pkg value.
   * Delegates to normalizeAuthoringPackage, findTargetSlot, updateSystemSlot.
   * Delegates to updateCapabilitySlot.
   * Throws new Error('Missing target slot').
   */
  const pkg = normalizeAuthoringPackage(modelPackage);
  const { systemSlot, capabilitySlot } = findTargetSlot(pkg, { targetKind, targetId, slotId });

  if (!systemSlot && !capabilitySlot) {
    throw new Error('Missing target slot');
  }

  let nextPkg = pkg;
  if (systemSlot) {
    nextPkg = updateSystemSlot(nextPkg, systemSlot, faultTypeId);
  }
  if (capabilitySlot) {
    nextPkg = updateCapabilitySlot(nextPkg, capabilitySlot, faultTypeId);
  }

  return nextPkg;
}

/**
 * 创建故障实例（createFaultInstance）。
 * @param modelPackage 模型包。
 * @param { targetKind, targetId, slotId, faultTypeId, parameters = {} } 按字段解构的输入；省略时使用 {}。
 * 返回字段：ok（ok）、error（错误）、package（包）、instance（instance）。
 * 分支条件：!faultType || !hasCompatibleSlot(pkg, target)；满足时进入对应处理路径。
 * 分支条件：hasDuplicateActiveInstance(pkg, target)；满足时进入对应处理路径。
 */
export function createFaultInstance(
  modelPackage,
  { targetKind, targetId, slotId, faultTypeId, parameters = {} } = {}
) {
  /**
   * Create fault instance.
   * Return case: an object with ok, error, package.
   * Return case: an object with ok, package, instance.
   * Early exit when !faultType || !hasCompatibleSlot(pkg, target): an object with ok, error, package.
   * Early exit when hasDuplicateActiveInstance(pkg, target): an object with ok, error, package.
   * Delegates to normalizeAuthoringPackage, pkg.faultTypeCatalog.find, hasCompatibleSlot.
   * Delegates to hasDuplicateActiveInstance, objectOrEmpty, defaultsFromParameterSchema.
   * Delegates to createInstanceId, arrayOrEmpty.
   */
  const pkg = normalizeAuthoringPackage(modelPackage);
  const faultType = pkg.faultTypeCatalog.find((item) => item?.id === faultTypeId);
  const target = { targetKind, targetId, slotId, faultTypeId };

  if (!faultType || !hasCompatibleSlot(pkg, target)) {
    return { ok: false, error: 'incompatible-target', package: pkg };
  }

  if (hasDuplicateActiveInstance(pkg, target)) {
    return { ok: false, error: 'duplicate-fault-instance', package: pkg };
  }

  const defaultParameters = Object.keys(objectOrEmpty(faultType.defaultParameters)).length
    ? objectOrEmpty(faultType.defaultParameters)
    : defaultsFromParameterSchema(faultType.parameters);
  const instance = {
    instanceId: createInstanceId(),
    targetKind,
    targetId,
    slotId,
    faultTypeId,
    parameters: {
      ...defaultParameters,
      ...objectOrEmpty(parameters)
    },
    active: true
  };

  return {
    ok: true,
    package: {
      ...pkg,
      faultInstances: [...arrayOrEmpty(pkg.faultInstances), instance]
    },
    instance
  };
}

/**
 * 移除故障实例（removeFaultInstance）。
 * @param modelPackage 模型包。
 * @param instanceId 实例标识。
 * 返回字段：faultInstances（故障Instances）。
 * 返回路径：pkg。
 * 分支条件：!faultInstances.some((instance) => instance?.instanceId === instanceId)；满足时进入对应处理路径。
 */
export function removeFaultInstance(modelPackage, instanceId) {
  /**
   * Remove fault instance.
   * Return case: the pkg value.
   * Return case: an object with faultInstances; spread fields preserve the supplied base record.
   * Early exit when !faultInstances.some((instance) => instance?.instanceId === instanceId): the pkg value.
   * Delegates to normalizeAuthoringPackage, arrayOrEmpty, faultInstances.some.
   * Delegates to faultInstances.map.
   */
  const pkg = normalizeAuthoringPackage(modelPackage);
  const faultInstances = arrayOrEmpty(pkg.faultInstances);

  if (!faultInstances.some((instance) => instance?.instanceId === instanceId)) {
    return pkg;
  }

  return {
    ...pkg,
    faultInstances: faultInstances.map((instance) =>
      instance?.instanceId === instanceId ? { ...instance, active: false } : instance
    )
  };
}
