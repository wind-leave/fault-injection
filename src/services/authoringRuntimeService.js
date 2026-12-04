// 模块定位：src/services/authoringRuntimeService.js。
// 公开接口：addAuthoredComponentToRuntime、addAuthoredFaultToRuntime、openFaultAuthoringForSelectedTarget。
// 依赖入口：./authoringModelService.js、./componentAuthoringService.js、./faultAuthoringService.js。
import { normalizeAuthoringPackage, upsertById } from './authoringModelService.js';
import {
  addFaultSlotToComponentTemplate,
  createComponentTemplateFromPython,
  createNodeFromComponentTemplate
} from './componentAuthoringService.js';
import {
  attachFaultTypeToTargetSlot,
  createFaultType
} from './faultAuthoringService.js';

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
 * 运行态状态（runtimeState）。
 * 返回路径：window.__GZ_STATE__ ?? null。
 */
function runtimeState() {
  /**
   * Coordinate runtime state.
   * Return case: window.__GZ_STATE__ ?? null.
   */
  return window.__GZ_STATE__ ?? null;
}

/**
 * slug（slug）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 'item'。
 * 返回路径：normalized || fallback。
 */
function slug(value, fallback = 'item') {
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
 * 下一唯一标识（nextUniqueId）。
 * @param prefix prefix。
 * @param existingIds 已有标识集合。
 * 返回路径：id。
 */
function nextUniqueId(prefix, existingIds) {
  /**
   * Coordinate next unique id.
   * Return case: the id value.
   * Delegates to existingIds.has.
   */
  let index = 1;
  let id = `${prefix}-${index}`;
  while (existingIds.has(id)) {
    index += 1;
    id = `${prefix}-${index}`;
  }
  return id;
}

/**
 * 当前节点集合（currentNodes）。
 * @param state 状态。
 * 返回路径：arrayOrEmpty(state?.modelNodes?.length ? state.modelNodes : state?.nodes)。
 */
function currentNodes(state) {
  /**
   * Coordinate current nodes.
   * Return case: the result of arrayOrEmpty.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(state?.modelNodes?.length ? state.modelNodes : state?.nodes);
}

/**
 * 当前连线集合（currentEdges）。
 * @param state 状态。
 * 返回路径：arrayOrEmpty(state?.modelEdges?.length ? state.modelEdges : state?.edges)。
 */
function currentEdges(state) {
  /**
   * Coordinate current edges.
   * Return case: the result of arrayOrEmpty.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(state?.modelEdges?.length ? state.modelEdges : state?.edges);
}

/**
 * 确保编制包（ensureAuthoringPackage）。
 * @param state 状态。
 * 返回字段：systemModel（系统模型）、faultTypeCatalog（故障类型目录）、faultCapabilityMap（故障Capability映射）、faultInstances（故障Instances）。
 */
function ensureAuthoringPackage(state) {
  /**
   * Ensure authoring package.
   * Return case: an object with systemModel, faultTypeCatalog, faultCapabilityMap, faultInstances; spread fields preserve the supplied base record.
   * Delegates to normalizeAuthoringPackage, currentNodes, currentEdges.
   * Delegates to arrayOrEmpty.
   */
  const base = normalizeAuthoringPackage(state?.activeModelPackage ?? {
    modelInfo: {
      modelId: 'runtime-authored-model',
      modelName: '当前编辑模型'
    }
  });

  return {
    ...base,
    systemModel: {
      ...base.systemModel,
      nodes: currentNodes(state),
      edges: currentEdges(state)
    },
    faultTypeCatalog: arrayOrEmpty(base.faultTypeCatalog?.length ? base.faultTypeCatalog : state?.faultLibrary),
    faultCapabilityMap: arrayOrEmpty(base.faultCapabilityMap),
    faultInstances: arrayOrEmpty(state?.faultInstances?.length ? state.faultInstances : base.faultInstances)
  };
}

/**
 * commit包（commitPackage）。
 * @param state 状态。
 * @param modelPackage 模型包。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：state.activeModelPackage、state.modelNodes、state.modelEdges、state.nodes、state.edges、state.faultInstances、state.sysLoaded、state.systemSaved、state.workspaceSource、state.faultLibrary；调用时需考虑这些状态变更。
 */
function commitPackage(state, modelPackage) {
  /**
   * Commit package.
   * Updates member state: state.activeModelPackage, state.modelNodes, state.modelEdges.
   * Updates member state: state.nodes, state.edges, state.faultInstances.
   * Updates member state: state.sysLoaded, state.systemSaved, state.workspaceSource.
   * Delegates to clone, arrayOrEmpty.
   */
  state.activeModelPackage = clone(modelPackage);
  state.modelNodes = arrayOrEmpty(modelPackage.systemModel?.nodes);
  state.modelEdges = arrayOrEmpty(modelPackage.systemModel?.edges);
  state.nodes = state.modelNodes;
  state.edges = state.modelEdges;
  state.faultInstances = arrayOrEmpty(modelPackage.faultInstances);
  state.sysLoaded = true;
  state.systemSaved = false;
  state.workspaceSource = state.workspaceSource || 'authored';
  state.faultLibrary = arrayOrEmpty(state.faultLibrary);
  state.faults = state.faultLibrary;
}

/**
 * 刷新运行态（refreshRuntime）。
 * @param selectedNodeId 所选节点标识；省略时使用 ''。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：selectedNodeId；满足时进入对应处理路径。
 */
function refreshRuntime(selectedNodeId = '') {
  /**
   * Refresh runtime.
   * Delegates to window.renderModelNodes, window.renderEdges, window.selectNode.
   * Delegates to window.updateUI.
   */
  window.renderModelNodes?.();
  window.renderEdges?.();
  if (selectedNodeId) {
    window.selectNode?.(selectedNodeId);
  }
  window.updateUI?.();
}

/**
 * 首个输出信号（firstOutputSignal）。
 * @param parsedInterface 解析后的接口。
 * @param templateId 模板标识。
 * 返回字段：signalId（信号标识）、name（名称）。
 */
function firstOutputSignal(parsedInterface, templateId) {
  /**
   * Coordinate first output signal.
   * Return case: an object with signalId, name.
   * Delegates to arrayOrEmpty, text.
   */
  const output = arrayOrEmpty(parsedInterface?.outputs)[0];
  return {
    signalId: output?.signalId || `${text(parsedInterface?.moduleName, templateId)}.${text(output?.name, 'output')}`,
    name: output?.displayName || output?.comment || output?.name || '输出信号'
  };
}

/**
 * 构建默认解析后的接口（buildDefaultParsedInterface）。
 * @param form 表单；省略时使用 {}。
 * 返回字段：fileName（文件名称）、moduleName（module名称）、description（说明）、entryFunction（条目Function）、inputs（输入集合）、outputs（输出集合）、middleVars（middleVars）、rawSource（原始源）。
 */
function buildDefaultParsedInterface(form = {}) {
  /**
   * Build default parsed interface.
   * Return case: an object with fileName, moduleName, description, entryFunction, inputs, outputs, middleVars, rawSource.
   * Delegates to slug, text.
   */
  const moduleName = slug(form.displayName, 'custom_component').replace(/-/g, '_');
  return {
    fileName: `${moduleName}.py`,
    moduleName,
    description: text(form.displayName, '自定义组件'),
    entryFunction: 'process',
    inputs: [{ name: 'input_0', displayName: '输入 1', type: 'float' }],
    outputs: [{ name: 'output_0', displayName: '输出 1', type: 'float' }],
    middleVars: [],
    rawSource: ''
  };
}

/**
 * 生成能力条目（makeCapabilityEntry）。
 * @param node 节点。
 * 返回字段：targetKind（目标类别）、targetId（目标标识）、targetName（目标名称）、faultSlots（故障Slots）。
 */
function makeCapabilityEntry(node) {
  /**
   * Coordinate make capability entry.
   * Return case: an object with targetKind, targetId, targetName, faultSlots.
   * Delegates to arrayOrEmpty.
   */
  return {
    targetKind: 'node',
    targetId: node.id,
    targetName: node.props?.name || node.id,
    faultSlots: arrayOrEmpty(node.faultSlots)
  };
}

/**
 * 添加已编制组件转换为运行态（addAuthoredComponentToRuntime）。
 * @param { parsedInterface, displayName, category = '仿真模块', geometry = 'rect', slotName = '', slotK 按字段解构的输入；省略时使用 {}。
 * 返回字段：ok（ok）、error（错误）、node（节点）、template（模板）、package（包）。
 * 分支条件：!state；满足时进入对应处理路径。
 */
export function addAuthoredComponentToRuntime({
  parsedInterface,
  displayName,
  category = '仿真模块',
  geometry = 'rect',
  slotName = '',
  slotKind = 'output_signal',
  x,
  y
} = {}) {
  /**
   * Add authored component to runtime.
   * Return case: an object with ok, error.
   * Return case: an object with ok, node, template, package.
   * Early exit when !state: an object with ok, error.
   * Delegates to runtimeState, clone, buildDefaultParsedInterface.
   * Delegates to slug, firstOutputSignal, addFaultSlotToComponentTemplate.
   * Delegates to createComponentTemplateFromPython, text, currentNodes.
   */
  const state = runtimeState();
  if (!state) {
    return { ok: false, error: 'missing-runtime-state' };
  }

  const safeParsed = parsedInterface?.entryFunction
    ? clone(parsedInterface)
    : buildDefaultParsedInterface({ displayName });
  const templateId = slug(safeParsed.moduleName || displayName, 'custom-component');
  const signal = firstOutputSignal(safeParsed, templateId);
  const slotId = `${templateId}-${slug(signal.signalId, 'output')}-fault-slot`;
  const template = addFaultSlotToComponentTemplate(
    createComponentTemplateFromPython({
      templateId,
      displayName: text(displayName, safeParsed.description || templateId),
      category,
      geometry,
      parsedInterface: safeParsed
    }),
    {
      slotId,
      slotName: text(slotName, `${signal.name}故障位`),
      displayName: text(slotName, `${signal.name}故障位`),
      kind: slotKind,
      signalId: signal.signalId,
      allowedFaultTypeIds: []
    }
  );

  const existingIds = new Set(currentNodes(state).map((node) => node.id));
  const nodeId = nextUniqueId(`node-${templateId}`, existingIds);
  const node = createNodeFromComponentTemplate(template, {
    id: nodeId,
    x: Number.isFinite(x) ? x : 260 + existingIds.size * 36,
    y: Number.isFinite(y) ? y : 220 + existingIds.size * 18
  });

  const pkg = ensureAuthoringPackage(state);
  const nextNodes = [...arrayOrEmpty(pkg.systemModel.nodes), node];
  const capabilityEntry = makeCapabilityEntry(node);
  const nextCapabilityMap = [
    ...arrayOrEmpty(pkg.faultCapabilityMap).filter((entry) => !(entry.targetKind === 'node' && entry.targetId === node.id)),
    capabilityEntry
  ];
  const nextPkg = {
    ...pkg,
    componentTemplates: upsertById(pkg.componentTemplates, template, 'templateId'),
    systemModel: {
      ...pkg.systemModel,
      nodes: nextNodes,
      edges: currentEdges(state)
    },
    faultCapabilityMap: nextCapabilityMap
  };

  commitPackage(state, nextPkg);
  refreshRuntime(node.id);
  return { ok: true, node, template, package: nextPkg };
}

/**
 * 默认参数结构定义（defaultParameterSchema）。
 * @param runtimeBehavior 运行态行为。
 * @param defaults 默认值集合；省略时使用 {}。
 * 返回字段：rate（速率）、start（启动）、duration（持续时间）、amplitude（幅度）、probability（probability）、lock_value（lock值）、scale（缩放）、bias（偏置）。
 * 分支条件：runtimeBehavior === 'drift'；满足时进入对应处理路径。
 * 分支条件：runtimeBehavior === 'noise'；满足时进入对应处理路径。
 * 后续分支条件：runtimeBehavior === 'intermittent'；按函数中的先后顺序参与处理。
 * 后续分支条件：runtimeBehavior === 'lock'；按函数中的先后顺序参与处理。
 * 后续分支条件：runtimeBehavior === 'tamper'；按函数中的先后顺序参与处理。
 */
function defaultParameterSchema(runtimeBehavior, defaults = {}) {
  /**
   * Coordinate default parameter schema.
   * Return case: an object with rate, start, duration.
   * Return case: an object with amplitude, start, duration.
   * Return case: an object with probability, start, duration.
   * Return case: an object with lock_value, start, duration.
   * Early exit when runtimeBehavior === 'drift': an object with rate, start, duration.
   * Early exit when runtimeBehavior === 'noise': an object with amplitude, start, duration.
   * Early exit when runtimeBehavior === 'intermittent': an object with probability, start, duration.
   */
  const start = { type: 'number', default: Number(defaults.start ?? 0) };
  const duration = { type: 'number', default: defaults.duration ?? '' };
  if (runtimeBehavior === 'drift') {
    return { rate: { type: 'number', default: Number(defaults.rate ?? 0.01) }, start, duration };
  }
  if (runtimeBehavior === 'noise') {
    return { amplitude: { type: 'number', default: Number(defaults.amplitude ?? 0.1) }, start, duration };
  }
  if (runtimeBehavior === 'intermittent') {
    return { probability: { type: 'number', default: Number(defaults.probability ?? 0.1) }, start, duration };
  }
  if (runtimeBehavior === 'lock') {
    return { lock_value: { type: 'number', default: Number(defaults.lock_value ?? 0) }, start, duration };
  }
  if (runtimeBehavior === 'tamper') {
    return { scale: { type: 'number', default: Number(defaults.scale ?? 1) }, start, duration };
  }
  return { bias: { type: 'number', default: Number(defaults.bias ?? 0.1) }, start, duration };
}

/**
 * 确保能力目标（ensureCapabilityTarget）。
 * @param pkg 包。
 * @param target 目标。
 * 返回字段：faultCapabilityMap（故障Capability映射）、systemModel（系统模型）。
 */
function ensureCapabilityTarget(pkg, target) {
  /**
   * Ensure capability target.
   * Return case: an object with faultCapabilityMap, systemModel; spread fields preserve the supplied base record.
   * Delegates to arrayOrEmpty, capabilityMap.findIndex, capabilityMap.map.
   * Delegates to targets.map.
   */
  const targetKind = target.targetKind || 'node';
  const targetId = target.targetId;
  const slotId = target.slotId || 'default-fault-slot';
  const slot = {
    slotId,
    slotName: target.slotName || target.slotDisplayName || slotId,
    displayName: target.slotName || target.slotDisplayName || slotId,
    kind: target.slotKind || 'output_signal',
    signalId: target.signalId || '',
    allowedFaultTypeIds: []
  };
  const capabilityMap = arrayOrEmpty(pkg.faultCapabilityMap);
  const capabilityIndex = capabilityMap.findIndex((entry) => entry.targetKind === targetKind && entry.targetId === targetId);
  const nextCapabilityMap = capabilityIndex === -1
    ? [...capabilityMap, {
      targetKind,
      targetId,
      targetName: target.targetName || targetId,
      faultSlots: [slot]
    }]
    : capabilityMap.map((entry, index) => {
      /**
       * Callback for capabilityMap.map within ensureCapabilityTarget.
       * @param entry Entry supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns the entry value.
       * @returns an object with targetName, faultSlots; spread fields preserve the supplied base record.
       * Early exit when index !== capabilityIndex: the entry value.
       * Delegates to arrayOrEmpty, slots.some.
       */
      if (index !== capabilityIndex) return entry;
      const slots = arrayOrEmpty(entry.faultSlots);
      return {
        ...entry,
        targetName: entry.targetName || target.targetName || targetId,
        faultSlots: slots.some((item) => item.slotId === slotId) ? slots : [...slots, slot]
      };
    });

  const section = targetKind === 'edge' ? 'edges' : 'nodes';
  const targets = arrayOrEmpty(pkg.systemModel?.[section]);
  const nextTargets = targets.map((item) => {
    /**
     * Callback for targets.map within ensureCapabilityTarget.
     * @param item Item supplied by the caller.
     * @returns the item value.
     * @returns an object with faultSlots; spread fields preserve the supplied base record.
     * Early exit when item.id !== targetId: the item value.
     * Delegates to arrayOrEmpty, slots.some.
     */
    if (item.id !== targetId) return item;
    const slots = arrayOrEmpty(item.faultSlots);
    return {
      ...item,
      faultSlots: slots.some((existing) => existing.slotId === slotId) ? slots : [...slots, slot]
    };
  });

  return {
    ...pkg,
    faultCapabilityMap: nextCapabilityMap,
    systemModel: {
      ...pkg.systemModel,
      [section]: nextTargets
    }
  };
}

/**
 * 添加已编制故障转换为运行态（addAuthoredFaultToRuntime）。
 * @param { target, faultId, displayName, layer = 'electrical', faultClass = '自定义故障', runtimeBehavio 按字段解构的输入；省略时使用 {}。
 * 返回字段：ok（ok）、error（错误）、faultType（故障类型）、package（包）。
 * 分支条件：!state；满足时进入对应处理路径。
 * 分支条件：!target?.targetId || !target?.slotId；满足时进入对应处理路径。
 */
export function addAuthoredFaultToRuntime({
  target,
  faultId,
  displayName,
  layer = 'electrical',
  faultClass = '自定义故障',
  runtimeBehavior = 'bias',
  parameters = {}
} = {}) {
  /**
   * Add authored fault to runtime.
   * Return case: an object with ok, error.
   * Return case: an object with ok, faultType, package.
   * Early exit when !state: an object with ok, error.
   * Early exit when !target?.targetId || !target?.slotId: an object with ok, error.
   * Delegates to runtimeState, slug, Date.now.
   * Delegates to createFaultType, text, defaultParameterSchema.
   * Delegates to ensureCapabilityTarget, ensureAuthoringPackage, objectOrEmpty.
   */
  const state = runtimeState();
  if (!state) {
    return { ok: false, error: 'missing-runtime-state' };
  }
  if (!target?.targetId || !target?.slotId) {
    return { ok: false, error: 'missing-target-slot' };
  }

  const id = slug(faultId || displayName, `custom-fault-${Date.now()}`);
  const faultType = createFaultType({
    id,
    displayName: text(displayName, id),
    layer,
    faultClass,
    runtimeBehavior,
    formula: '',
    parameters: defaultParameterSchema(runtimeBehavior, parameters)
  });

  const pkg = ensureCapabilityTarget(ensureAuthoringPackage(state), {
    ...objectOrEmpty(target),
    targetKind: target.targetKind || 'node'
  });
  const withCatalog = {
    ...pkg,
    faultTypeCatalog: upsertById(pkg.faultTypeCatalog, faultType)
  };
  const nextPkg = attachFaultTypeToTargetSlot(withCatalog, {
    targetKind: target.targetKind || 'node',
    targetId: target.targetId,
    slotId: target.slotId,
    faultTypeId: faultType.id
  });

  commitPackage(state, nextPkg);
  refreshRuntime(target.targetKind === 'node' ? target.targetId : '');
  return { ok: true, faultType, package: nextPkg };
}

/**
 * 查找能力条目（findCapabilityEntry）。
 * @param state 状态。
 * @param targetKind 目标类别。
 * @param targetId 目标标识。
 * 返回路径：arrayOrEmpty(state?.activeModelPackage?.faultCapabilityMap).find( (entry) => entry.targetKind === targetKind && entry.ta。
 */
function findCapabilityEntry(state, targetKind, targetId) {
  /**
   * Find capability entry.
   * Return case: arrayOrEmpty(state?.activeModelPackage?.faultCapabilityMap).find( (entry) => entry.targetKind === ta.
   * Delegates to arrayOrEmpty.
   */
  return arrayOrEmpty(state?.activeModelPackage?.faultCapabilityMap).find(
    (entry) => entry.targetKind === targetKind && entry.targetId === targetId
  ) ?? null;
}

/**
 * 获取所选目标面向故障编制（getSelectedTargetForFaultAuthoring）。
 * 返回字段：targetKind（目标类别）、targetId（目标标识）、targetName（目标名称）、slotId（slot标识）、slotName（slot名称）、slotKind（slot类别）、signalId（信号标识）。
 * 返回路径：null。
 * 分支条件：!state；满足时进入对应处理路径。
 * 分支条件：!targetId；满足时进入对应处理路径。
 * 后续分支条件：!target；按函数中的先后顺序参与处理。
 * 后续分支条件：!slot；按函数中的先后顺序参与处理。
 */
function getSelectedTargetForFaultAuthoring() {
  /**
   * Resolve selected target for fault authoring.
   * Return case: null.
   * Return case: an object with targetKind, targetId, targetName, slotId, slotName, slotKind, signalId.
   * Early exit when !state: null.
   * Early exit when !targetId: null.
   * Early exit when !target: null.
   * Delegates to runtimeState, currentEdges, currentNodes.
   * Delegates to findCapabilityEntry, arrayOrEmpty.
   */
  const state = runtimeState();
  if (!state) return null;
  const targetKind = state.selEdge ? 'edge' : 'node';
  const targetId = state.selEdge || state.selBlk || '';
  if (!targetId) return null;
  const target = targetKind === 'edge'
    ? currentEdges(state).find((edge) => edge.id === targetId)
    : currentNodes(state).find((node) => node.id === targetId);
  if (!target) return null;
  const capability = findCapabilityEntry(state, targetKind, targetId);
  const slot = arrayOrEmpty(target.faultSlots)[0] ?? arrayOrEmpty(capability?.faultSlots)[0] ?? null;
  if (!slot) return null;

  return {
    targetKind,
    targetId,
    targetName: target.props?.name || target.name || capability?.targetName || targetId,
    slotId: slot.slotId,
    slotName: slot.slotName || slot.displayName || slot.slotId,
    slotKind: slot.kind,
    signalId: slot.signalId
  };
}

/**
 * 打开故障编制面向所选目标（openFaultAuthoringForSelectedTarget）。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!target；满足时进入对应处理路径。
 * 外部交互：window.dispatchEvent。
 */
export function openFaultAuthoringForSelectedTarget() {
  /**
   * Open fault authoring for selected target.
   * Return case: false.
   * Return case: true.
   * Early exit when !target: false.
   * Delegates to getSelectedTargetForFaultAuthoring, window.dispatchEvent.
   */
  const target = getSelectedTargetForFaultAuthoring();
  if (!target) {
    return false;
  }
  window.dispatchEvent(new CustomEvent('gz:open-fault-authoring', {
    detail: { target }
  }));
  return true;
}

if (typeof window !== 'undefined') {
  window.__GZ_AUTHORING_RUNTIME__ = {
    ...(window.__GZ_AUTHORING_RUNTIME__ ?? {}),
    addAuthoredComponentToRuntime,
    addAuthoredFaultToRuntime,
    openFaultAuthoringForSelectedTarget
  };
}
