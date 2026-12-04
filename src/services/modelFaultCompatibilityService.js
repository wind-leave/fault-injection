// 模块定位：src/services/modelFaultCompatibilityService.js。
// 公开接口：UAV_FLIGHT_CONTROL_SYSTEM_FAMILY、UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID、getModelSystemFamily、getModelFaultLibraryIds、getFaultLibraryId、getFaultSystemFamily、isFaultLibraryCompatibleWithModel、isFaultCompatibleWithModel、filterCompatibleFaultTypes、describeModelFaultCompatibility。
/**
 * 无人机飞行控制系统族（UAV_FLIGHT_CONTROL_SYSTEM_FAMILY）。
 * 初始值：'uav-flight-control'。
 */
export const UAV_FLIGHT_CONTROL_SYSTEM_FAMILY = 'uav-flight-control';
/**
 * 无人机飞行控制故障库标识（UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID）。
 * 初始值：'uav-flight-control-faults'。
 */
export const UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID = 'uav-flight-control-faults';

/**
 * 无人机飞行控制HINTS（UAV_FLIGHT_CONTROL_HINTS）。
 * 按声明顺序保存 3 个初始条目；消费者可据此保持配置顺序。
 */
const UAV_FLIGHT_CONTROL_HINTS = [
  'uav',
  'evtol',
  'eVTOL_Small_nonandlin_algorithm_validation'
];

/**
 * 检查Usable文本（hasUsableText）。
 * @param value 值。
 * 返回路径：typeof value === 'string' && value.trim().length > 0。
 */
function hasUsableText(value) {
  /**
   * Check for usable text.
   * Return case: typeof value === 'string' && value.trim().length > 0.
   * Delegates to value.trim.
   */
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * 规范化文本（normalizeText）。
 * @param value 值。
 * 返回路径：hasUsableText(value) ? value.trim() : ''。
 */
function normalizeText(value) {
  /**
   * Normalize text.
   * Return case: the result of value.trim or "".
   * Delegates to hasUsableText, value.trim.
   */
  return hasUsableText(value) ? value.trim() : '';
}

/**
 * 规范化字符串数组（normalizeStringArray）。
 * @param value 值。
 * 返回路径：[]。
 * 返回路径：Array.from(new Set(value.map(normalizeText).filter(Boolean)))。
 * 分支条件：!Array.isArray(value)；满足时进入对应处理路径。
 */
function normalizeStringArray(value) {
  /**
   * Normalize string array.
   * Return case: an empty array.
   * Return case: the result of Array.from.
   * Early exit when !Array.isArray(value): an empty array.
   * Delegates to value.map.
   */
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(new Set(value.map(normalizeText).filter(Boolean)));
}

/**
 * 获取包Hint文本（getPackageHintText）。
 * @param modelPackage 模型包；省略时使用 {}。
 * 返回路径：[ modelPackage.modelId, modelPackage.modelName, modelPackage.description, modelPackage.source?.slxFile, modelPackage.sou。
 */
function getPackageHintText(modelPackage = {}) {
  /**
   * Resolve package hint text.
   * Return case: [ modelPackage.modelId, modelPackage.modelName, modelPackage.description, modelPackage.source?.slxFi.
   */
  return [
    modelPackage.modelId,
    modelPackage.modelName,
    modelPackage.description,
    modelPackage.source?.slxFile,
    modelPackage.source?.origin,
    modelPackage.source?.notes
  ]
    .filter(hasUsableText)
    .join(' ')
    .toLowerCase();
}

/**
 * 检查无人机飞行控制Hints（hasUavFlightControlHints）。
 * @param modelPackage 模型包；省略时使用 {}。
 * 返回路径：UAV_FLIGHT_CONTROL_HINTS.some((hint) => hintText.includes(hint.toLowerCase()))。
 */
function hasUavFlightControlHints(modelPackage = {}) {
  /**
   * Check for uav flight control hints.
   * Return case: the boolean match result.
   * Delegates to getPackageHintText, UAV_FLIGHT_CONTROL_HINTS.some.
   */
  const hintText = getPackageHintText(modelPackage);
  return UAV_FLIGHT_CONTROL_HINTS.some((hint) => hintText.includes(hint.toLowerCase()));
}

/**
 * infer目录库标识（inferCatalogLibraryId）。
 * @param catalog 目录；省略时使用 {}。
 * 返回路径：explicit。
 * 返回路径：UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID。
 * 分支条件：explicit；满足时进入对应处理路径。
 * 分支条件：hintText.includes('uav') || hintText.includes('flight-control') || hintText.includes('flight control')；满足时进入对应处理路径。
 */
function inferCatalogLibraryId(catalog = {}) {
  /**
   * Coordinate infer catalog library id.
   * Return case: the explicit value.
   * Return case: the uav flight control fault library id value.
   * Return case: "".
   * Early exit when explicit: the explicit value.
   * Early exit when hintText.includes('uav') || hintText.includes('flight-control') || hintText.includes('flight control: the uav flight control fault library id value.
   * Delegates to normalizeText, hintText.includes.
   */
  const explicit = normalizeText(catalog.libraryId);
  if (explicit) {
    return explicit;
  }

  const hintText = [
    catalog.modelFamily,
    catalog.source,
    catalog.description,
    catalog.name
  ]
    .filter(hasUsableText)
    .join(' ')
    .toLowerCase();

  if (hintText.includes('uav') || hintText.includes('flight-control') || hintText.includes('flight control')) {
    return UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID;
  }

  return '';
}

/**
 * infer目录系统族（inferCatalogSystemFamily）。
 * @param catalog 目录；省略时使用 {}。
 * 返回路径：explicit。
 * 返回路径：UAV_FLIGHT_CONTROL_SYSTEM_FAMILY。
 * 分支条件：explicit；满足时进入对应处理路径。
 * 分支条件：hintText.includes('uav') || hintText.includes('flight-control') || hintText.includes('flight control')；满足时进入对应处理路径。
 */
function inferCatalogSystemFamily(catalog = {}) {
  /**
   * Coordinate infer catalog system family.
   * Return case: the explicit value.
   * Return case: the uav flight control system family value.
   * Return case: "".
   * Early exit when explicit: the explicit value.
   * Early exit when hintText.includes('uav') || hintText.includes('flight-control') || hintText.includes('flight control: the uav flight control system family value.
   * Delegates to normalizeText, hintText.includes.
   */
  const explicit = normalizeText(catalog.systemFamily);
  if (explicit) {
    return explicit;
  }

  const hintText = [
    catalog.modelFamily,
    catalog.source,
    catalog.description,
    catalog.name
  ]
    .filter(hasUsableText)
    .join(' ')
    .toLowerCase();

  if (hintText.includes('uav') || hintText.includes('flight-control') || hintText.includes('flight control')) {
    return UAV_FLIGHT_CONTROL_SYSTEM_FAMILY;
  }

  return '';
}

/**
 * 获取模型系统族（getModelSystemFamily）。
 * @param modelPackage 模型包；省略时使用 {}。
 * 返回路径：explicit。
 * 返回路径：hasUavFlightControlHints(modelPackage) ? UAV_FLIGHT_CONTROL_SYSTEM_FAMILY : ''。
 * 分支条件：explicit；满足时进入对应处理路径。
 */
export function getModelSystemFamily(modelPackage = {}) {
  /**
   * Resolve model system family.
   * Return case: the explicit value.
   * Return case: the uav flight control system family value or "".
   * Early exit when explicit: the explicit value.
   * Delegates to normalizeText, hasUavFlightControlHints.
   */
  const explicit = normalizeText(modelPackage.systemFamily ?? modelPackage.modelFamily);
  if (explicit) {
    return explicit;
  }

  return hasUavFlightControlHints(modelPackage) ? UAV_FLIGHT_CONTROL_SYSTEM_FAMILY : '';
}

/**
 * 获取模型故障库标识集合（getModelFaultLibraryIds）。
 * @param modelPackage 模型包；省略时使用 {}。
 * 返回路径：normalizeStringArray(modelPackage.supportedFaultLibraries)。
 * 返回路径：getModelSystemFamily(modelPackage) === UAV_FLIGHT_CONTROL_SYSTEM_FAMILY ? [UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID] : []。
 * 分支条件：Array.isArray(modelPackage.supportedFaultLibraries)；满足时进入对应处理路径。
 */
export function getModelFaultLibraryIds(modelPackage = {}) {
  /**
   * Resolve model fault library ids.
   * Return case: the result of normalizeStringArray.
   * Return case: an array of 1 entries or an empty array.
   * Early exit when Array.isArray(modelPackage.supportedFaultLibraries): the result of normalizeStringArray.
   * Delegates to normalizeStringArray, getModelSystemFamily.
   */
  if (Array.isArray(modelPackage.supportedFaultLibraries)) {
    return normalizeStringArray(modelPackage.supportedFaultLibraries);
  }

  return getModelSystemFamily(modelPackage) === UAV_FLIGHT_CONTROL_SYSTEM_FAMILY
    ? [UAV_FLIGHT_CONTROL_FAULT_LIBRARY_ID]
    : [];
}

/**
 * 获取故障库标识（getFaultLibraryId）。
 * @param faultOrCatalog 故障或目录；省略时使用 {}。
 * @param parentCatalog 父级目录；省略时使用 null。
 * 返回路径：explicit。
 * 返回路径：inferCatalogLibraryId(parentCatalog ?? faultOrCatalog)。
 * 分支条件：explicit；满足时进入对应处理路径。
 */
export function getFaultLibraryId(faultOrCatalog = {}, parentCatalog = null) {
  /**
   * Resolve fault library id.
   * Return case: the explicit value.
   * Return case: the result of inferCatalogLibraryId.
   * Early exit when explicit: the explicit value.
   * Delegates to normalizeText, inferCatalogLibraryId.
   */
  const explicit = normalizeText(faultOrCatalog.libraryId);
  if (explicit) {
    return explicit;
  }

  return inferCatalogLibraryId(parentCatalog ?? faultOrCatalog);
}

/**
 * 获取故障系统族（getFaultSystemFamily）。
 * @param faultOrCatalog 故障或目录；省略时使用 {}。
 * @param parentCatalog 父级目录；省略时使用 null。
 * 返回路径：explicit。
 * 返回路径：inferCatalogSystemFamily(parentCatalog ?? faultOrCatalog)。
 * 分支条件：explicit；满足时进入对应处理路径。
 */
export function getFaultSystemFamily(faultOrCatalog = {}, parentCatalog = null) {
  /**
   * Resolve fault system family.
   * Return case: the explicit value.
   * Return case: the result of inferCatalogSystemFamily.
   * Early exit when explicit: the explicit value.
   * Delegates to normalizeText, inferCatalogSystemFamily.
   */
  const explicit = normalizeText(faultOrCatalog.systemFamily ?? faultOrCatalog.modelFamily);
  if (explicit) {
    return explicit;
  }

  return inferCatalogSystemFamily(parentCatalog ?? faultOrCatalog);
}

/**
 * 判断故障库兼容性With模型（isFaultLibraryCompatibleWithModel）。
 * @param faultLibrary 故障库。
 * @param modelPackage 模型包；省略时使用 {}。
 * 返回路径：true。
 * 返回路径：Boolean(librarySystemFamily && modelSystemFamily && librarySystemFamily === modelSystemFamily)。
 * 分支条件：libraryId && modelLibraryIds.includes(libraryId)；满足时进入对应处理路径。
 */
export function isFaultLibraryCompatibleWithModel(faultLibrary, modelPackage = {}) {
  /**
   * Determine fault library compatible with model.
   * Return case: true.
   * Return case: the result of Boolean.
   * Early exit when libraryId && modelLibraryIds.includes(libraryId): true.
   * Delegates to normalizeText, getFaultLibraryId, getFaultSystemFamily.
   * Delegates to getModelFaultLibraryIds, getModelSystemFamily, modelLibraryIds.includes.
   */
  const libraryId = typeof faultLibrary === 'string'
    ? normalizeText(faultLibrary)
    : getFaultLibraryId(faultLibrary);
  const librarySystemFamily = typeof faultLibrary === 'string'
    ? ''
    : getFaultSystemFamily(faultLibrary);
  const modelLibraryIds = getModelFaultLibraryIds(modelPackage);
  const modelSystemFamily = getModelSystemFamily(modelPackage);

  if (libraryId && modelLibraryIds.includes(libraryId)) {
    return true;
  }

  return Boolean(librarySystemFamily && modelSystemFamily && librarySystemFamily === modelSystemFamily);
}

/**
 * 判断故障兼容性With模型（isFaultCompatibleWithModel）。
 * @param faultModel 故障模型。
 * @param modelPackage 模型包；省略时使用 {}。
 * @param parentCatalog 父级目录；省略时使用 null。
 * 返回路径：true。
 * 返回路径：Boolean(faultSystemFamily && modelSystemFamily && faultSystemFamily === modelSystemFamily)。
 * 分支条件：faultLibraryId && modelLibraryIds.includes(faultLibraryId)；满足时进入对应处理路径。
 */
export function isFaultCompatibleWithModel(faultModel, modelPackage = {}, parentCatalog = null) {
  /**
   * Determine fault compatible with model.
   * Return case: true.
   * Return case: the result of Boolean.
   * Early exit when faultLibraryId && modelLibraryIds.includes(faultLibraryId): true.
   * Delegates to getFaultLibraryId, getFaultSystemFamily, getModelFaultLibraryIds.
   * Delegates to getModelSystemFamily, modelLibraryIds.includes.
   */
  const faultLibraryId = getFaultLibraryId(faultModel, parentCatalog);
  const faultSystemFamily = getFaultSystemFamily(faultModel, parentCatalog);
  const modelLibraryIds = getModelFaultLibraryIds(modelPackage);
  const modelSystemFamily = getModelSystemFamily(modelPackage);

  if (faultLibraryId && modelLibraryIds.includes(faultLibraryId)) {
    return true;
  }

  return Boolean(faultSystemFamily && modelSystemFamily && faultSystemFamily === modelSystemFamily);
}

/**
 * 滤波兼容性故障类型集合（filterCompatibleFaultTypes）。
 * @param faultCatalogOrTypes 故障目录或类型集合。
 * @param modelPackage 模型包；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：faultTypes.filter((faultModel) => isFaultCompatibleWithModel(faultModel, modelPackage, parentCatalog))。
 * 分支条件：!Array.isArray(faultTypes)；满足时进入对应处理路径。
 */
export function filterCompatibleFaultTypes(faultCatalogOrTypes, modelPackage = {}) {
  /**
   * Filter compatible fault types.
   * Return case: an empty array.
   * Return case: the entries that satisfy the filter.
   * Early exit when !Array.isArray(faultTypes): an empty array.
   * Delegates to faultTypes.filter.
   */
  const faultTypes = Array.isArray(faultCatalogOrTypes)
    ? faultCatalogOrTypes
    : faultCatalogOrTypes?.faultTypes;
  const parentCatalog = Array.isArray(faultCatalogOrTypes) ? null : faultCatalogOrTypes;

  if (!Array.isArray(faultTypes)) {
    return [];
  }

  return faultTypes.filter((faultModel) => isFaultCompatibleWithModel(faultModel, modelPackage, parentCatalog));
}

/**
 * describe模型故障Compatibility（describeModelFaultCompatibility）。
 * @param modelPackage 模型包；省略时使用 {}。
 * @param faultCatalog 故障目录；省略时使用 null。
 * 返回字段：systemFamily（系统Family）、faultLibraryIds（故障库标识集合）、compatible（兼容性）、compatibleFaultTypes（兼容性故障类型集合）、reason（reason）。
 */
export function describeModelFaultCompatibility(modelPackage = {}, faultCatalog = null) {
  /**
   * Coordinate describe model fault compatibility.
   * Return case: an object with systemFamily, faultLibraryIds, compatible, compatibleFaultTypes, reason.
   * Delegates to getModelFaultLibraryIds, getModelSystemFamily, filterCompatibleFaultTypes.
   */
  const faultLibraryIds = getModelFaultLibraryIds(modelPackage);
  const systemFamily = getModelSystemFamily(modelPackage);
  const compatibleFaultTypes = faultCatalog
    ? filterCompatibleFaultTypes(faultCatalog, modelPackage)
    : [];

  return {
    systemFamily,
    faultLibraryIds,
    compatible: faultCatalog ? compatibleFaultTypes.length > 0 : faultLibraryIds.length > 0,
    compatibleFaultTypes,
    reason: faultLibraryIds.length > 0
      ? 'model declares compatible fault libraries'
      : 'model has no compatible fault-library metadata'
  };
}
