// 模块定位：src/services/flightModelPackageService.js。
// 公开接口：FLIGHT_MODEL_SCHEMA_VERSION、FLIGHT_MODEL_PACKAGE_TYPE、validateFlightModelPackage、createFlightModelPackageDescriptor、applyFlightModelPackage、buildFlightModelPackage、exportFlightModelPackage。
// 依赖入口：../composables/useWorkbenchState.js、./workbenchSnapshotService.js、./modelStore.js、./faultBindingRuntimeService.js、./simulationInterfaceLockService.js、./componentRegistry.js。
/**
 * 飞行模型结构定义版本（FLIGHT_MODEL_SCHEMA_VERSION）。
 * 初始值：1。
 */
export const FLIGHT_MODEL_SCHEMA_VERSION = 1;
/**
 * 支持的飞行模型结构定义VERSIONS（SUPPORTED_FLIGHT_MODEL_SCHEMA_VERSIONS）。
 * 初始值：new Set([FLIGHT_MODEL_SCHEMA_VERSION, '2.0'])。
 */
const SUPPORTED_FLIGHT_MODEL_SCHEMA_VERSIONS = new Set([FLIGHT_MODEL_SCHEMA_VERSION, '2.0']);
/**
 * 飞行模型包类型（FLIGHT_MODEL_PACKAGE_TYPE）。
 * 初始值：'flight-control-model'。
 */
export const FLIGHT_MODEL_PACKAGE_TYPE = 'flight-control-model';

import { createSimulationBlockPythonBinding } from '../composables/useWorkbenchState.js';
import {
  createWorkbenchSnapshot,
  restoreWorkbenchSnapshot
} from './workbenchSnapshotService.js';
import {
  normalizeModelStoreSnapshot
} from './modelStore.js';
import { restoreFaultBindingsFromInstances } from './faultBindingRuntimeService.js';
import { lockSimulationInterfaces } from './simulationInterfaceLockService.js';
import { COMPONENT_REGISTRY } from './componentRegistry.js';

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
 * 规范化模块（normalizeModule）。
 * @param module 模块。
 * 返回字段：moduleId（module标识）、fileName（文件名称）、entryFunction（条目Function）、category（category）、sourcePackageId（源包标识）、sourcePackageName（源包名称）、parsedInterface（parsedInterface）。
 */
function normalizeModule(module) {
  /**
   * Normalize module.
   * Return case: an object with moduleId, fileName, entryFunction, category, sourcePackageId, sourcePackageName, parsedInterface.
   * Delegates to clone.
   */
  const safeModule = clone(module ?? {});

  return {
    moduleId: safeModule.moduleId ?? null,
    fileName: safeModule.fileName ?? null,
    entryFunction: safeModule.entryFunction ?? null,
    category: safeModule.category ?? 'uncategorized',
    sourcePackageId: safeModule.sourcePackageId ?? null,
    sourcePackageName: safeModule.sourcePackageName ?? null,
    parsedInterface: safeModule.parsedInterface ?? null
  };
}

/**
 * 创建模块注册表（createModuleRegistry）。
 * @param pythonModules Python模块集合。
 * 返回路径：registry。
 */
function createModuleRegistry(pythonModules) {
  /**
   * Create module registry.
   * Return case: the registry value.
   * Delegates to pythonModules.forEach.
   */
  const registry = new Map();

  pythonModules.forEach((module) => {
    /**
     * Callback for pythonModules.forEach within createModuleRegistry.
     * @param module Module supplied by the caller.
     * Updates member state: registry.
     * Delegates to normalizeModule, hasUsableText, registry.has.
     */
    const normalized = normalizeModule(module);

    if (hasUsableText(normalized.moduleId) && !registry.has(normalized.moduleId)) {
      registry.set(normalized.moduleId, normalized);
    }

    if (hasUsableText(normalized.fileName) && !registry.has(normalized.fileName)) {
      registry.set(normalized.fileName, normalized);
    }
  });

  return registry;
}

/**
 * 收集快照节点集合（collectSnapshotNodes）。
 * @param snapshot 快照。
 * 返回路径：nodes。
 * 分支条件：isPlainObject(snapshot?.canvases)；满足时进入对应处理路径。
 */
function collectSnapshotNodes(snapshot) {
  /**
   * Collect snapshot nodes.
   * Return case: the nodes value.
   * Delegates to appendNodes, isPlainObject.
   */
  const nodes = [];
  const seenNodeIds = new Set();
  /**
   * 追加节点集合（appendNodes）。
   * @param items 项集合。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!Array.isArray(items)；满足时进入对应处理路径。
   */
  const appendNodes = (items) => {
    /**
     * Append nodes.
     * @param items Entries to process in their current order.
     * @returns undefined.
     * Early exit when !Array.isArray(items): undefined.
     * Delegates to items.forEach.
     */
    if (!Array.isArray(items)) {
      return;
    }

    items.forEach((node) => {
      /**
       * Callback for items.forEach within collectSnapshotNodes.
       * @param node Component or canvas-node record.
       * @returns undefined.
       * Early exit when nodeId && seenNodeIds.has(nodeId): undefined.
       * Updates member state: nodes, seenNodeIds.
       * Delegates to isPlainObject, nodes.push, hasUsableText.
       */
      if (!isPlainObject(node)) {
        nodes.push(node);
        return;
      }

      const nodeId = hasUsableText(node.id) ? node.id : null;
      if (nodeId && seenNodeIds.has(nodeId)) {
        return;
      }

      if (nodeId) {
        seenNodeIds.add(nodeId);
      }
      nodes.push(node);
    });
  };

  appendNodes(snapshot?.modelNodes);

  if (isPlainObject(snapshot?.canvases)) {
    Object.values(snapshot.canvases).forEach((canvas) => {
      appendNodes(canvas?.nodes);
    });
  }

  return nodes;
}

/**
 * 收集快照连线集合（collectSnapshotEdges）。
 * @param snapshot 快照。
 * 返回路径：edges。
 * 分支条件：isPlainObject(snapshot?.canvases)；满足时进入对应处理路径。
 */
function collectSnapshotEdges(snapshot) {
  /**
   * Collect snapshot edges.
   * Return case: the edges value.
   * Delegates to appendEdges, isPlainObject.
   */
  const edges = [];
  const seenEdgeIds = new Set();
  /**
   * 追加连线集合（appendEdges）。
   * @param items 项集合。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!Array.isArray(items)；满足时进入对应处理路径。
   */
  const appendEdges = (items) => {
    /**
     * Append edges.
     * @param items Entries to process in their current order.
     * @returns undefined.
     * Early exit when !Array.isArray(items): undefined.
     * Delegates to items.forEach.
     */
    if (!Array.isArray(items)) {
      return;
    }

    items.forEach((edge) => {
      /**
       * Callback for items.forEach within collectSnapshotEdges.
       * @param edge Connection record joining source and target ports.
       * @returns undefined.
       * Early exit when !isPlainObject(edge): undefined.
       * Updates member state: seenEdgeIds, edges.
       * Delegates to isPlainObject, hasUsableText, seenEdgeIds.has.
       */
      if (!isPlainObject(edge)) {
        return;
      }

      const edgeId = hasUsableText(edge.id) ? edge.id : null;
      if (edgeId && seenEdgeIds.has(edgeId)) {
        return;
      }

      if (edgeId) {
        seenEdgeIds.add(edgeId);
      }
      edges.push(edge);
    });
  };

  appendEdges(snapshot?.modelEdges);

  if (isPlainObject(snapshot?.canvases)) {
    Object.values(snapshot.canvases).forEach((canvas) => {
      appendEdges(canvas?.edges);
    });
  }

  return edges;
}

/**
 * 故障模型标识从记录（faultModelIdFromRecord）。
 * @param record 记录；省略时使用 {}。
 * 返回路径：record?.modelId || record?.faultModelId || record?.faultTypeId || record?.faultId || ''。
 */
function faultModelIdFromRecord(record = {}) {
  /**
   * Coordinate fault model id from record.
   * Return case: record?.modelId || record?.faultModelId || record?.faultTypeId || record?.faultId || ''.
   */
  return record?.modelId
    || record?.faultModelId
    || record?.faultTypeId
    || record?.faultId
    || '';
}

/**
 * 创建Embedded故障模型（createEmbeddedFaultModel）。
 * @param record 记录；省略时使用 {}。
 * 返回字段：id（标识）、name（名称）、layer（layer）、layerKey（layer键）、modelClass（模型Class）、runtimeBehavior（运行态行为）、defaultParameters（默认参数）。
 * 返回路径：null。
 * 分支条件：!hasUsableText(id)；满足时进入对应处理路径。
 */
function createEmbeddedFaultModel(record = {}) {
  /**
   * Create embedded fault model.
   * Return case: null.
   * Return case: an object with id, name, layer, layerKey, modelClass, runtimeBehavior, defaultParameters.
   * Early exit when !hasUsableText(id): null.
   * Delegates to isPlainObject, faultModelIdFromRecord, hasUsableText.
   * Delegates to clone.
   */
  const payload = isPlainObject(record?.injectedFault) ? record.injectedFault : record;
  const id = faultModelIdFromRecord(payload) || faultModelIdFromRecord(record);
  if (!hasUsableText(id)) {
    return null;
  }

  return {
    id,
    name: payload.name
      || payload.displayName
      || record.name
      || record.displayName
      || record.faultModelName
      || id,
    layer: payload.layer || payload.layerKey || record.layer || record.layerKey || 'electrical',
    layerKey: payload.layerKey || payload.layer || record.layerKey || record.layer || 'electrical',
    modelClass: payload.modelClass || payload.faultClass || payload.faultKind
      || record.modelClass || record.faultClass || record.faultKind || '',
    runtimeBehavior: payload.runtimeBehavior || record.runtimeBehavior || '',
    defaultParameters: clone(payload.parameters || record.parameters || {})
  };
}

/**
 * 收集Embedded故障模型集合（collectEmbeddedFaultModels）。
 * @param snapshot 快照；省略时使用 {}。
 * 返回路径：Array.from(models.values())。
 */
function collectEmbeddedFaultModels(snapshot = {}) {
  /**
   * Collect embedded fault models.
   * Return case: the result of Array.from.
   * Delegates to collectSnapshotNodes, collectSnapshotEdges, records.forEach.
   * Delegates to models.values.
   */
  const records = [
    ...(Array.isArray(snapshot.faultInstances) ? snapshot.faultInstances : []),
    ...(Array.isArray(snapshot.faultTags) ? snapshot.faultTags : [])
  ];

  [...collectSnapshotNodes(snapshot), ...collectSnapshotEdges(snapshot)].forEach((target) => {
    /**
     * Callback within collectEmbeddedFaultModels for the enclosing operation.
     * @param target Target object selected by the caller.
     * Updates member state: records.
     * Delegates to isPlainObject, records.push.
     */
    if (isPlainObject(target?.injectedFault)) {
      records.push(target.injectedFault);
    }
    if (Array.isArray(target?.faultBindings)) {
      records.push(...target.faultBindings);
    }
  });

  const models = new Map();
  records.forEach((record) => {
    /**
     * Callback for records.forEach within collectEmbeddedFaultModels.
     * @param record Record supplied by the caller.
     * Updates member state: models.
     * Delegates to createEmbeddedFaultModel, models.set.
     */
    const model = createEmbeddedFaultModel(record);
    // Later records come from the bound target itself and normally carry the
    // complete runtime payload, unlike the compact faultInstances entry.
    if (model) {
      models.set(model.id, model);
    }
  });

  return Array.from(models.values());
}

/**
 * embedReferenced故障模型集合（embedReferencedFaultModels）。
 * @param pkg 包；省略时使用 {}。
 * 返回路径：nextPackage。
 * 分支条件：missingModels.length > 0；满足时进入对应处理路径。
 * 分支条件：Array.isArray(nextPackage.faultLibrary)；满足时进入对应处理路径。
 * 成员写入：nextPackage.faultLibrary；调用时需考虑这些状态变更。
 */
function embedReferencedFaultModels(pkg = {}) {
  /**
   * Coordinate embed referenced fault models.
   * Return case: the next package value.
   * Updates member state: nextPackage.faultLibrary.
   * Delegates to clone, registerIds, collectEmbeddedFaultModels.
   * Delegates to embeddedModels.filter.
   */
  const nextPackage = clone(pkg ?? {});
  const existingLibrary = Array.isArray(nextPackage.faultLibrary) ? nextPackage.faultLibrary : [];
  const existingIds = new Set();

  /**
   * 注册标识集合（registerIds）。
   * @param models 模型集合。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!Array.isArray(models)；满足时进入对应处理路径。
   */
  const registerIds = (models) => {
    /**
     * Register ids.
     * @param models Models supplied by the caller.
     * @returns undefined.
     * Early exit when !Array.isArray(models): undefined.
     * Delegates to models.forEach.
     */
    if (!Array.isArray(models)) {
      return;
    }
    models.forEach((model) => {
      /**
       * Callback for models.forEach within embedReferencedFaultModels.
       * @param model Model supplied by the caller.
       * Updates member state: existingIds.
       * Delegates to isPlainObject, hasUsableText, existingIds.add.
       */
      if (isPlainObject(model) && hasUsableText(model.id)) {
        existingIds.add(model.id);
      }
    });
  };

  registerIds(existingLibrary);
  registerIds(nextPackage.diagnosticModel?.faultCases);
  registerIds(nextPackage.workbenchSnapshot?.importedFaultModels);

  const embeddedModels = collectEmbeddedFaultModels(nextPackage.workbenchSnapshot);
  const missingModels = embeddedModels.filter((model) => !existingIds.has(model.id));
  if (missingModels.length > 0) {
    nextPackage.faultLibrary = [...existingLibrary, ...missingModels];
  } else if (Array.isArray(nextPackage.faultLibrary)) {
    nextPackage.faultLibrary = existingLibrary;
  }

  return nextPackage;
}

/**
 * 映射快照节点集合（mapSnapshotNodes）。
 * @param snapshot 快照。
 * @param transformNode transform节点。
 * 返回路径：safeSnapshot。
 * 分支条件：isPlainObject(safeSnapshot.canvases)；满足时进入对应处理路径。
 * 成员写入：safeSnapshot.modelNodes；调用时需考虑这些状态变更。
 */
function mapSnapshotNodes(snapshot, transformNode) {
  /**
   * Coordinate map snapshot nodes.
   * Return case: the safe snapshot value.
   * Updates member state: safeSnapshot.modelNodes.
   * Delegates to clone, safeSnapshot.modelNodes.map, isPlainObject.
   */
  const safeSnapshot = clone(snapshot ?? {});

  safeSnapshot.modelNodes = Array.isArray(safeSnapshot.modelNodes)
    ? safeSnapshot.modelNodes.map(transformNode)
    : [];

  if (isPlainObject(safeSnapshot.canvases)) {
    Object.entries(safeSnapshot.canvases).forEach(([canvasId, canvas]) => {
      /**
       * Callback within mapSnapshotNodes for the enclosing operation.
       * @param [canvasId, canvas] [canvas id, canvas] supplied by the caller.
       * @returns undefined.
       * Early exit when !isPlainObject(canvas): undefined.
       * Updates member state: safeSnapshot.canvases[].
       * Delegates to isPlainObject, canvas.nodes.map.
       */
      if (!isPlainObject(canvas)) {
        return;
      }

      safeSnapshot.canvases[canvasId] = {
        ...canvas,
        nodes: Array.isArray(canvas.nodes) ? canvas.nodes.map(transformNode) : []
      };
    });
  }

  return safeSnapshot;
}

/**
 * 判断内置仿真绑定（isBuiltinSimulationBinding）。
 * @param binding 绑定。
 * 返回路径：Boolean( binding?.bound && (binding?.sourceKind === 'builtin' // Models saved before sourceKind was introduced retain th。
 */
function isBuiltinSimulationBinding(binding) {
  /**
   * Determine builtin simulation binding.
   * Return case: the result of Boolean.
   * Delegates to hasUsableText, isPlainObject.
   */
  return Boolean(
    binding?.bound
      && (binding?.sourceKind === 'builtin'
        // Models saved before sourceKind was introduced retain this shape.
        || (binding?.executionMode === 'backend'
          && hasUsableText(binding?.moduleId)
          && isPlainObject(binding?.parsedInterface)
          && !hasUsableText(binding?.rawSource ?? binding?.source)))
  );
}

/**
 * recover内置仿真绑定（recoverBuiltinSimulationBinding）。
 * @param node 节点。
 * 返回字段：pythonBinding（Python绑定）。
 * 返回路径：node。
 * 分支条件：!isPlainObject(node) || node.type !== 'simulation_block' || node?.pythonBinding?.bound；满足时进入对应处理路径。
 * 分支条件：!isBuiltinSimulationBinding(binding)；满足时进入对应处理路径。
 */
function recoverBuiltinSimulationBinding(node) {
  /**
   * Coordinate recover builtin simulation binding.
   * Return case: the node value.
   * Return case: an object with pythonBinding; spread fields preserve the supplied base record.
   * Early exit when !isPlainObject(node) || node.type !== 'simulation_block' || node?.pythonBinding?.bound: the node value.
   * Early exit when !isBuiltinSimulationBinding(binding): the node value.
   * Delegates to isPlainObject, isBuiltinSimulationBinding, clone.
   */
  if (!isPlainObject(node) || node.type !== 'simulation_block' || node?.pythonBinding?.bound) {
    return node;
  }

  const template = COMPONENT_REGISTRY[node.templateId];
  const binding = template?.nodeType === 'simulation_block'
    ? template.pythonBinding
    : null;
  if (!isBuiltinSimulationBinding(binding)) {
    return node;
  }

  const recoveredBinding = clone(binding);
  const existingDefinition = isPlainObject(node.simulationInterfaceDefinition)
    ? node.simulationInterfaceDefinition
    : null;
  return {
    ...node,
    pythonBinding: recoveredBinding,
    ...(existingDefinition
      ? {
          simulationInterfaceDefinition: {
            ...existingDefinition,
            pythonPortMapping: clone(recoveredBinding.portMapping)
          }
        }
      : {})
  };
}

/**
 * 判断Hydrated绑定（isHydratedBinding）。
 * @param binding 绑定。
 * 返回路径：Boolean( binding?.bound && hasUsableText(binding.entryFunction) && (hasUsableText(binding.moduleId) || hasUsableText(bin。
 */
function isHydratedBinding(binding) {
  /**
   * Determine hydrated binding.
   * Return case: the result of Boolean.
   * Delegates to hasUsableText.
   */
  return Boolean(
    binding?.bound
      && hasUsableText(binding.entryFunction)
      && (hasUsableText(binding.moduleId) || hasUsableText(binding.fileName))
  );
}

/**
 * hydrate仿真绑定（hydrateSimulationBinding）。
 * @param binding 绑定。
 * @param moduleEntry 模块条目。
 * 返回路径：binding。
 * 返回路径：mergedBinding。
 * 分支条件：!binding?.bound || !moduleEntry || !isPlainObject(moduleEntry.parsedInterface)；满足时进入对应处理路径。
 * 分支条件：isHydratedBinding(binding)；满足时进入对应处理路径。
 */
function hydrateSimulationBinding(binding, moduleEntry) {
  /**
   * Coordinate hydrate simulation binding.
   * Return case: the binding value.
   * Return case: the merged binding value.
   * Early exit when !binding?.bound || !moduleEntry || !isPlainObject(moduleEntry.parsedInterface): the binding value.
   * Early exit when isHydratedBinding(binding): the binding value.
   * Delegates to isPlainObject, isHydratedBinding, createSimulationBlockPythonBinding.
   * Delegates to clone.
   */
  if (!binding?.bound || !moduleEntry || !isPlainObject(moduleEntry.parsedInterface)) {
    return binding;
  }

  if (isHydratedBinding(binding)) {
    return binding;
  }

  const hydrated = createSimulationBlockPythonBinding({
    ...moduleEntry.parsedInterface,
  }, {
    moduleId: moduleEntry.moduleId,
    moduleCategory: moduleEntry.category,
    sourcePackageId: moduleEntry.sourcePackageId,
    sourcePackageName: moduleEntry.sourcePackageName,
    executionMode: binding.executionMode
  });

  const mergedBinding = {
    ...hydrated,
    ...clone(binding),
    bound: true,
    moduleId: binding.moduleId ?? moduleEntry.moduleId,
    fileName: binding.fileName ?? moduleEntry.fileName,
    moduleName: binding.moduleName ?? hydrated.moduleName,
    moduleCategory: binding.moduleCategory ?? moduleEntry.category,
    sourcePackageId: binding.sourcePackageId ?? moduleEntry.sourcePackageId,
    sourcePackageName: binding.sourcePackageName ?? moduleEntry.sourcePackageName,
    description: binding.description || hydrated.description,
    entryFunction: binding.entryFunction ?? moduleEntry.entryFunction,
    parsedInterface: binding.parsedInterface ?? clone(moduleEntry.parsedInterface),
    // Keep the interface labels saved with the model.  Rebuilding the mapping
    // from module metadata here can silently replace user-facing port names.
    portMapping: isPlainObject(binding.portMapping)
      ? clone(binding.portMapping)
      : hydrated.portMapping
  };
  delete mergedBinding.executionConfig;
  return mergedBinding;
}

/**
 * hydrate快照绑定集合（hydrateSnapshotBindings）。
 * @param snapshot 快照。
 * @param pythonModules Python模块集合。
 * 返回字段：snapshot（快照）、errors（错误集合）。
 */
function hydrateSnapshotBindings(snapshot, pythonModules) {
  /**
   * Coordinate hydrate snapshot bindings.
   * Return case: an object with snapshot, errors.
   * Delegates to createModuleRegistry, mapSnapshotNodes.
   */
  const registry = createModuleRegistry(pythonModules);
  const errors = [];
  /**
   * hydrate节点（hydrateNode）。
   * @param node 节点。
   * 返回字段：pythonBinding（Python绑定）。
   * 返回路径：node。
   * 分支条件：!isPlainObject(node) || node.type !== 'simulation_block' || !node?.pythonBinding?.bound；满足时进入对应处理路径。
   * 分支条件：!moduleEntry；满足时进入对应处理路径。
   * 后续分支条件：!isHydratedBinding(binding)；按函数中的先后顺序参与处理。
   * 后续分支条件：!isHydratedBinding(hydratedBinding)；按函数中的先后顺序参与处理。
   */
  const hydrateNode = (node) => {
    /**
     * Coordinate hydrate node.
     * @param node Component or canvas-node record.
     * @returns the node value.
     * @returns an object with pythonBinding; spread fields preserve the supplied base record.
     * Early exit when !isPlainObject(node) || node.type !== 'simulation_block' || !node?.pythonBinding?.bound: the node value.
     * Updates member state: errors.
     * Delegates to isPlainObject, registry.get, isHydratedBinding.
     * Delegates to errors.push, hydrateSimulationBinding.
     */
    if (!isPlainObject(node) || node.type !== 'simulation_block' || !node?.pythonBinding?.bound) {
      return node;
    }

    const binding = node.pythonBinding;
    const moduleEntry = registry.get(binding.moduleId) ?? registry.get(binding.fileName);

    if (!moduleEntry) {
      if (!isHydratedBinding(binding)) {
        const moduleRef = binding.moduleId ?? binding.fileName ?? 'unknown-module';
        errors.push(`Simulation block "${node.id ?? 'unknown-node'}" references missing python module "${moduleRef}".`);
      }
      return node;
    }

    const hydratedBinding = hydrateSimulationBinding(binding, moduleEntry);
    if (!isHydratedBinding(hydratedBinding)) {
      const moduleRef = binding.moduleId ?? binding.fileName ?? moduleEntry.moduleId ?? moduleEntry.fileName ?? 'unknown-module';
      errors.push(`Simulation block "${node.id ?? 'unknown-node'}" has an unusable python binding for module "${moduleRef}".`);
      return node;
    }

    return {
      ...node,
      pythonBinding: hydratedBinding
    };
  };

  return {
    snapshot: mapSnapshotNodes(snapshot, hydrateNode),
    errors
  };
}

/**
 * 导出仿真节点（exportSimulationNode）。
 * @param node 节点。
 * 返回字段：pythonBinding（Python绑定）。
 * 返回路径：node。
 * 返回路径：clone(node)。
 * 分支条件：!isPlainObject(node)；满足时进入对应处理路径。
 * 分支条件：node?.type !== 'simulation_block'；满足时进入对应处理路径。
 * 后续分支条件：!binding || !binding.bound；按函数中的先后顺序参与处理。
 */
function exportSimulationNode(node) {
  /**
   * Export simulation node.
   * Return case: the node value.
   * Return case: the result of clone.
   * Return case: an object with pythonBinding; spread fields preserve the supplied base record.
   * Early exit when !isPlainObject(node): the node value.
   * Early exit when node?.type !== 'simulation_block': the result of clone.
   * Early exit when !binding || !binding.bound: an object with pythonBinding; spread fields preserve the supplied base record.
   * Delegates to isPlainObject, clone, hasUsableText.
   * Delegates to isBuiltinSimulationBinding.
   */
  if (!isPlainObject(node)) {
    return node;
  }

  if (node?.type !== 'simulation_block') {
    return clone(node);
  }

  const binding = node.pythonBinding ?? null;
  if (!binding || !binding.bound) {
    return {
      ...clone(node),
      pythonBinding: binding ? clone(binding) : null
    };
  }

  const moduleId = binding.moduleId;
  const fileName = binding.fileName;
  const entryFunction = binding.entryFunction;
  const exportable = hasUsableText(moduleId)
    && hasUsableText(fileName)
    && hasUsableText(entryFunction)
    && isBuiltinSimulationBinding(binding);

  return {
    ...clone(node),
    pythonBinding: exportable ? clone(binding) : null
  };
}

/**
 * 收集Python模块集合从快照（collectPythonModulesFromSnapshot）。
 * @param snapshot 快照。
 * 返回路径：collectSnapshotNodes(snapshot).reduce((modules, node) => { if (!isPlainObject(node) || node.type !== 'simulation_block' 。
 */
function collectPythonModulesFromSnapshot(snapshot) {
  /**
   * Collect python modules from snapshot.
   * Return case: collectSnapshotNodes(snapshot).reduce((modules, node) => { if (!isPlainObject(node) || node.type !==.
   * Delegates to collectSnapshotNodes.
   */
  return collectSnapshotNodes(snapshot).reduce((modules, node) => {
    /**
     * Callback within collectPythonModulesFromSnapshot for the enclosing operation.
     * @param modules Modules supplied by the caller.
     * @param node Component or canvas-node record.
     * @returns the modules value.
     * Early exit when !isPlainObject(node) || node.type !== 'simulation_block' || !node?.pythonBinding?.bound: the modules value.
     * Delegates to isPlainObject.
     */
    if (!isPlainObject(node) || node.type !== 'simulation_block' || !node?.pythonBinding?.bound) {
      return modules;
    }

    // System-model packages refer only to components registered in the
    // backend built-in manifest. Custom Python module records are not saved.
    return modules;
  }, new Map());
}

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
 * 校验普通对象数组（validatePlainObjectArray）。
 * @param errors 错误集合。
 * @param value 值。
 * @param path 路径。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!Array.isArray(value)；满足时进入对应处理路径。
 */
function validatePlainObjectArray(errors, value, path) {
  /**
   * Validate plain object array.
   * Return case: undefined.
   * Updates member state: errors.
   * Delegates to errors.push, value.forEach.
   */
  if (!Array.isArray(value)) {
    errors.push(`${path} must be an array.`);
    return;
  }

  value.forEach((item, index) => {
    /**
     * Callback for value.forEach within validatePlainObjectArray.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * Updates member state: errors.
     * Delegates to isPlainObject, errors.push.
     */
    if (!isPlainObject(item)) {
      errors.push(`${path}[${index}] must be an object.`);
    }
  });
}

/**
 * 校验飞行模型包（validateFlightModelPackage）。
 * @param pkg 包。
 * 返回字段：ok（ok）、errors（错误集合）。
 * 分支条件：!isPlainObject(pkg)；满足时进入对应处理路径。
 * 分支条件：!SUPPORTED_FLIGHT_MODEL_SCHEMA_VERSIONS.has(pkg.schemaVersion)；满足时进入对应处理路径。
 * 后续分支条件：pkg.packageType !== FLIGHT_MODEL_PACKAGE_TYPE；按函数中的先后顺序参与处理。
 * 后续分支条件：!Array.isArray(pkg.pythonModules)；按函数中的先后顺序参与处理。
 * 后续分支条件：!isPlainObject(pkg.workbenchSnapshot)；按函数中的先后顺序参与处理。
 */
export function validateFlightModelPackage(pkg) {
  /**
   * Validate flight model package.
   * Return case: an object with ok, errors.
   * Early exit when !isPlainObject(pkg): an object with ok, errors.
   * Updates member state: errors.
   * Delegates to isPlainObject, SUPPORTED_FLIGHT_MODEL_SCHEMA_VERSIONS.has, errors.push.
   * Delegates to pkg.pythonModules.forEach, validatePlainObjectArray, registerFaultIds.
   * Delegates to collectSnapshotNodes.
   */
  const errors = [];
  const seenModuleIds = new Set();
  const seenFileNames = new Set();

  if (!isPlainObject(pkg)) {
    return { ok: false, errors: ['Package must be an object.'] };
  }

  if (!SUPPORTED_FLIGHT_MODEL_SCHEMA_VERSIONS.has(pkg.schemaVersion)) {
    errors.push(`schemaVersion must be ${FLIGHT_MODEL_SCHEMA_VERSION} or 2.0.`);
  }

  if (pkg.packageType !== FLIGHT_MODEL_PACKAGE_TYPE) {
    errors.push(`packageType must be ${FLIGHT_MODEL_PACKAGE_TYPE}.`);
  }

  if (!Array.isArray(pkg.pythonModules)) {
    errors.push('pythonModules must be an array.');
  } else {
    pkg.pythonModules.forEach((module, index) => {
      /**
       * Callback for pkg.pythonModules.forEach within validateFlightModelPackage.
       * @param module Module supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns undefined.
       * Updates member state: errors, seenModuleIds, seenFileNames.
       * Delegates to isPlainObject, errors.push, hasUsableText.
       */
      if (!isPlainObject(module)) {
        errors.push(`pythonModules[${index}] must be an object.`);
        return;
      }

      if (!hasUsableText(module.moduleId)) {
        errors.push(`pythonModules[${index}].moduleId is required.`);
      }

      if (!hasUsableText(module.fileName)) {
        errors.push(`pythonModules[${index}].fileName is required.`);
      }

      if (!hasUsableText(module.entryFunction)) {
        errors.push(`pythonModules[${index}].entryFunction is required.`);
      }

      if (hasUsableText(module.moduleId)) {
        if (seenModuleIds.has(module.moduleId)) {
          errors.push(`Duplicate moduleId "${module.moduleId}" is not allowed.`);
        } else {
          seenModuleIds.add(module.moduleId);
        }
      }

      if (hasUsableText(module.fileName)) {
        if (seenFileNames.has(module.fileName)) {
          errors.push(`Duplicate fileName "${module.fileName}" is not allowed.`);
        } else {
          seenFileNames.add(module.fileName);
        }
      }
    });
  }

  if (!isPlainObject(pkg.workbenchSnapshot)) {
    errors.push('workbenchSnapshot must be an object.');
  } else {
    const hasCanvasRegistry = isPlainObject(pkg.workbenchSnapshot.canvases);

    if (Array.isArray(pkg.workbenchSnapshot.modelNodes)) {
      validatePlainObjectArray(errors, pkg.workbenchSnapshot.modelNodes, 'workbenchSnapshot.modelNodes');
    } else if (!hasCanvasRegistry) {
      errors.push('workbenchSnapshot.modelNodes must be an array.');
    }

    if (Array.isArray(pkg.workbenchSnapshot.modelEdges)) {
      validatePlainObjectArray(errors, pkg.workbenchSnapshot.modelEdges, 'workbenchSnapshot.modelEdges');
    } else if (!hasCanvasRegistry) {
      errors.push('workbenchSnapshot.modelEdges must be an array.');
    }
  }

  const availableFaultIds = new Set();
  /**
   * 注册故障标识集合（registerFaultIds）。
   * @param collection 集合。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!Array.isArray(collection)；满足时进入对应处理路径。
   */
  const registerFaultIds = (collection) => {
    /**
     * Register fault ids.
     * @param collection Collection supplied by the caller.
     * @returns undefined.
     * Early exit when !Array.isArray(collection): undefined.
     * Delegates to collection.forEach.
     */
    if (!Array.isArray(collection)) {
      return;
    }

    collection.forEach((faultModel) => {
      /**
       * Callback for collection.forEach within validateFlightModelPackage.
       * @param faultModel Fault model supplied by the caller.
       * Updates member state: availableFaultIds.
       * Delegates to isPlainObject, hasUsableText, availableFaultIds.add.
       */
      if (isPlainObject(faultModel) && hasUsableText(faultModel.id)) {
        availableFaultIds.add(faultModel.id);
      }
    });
  };

  registerFaultIds(pkg.faultLibrary);
  registerFaultIds(pkg.diagnosticModel?.faultCases);
  registerFaultIds(pkg.workbenchSnapshot?.importedFaultModels);

  if (pkg.diagnosticModel !== undefined) {
    if (!isPlainObject(pkg.diagnosticModel)) {
      errors.push('diagnosticModel must be an object.');
    } else {
      if (pkg.diagnosticModel.testPoints !== undefined) {
        validatePlainObjectArray(errors, pkg.diagnosticModel.testPoints, 'diagnosticModel.testPoints');
      }
      if (pkg.diagnosticModel.faultCases !== undefined) {
        validatePlainObjectArray(errors, pkg.diagnosticModel.faultCases, 'diagnosticModel.faultCases');
      }
    }
  }

  collectSnapshotNodes(pkg.workbenchSnapshot).forEach((node, index) => {
    /**
     * Callback within validateFlightModelPackage for the enclosing operation.
     * @param node Component or canvas-node record.
     * @param index Zero-based position in the current sequence.
     * @returns undefined.
     * Early exit when !isPlainObject(node) || !isPlainObject(node.injectedFault): undefined.
     * Updates member state: errors.
     * Delegates to isPlainObject, hasUsableText, errors.push.
     */
    if (!isPlainObject(node) || !isPlainObject(node.injectedFault)) {
      return;
    }

    const nodeLabel = hasUsableText(node.id) ? node.id : `index-${index}`;
    const faultModelId = node.injectedFault.modelId;

    if (!hasUsableText(faultModelId)) {
      errors.push(`workbenchSnapshot.modelNodes node "${nodeLabel}" has injectedFault without a modelId.`);
      return;
    }

    if (!availableFaultIds.has(faultModelId)) {
      errors.push(`workbenchSnapshot.modelNodes node "${nodeLabel}" references unknown fault modelId "${faultModelId}".`);
    }
  });

  return {
    ok: errors.length === 0,
    errors
  };
}

/**
 * 创建飞行模型包Descriptor（createFlightModelPackageDescriptor）。
 * @param pkg 包；省略时使用 {}。
 * 返回字段：modelId（模型标识）、modelName（模型名称）、description（说明）、schemaVersion（结构定义版本）、packageType（包类型）、systemFamily（系统Family）、supportedFaultLibraries（支持的故障Libraries）、capabilities（capabilities）、moduleCount（module数量）、faultCount（故障数量）。
 */
export function createFlightModelPackageDescriptor(pkg = {}) {
  /**
   * Create flight model package descriptor.
   * Return case: an object with modelId, modelName, description, schemaVersion, packageType, systemFamily, supportedFaultLibraries, capabilities, moduleCount, faultCount.
   * Delegates to clone, isPlainObject.
   */
  return {
    modelId: pkg.modelId ?? null,
    modelName: pkg.modelName ?? null,
    description: pkg.description ?? '',
    schemaVersion: pkg.schemaVersion ?? null,
    packageType: pkg.packageType ?? null,
    systemFamily: pkg.systemFamily ?? null,
    supportedFaultLibraries: Array.isArray(pkg.supportedFaultLibraries)
      ? clone(pkg.supportedFaultLibraries)
      : [],
    capabilities: isPlainObject(pkg.capabilities) ? clone(pkg.capabilities) : {},
    moduleCount: Array.isArray(pkg.pythonModules) ? pkg.pythonModules.length : 0,
    faultCount: Array.isArray(pkg.faultLibrary) ? pkg.faultLibrary.length : 0
  };
}

/**
 * 应用飞行模型包（applyFlightModelPackage）。
 * @param pkg 包。
 * @param { existingSnapshot = null } 按字段解构的输入；省略时使用 {}。
 * 返回字段：ok（ok）、errors（错误集合）、snapshot（快照）、descriptor（descriptor）、faultLibrary（故障库）、diagnosticModel（诊断模型）、pythonModules（PythonModules）。
 * 分支条件：!validation.ok；满足时进入对应处理路径。
 * 分支条件：hydratedSnapshot.errors.length > 0；满足时进入对应处理路径。
 */
export function applyFlightModelPackage(pkg, { existingSnapshot = null } = {}) {
  // Older workbench exports stored generated fault instance IDs only in the
  // snapshot. Rebuild their lightweight model definitions before validation so
  // those packages remain importable, while new exports are self-contained.
  /**
   * Apply flight model package.
   * Return case: an object with ok, errors.
   * Return case: an object with ok, snapshot, descriptor, faultLibrary, diagnosticModel, pythonModules.
   * Early exit when !validation.ok: an object with ok, errors.
   * Early exit when hydratedSnapshot.errors.length > 0: an object with ok, errors.
   * Delegates to embedReferencedFaultModels, validateFlightModelPackage, clone.
   * Delegates to restoreWorkbenchSnapshot, restoreFaultBindingsFromInstances, mapSnapshotNodes.
   * Delegates to hydrateSnapshotBindings, normalizeModelStoreSnapshot, lockSimulationInterfaces.
   */
  const normalizedPackage = embedReferencedFaultModels(pkg);
  const validation = validateFlightModelPackage(normalizedPackage);
  if (!validation.ok) {
    return {
      ok: false,
      errors: validation.errors
    };
  }

  const pythonModules = clone(Array.isArray(normalizedPackage.pythonModules) ? normalizedPackage.pythonModules : []);
  const packageFaultInstances = Array.isArray(normalizedPackage.faultInstances)
    ? normalizedPackage.faultInstances
    : normalizedPackage.workbenchSnapshot?.faultInstances;
  const restoredSnapshot = restoreWorkbenchSnapshot({
    ...normalizedPackage.workbenchSnapshot,
    faultInstances: packageFaultInstances
  });
  const faultBindingRestoredSnapshot = restoreFaultBindingsFromInstances(restoredSnapshot, [
    ...clone(Array.isArray(normalizedPackage.faultLibrary) ? normalizedPackage.faultLibrary : []),
    ...clone(Array.isArray(normalizedPackage.diagnosticModel?.faultCases) ? normalizedPackage.diagnosticModel.faultCases : []),
    ...clone(Array.isArray(restoredSnapshot.importedFaultModels) ? restoredSnapshot.importedFaultModels : [])
  ]);
  const recoveredSnapshot = mapSnapshotNodes(faultBindingRestoredSnapshot, recoverBuiltinSimulationBinding);
  const hydratedSnapshot = hydrateSnapshotBindings(recoveredSnapshot, pythonModules);

  if (hydratedSnapshot.errors.length > 0) {
    return {
      ok: false,
      errors: hydratedSnapshot.errors
    };
  }

  const normalizedSnapshot = normalizeModelStoreSnapshot(hydratedSnapshot.snapshot, {
    faultCapabilityMap: normalizedPackage.faultCapabilityMap
  });
  const lockedSnapshot = lockSimulationInterfaces(normalizedSnapshot, { existingSnapshot });

  return {
    ok: true,
    snapshot: lockedSnapshot,
    descriptor: createFlightModelPackageDescriptor(normalizedPackage),
    faultLibrary: clone(Array.isArray(normalizedPackage.faultLibrary) ? normalizedPackage.faultLibrary : []),
    diagnosticModel: isPlainObject(normalizedPackage.diagnosticModel) ? clone(normalizedPackage.diagnosticModel) : null,
    pythonModules
  };
}

/**
 * 构建飞行模型包（buildFlightModelPackage）。
 * @param { meta = {}, snapshot = {}, faultLibrary = [] } 按字段解构的输入；省略时使用 {}。
 * 返回路径：embedReferencedFaultModels({ schemaVersion: FLIGHT_MODEL_SCHEMA_VERSION, packageType: FLIGHT_MODEL_PACKAGE_TYPE, modelId。
 */
export function buildFlightModelPackage({ meta = {}, snapshot = {}, faultLibrary = [] } = {}) {
  /**
   * Build flight model package.
   * Return case: the result of embedReferencedFaultModels.
   * Delegates to normalizeModelStoreSnapshot, createWorkbenchSnapshot, mapSnapshotNodes.
   * Delegates to clone, collectPythonModulesFromSnapshot, embedReferencedFaultModels.
   * Delegates to isPlainObject, pythonModulesById.values.
   */
  const normalizedSnapshot = normalizeModelStoreSnapshot(createWorkbenchSnapshot(snapshot), {
    faultCapabilityMap: meta.faultCapabilityMap
  });
  const exportedSnapshot = mapSnapshotNodes(normalizedSnapshot, exportSimulationNode);
  const rootCanvas = exportedSnapshot.canvases?.[exportedSnapshot.rootCanvasId];
  const hierarchicalSnapshot = rootCanvas
    ? {
        ...exportedSnapshot,
        modelNodes: clone(rootCanvas.nodes ?? []),
        modelEdges: clone(rootCanvas.edges ?? [])
      }
    : exportedSnapshot;
  const pythonModulesById = collectPythonModulesFromSnapshot(normalizedSnapshot);

  return embedReferencedFaultModels({
    schemaVersion: FLIGHT_MODEL_SCHEMA_VERSION,
    packageType: FLIGHT_MODEL_PACKAGE_TYPE,
    modelId: meta.modelId ?? null,
    modelName: meta.modelName ?? null,
    description: meta.description ?? '',
    systemFamily: meta.systemFamily ?? null,
    supportedFaultLibraries: Array.isArray(meta.supportedFaultLibraries)
      ? clone(meta.supportedFaultLibraries)
      : [],
    capabilities: isPlainObject(meta.capabilities) ? clone(meta.capabilities) : {},
    source: clone(meta.source ?? {}),
    pythonModules: Array.from(pythonModulesById.values()),
    faultLibrary: clone(faultLibrary ?? []),
    faultInstances: clone(Array.isArray(normalizedSnapshot.faultInstances) ? normalizedSnapshot.faultInstances : []),
    ...(isPlainObject(meta.diagnosticModel) ? { diagnosticModel: clone(meta.diagnosticModel) } : {}),
    workbenchSnapshot: hierarchicalSnapshot
  });
}

/**
 * 导出飞行模型包（exportFlightModelPackage）。
 * @param { meta = {}, state = {}, faultLibrary = [] } 按字段解构的输入；省略时使用 {}。
 * 返回路径：buildFlightModelPackage({ meta, snapshot: state, faultLibrary })。
 */
export function exportFlightModelPackage({ meta = {}, state = {}, faultLibrary = [] } = {}) {
  /**
   * Export flight model package.
   * Return case: the result of buildFlightModelPackage.
   * Delegates to buildFlightModelPackage.
   */
  return buildFlightModelPackage({
    meta,
    snapshot: state,
    faultLibrary
  });
}
