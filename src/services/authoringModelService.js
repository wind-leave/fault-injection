// 模块定位：src/services/authoringModelService.js。
// 公开接口：AUTHORING_SCHEMA_VERSION、createEmptyAuthoringPackage、normalizeAuthoringPackage、upsertById。
/**
 * 编制结构定义版本（AUTHORING_SCHEMA_VERSION）。
 * 初始值：'3.0'。
 */
export const AUTHORING_SCHEMA_VERSION = '3.0';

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
 * 创建空编制包（createEmptyAuthoringPackage）。
 * @param { modelId = 'untitled-model', modelName = '未命名模型' } 按字段解构的输入；省略时使用 {}。
 * 返回字段：schemaVersion（结构定义版本）、packageType（包类型）、modelInfo（模型Info）、componentTemplates（组件模板集合）、systemModel（系统模型）、faultTypeCatalog（故障类型目录）、faultCapabilityMap（故障Capability映射）、faultInstances（故障Instances）、diagnosticModel（诊断模型）、pythonModules（PythonModules）。
 */
export function createEmptyAuthoringPackage({ modelId = 'untitled-model', modelName = '未命名模型' } = {}) {
  /**
   * Create empty authoring package.
   * Return case: an object with schemaVersion, packageType, modelInfo, componentTemplates, systemModel, faultTypeCatalog, faultCapabilityMap, faultInstances, diagnosticModel, pythonModules.
   * Delegates to text.
   */
  return {
    schemaVersion: AUTHORING_SCHEMA_VERSION,
    packageType: 'flight-control-model',
    modelInfo: {
      modelId: text(modelId, 'untitled-model'),
      modelName: text(modelName, '未命名模型')
    },
    componentTemplates: [],
    systemModel: {
      nodes: [],
      edges: []
    },
    faultTypeCatalog: [],
    faultCapabilityMap: [],
    faultInstances: [],
    diagnosticModel: {
      testPoints: [],
      detectabilityMatrix: [],
      diagnosticConditions: []
    },
    pythonModules: []
  };
}

/**
 * 规范化编制包（normalizeAuthoringPackage）。
 * @param pkg 包；省略时使用 {}。
 * 返回字段：schemaVersion（结构定义版本）、packageType（包类型）、modelInfo（模型Info）、componentTemplates（组件模板集合）、systemModel（系统模型）、faultTypeCatalog（故障类型目录）、faultCapabilityMap（故障Capability映射）、faultInstances（故障Instances）、diagnosticModel（诊断模型）、pythonModules（PythonModules）。
 */
export function normalizeAuthoringPackage(pkg = {}) {
  /**
   * Normalize authoring package.
   * Return case: an object with schemaVersion, packageType, modelInfo, componentTemplates, systemModel, faultTypeCatalog, faultCapabilityMap, faultInstances, diagnosticModel, pythonModules; spread fields preserve the supplied base record.
   * Delegates to objectOrEmpty, createEmptyAuthoringPackage, text.
   * Delegates to arrayOrEmpty.
   */
  const source = objectOrEmpty(pkg);
  const base = createEmptyAuthoringPackage({
    modelId: source.modelInfo?.modelId ?? source.modelId,
    modelName: source.modelInfo?.modelName ?? source.modelName
  });
  const modelInfo = objectOrEmpty(source.modelInfo);
  const systemModel = objectOrEmpty(source.systemModel);
  const diagnosticModel = objectOrEmpty(source.diagnosticModel);

  return {
    ...base,
    ...source,
    schemaVersion: AUTHORING_SCHEMA_VERSION,
    packageType: text(source.packageType, base.packageType),
    modelInfo: {
      ...base.modelInfo,
      ...modelInfo,
      modelId: text(modelInfo.modelId ?? source.modelId, base.modelInfo.modelId),
      modelName: text(modelInfo.modelName ?? source.modelName, base.modelInfo.modelName)
    },
    componentTemplates: arrayOrEmpty(source.componentTemplates),
    systemModel: {
      ...systemModel,
      nodes: arrayOrEmpty(systemModel.nodes ?? source.nodes ?? source.workbenchSnapshot?.modelNodes),
      edges: arrayOrEmpty(systemModel.edges ?? source.edges ?? source.workbenchSnapshot?.modelEdges)
    },
    faultTypeCatalog: arrayOrEmpty(source.faultTypeCatalog ?? source.faultLibrary ?? source.faultTypes),
    faultCapabilityMap: arrayOrEmpty(source.faultCapabilityMap),
    faultInstances: arrayOrEmpty(source.faultInstances),
    diagnosticModel: {
      ...diagnosticModel,
      testPoints: arrayOrEmpty(diagnosticModel.testPoints ?? source.testPoints),
      detectabilityMatrix: arrayOrEmpty(diagnosticModel.detectabilityMatrix ?? source.detectabilityMatrix),
      diagnosticConditions: arrayOrEmpty(diagnosticModel.diagnosticConditions ?? source.diagnosticConditions)
    },
    pythonModules: arrayOrEmpty(source.pythonModules)
};
}

/**
 * upsert按标识（upsertById）。
 * @param list 列表。
 * @param record 记录。
 * @param idKey 标识键；省略时使用 'id'。
 * 返回路径：[...items, nextRecord]。
 * 返回路径：items.map((item, itemIndex) => (itemIndex === index ? nextRecord : item))。
 * 分支条件：!recordId；满足时进入对应处理路径。
 * 分支条件：index === -1；满足时进入对应处理路径。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function upsertById(list, record, idKey = 'id') {
  /**
   * Coordinate upsert by id.
   * Return case: an array of 2 entries.
   * Return case: the mapped collection.
   * Early exit when index === -1: an array of 2 entries.
   * Delegates to arrayOrEmpty, clone, items.findIndex.
   * Delegates to items.map.
   * Throws new Error(`Missing ${idKey}`).
   */
  const items = arrayOrEmpty(list);
  const nextRecord = clone(record);
  const recordId = nextRecord?.[idKey];
  if (!recordId) {
    throw new Error(`Missing ${idKey}`);
  }
  const index = items.findIndex((item) => item?.[idKey] === recordId);

  if (index === -1) {
    return [...items, nextRecord];
  }

  return items.map((item, itemIndex) => (itemIndex === index ? nextRecord : item));
}
