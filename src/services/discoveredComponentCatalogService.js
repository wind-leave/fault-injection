// 模块定位：src/services/discoveredComponentCatalogService.js。
// 公开接口：useDiscoveredComponentCatalog、syncDiscoveredComponents、loadDiscoveredComponents。
// 依赖入口：vue、./componentRegistry.js。
import { reactive } from 'vue';
import {
  COMPONENT_REGISTRY,
  buildComponentLibraryFromRegistry,
  createPythonSimulationComponent
} from './componentRegistry.js';

/**
 * 目录（catalog）。
 * 初始化来源：reactive；调用结果作为该变量的初始值。
 */
const catalog = reactive({ components: [], errors: [], loading: false, error: '' });
/**
 * registered类型集合（registeredTypes）。
 * 初始值：new Set()。
 */
const registeredTypes = new Set();
/**
 * replaced模板集合（replacedTemplates）。
 * 初始值：new Map()。
 */
const replacedTemplates = new Map();

/**
 * useDiscovered组件目录（useDiscoveredComponentCatalog）。
 * 返回路径：catalog。
 */
export function useDiscoveredComponentCatalog() {
  /**
   * Coordinate use discovered component catalog.
   * Return case: the catalog value.
   */
  return catalog;
}

/**
 * 同步Discovered组件集合（syncDiscoveredComponents）。
 * @param components 组件集合。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!['simulation', 'electrical'].includes(group)；满足时进入对应处理路径。
 * 分支条件：typeof type !== 'string' || !type.trim() || ['__proto__', 'constructor', 'prototype'].includes(type)；满足时进入对应处理路径。
 * 后续分支条件：original && (!replacing || !['simulation', 'electrical'].includes(original.group) || original.pythonBinding?.sourceKind !== 'builtin' || original.pyth；按函数中的先后顺序参与处理。
 * 后续分支条件：entries[type]；按函数中的先后顺序参与处理。
 * 后续分支条件：original；按函数中的先后顺序参与处理。
 * 成员写入：entries[type]、catalog.components；调用时需考虑这些状态变更。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export function syncDiscoveredComponents(components) {
  // Build everything first so a malformed response cannot partially replace the palette.
  /**
   * Synchronize discovered components.
   * Updates member state: originals, entries[], registeredTypes.
   * Updates member state: replacedTemplates, catalog.components.
   * Delegates to type.trim, replacedTemplates.get, registeredTypes.has.
   * Delegates to replacedTemplates.has, originals.set, createPythonSimulationComponent.
   * Delegates to registeredTypes.clear, buildComponentLibraryFromRegistry, replacedTemplates.clear.
   * Throws new Error(`不支持的组件分组：${group}`).
   * Throws new Error(`组件标识无效：${type}`).
   */
  const entries = Object.create(null);
  const originals = new Map();
  for (const component of components) {
    const group = component.group ?? 'simulation';
    if (!['simulation', 'electrical'].includes(group)) {
      throw new Error(`不支持的组件分组：${group}`);
    }
    const replacing = component.replacesBuiltin === true;
    const type = component.templateId || component.moduleId;
    if (typeof type !== 'string' || !type.trim() || ['__proto__', 'constructor', 'prototype'].includes(type)) {
      throw new Error(`组件标识无效：${type}`);
    }
    const existing = replacedTemplates.get(type) ?? COMPONENT_REGISTRY[type];
    const original = existing && (!registeredTypes.has(type) || replacedTemplates.has(type)) ? existing : null;
    if (original && (!replacing || !['simulation', 'electrical'].includes(original.group)
      || original.pythonBinding?.sourceKind !== 'builtin'
      || original.pythonBinding.moduleId !== component.moduleId)) {
      throw new Error(`无法替换组件：${component.moduleId}`);
    }
    if (entries[type]) {
      throw new Error(`组件标识重复：${component.moduleId}`);
    }
    if (original) originals.set(type, original);
    const electrical = group === 'electrical';
    const requiresPower = component.requiresPower === true;
    const supply = requiresPower && component.powerInput;
    entries[type] = createPythonSimulationComponent({
      type,
      group,
      moduleId: component.moduleId,
      fileName: component.fileName,
      entryFunction: component.entryFunction,
      label: component.name,
      description: component.description,
      moduleType: component.category,
      ...(electrical ? {
        paletteMenu: component.paletteMenu || `discovered-category-${component.category}`,
        paletteMenuLabel: component.category,
        badge: '电气',
        className: 'b-electrical'
      } : {
        simulationMenu: component.paletteMenu || `discovered-category-${component.category}`,
        simulationMenuLabel: component.category
      }),
      inputs: component.inputs,
      outputs: component.outputs,
      parameters: component.parameters,
      requiresPower,
      // Only seed new instances. Without a custom supply the registry keeps its 28 V DC default.
      powerInputs: supply ? [{
        name: '电源输入', type: '电源', supplyType: supply.supplyType,
        voltage: `${supply.Voltage}V`
      }] : undefined,
      faultSlots: component.faultSlots,
      executionMode: 'backend',
      sourceKind: 'builtin',
      palette: {
        ...original?.palette,
        source: 'external',
        visible: true,
        icon: component.icon || (electrical ? '电' : '仿'),
        iconClass: electrical ? 'electrical' : 'simulation'
      }
    });
  }
  for (const type of registeredTypes) {
    delete COMPONENT_REGISTRY[type];
    if (window.__GZ_COMPONENT_LIBRARY__) delete window.__GZ_COMPONENT_LIBRARY__[type];
  }
  registeredTypes.clear();
  Object.assign(COMPONENT_REGISTRY, Object.fromEntries(replacedTemplates));
  if (window.__GZ_COMPONENT_LIBRARY__) {
    Object.assign(window.__GZ_COMPONENT_LIBRARY__, buildComponentLibraryFromRegistry(Object.fromEntries(replacedTemplates)));
  }
  replacedTemplates.clear();
  originals.forEach((original, type) => replacedTemplates.set(type, original));
  Object.assign(COMPONENT_REGISTRY, entries);
  if (window.__GZ_COMPONENT_LIBRARY__) {
    Object.assign(window.__GZ_COMPONENT_LIBRARY__, buildComponentLibraryFromRegistry(entries));
  }
  Object.keys(entries).forEach((type) => registeredTypes.add(type));
  catalog.components = components;
}

/**
 * 加载Discovered组件集合（loadDiscoveredComponents）。
 * @param { fetchImpl = globalThis.fetch } 按字段解构的输入；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：catalog.loading；满足时进入对应处理路径。
 * 分支条件：!response.ok；满足时进入对应处理路径。
 * 异步接口：返回 Promise，调用方需等待完成后读取结果。
 * 外部交互：fetchImpl。
 * 后续分支条件：payload.status !== 'success' || !Array.isArray(payload.components) || !Array.isArray(payload.errors)；按函数中的先后顺序参与处理。
 * 成员写入：catalog.loading、catalog.error、catalog.errors；调用时需考虑这些状态变更。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
export async function loadDiscoveredComponents({ fetchImpl = globalThis.fetch } = {}) {
  /**
   * Load discovered components.
   * Return case: false.
   * Return case: true.
   * Early exit when catalog.loading: false.
   * Updates member state: catalog.loading, catalog.error, catalog.errors.
   * Delegates to fetchImpl, response.json, syncDiscoveredComponents.
   * Throws new Error(`HTTP ${response.status}`).
   * Throws new Error('组件目录响应格式错误').
   */
  if (catalog.loading) return false;
  catalog.loading = true;
  catalog.error = '';
  try {
    const response = await fetchImpl('/api/components/discovered', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.status !== 'success' || !Array.isArray(payload.components) || !Array.isArray(payload.errors)) {
      throw new Error('组件目录响应格式错误');
    }
    syncDiscoveredComponents(payload.components);
    catalog.errors = payload.errors;
    return true;
  } catch (error) {
    catalog.error = `自动组件加载失败：${error.message}。请确认后端已更新并启动，再重试。`;
    return false;
  } finally {
    catalog.loading = false;
  }
}
