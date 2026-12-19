// 模块定位：src/services/authoredComponentCatalogService.js。
// 公开接口：createAuthoredComponentRegistryEntry、useAuthoredComponentCatalog、registerAuthoredComponent、removeAuthoredComponent。
// 依赖入口：vue、./componentRegistry.js。
import { reactive } from 'vue';
import { COMPONENT_REGISTRY, createPythonSimulationComponent } from './componentRegistry.js';

/**
 * 存储键（STORAGE_KEY）。
 * 初始值：'gz.authoredSimulationComponents.v1'。
 */
const STORAGE_KEY = 'gz.authoredSimulationComponents.v1';

/**
 * 目录状态（catalogState）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const catalogState = reactive({
  // 组件集合（components）：以数组保存对应的 0 项配置。
  components: []
});

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value));
}

/**
 * slug（slug）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 'component'。
 * 返回路径：normalized || fallback。
 */
function slug(value, fallback = 'component') {
  /**
   * Coordinate slug.
   * Return case: normalized || fallback.
   */
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
  return normalized || fallback;
}

/**
 * 分类标识面向（categoryIdFor）。
 * @param label 标签。
 * 返回路径：'authored-components'。
 * 返回路径：`authored-category-${encoded}`。
 * 分支条件：!normalized；满足时进入对应处理路径。
 */
function categoryIdFor(label) {
  /**
   * Coordinate category id for.
   * Return case: "authored-components".
   * Return case: formatted text assembled from the current values.
   * Early exit when !normalized: "authored-components".
   */
  const normalized = String(label ?? '').trim();
  if (!normalized) return 'authored-components';
  // Category labels are user-facing Chinese text in the common case.  Do not
  // collapse every non-ASCII label to the same fallback identifier.
  const encoded = Array.from(normalized)
    .map((character) => character.codePointAt(0).toString(36))
    .join('-');
  return `authored-category-${encoded}`;
}

/**
 * 规范化类型（normalizeType）。
 * @param value 值。
 * 返回路径：value === 'number[]' ? 'number[]' : 'number'。
 */
function normalizeType(value) {
  /**
   * Normalize type.
   * Return case: "number[]" or "number".
   */
  return value === 'number[]' ? 'number[]' : 'number';
}

/**
 * 规范化数组长度（normalizeArrayLength）。
 * @param value 值。
 * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : undefined。
 */
function normalizeArrayLength(value) {
  /**
   * Normalize array length.
   * Return case: the numeric value or the undefined value.
   */
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : undefined;
}

/**
 * 规范化值（normalizeValue）。
 * @param value 值。
 * @param type 类型。
 * 返回路径：Array.isArray(value) ? value.map((item) => Number(item)).filter(Number.isFinite) : []。
 * 返回路径：Number.isFinite(numeric) ? numeric : 0。
 * 分支条件：type === 'number[]'；满足时进入对应处理路径。
 */
function normalizeValue(value, type) {
  /**
   * Normalize value.
   * Return case: value.map((item) => Number(item)).filter(Number.isFinite) or an empty array.
   * Return case: the numeric value or 0.
   * Early exit when type === 'number[]': value.map((item) => Number(item)).filter(Number.isFinite) or an empty array.
   * Delegates to value.map.
   */
  if (type === 'number[]') {
    return Array.isArray(value)
      ? value.map((item) => Number(item)).filter(Number.isFinite)
      : [];
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

/**
 * 规范化向量元素名称集合（normalizeVectorElementNames）。
 * @param value 值。
 * @param vectorLength 向量长度。
 * 返回路径：[]。
 * 返回路径：value .slice(0, vectorLength) .map((item) => String(item ?? '').trim())。
 * 分支条件：!vectorLength || !Array.isArray(value)；满足时进入对应处理路径。
 */
function normalizeVectorElementNames(value, vectorLength) {
  /**
   * Normalize vector element names.
   * Return case: an empty array.
   * Return case: value .slice(0, vectorLength) .map((item) => String(item ?? '').trim()).
   * Early exit when !vectorLength || !Array.isArray(value): an empty array.
   * Delegates to value.slice.
   */
  if (!vectorLength || !Array.isArray(value)) return [];
  return value
    .slice(0, vectorLength)
    .map((item) => String(item ?? '').trim());
}

/**
 * 规范化侧位置（normalizeSidePosition）。
 * @param value 值。
 * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : undefined。
 */
function normalizeSidePosition(value) {
  /**
   * Normalize side position.
   * Return case: the numeric value or the undefined value.
   */
  const numeric = Number.parseInt(value, 10);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : undefined;
}

/**
 * 转换为端口（toPort）。
 * @param item 项。
 * @param direction 方向。
 * @param index 索引。
 * 返回字段：portId（端口标识）、name（名称）、varName（var名称）、type（类型）、side（side）。
 */
function toPort(item, direction, index) {
  /**
   * Coordinate to port.
   * Return case: an object with portId, name, varName, type, side; spread fields preserve the supplied base record.
   * Delegates to normalizeType, slug, normalizeArrayLength.
   * Delegates to normalizeVectorElementNames, normalizeSidePosition.
   */
  const type = normalizeType(item?.type);
  const name = String(item?.name ?? '').trim() || `${direction} ${index + 1}`;
  const varName = slug(item?.varName || name, `${direction}_${index + 1}`).replace(/-/g, '_');
  const vectorLength = type === 'number[]'
    ? normalizeArrayLength(item?.vectorLength) || undefined
    : undefined;
  const vectorElementNames = normalizeVectorElementNames(item?.vectorElementNames, vectorLength);

  return {
    portId: `${direction}-${index}`,
    name,
    varName,
    type: type === 'number[]' ? 'vector' : 'float',
    ...(type === 'number[]' ? {
      dataType: 'vector',
      ...(vectorLength ? { vectorLength } : {}),
      ...(vectorElementNames.length ? { vectorElementNames } : {})
    } : {}),
    side: item?.side === 'left' || item?.side === 'right'
      ? item.side
      : (direction === 'input' ? 'left' : 'right'),
    ...(normalizeSidePosition(item?.sidePosition) ? { sidePosition: normalizeSidePosition(item.sidePosition) } : {}),
    ...(item?.unit ? { unit: String(item.unit).trim() } : {})
  };
}

/**
 * 转换为参数（toParameter）。
 * @param item 项。
 * @param index 索引。
 * 返回字段：key（键）、name（名称）、type（类型）、default（默认）。
 */
function toParameter(item, index) {
  /**
   * Coordinate to parameter.
   * Return case: an object with key, name, type, default; spread fields preserve the supplied base record.
   * Delegates to normalizeType, slug, normalizeArrayLength.
   * Delegates to normalizeValue.
   */
  const type = normalizeType(item?.type);
  const name = String(item?.name ?? '').trim() || `参数 ${index + 1}`;
  const key = slug(item?.key || name, `parameter_${index + 1}`).replace(/-/g, '_');
  const vectorLength = type === 'number[]'
    ? normalizeArrayLength(item?.vectorLength) || undefined
    : undefined;

  return {
    key,
    name,
    type: type === 'number[]' ? 'vector' : 'float',
    ...(type === 'number[]' ? { dataType: 'vector', ...(vectorLength ? { vectorLength } : {}) } : {}),
    default: normalizeValue(item?.defaultValue, type),
    ...(item?.unit ? { unit: String(item.unit).trim() } : {})
  };
}

/**
 * 创建已编制组件注册表条目（createAuthoredComponentRegistryEntry）。
 * @param definition 定义。
 * 返回路径：createPythonSimulationComponent({ type: definition.type, group: 'simulation', simulationMenu: definition.categoryId || '。
 */
export function createAuthoredComponentRegistryEntry(definition) {
  /**
   * Create authored component registry entry.
   * Return case: the result of createPythonSimulationComponent.
   * Delegates to createPythonSimulationComponent, definition.inputs.map, definition.outputs.map.
   * Delegates to definition.parameters.map.
   */
  return createPythonSimulationComponent({
    type: definition.type,
    group: 'simulation',
    simulationMenu: definition.categoryId || 'authored-components',
    simulationMenuLabel: definition.categoryLabel || '我的组件',
    label: definition.name,
    moduleType: definition.categoryLabel || '我的组件',
    description: definition.description,
    inputs: definition.inputs.map((item, index) => toPort(item, 'input', index)),
    outputs: definition.outputs.map((item, index) => toPort(item, 'output', index)),
    parameters: definition.parameters.map((item, index) => toParameter(item, index)),
    rawSource: definition.rawSource,
    entryFunction: definition.entryFunction || 'process',
    executionMode: definition.executionMode || 'mock',
    sourceKind: 'custom',
    moduleId: definition.moduleId || definition.type,
    fileName: definition.fileName || `${definition.moduleId || definition.type}.py`,
    title: definition.description || `${definition.name} 仿真组件`,
    palette: {
      icon: definition.icon,
      ...(definition.iconImage ? { iconImage: definition.iconImage } : {}),
      ...(definition.iconColor ? { iconColor: definition.iconColor } : {}),
      iconClass: 'simulation',
      repeatable: true
    },
    powerInputs: [],
    powerOutputs: []
  });
}

/**
 * 同步运行态库（syncRuntimeLibrary）。
 * @param type 类型。
 * @param definition 定义。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：typeof window !== 'undefined' && window.__GZ_COMPONENT_LIBRARY__；满足时进入对应处理路径。
 * 成员写入：COMPONENT_REGISTRY[type]、window.__GZ_COMPONENT_LIBRARY__[type]；调用时需考虑这些状态变更。
 */
function syncRuntimeLibrary(type, definition) {
  /**
   * Synchronize runtime library.
   * Updates member state: COMPONENT_REGISTRY[], window.__GZ_COMPONENT_LIBRARY__[].
   * Delegates to clone.
   */
  COMPONENT_REGISTRY[type] = definition;
  if (typeof window !== 'undefined' && window.__GZ_COMPONENT_LIBRARY__) {
    window.__GZ_COMPONENT_LIBRARY__[type] = clone({
      label: definition.label,
      badge: definition.badge,
      className: definition.className,
      nodeType: definition.nodeType,
      templateId: definition.templateId,
      width: definition.width,
      height: definition.height,
      defaults: definition.defaults,
      ports: definition.ports,
      pythonBinding: definition.pythonBinding,
      faultSlots: definition.faultSlots
    });
  }
}

/**
 * persist（persist）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function persist() {
  /**
   * Coordinate persist.
   * Delegates to window.localStorage.setItem.
   */
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(catalogState.components));
  } catch {
    // The current demonstration can still use components for this session when
    // browser storage is unavailable or full.
  }
}

/**
 * 规范化定义（normalizeDefinition）。
 * @param definition 定义；省略时使用 {}。
 * 返回字段：id（标识）、type（类型）、name（名称）、categoryId（category标识）、categoryLabel（category标签）、description（说明）、icon（icon）、iconImage（iconImage）、iconColor（icon颜色）、rawSource（原始源）、fileName（文件名称）、entryFunction（条目Function）、moduleId（module标识）、executionMode（执行模式）。
 */
function normalizeDefinition(definition = {}) {
  /**
   * Normalize definition.
   * Return case: an object with id, type, name, categoryId, categoryLabel, description, icon, iconImage, iconColor, rawSource, fileName, entryFunction and additional fields.
   * Delegates to slug, Date.now, categoryIdFor.
   * Delegates to clone.
   */
  const name = String(definition.name ?? '').trim();
  const type = String(definition.type ?? '').trim() || `authored-${slug(name)}-${Date.now()}`;
  const categoryLabel = String(definition.categoryLabel ?? '').trim();

  return {
    id: String(definition.id ?? type),
    type,
    name,
    categoryId: String(definition.categoryId ?? '').trim() || categoryIdFor(categoryLabel),
    categoryLabel: categoryLabel || '我的组件',
    description: String(definition.description ?? '').trim(),
    icon: String(definition.icon ?? '').trim(),
    iconImage: String(definition.iconImage ?? '').trim(),
    iconColor: String(definition.iconColor ?? '').trim(),
    rawSource: String(definition.rawSource ?? ''),
    fileName: String(definition.fileName ?? '').trim(),
    entryFunction: String(definition.entryFunction ?? 'process').trim() || 'process',
    moduleId: String(definition.moduleId ?? '').trim(),
    executionMode: definition.executionMode === 'backend' ? 'backend' : 'mock',
    inputs: Array.isArray(definition.inputs) ? clone(definition.inputs) : [],
    outputs: Array.isArray(definition.outputs) ? clone(definition.outputs) : [],
    parameters: Array.isArray(definition.parameters) ? clone(definition.parameters) : []
  };
}

/**
 * hydrate（hydrate）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：typeof window === 'undefined'；满足时进入对应处理路径。
 * 分支条件：!Array.isArray(stored)；满足时进入对应处理路径。
 */
function hydrate() {
  /**
   * Coordinate hydrate.
   * Return case: undefined.
   * Early exit when typeof window === 'undefined': undefined.
   * Early exit when !Array.isArray(stored): undefined.
   * Updates member state: catalogState.components.
   * Delegates to window.localStorage.getItem, catalogState.components.splice, stored.map.
   * Delegates to catalogState.components.forEach.
   */
  if (typeof window === 'undefined') return;
  try {
    const stored = JSON.parse(window.localStorage?.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return;
    catalogState.components.splice(0, catalogState.components.length, ...stored.map(normalizeDefinition));
    catalogState.components.forEach((component) => {
      syncRuntimeLibrary(component.type, createAuthoredComponentRegistryEntry(component));
    });
  } catch {
    // Ignore malformed legacy local storage. New components remain available.
  }
}

/**
 * use已编制组件目录（useAuthoredComponentCatalog）。
 * 返回路径：catalogState。
 */
export function useAuthoredComponentCatalog() {
  /**
   * Coordinate use authored component catalog.
   * Return case: the catalog state value.
   */
  return catalogState;
}

/**
 * 注册已编制组件（registerAuthoredComponent）。
 * @param definition 定义。
 * 返回字段：component（组件）、registryEntry（注册表条目）。
 * 分支条件：existingIndex === -1；满足时进入对应处理路径。
 */
export function registerAuthoredComponent(definition) {
  /**
   * Register authored component.
   * Return case: an object with component, registryEntry.
   * Updates member state: catalogState.components.
   * Delegates to normalizeDefinition, createAuthoredComponentRegistryEntry, catalogState.components.findIndex.
   * Delegates to catalogState.components.push, catalogState.components.splice, syncRuntimeLibrary.
   * Delegates to persist, clone.
   */
  const normalized = normalizeDefinition(definition);
  const registryEntry = createAuthoredComponentRegistryEntry(normalized);
  const existingIndex = catalogState.components.findIndex((item) => item.id === normalized.id || item.type === normalized.type);

  if (existingIndex === -1) {
    catalogState.components.push(normalized);
  } else {
    catalogState.components.splice(existingIndex, 1, normalized);
  }
  syncRuntimeLibrary(normalized.type, registryEntry);
  persist();
  return { component: clone(normalized), registryEntry };
}

/**
 * 移除已编制组件（removeAuthoredComponent）。
 * @param type 类型。
 * 返回路径：null。
 * 返回路径：clone(removed)。
 * 分支条件：index === -1；满足时进入对应处理路径。
 * 分支条件：typeof window !== 'undefined' && window.__GZ_COMPONENT_LIBRARY__；满足时进入对应处理路径。
 */
export function removeAuthoredComponent(type) {
  /**
   * Remove authored component.
   * Return case: null.
   * Return case: the result of clone.
   * Early exit when index === -1: null.
   * Updates member state: catalogState.components.
   * Delegates to catalogState.components.findIndex, catalogState.components.splice, persist.
   * Delegates to clone.
   */
  const index = catalogState.components.findIndex((component) => component.type === type);
  if (index === -1) return null;
  const [removed] = catalogState.components.splice(index, 1);
  delete COMPONENT_REGISTRY[type];
  if (typeof window !== 'undefined' && window.__GZ_COMPONENT_LIBRARY__) {
    delete window.__GZ_COMPONENT_LIBRARY__[type];
  }
  persist();
  return clone(removed);
}

hydrate();
