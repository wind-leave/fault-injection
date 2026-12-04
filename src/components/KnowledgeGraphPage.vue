<script setup>// 模块定位：src/components/KnowledgeGraphPage.vue。
// 依赖入口：vue、../services/knowledgeGraphLayout.js、../services/knowledgeGraphExportService.js、../services/workbenchSnapshotService.js。
// 视图边界：包含组件模板；scoped 样式仅匹配本组件标记的元素。

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  KNOWLEDGE_GRAPH_NODE_KINDS,
  KNOWLEDGE_GRAPH_RELATION_LABELS,
  createKnowledgeGraphLayout,
  createMaintenanceKnowledgeGraphLayout,
  createSpecificationKnowledgeGraphLayout,
  getKnowledgeGraphNodeKindLabel
} from '../services/knowledgeGraphLayout.js';
import { exportKnowledgeGraphSvg } from '../services/knowledgeGraphExportService.js';
import { createWorkbenchSnapshot } from '../services/workbenchSnapshotService.js';

/**
 * 判断打开（isOpen）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const isOpen = ref(false);
/**
 * 图（graph）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const graph = ref(null);
/**
 * 所选节点键（selectedNodeKey）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const selectedNodeKey = ref('');
/**
 * expandedSpecification设备标识（expandedSpecificationDeviceId）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const expandedSpecificationDeviceId = ref('');
/**
 * expandedMaintenance故障标识（expandedMaintenanceFaultId）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const expandedMaintenanceFaultId = ref('');
/**
 * 视图模式（viewMode）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const viewMode = ref('entity');
/**
 * 节点类别滤波（nodeKindFilter）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const nodeKindFilter = ref('all');
/**
 * 关系类型滤波（relationTypeFilter）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const relationTypeFilter = ref('all');
/**
 * 查询（query）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const query = ref('');
/**
 * show负可检测性（showNegativeDetectability）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const showNegativeDetectability = ref(false);
/**
 * show关系标签集合（showRelationLabels）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const showRelationLabels = ref(false);
/**
 * 视口（viewport）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const viewport = ref({ x: 0, y: 0, scale: 1 });
/**
 * svg引用（svgRef）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const svgRef = ref(null);
/**
 * 视口分组引用（viewportGroupRef）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const viewportGroupRef = ref(null);
/**
 * 导出状态（exportStatus）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const exportStatus = ref('');
/**
 * phenomenonDrafts（phenomenonDrafts）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const phenomenonDrafts = ref({});
/**
 * phenomenonNotices（phenomenonNotices）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const phenomenonNotices = ref({});
/**
 * specificationDrafts（specificationDrafts）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const specificationDrafts = ref({ operationRequirements: '', allowedInstruments: '' });
/**
 * specificationNotices（specificationNotices）。
 * 初始化来源：ref；调用结果作为该变量的初始值。
 */
const specificationNotices = ref({});
/**
 * 平移状态（panState）。
 * 初始值：null。
 */
let panState = null;

/**
 * entity节点Kinds（entityNodeKinds）。
 * 初始值：new Set(['component', 'signalEdge'])。
 */
const entityNodeKinds = new Set(['component', 'signalEdge']);
/**
 * entity关系类型集合（entityRelationTypes）。
 * 初始值：new Set(['OUTPUTS_TO', 'INPUTS_TO'])。
 */
const entityRelationTypes = new Set(['OUTPUTS_TO', 'INPUTS_TO']);
/**
 * maintenance基础节点Kinds（maintenanceBaseNodeKinds）。
 * 初始值：new Set(['fault', 'measurementPoint'])。
 */
const maintenanceBaseNodeKinds = new Set(['fault', 'measurementPoint']);
/**
 * maintenance节点Kinds（maintenanceNodeKinds）。
 * 初始值：new Set(['fault', 'component', 'signalEdge', 'measurementPoint', 'phenomenon'])。
 */
const maintenanceNodeKinds = new Set(['fault', 'component', 'signalEdge', 'measurementPoint', 'phenomenon']);
/**
 * specification节点Kinds（specificationNodeKinds）。
 * 初始值：new Set(['component', 'operationRequirement', 'measurementInstrument'])。
 */
const specificationNodeKinds = new Set(['component', 'operationRequirement', 'measurementInstrument']);
/**
 * specification字段集合（specificationFields）。
 * 按声明顺序保存 2 个初始条目；消费者可据此保持配置顺序。
 */
const specificationFields = [
  { field: 'operationRequirements', kind: 'operationRequirement', relation: 'REQUIRES_OPERATION', label: '操作要求', placeholder: '例如：断电后检查输入端子' },
  { field: 'allowedInstruments', kind: 'measurementInstrument', relation: 'ALLOWS_INSTRUMENT', label: '允许使用的测量仪器', placeholder: '例如：数字万用表' }
];

/**
 * with设备Specification节点集合（withDeviceSpecificationNodes）。
 * @param source 源。
 * @param selectedDeviceId 所选设备标识；省略时使用 ''。
 * 返回字段：nodes（节点集合）、relations（relations）。
 */
function withDeviceSpecificationNodes(source, selectedDeviceId = '') {
  /**
   * Coordinate with device specification nodes.
   * Return case: an object with nodes, relations; spread fields preserve the supplied base record.
   * Delegates to nodes.filter.
   */
  const nodes = [...(Array.isArray(source.nodes) ? source.nodes : [])];
  const relations = [...(Array.isArray(source.relations) ? source.relations : [])];
  nodes.filter((node) => node.kind === 'component' && (!selectedDeviceId || node.id === selectedDeviceId))
    .forEach((device) => {
      /**
       * Callback within withDeviceSpecificationNodes for the enclosing operation.
       * @param device Device supplied by the caller.
       * Delegates to specificationFields.forEach.
       */
      specificationFields.forEach(({ field, kind, relation }) => {
        /**
         * Callback for specificationFields.forEach within withDeviceSpecificationNodes.
         * @param { field, kind, relation } { field, kind, relation } supplied by the caller.
         */
        (Array.isArray(device[field]) ? device[field] : []).forEach((value, index) => {
          /**
           * Callback within withDeviceSpecificationNodes for the enclosing operation.
           * @param value Value supplied for normalization, formatting or assignment.
           * @param index Zero-based position in the current sequence.
           * @returns undefined.
           * Early exit when !label: undefined.
           * Updates member state: nodes, relations.
           * Delegates to nodes.push, relations.push.
           */
          const label = String(value ?? '').trim();
          if (!label) return;
          const id = JSON.stringify([device.id, kind, index]);
          nodes.push({ kind, id, label, deviceId: device.id, itemOrder: index });
          relations.push({ type: relation, source: { kind: 'component', id: device.id }, target: { kind, id } });
        });
      });
    });
  return { ...source, nodes, relations };
}

/**
 * 应用设备Specifications（applyDeviceSpecifications）。
 * @param source 源。
 * 返回字段：nodes（节点集合）。
 * 返回路径：source。
 * 分支条件：!saved || !Array.isArray(source?.nodes)；满足时进入对应处理路径。
 */
function applyDeviceSpecifications(source) {
  /**
   * Apply device specifications.
   * Return case: the source value.
   * Return case: an object with nodes; spread fields preserve the supplied base record.
   * Early exit when !saved || !Array.isArray(source?.nodes): the source value.
   * Delegates to source.nodes.map.
   */
  const saved = window.__GZ_STATE__?.diagnosticModel?.deviceSpecifications;
  if (!saved || !Array.isArray(source?.nodes)) return source;
  return {
    ...source,
    nodes: source.nodes.map((node) => {
      /**
       * Callback for source.nodes.map within applyDeviceSpecifications.
       * @param node Component or canvas-node record.
       * @returns the node value.
       * @returns an object with operationRequirements, allowedInstruments; spread fields preserve the supplied base record.
       * Early exit when node?.kind !== 'component' || !saved[node.id]: the node value.
       */
      if (node?.kind !== 'component' || !saved[node.id]) return node;
      const specification = saved[node.id];
      return {
        ...node,
        operationRequirements: Array.isArray(specification.operationRequirements) ? specification.operationRequirements : [],
        allowedInstruments: Array.isArray(specification.allowedInstruments) ? specification.allowedInstruments : []
      };
    })
  };
}

/**
 * 保存设备SpecificationDirectly（saveDeviceSpecificationDirectly）。
 * @param deviceId 设备标识。
 * @param field 字段。
 * @param entries 条目集合。
 * 返回字段：ok（ok）、message（消息）、entries（条目集合）、persisted（persisted）。
 * 分支条件：!state || !graph.value?.nodes?.some((node) => node.kind === 'component' && node.id === deviceId)；满足时进入对应处理路径。
 * 分支条件：!specificationFields.some((item) => item.field === field)；满足时进入对应处理路径。
 * 外部交互：window.localStorage.setItem、window.dispatchEvent。
 * 后续分支条件：normalized.some((entry) => entry.length > 160)；按函数中的先后顺序参与处理。
 * 成员写入：state.diagnosticModel、graph.value、state.diagnosticKnowledgeGraph；调用时需考虑这些状态变更。
 */
function saveDeviceSpecificationDirectly(deviceId, field, entries) {
  /**
   * Save device specification directly.
   * Return case: an object with ok, message.
   * Return case: an object with ok, entries, persisted.
   * Early exit when !state || !graph.value?.nodes?.some((node) => node.kind === 'component' && node.id === deviceId): an object with ok, message.
   * Early exit when !specificationFields.some((item) => item.field === field): an object with ok, message.
   * Early exit when normalized.some((entry) => entry.length > 160): an object with ok, message.
   * Updates member state: state.diagnosticModel, graph.value, state.diagnosticKnowledgeGraph.
   * Delegates to graph.value.nodes.some, specificationFields.some, entries.map.
   * Delegates to normalized.some, window.localStorage.setItem, createWorkbenchSnapshot.
   * Delegates to applyDeviceSpecifications, window.dispatchEvent.
   */
  const state = window.__GZ_STATE__;
  if (!state || !graph.value?.nodes?.some((node) => node.kind === 'component' && node.id === deviceId)) {
    return { ok: false, message: '设备模型尚未就绪，请重新打开图谱。' };
  }
  if (!specificationFields.some((item) => item.field === field)) {
    return { ok: false, message: '请选择操作要求或测量仪器。' };
  }
  const normalized = [...new Set(entries.map((entry) => String(entry ?? '').trim()).filter(Boolean))];
  if (normalized.some((entry) => entry.length > 160)) {
    return { ok: false, message: '每条内容不能超过 160 个字符。' };
  }
  const currentModel = state.diagnosticModel && typeof state.diagnosticModel === 'object' ? state.diagnosticModel : {};
  const currentSpecifications = currentModel.deviceSpecifications && typeof currentModel.deviceSpecifications === 'object'
    ? currentModel.deviceSpecifications : {};
  const currentDevice = currentSpecifications[deviceId] && typeof currentSpecifications[deviceId] === 'object'
    ? currentSpecifications[deviceId] : {};
  state.diagnosticModel = {
    ...currentModel,
    deviceSpecifications: {
      ...currentSpecifications,
      [deviceId]: { ...currentDevice, [field]: normalized }
    }
  };
  let persisted = false;
  try {
    window.localStorage.setItem('gz-workbench-system-model', JSON.stringify(createWorkbenchSnapshot(state)));
    persisted = true;
  } catch (error) {
    console.warn('Failed to persist device specifications', error);
  }
  graph.value = applyDeviceSpecifications(graph.value);
  state.diagnosticKnowledgeGraph = graph.value;
  window.dispatchEvent(new CustomEvent('gz:knowledge-graph-updated', { detail: { graph: graph.value } }));
  return { ok: true, entries: normalized, persisted };
}
/**
 * 可见状态LegendKinds（visibleLegendKinds）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const visibleLegendKinds = computed(() => KNOWLEDGE_GRAPH_NODE_KINDS.filter((kind) => layout.value.kinds.includes(kind.value)));
/**
 * filterable节点Kinds（filterableNodeKinds）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const filterableNodeKinds = computed(() => KNOWLEDGE_GRAPH_NODE_KINDS.filter((kind) =>
  viewMode.value === 'entity' ? entityNodeKinds.has(kind.value)
    : viewMode.value === 'maintenance' ? maintenanceNodeKinds.has(kind.value)
      : viewMode.value === 'specification' ? specificationNodeKinds.has(kind.value)
        : layout.value.kinds.includes(kind.value)
));
/**
 * focused图（focusedGraph）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const focusedGraph = computed(() => {
  /**
   * Callback for computed.
   * @returns the result of withDeviceSpecificationNodes or the source value.
   * @returns an object with nodes, relations; spread fields preserve the supplied base record.
   * Early exit when viewMode.value === 'entity': an object with nodes, relations; spread fields preserve the supplied base record.
   * Updates member state: relations.
   * Delegates to withDeviceSpecificationNodes, sourceNodes.filter, baseNodes.filter.
   */
  const source = graph.value && typeof graph.value === 'object' ? graph.value : { nodes: [], relations: [] };
  if (viewMode.value === 'propagation') {
    const selectedDeviceId = expandedSpecificationDeviceId.value;
    return selectedDeviceId ? withDeviceSpecificationNodes(source, selectedDeviceId) : source;
  }
  if (viewMode.value === 'entity') return {
    ...source,
    nodes: (Array.isArray(source.nodes) ? source.nodes : []).filter((node) => entityNodeKinds.has(node?.kind)),
    relations: (Array.isArray(source.relations) ? source.relations : []).filter((relation) =>
      entityRelationTypes.has(relation?.type)
      && (
        (relation.type === 'OUTPUTS_TO' && relation.source?.kind === 'component' && relation.target?.kind === 'signalEdge')
        || (relation.type === 'INPUTS_TO' && relation.source?.kind === 'signalEdge' && relation.target?.kind === 'component')
      )
    )
  };
  if (viewMode.value === 'specification') {
    return withDeviceSpecificationNodes({
      ...source,
      nodes: (Array.isArray(source.nodes) ? source.nodes : []).filter((node) => node?.kind === 'component'),
      relations: []
    });
  }
  if (viewMode.value === 'maintenance') {
    const sourceNodes = Array.isArray(source.nodes) ? source.nodes : [];
    const sourceRelations = Array.isArray(source.relations) ? source.relations : [];
    const baseNodes = sourceNodes.filter((node) => maintenanceBaseNodeKinds.has(node?.kind));
    const faultIds = new Set(baseNodes.filter((node) => node.kind === 'fault').map((node) => node.id));
    const targetRelations = sourceRelations.filter((relation) =>
      (relation?.type === 'OCCURS_ON' || relation?.type === 'RESOLVED_BY_REPLACING')
      && relation.source?.kind === 'fault'
      && faultIds.has(relation.source.id)
      && entityNodeKinds.has(relation.target?.kind)
    );
    const entityKeys = new Set(targetRelations.map((relation) => `${relation.target.kind}:${relation.target.id}`));
    const nodes = [
      ...baseNodes,
      ...sourceNodes.filter((node) => entityKeys.has(`${node?.kind}:${node?.id}`))
    ];
    const relations = sourceRelations.filter((relation) =>
      relation?.type === 'DETECTABILITY'
      && relation.detectable === true
      && relation.source?.kind === 'fault'
      && relation.target?.kind === 'measurementPoint'
    );
    relations.push(...targetRelations);
    relations.push(...sourceRelations.filter((relation) =>
      entityRelationTypes.has(relation?.type)
      && entityKeys.has(`${relation.source?.kind}:${relation.source?.id}`)
      && entityKeys.has(`${relation.target?.kind}:${relation.target?.id}`)
    ));
    const selectedFaultId = expandedMaintenanceFaultId.value;
    if (selectedFaultId) {
      relations.filter((relation) => relation.source.id === selectedFaultId).forEach((relation) => {
        /**
         * Callback for the enclosing operation.
         * @param relation Relation supplied by the caller.
         */
        (Array.isArray(relation.phenomena) ? relation.phenomena : []).forEach((value, index) => {
          /**
           * Callback for the enclosing operation.
           * @param value Value supplied for normalization, formatting or assignment.
           * @param index Zero-based position in the current sequence.
           * @returns undefined.
           * Early exit when !label: undefined.
           * Updates member state: nodes, relations.
           * Delegates to nodes.push, relations.push.
           */
          const label = String(value ?? '').trim();
          if (!label) return;
          const phenomenonId = JSON.stringify([selectedFaultId, relation.target.id, index]);
          nodes.push({ kind: 'phenomenon', id: phenomenonId, label, faultId: selectedFaultId, pointId: relation.target.id, phenomenonOrder: index });
          relations.push({
            type: 'MANIFESTS_AS',
            source: { kind: 'measurementPoint', id: relation.target.id },
            target: { kind: 'phenomenon', id: phenomenonId }
          });
        });
      });
    }
    return { ...source, nodes, relations };
  }
  return { nodes: [], relations: [] };
});
/**
 * 布局（layout）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const layout = computed(() => viewMode.value === 'maintenance'
  ? createMaintenanceKnowledgeGraphLayout(focusedGraph.value)
  : viewMode.value === 'specification'
    ? createSpecificationKnowledgeGraphLayout(focusedGraph.value)
  : createKnowledgeGraphLayout(focusedGraph.value));
/**
 * 节点按键（nodeByKey）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const nodeByKey = computed(() => new Map(layout.value.nodes.map((node) => [node.key, node])));
/**
 * 关系类型集合（relationTypes）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const relationTypes = computed(() => [...new Set(layout.value.relations.map((relation) => relation.type))].sort());
/**
 * 规范化后的查询（normalizedQuery）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const normalizedQuery = computed(() => query.value.trim().toLocaleLowerCase('zh-CN'));
/**
 * 可见状态节点集合（visibleNodes）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const visibleNodes = computed(() => layout.value.nodes.filter((node) => {
  /**
   * Callback for layout.value.nodes.filter.
   * @param node Component or canvas-node record.
   * @returns false.
   * @returns true.
   * Early exit when nodeKindFilter.value !== 'all' && node.kind !== nodeKindFilter.value: false.
   * Delegates to getKnowledgeGraphNodeKindLabel.
   */
  if (nodeKindFilter.value !== 'all' && node.kind !== nodeKindFilter.value) return false;
  if (!normalizedQuery.value) return true;
  return `${node.label} ${node.id} ${getKnowledgeGraphNodeKindLabel(node.kind)}`
    .toLocaleLowerCase('zh-CN')
    .includes(normalizedQuery.value);
}));
/**
 * 可见状态节点键集合（visibleNodeKeys）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const visibleNodeKeys = computed(() => new Set(visibleNodes.value.map((node) => node.key)));
/**
 * 可见状态关系集合（visibleRelations）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const visibleRelations = computed(() => layout.value.relations.filter((relation) => {
  /**
   * Callback for layout.value.relations.filter.
   * @param relation Relation supplied by the caller.
   * @returns false.
   * @returns true.
   * Early exit when !visibleNodeKeys.value.has(relation.sourceKey) || !visibleNodeKeys.value.has(relation.targetKey): false.
   * Delegates to visibleNodeKeys.value.has.
   */
  if (!visibleNodeKeys.value.has(relation.sourceKey) || !visibleNodeKeys.value.has(relation.targetKey)) return false;
  if (relationTypeFilter.value !== 'all' && relation.type !== relationTypeFilter.value) return false;
  if (relation.type === 'DETECTABILITY' && relation.detectable === false && !showNegativeDetectability.value) return false;
  return true;
}));
/**
 * 可见状态关系标识集合（visibleRelationIds）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const visibleRelationIds = computed(() => new Set(visibleRelations.value.map((relation) => relation.id)));
/**
 * 所选节点（selectedNode）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const selectedNode = computed(() => nodeByKey.value.get(selectedNodeKey.value) || null);
/**
 * 所选关系集合（selectedRelations）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const selectedRelations = computed(() => {
  /**
   * Callback for computed.
   * @returns an empty array.
   * @returns the entries that satisfy the filter.
   * Early exit when !selectedNode.value: an empty array.
   * Delegates to layout.value.relations.filter.
   */
  if (!selectedNode.value) return [];
  return layout.value.relations.filter((relation) =>
    relation.sourceKey === selectedNode.value.key || relation.targetKey === selectedNode.value.key
  );
});
/**
 * 所选Maintenance点集合（selectedMaintenancePoints）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const selectedMaintenancePoints = computed(() => {
  /**
   * Callback for computed.
   * @returns an empty array.
   * @returns layout.value.relations .filter((relation) => relation.type === 'DETECTABILITY' && relation.detectabl.
   * Early exit when viewMode.value !== 'maintenance' || selectedNode.value?.kind !== 'fault': an empty array.
   * Delegates to layout.value.relations.filter.
   */
  if (viewMode.value !== 'maintenance' || selectedNode.value?.kind !== 'fault') return [];
  return layout.value.relations
    .filter((relation) => relation.type === 'DETECTABILITY'
      && relation.detectable === true
      && relation.sourceKey === selectedNode.value.key)
    .map((relation) => {
      const point = nodeByKey.value.get(relation.targetKey);
      return point ? { id: point.id, code: point.pointCode || '', label: point.label, phenomena: relation.phenomena || [] } : null;
    })
    .filter(Boolean);
});
/**
 * 所选属性集合（selectedProperties）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const selectedProperties = computed(() => {
  /**
   * Callback for computed.
   * @returns an empty array.
   * @returns Object.entries(selectedNode.value) .filter(([key, value]) => !ignored.has(key) && value !== '' && va.
   * Early exit when !selectedNode.value: an empty array.
   */
  if (!selectedNode.value) return [];
  const ignored = new Set(['id', 'kind', 'key', 'label', 'degree', 'x', 'y']);
  return Object.entries(selectedNode.value)
    .filter(([key, value]) => !ignored.has(key) && value !== '' && value !== null && value !== undefined && typeof value !== 'object')
    .map(([key, value]) => ({ key, value: String(value) }));
});
/**
 * connected节点键集合（connectedNodeKeys）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const connectedNodeKeys = computed(() => {
  /**
   * Callback for computed.
   * @returns the keys value.
   * Early exit when !selectedNode.value: the keys value.
   * Updates member state: keys.
   * Delegates to keys.add, selectedRelations.value.forEach, layout.value.relations.forEach.
   */
  const keys = new Set();
  if (!selectedNode.value) return keys;
  keys.add(selectedNode.value.key);
  selectedRelations.value.forEach((relation) => {
    keys.add(relation.sourceKey);
    keys.add(relation.targetKey);
  });
  if (viewMode.value === 'maintenance') {
    layout.value.relations.forEach((relation) => {
      if (relation.type === 'MANIFESTS_AS' && keys.has(relation.sourceKey)) keys.add(relation.targetKey);
    });
  }
  return keys;
});
/**
 * 视口Transform（viewportTransform）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const viewportTransform = computed(() => `translate(${viewport.value.x} ${viewport.value.y}) scale(${viewport.value.scale})`);
/**
 * 图Summary（graphSummary）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const graphSummary = computed(() => ({
  totalNodeCount: Array.isArray(graph.value?.nodes) ? graph.value.nodes.length : 0,
  totalRelationCount: Array.isArray(graph.value?.relations) ? graph.value.relations.length : 0,
  nodeCount: layout.value.nodes.length,
  relationCount: layout.value.relations.length,
  visibleNodeCount: visibleNodes.value.length,
  visibleRelationCount: visibleRelations.value.length
}));
/**
 * 诊断ConditionSummary（diagnosticConditionSummary）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const diagnosticConditionSummary = computed(() => graph.value?.diagnosticContext?.summary || '未配置诊断工况参数');
/**
 * 视图说明（viewDescription）。
 * 初始化来源：computed；调用结果作为该变量的初始值。
 */
const viewDescription = computed(() => viewMode.value === 'entity'
  ? '实体图谱 · 设备与连线的输入/输出关系'
  : viewMode.value === 'maintenance'
    ? '维修概念图谱 · 故障、设备与连线、测点及现象'
    : viewMode.value === 'specification'
      ? '规范细则图谱 · 设备的操作要求和允许使用的测量仪器'
      : '故障传播图谱 · 全部节点与关系');

/**
 * 关系标签（relationLabel）。
 * @param type 类型。
 * 返回路径：KNOWLEDGE_GRAPH_RELATION_LABELS[type] || type。
 */
function relationLabel(type) {
  /**
   * Coordinate relation label.
   * Return case: KNOWLEDGE_GRAPH_RELATION_LABELS[type] || type.
   */
  return KNOWLEDGE_GRAPH_RELATION_LABELS[type] || type;
}

/**
 * 节点类别标签（nodeKindLabel）。
 * @param kind 类别。
 * 返回路径：getKnowledgeGraphNodeKindLabel(kind)。
 */
function nodeKindLabel(kind) {
  /**
   * Coordinate node kind label.
   * Return case: the result of getKnowledgeGraphNodeKindLabel.
   * Delegates to getKnowledgeGraphNodeKindLabel.
   */
  return getKnowledgeGraphNodeKindLabel(kind);
}

/**
 * 节点Glyph（nodeGlyph）。
 * @param kind 类别。
 * 返回路径：({ fault: 'F', component: 'D', signalEdge: 'L', measurementPoint: 'M', phenomenon: '现', operationRequirement: '规', measu。
 */
function nodeGlyph(kind) {
  /**
   * Coordinate node glyph.
   * Return case: ({ fault: 'F', component: 'D', signalEdge: 'L', measurementPoint: 'M', phenomenon: '现', operationReq.
   */
  return ({ fault: 'F', component: 'D', signalEdge: 'L', measurementPoint: 'M', phenomenon: '现', operationRequirement: '规', measurementInstrument: '仪' })[kind] || 'N';
}

/**
 * 节点Half宽度（nodeHalfWidth）。
 * @param node 节点。
 * 返回路径：['phenomenon', 'operationRequirement', 'measurementInstrument'].includes(node?.kind) ? 110 : 72。
 */
function nodeHalfWidth(node) {
  /**
   * Coordinate node half width.
   * Return case: 110 or 72.
   */
  return ['phenomenon', 'operationRequirement', 'measurementInstrument'].includes(node?.kind) ? 110 : 72;
}

/**
 * 节点标签宽度（nodeLabelWidth）。
 * @param node 节点。
 * 返回路径：(nodeHalfWidth(node) * 2) - 55。
 */
function nodeLabelWidth(node) {
  /**
   * Coordinate node label width.
   * Return case: (nodeHalfWidth(node) * 2) - 55.
   * Delegates to nodeHalfWidth.
   */
  return (nodeHalfWidth(node) * 2) - 55;
}

/**
 * estimatedGlyph宽度（estimatedGlyphWidth）。
 * @param character character。
 * 返回路径：14。
 * 返回路径：11。
 * 分支条件：codePoint > 0xffff；满足时进入对应处理路径。
 * 分支条件：codePoint > 0x2ff；满足时进入对应处理路径。
 * 后续分支条件：/[MW@#%&]/.test(character)；按函数中的先后顺序参与处理。
 * 后续分支条件：/[A-Z0-9]/.test(character)；按函数中的先后顺序参与处理。
 */
function estimatedGlyphWidth(character) {
  /**
   * Coordinate estimated glyph width.
   * Return case: 14.
   * Return case: 11.
   * Return case: 10.
   * Return case: 8.
   * Early exit when codePoint > 0xffff: 14.
   * Early exit when codePoint > 0x2ff: 11.
   * Early exit when /[MW@#%&]/.test(character): 10.
   * Delegates to character.codePointAt.
   */
  const codePoint = character.codePointAt(0);
  if (codePoint > 0xffff) return 14;
  if (codePoint > 0x2ff) return 11;
  if (/[MW@#%&]/.test(character)) return 10;
  if (/[A-Z0-9]/.test(character)) return 8;
  return 7;
}

/**
 * 节点显示标签（nodeDisplayLabel）。
 * @param node 节点。
 * 返回路径：characters.join('')。
 * 返回路径：`${displayed.join('')}…`。
 * 分支条件：characters.reduce((total, character) => total + estimatedGlyphWidth(character), 0) <= width；满足时进入对应处理路径。
 * 分支条件：usedWidth + nextWidth > width；满足时进入对应处理路径。
 */
function nodeDisplayLabel(node) {
  /**
   * Coordinate node display label.
   * Return case: the result of characters.join.
   * Return case: formatted text assembled from the current values.
   * Early exit when characters.reduce((total, character) => total + estimatedGlyphWidth(character), 0) <= width: the result of characters.join.
   * Updates member state: displayed.
   * Delegates to nodeLabelWidth, characters.reduce, characters.join.
   * Delegates to estimatedGlyphWidth, displayed.push, displayed.join.
   */
  const characters = Array.from(String(node.label ?? ''));
  const width = nodeLabelWidth(node);
  if (characters.reduce((total, character) => total + estimatedGlyphWidth(character), 0) <= width) {
    return characters.join('');
  }
  let usedWidth = 11;
  const displayed = [];
  for (const character of characters) {
    const nextWidth = estimatedGlyphWidth(character);
    if (usedWidth + nextWidth > width) break;
    displayed.push(character);
    usedWidth += nextWidth;
  }
  return `${displayed.join('')}…`;
}

/**
 * 关系路径（relationPath）。
 * @param relation 关系。
 * 返回路径：''。
 * 返回路径：`M ${startX} ${source.y} C ${startX + (direction * controlOffset)} ${source.y}, ${endX - (direction * controlOffset)} ${。
 * 分支条件：!source || !target；满足时进入对应处理路径。
 */
function relationPath(relation) {
  /**
   * Coordinate relation path.
   * Return case: "".
   * Return case: formatted text assembled from the current values.
   * Early exit when !source || !target: "".
   * Delegates to nodeByKey.value.get, nodeHalfWidth.
   */
  const source = nodeByKey.value.get(relation.sourceKey);
  const target = nodeByKey.value.get(relation.targetKey);
  if (!source || !target) return '';
  const direction = target.x >= source.x ? 1 : -1;
  const startX = source.x + (direction * (nodeHalfWidth(source) + 4));
  const endX = target.x - (direction * (nodeHalfWidth(target) + 4));
  const controlOffset = Math.max(42, Math.abs(endX - startX) * 0.42);
  return `M ${startX} ${source.y} C ${startX + (direction * controlOffset)} ${source.y}, ${endX - (direction * controlOffset)} ${target.y}, ${endX} ${target.y}`;
}

/**
 * 关系Midpoint（relationMidpoint）。
 * @param relation 关系。
 * 返回路径：source && target ? { x: (source.x + target.x) / 2, y: ((source.y + target.y) / 2) - 6 } : { x: 0, y: 0 }。
 */
function relationMidpoint(relation) {
  /**
   * Coordinate relation midpoint.
   * Return case: an object with x, y or an object with x, y.
   * Delegates to nodeByKey.value.get.
   */
  const source = nodeByKey.value.get(relation.sourceKey);
  const target = nodeByKey.value.get(relation.targetKey);
  return source && target
    ? { x: (source.x + target.x) / 2, y: ((source.y + target.y) / 2) - 6 }
    : { x: 0, y: 0 };
}

/**
 * 判断关系Dimmed（isRelationDimmed）。
 * @param relation 关系。
 * 返回路径：!connectedNodeKeys.value.has(relation.sourceKey) || !connectedNodeKeys.value.has(relation.targetKey)。
 * 返回路径：Boolean(selectedNode.value) && relation.sourceKey !== selectedNode.value.key && relation.targetKey !== selectedNode.valu。
 * 分支条件：viewMode.value === 'maintenance' && selectedNode.value；满足时进入对应处理路径。
 */
function isRelationDimmed(relation) {
  /**
   * Determine relation dimmed.
   * Return case: !connectedNodeKeys.value.has(relation.sourceKey) || !connectedNodeKeys.value.has(relation.targetKey).
   * Return case: Boolean(selectedNode.value) && relation.sourceKey !== selectedNode.value.key && relation.targetKey !.
   * Early exit when viewMode.value === 'maintenance' && selectedNode.value: !connectedNodeKeys.value.has(relation.sourceKey) || !connectedNodeKeys.value.has(relation.targetKey).
   * Delegates to connectedNodeKeys.value.has.
   */
  if (viewMode.value === 'maintenance' && selectedNode.value) {
    return !connectedNodeKeys.value.has(relation.sourceKey) || !connectedNodeKeys.value.has(relation.targetKey);
  }
  return Boolean(selectedNode.value) && relation.sourceKey !== selectedNode.value.key && relation.targetKey !== selectedNode.value.key;
}

/**
 * 判断节点Dimmed（isNodeDimmed）。
 * @param node 节点。
 * 返回路径：Boolean(selectedNode.value) && !connectedNodeKeys.value.has(node.key)。
 */
function isNodeDimmed(node) {
  /**
   * Determine node dimmed.
   * Return case: Boolean(selectedNode.value) && !connectedNodeKeys.value.has(node.key).
   * Delegates to connectedNodeKeys.value.has.
   */
  return Boolean(selectedNode.value) && !connectedNodeKeys.value.has(node.key);
}

/**
 * 重置视口（resetViewport）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：viewport.value；调用时需考虑这些状态变更。
 */
function resetViewport() {
  /**
   * Reset viewport.
   * Updates member state: viewport.value.
   * Delegates to cancelPan, viewportGroupRef.value.setAttribute.
   */
  cancelPan();
  viewport.value = { x: 0, y: 0, scale: 1 };
  viewportGroupRef.value?.setAttribute('transform', 'translate(0 0) scale(1)');
}

/**
 * 重置Filters（resetFilters）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：nodeKindFilter.value、relationTypeFilter.value、query.value、showNegativeDetectability.value、showRelationLabels.value、selectedNodeKey.value、expandedSpecificationDeviceId.value、expandedMaintenanceFaultId.value；调用时需考虑这些状态变更。
 */
function resetFilters() {
  /**
   * Reset filters.
   * Updates member state: nodeKindFilter.value, relationTypeFilter.value, query.value.
   * Updates member state: showNegativeDetectability.value, showRelationLabels.value, selectedNodeKey.value.
   * Updates member state: expandedSpecificationDeviceId.value, expandedMaintenanceFaultId.value.
   * Delegates to resetViewport.
   */
  nodeKindFilter.value = 'all';
  relationTypeFilter.value = 'all';
  query.value = '';
  showNegativeDetectability.value = false;
  showRelationLabels.value = false;
  selectedNodeKey.value = '';
  expandedSpecificationDeviceId.value = '';
  expandedMaintenanceFaultId.value = '';
  resetViewport();
}

/**
 * 集合视图模式（setViewMode）。
 * @param mode 模式。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：viewMode.value、nodeKindFilter.value、relationTypeFilter.value、selectedNodeKey.value、expandedSpecificationDeviceId.value、expandedMaintenanceFaultId.value；调用时需考虑这些状态变更。
 */
function setViewMode(mode) {
  /**
   * Set view mode.
   * Updates member state: viewMode.value, nodeKindFilter.value, relationTypeFilter.value.
   * Updates member state: selectedNodeKey.value, expandedSpecificationDeviceId.value, expandedMaintenanceFaultId.value.
   * Delegates to resetViewport.
   */
  viewMode.value = ['entity', 'maintenance', 'specification', 'propagation'].includes(mode) ? mode : 'entity';
  nodeKindFilter.value = 'all';
  relationTypeFilter.value = 'all';
  selectedNodeKey.value = '';
  expandedSpecificationDeviceId.value = '';
  expandedMaintenanceFaultId.value = '';
  resetViewport();
}

/**
 * 打开Page（openPage）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!nextGraph || !Array.isArray(nextGraph.nodes) || !Array.isArray(nextGraph.relations)；满足时进入对应处理路径。
 * 成员写入：graph.value、isOpen.value、viewMode.value；调用时需考虑这些状态变更。
 */
function openPage(event) {
  /**
   * Open page.
   * Return case: undefined.
   * Early exit when !nextGraph || !Array.isArray(nextGraph.nodes) || !Array.isArray(nextGraph.relations): undefined.
   * Updates member state: graph.value, isOpen.value, viewMode.value.
   * Delegates to window.getDiagnosticKnowledgeGraph, applyDeviceSpecifications, resetFilters.
   * Delegates to nextTick.
   */
  const nextGraph = event?.detail?.graph || window.getDiagnosticKnowledgeGraph?.();
  if (!nextGraph || !Array.isArray(nextGraph.nodes) || !Array.isArray(nextGraph.relations)) return;
  graph.value = applyDeviceSpecifications(nextGraph);
  isOpen.value = true;
  viewMode.value = 'entity';
  resetFilters();
  nextTick(() => document.querySelector('[data-knowledge-graph-close]')?.focus());
}

/**
 * 更新打开Page（updateOpenPage）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!isOpen.value；满足时进入对应处理路径。
 * 分支条件：!nextGraph || !Array.isArray(nextGraph.nodes) || !Array.isArray(nextGraph.relations)；满足时进入对应处理路径。
 * 后续分支条件：selectedNodeKey.value && !selectedNodeExists；按函数中的先后顺序参与处理。
 * 成员写入：graph.value；调用时需考虑这些状态变更。
 */
function updateOpenPage(event) {
  /**
   * Update open page.
   * Return case: undefined.
   * Early exit when !isOpen.value: undefined.
   * Early exit when !nextGraph || !Array.isArray(nextGraph.nodes) || !Array.isArray(nextGraph.relations): undefined.
   * Updates member state: graph.value.
   * Delegates to applyDeviceSpecifications, focusedGraph.value.nodes.some, clearSelectedNode.
   */
  if (!isOpen.value) return;
  const nextGraph = event?.detail?.graph;
  if (!nextGraph || !Array.isArray(nextGraph.nodes) || !Array.isArray(nextGraph.relations)) return;
  graph.value = applyDeviceSpecifications(nextGraph);
  const selectedNodeExists = focusedGraph.value.nodes.some((node) => `${node.kind}:${node.id}` === selectedNodeKey.value);
  if (selectedNodeKey.value && !selectedNodeExists) clearSelectedNode();
}

/**
 * 清理所选节点（clearSelectedNode）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：selectedNodeKey.value、expandedSpecificationDeviceId.value、expandedMaintenanceFaultId.value；调用时需考虑这些状态变更。
 */
function clearSelectedNode() {
  /**
   * Clear selected node.
   * Updates member state: selectedNodeKey.value, expandedSpecificationDeviceId.value, expandedMaintenanceFaultId.value.
   */
  selectedNodeKey.value = '';
  expandedSpecificationDeviceId.value = '';
  expandedMaintenanceFaultId.value = '';
}

/**
 * 关闭Page（closePage）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：isOpen.value；调用时需考虑这些状态变更。
 */
function closePage() {
  /**
   * Close page.
   * Updates member state: isOpen.value.
   * Delegates to cancelPan, clearSelectedNode.
   */
  cancelPan();
  isOpen.value = false;
  clearSelectedNode();
}

/**
 * 导出当前视图（exportCurrentView）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 外部交互：window.setTimeout。
 * 成员写入：exportStatus.value；调用时需考虑这些状态变更。
 */
function exportCurrentView() {
  /**
   * Export current view.
   * Updates member state: exportStatus.value.
   * Delegates to exportKnowledgeGraphSvg, window.setTimeout.
   */
  const result = exportKnowledgeGraphSvg(svgRef.value);
  exportStatus.value = result.ok ? '当前视图已导出' : '导出失败，请稍后重试';
  window.setTimeout(() => {
    exportStatus.value = '';
  }, 2200);
}

/**
 * 处理Keydown（handleKeydown）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：isOpen.value && event.key === 'Escape'；满足时进入对应处理路径。
 */
function handleKeydown(event) {
  /**
   * Handle keydown.
   * Delegates to closePage.
   */
  if (isOpen.value && event.key === 'Escape') closePage();
}

/**
 * 获取Svg视口Metrics（getSvgViewportMetrics）。
 * @param svg svg。
 * 返回字段：scale（缩放）、left（left）、top（top）。
 * 返回路径：null。
 * 分支条件：!rect?.width || !rect?.height；满足时进入对应处理路径。
 */
function getSvgViewportMetrics(svg) {
  /**
   * Resolve svg viewport metrics.
   * Return case: null.
   * Return case: an object with scale, left, top.
   * Early exit when !rect?.width || !rect?.height: null.
   * Delegates to svg.getBoundingClientRect.
   */
  const rect = svg?.getBoundingClientRect();
  if (!rect?.width || !rect?.height) return null;
  const scale = Math.min(rect.width / layout.value.width, rect.height / layout.value.height);
  return {
    scale,
    left: rect.left + ((rect.width - (layout.value.width * scale)) / 2),
    top: rect.top + ((rect.height - (layout.value.height * scale)) / 2)
  };
}

/**
 * 处理Wheel（handleWheel）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!metrics；满足时进入对应处理路径。
 * 成员写入：viewport.value；调用时需考虑这些状态变更。
 */
function handleWheel(event) {
  /**
   * Handle wheel.
   * Return case: undefined.
   * Early exit when !metrics: undefined.
   * Updates member state: viewport.value.
   * Delegates to getSvgViewportMetrics.
   */
  const metrics = getSvgViewportMetrics(svgRef.value);
  if (!metrics) return;
  const pointerX = (event.clientX - metrics.left) / metrics.scale;
  const pointerY = (event.clientY - metrics.top) / metrics.scale;
  const current = viewport.value;
  // Let a standard 144-unit component reach roughly 490 screen pixels,
  // regardless of how much the full graph had to shrink to fit the SVG.
  const maxScale = Math.max(2.5, 3.4 / metrics.scale);
  const nextScale = Math.min(maxScale, Math.max(0.45, current.scale * (event.deltaY < 0 ? 1.12 : 0.89)));
  const localX = (pointerX - current.x) / current.scale;
  const localY = (pointerY - current.y) / current.scale;
  viewport.value = {
    scale: nextScale,
    x: pointerX - (localX * nextScale),
    y: pointerY - (localY * nextScale)
  };
}

/**
 * 启动平移（startPan）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：event.button !== 0 || panState；满足时进入对应处理路径。
 * 分支条件：!metrics；满足时进入对应处理路径。
 */
function startPan(event) {
  /**
   * Start pan.
   * Return case: undefined.
   * Early exit when event.button !== 0 || panState: undefined.
   * Early exit when !metrics: undefined.
   * Updates member state: svgRef.value.classList.
   * Delegates to getSvgViewportMetrics, svgRef.value.classList.add, event.currentTarget.setPointerCapture.
   */
  if (event.button !== 0 || panState) return;
  const metrics = getSvgViewportMetrics(svgRef.value);
  if (!metrics) return;
  panState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    originX: viewport.value.x,
    originY: viewport.value.y,
    scale: viewport.value.scale,
    ratioX: 1 / metrics.scale,
    ratioY: 1 / metrics.scale,
    clientX: event.clientX,
    clientY: event.clientY,
    frameId: 0
  };
  svgRef.value?.classList.add('is-panning');
  event.currentTarget?.setPointerCapture?.(event.pointerId);
}

/**
 * 渲染平移帧（renderPanFrame）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!panState；满足时进入对应处理路径。
 * 成员写入：panState.frameId、panState.x、panState.y；调用时需考虑这些状态变更。
 */
function renderPanFrame() {
  /**
   * Render pan frame.
   * Return case: undefined.
   * Early exit when !panState: undefined.
   * Updates member state: panState.frameId, panState.x, panState.y.
   * Delegates to viewportGroupRef.value.setAttribute.
   */
  if (!panState) return;
  panState.frameId = 0;
  const x = panState.originX + ((panState.clientX - panState.startX) * panState.ratioX);
  const y = panState.originY + ((panState.clientY - panState.startY) * panState.ratioY);
  panState.x = x;
  panState.y = y;
  viewportGroupRef.value?.setAttribute('transform', `translate(${x} ${y}) scale(${panState.scale})`);
}

/**
 * move平移（movePan）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!panState || event.pointerId !== panState.pointerId；满足时进入对应处理路径。
 * 分支条件：!panState.frameId；满足时进入对应处理路径。
 * 外部交互：window.requestAnimationFrame。
 * 成员写入：panState.clientX、panState.clientY、panState.frameId；调用时需考虑这些状态变更。
 */
function movePan(event) {
  /**
   * Coordinate move pan.
   * Return case: undefined.
   * Early exit when !panState || event.pointerId !== panState.pointerId: undefined.
   * Updates member state: panState.clientX, panState.clientY, panState.frameId.
   * Delegates to window.requestAnimationFrame.
   */
  if (!panState || event.pointerId !== panState.pointerId) return;
  panState.clientX = event.clientX;
  panState.clientY = event.clientY;
  if (!panState.frameId) panState.frameId = window.requestAnimationFrame(renderPanFrame);
}

/**
 * 停止平移（stopPan）。
 * @param event 事件。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：!panState || event.pointerId !== panState.pointerId；满足时进入对应处理路径。
 * 分支条件：panState.frameId；满足时进入对应处理路径。
 * 成员写入：viewport.value；调用时需考虑这些状态变更。
 */
function stopPan(event) {
  /**
   * Stop pan.
   * Return case: undefined.
   * Early exit when !panState || event.pointerId !== panState.pointerId: undefined.
   * Updates member state: viewport.value.
   * Delegates to window.cancelAnimationFrame, renderPanFrame, svgRef.value.classList.remove.
   */
  if (!panState || event.pointerId !== panState.pointerId) return;
  if (panState.frameId) window.cancelAnimationFrame(panState.frameId);
  renderPanFrame();
  viewport.value = { x: panState.x, y: panState.y, scale: panState.scale };
  panState = null;
  svgRef.value?.classList.remove('is-panning');
}

/**
 * cancel平移（cancelPan）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：panState?.frameId；满足时进入对应处理路径。
 */
function cancelPan() {
  /**
   * Cancel pan.
   * Delegates to window.cancelAnimationFrame, svgRef.value.classList.remove.
   */
  if (panState?.frameId) window.cancelAnimationFrame(panState.frameId);
  panState = null;
  svgRef.value?.classList.remove('is-panning');
}

/**
 * 选择节点（selectNode）。
 * @param node 节点。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：viewMode.value === 'specification' && node.kind !== 'component'；满足时进入对应处理路径。
 * 分支条件：viewMode.value === 'maintenance' || viewMode.value === 'specification'；满足时进入对应处理路径。
 * 后续分支条件：nextKey && viewMode.value === 'specification'；按函数中的先后顺序参与处理。
 * 后续分支条件：nextKey && viewMode.value === 'maintenance'；按函数中的先后顺序参与处理。
 * 成员写入：selectedNodeKey.value、expandedSpecificationDeviceId.value、expandedMaintenanceFaultId.value、phenomenonDrafts.value、phenomenonNotices.value、specificationDrafts.value、specificationNotices.value；调用时需考虑这些状态变更。
 */
function selectNode(node) {
  /**
   * Select node.
   * Return case: undefined.
   * Early exit when viewMode.value === 'specification' && node.kind !== 'component': undefined.
   * Updates member state: selectedNodeKey.value, expandedSpecificationDeviceId.value, expandedMaintenanceFaultId.value.
   * Updates member state: phenomenonDrafts.value, phenomenonNotices.value, specificationDrafts.value.
   * Updates member state: specificationNotices.value.
   * Delegates to resetViewport, specificationFields.forEach, layout.value.relations.filter.
   */
  if (viewMode.value === 'specification' && node.kind !== 'component') return;
  const nextKey = selectedNodeKey.value === node.key ? '' : node.key;
  selectedNodeKey.value = nextKey;
  expandedSpecificationDeviceId.value = viewMode.value === 'propagation' && nextKey
    ? node.kind === 'component' ? node.id : node.deviceId || ''
    : '';
  expandedMaintenanceFaultId.value = viewMode.value === 'maintenance' && nextKey
    ? node.kind === 'fault' ? node.id : node.faultId || ''
    : '';
  if (viewMode.value === 'maintenance' || viewMode.value === 'specification') resetViewport();
  phenomenonDrafts.value = {};
  phenomenonNotices.value = {};
  specificationDrafts.value = { operationRequirements: '', allowedInstruments: '' };
  specificationNotices.value = {};
  if (nextKey && viewMode.value === 'specification') {
    specificationFields.forEach(({ field }) => {
      specificationDrafts.value[field] = (Array.isArray(node[field]) ? node[field] : []).join('\n');
    });
  }
  if (nextKey && viewMode.value === 'maintenance') {
    layout.value.relations
      .filter((relation) => relation.type === 'DETECTABILITY' && relation.detectable === true && relation.sourceKey === nextKey)
      .forEach((relation) => {
        const pointId = nodeByKey.value.get(relation.targetKey)?.id;
        if (pointId) phenomenonDrafts.value[pointId] = (relation.phenomena || []).join('\n');
      });
  }
}

/**
 * 保存设备Specification（saveDeviceSpecification）。
 * @param field 字段。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：viewMode.value !== 'specification' || selectedNode.value?.kind !== 'component'；满足时进入对应处理路径。
 * 分支条件：result?.ok；满足时进入对应处理路径。
 * 成员写入：specificationNotices.value、specificationDrafts.value[field]；调用时需考虑这些状态变更。
 */
function saveDeviceSpecification(field) {
  /**
   * Save device specification.
   * Return case: undefined.
   * Early exit when viewMode.value !== 'specification' || selectedNode.value?.kind !== 'component': undefined.
   * Updates member state: specificationNotices.value, specificationDrafts.value[].
   * Delegates to window.__GZ_DEVICE_SPECIFICATIONS__.save, saveDeviceSpecificationDirectly, result.entries.join.
   */
  if (viewMode.value !== 'specification' || selectedNode.value?.kind !== 'component') return;
  const entries = String(specificationDrafts.value[field] || '').split(/\r?\n/);
  const deviceId = selectedNode.value.id;
  let result;
  try {
    result = window.__GZ_DEVICE_SPECIFICATIONS__?.save?.(deviceId, field, entries)
      ?? saveDeviceSpecificationDirectly(deviceId, field, entries);
  } catch (error) {
    console.warn('Legacy device specification save failed; using direct save', error);
    result = saveDeviceSpecificationDirectly(deviceId, field, entries);
  }
  specificationNotices.value = {
    ...specificationNotices.value,
    [field]: result?.ok
      ? (result.persisted ? '已保存到模型。' : '已更新；请保存系统模型以长期保留。')
      : (result?.message || '保存失败，请稍后重试。')
  };
  if (result?.ok) specificationDrafts.value[field] = result.entries.join('\n');
}

/**
 * 保存点Phenomena（savePointPhenomena）。
 * @param pointId 点标识。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：viewMode.value !== 'maintenance' || selectedNode.value?.kind !== 'fault'；满足时进入对应处理路径。
 * 分支条件：result?.ok；满足时进入对应处理路径。
 * 成员写入：phenomenonNotices.value、phenomenonDrafts.value[pointId]；调用时需考虑这些状态变更。
 */
function savePointPhenomena(pointId) {
  /**
   * Save point phenomena.
   * Return case: undefined.
   * Early exit when viewMode.value !== 'maintenance' || selectedNode.value?.kind !== 'fault': undefined.
   * Updates member state: phenomenonNotices.value, phenomenonDrafts.value[].
   * Delegates to window.__GZ_DIAGNOSTIC_PHENOMENA__.save, result.phenomena.join.
   */
  if (viewMode.value !== 'maintenance' || selectedNode.value?.kind !== 'fault') return;
  const entries = String(phenomenonDrafts.value[pointId] || '').split(/\r?\n/);
  const result = window.__GZ_DIAGNOSTIC_PHENOMENA__?.save?.(selectedNode.value.id, pointId, entries);
  phenomenonNotices.value = {
    ...phenomenonNotices.value,
    [pointId]: result?.ok
      ? (result.persisted ? '现象已保存到模型。' : '现象已更新；请保存系统模型以长期保留。')
      : (result?.message || '保存失败，请稍后重试。')
  };
  if (result?.ok) phenomenonDrafts.value[pointId] = result.phenomena.join('\n');
}

/**
 * related节点标签（relatedNodeLabel）。
 * @param relation 关系。
 * @param side 侧。
 * 返回路径：nodeByKey.value.get(key)?.label || key。
 */
function relatedNodeLabel(relation, side) {
  /**
   * Coordinate related node label.
   * Return case: nodeByKey.value.get(key)?.label || key.
   * Delegates to nodeByKey.value.get.
   */
  const key = side === 'source' ? relation.sourceKey : relation.targetKey;
  return nodeByKey.value.get(key)?.label || key;
}

onMounted(() => {
  /**
   * Callback for onMounted.
   * Delegates to window.addEventListener.
   */
  window.addEventListener('gz:open-knowledge-graph', openPage);
  window.addEventListener('gz:knowledge-graph-updated', updateOpenPage);
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  /**
   * Callback for onBeforeUnmount.
   * Delegates to cancelPan, window.removeEventListener.
   */
  cancelPan();
  window.removeEventListener('gz:open-knowledge-graph', openPage);
  window.removeEventListener('gz:knowledge-graph-updated', updateOpenPage);
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <section v-if="isOpen" class="knowledge-graph-page" data-testid="knowledge-graph-page" aria-label="诊断知识图谱">
      <header class="knowledge-graph-page__header">
        <div>
          <h1>诊断知识图谱</h1>
          <p><span class="knowledge-graph-page__live-dot"></span>实时同步 · 当前工况：{{ diagnosticConditionSummary }} · {{ viewDescription }}</p>
        </div>
        <div class="knowledge-graph-page__summary" aria-label="图谱统计">
          <span><b data-knowledge-graph-visible-nodes>{{ graphSummary.visibleNodeCount }}</b>当前节点</span>
          <span><b data-knowledge-graph-visible-relations>{{ graphSummary.visibleRelationCount }}</b>当前关系</span>
          <span><b data-knowledge-graph-total-nodes>{{ graphSummary.totalNodeCount }}</b>全部节点</span>
        </div>
        <button type="button" class="knowledge-graph-page__close" data-knowledge-graph-close @click="closePage">关闭</button>
      </header>

      <div class="knowledge-graph-page__toolbar">
        <div class="knowledge-graph-page__modes" aria-label="图谱视图">
          <button type="button" :class="{ 'is-active': viewMode === 'entity' }" data-knowledge-graph-mode="entity" @click="setViewMode('entity')">实体图谱</button>
          <button type="button" :class="{ 'is-active': viewMode === 'maintenance' }" data-knowledge-graph-mode="maintenance" @click="setViewMode('maintenance')">维修概念图谱</button>
          <button type="button" :class="{ 'is-active': viewMode === 'specification' }" data-knowledge-graph-mode="specification" @click="setViewMode('specification')">规范细则图谱</button>
          <button type="button" :class="{ 'is-active': viewMode === 'propagation' }" data-knowledge-graph-mode="propagation" @click="setViewMode('propagation')">故障传播图谱</button>
        </div>
        <label class="knowledge-graph-page__search">
          <span>搜索</span>
          <input v-model="query" type="search" placeholder="节点名称或 ID" data-knowledge-graph-search>
        </label>
        <details class="knowledge-graph-page__filters">
          <summary>筛选与显示</summary>
          <div>
            <label>
              <span>节点类型</span>
              <select v-model="nodeKindFilter" data-knowledge-graph-node-filter>
                <option value="all">全部节点</option>
                <option v-for="kind in filterableNodeKinds" :key="kind.value" :value="kind.value">{{ kind.label }}</option>
              </select>
            </label>
            <label>
              <span>关系类型</span>
              <select v-model="relationTypeFilter" data-knowledge-graph-relation-filter>
                <option value="all">全部关系</option>
                <option v-for="type in relationTypes" :key="type" :value="type">{{ relationLabel(type) }}</option>
              </select>
            </label>
            <label v-if="viewMode === 'propagation'" class="knowledge-graph-page__check">
              <input v-model="showNegativeDetectability" type="checkbox" data-knowledge-graph-negative-toggle>
              <span>显示不可检测关系（0）</span>
            </label>
            <label class="knowledge-graph-page__check">
              <input v-model="showRelationLabels" type="checkbox">
              <span>显示关系名称</span>
            </label>
          </div>
        </details>
        <button type="button" class="knowledge-graph-page__reset" @click="resetFilters">重置</button>
        <button type="button" class="knowledge-graph-page__export" data-knowledge-graph-export @click="exportCurrentView">导出当前视图</button>
        <span class="knowledge-graph-page__export-status" aria-live="polite">{{ exportStatus }}</span>
      </div>

      <div class="knowledge-graph-page__body">
        <main class="knowledge-graph-canvas">
          <div class="knowledge-graph-legend" aria-label="节点图例">
            <template v-for="kind in visibleLegendKinds" :key="kind.value">
              <span v-if="kind.value === 'fault'" class="is-fault is-enabled">
                <i></i>故障（已启用）
              </span>
              <span v-if="kind.value === 'fault'" class="is-fault is-disabled">
                <i></i>故障（未启用）
              </span>
              <span v-if="kind.value !== 'fault'" :class="`is-${kind.value}`">
                <i></i>{{ kind.label }}
              </span>
            </template>
            <span v-if="viewMode === 'maintenance' || viewMode === 'propagation'" class="is-detectable"><i></i>人工可检测</span>
            <span v-if="viewMode === 'propagation' && showNegativeDetectability" class="is-undetectable"><i></i>人工不可检测</span>
          </div>
          <svg
            ref="svgRef"
            class="knowledge-graph-svg"
            :viewBox="`0 0 ${layout.width} ${layout.height}`"
            role="img"
            :aria-label="`知识图谱，共 ${graphSummary.visibleNodeCount} 个可见节点和 ${graphSummary.visibleRelationCount} 条可见关系`"
            @wheel.prevent="handleWheel"
            @pointerdown="startPan"
            @pointermove="movePan"
            @pointerup="stopPan"
            @pointercancel="stopPan"
          >
            <defs>
              <marker id="knowledge-graph-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z"></path>
              </marker>
              <clipPath v-for="(node, index) in visibleNodes" :id="`knowledge-graph-label-clip-${index}`" :key="node.key">
                <rect :x="-nodeHalfWidth(node) + 43" y="-18" :width="nodeLabelWidth(node)" height="36"></rect>
              </clipPath>
            </defs>
            <g ref="viewportGroupRef" :transform="viewportTransform">
              <g class="knowledge-graph-relations">
                <template v-for="relation in layout.relations" :key="relation.id">
                  <path
                    v-if="visibleRelationIds.has(relation.id)"
                    :d="relationPath(relation)"
                    :class="[
                      `is-${relation.type.toLowerCase()}`,
                      { 'is-negative': relation.detectable === false, 'is-dimmed': isRelationDimmed(relation) }
                    ]"
                    marker-end="url(#knowledge-graph-arrow)"
                  ></path>
                  <text
                    v-if="showRelationLabels && visibleRelationIds.has(relation.id)"
                    :x="relationMidpoint(relation).x"
                    :y="relationMidpoint(relation).y"
                    :class="{ 'is-dimmed': isRelationDimmed(relation) }"
                    text-anchor="middle"
                  >{{ relation.label }}</text>
                </template>
              </g>
              <g class="knowledge-graph-nodes">
                <g
                  v-for="(node, index) in visibleNodes"
                  :key="node.key"
                  :class="[`is-${node.kind}`, { 'is-selected': selectedNodeKey === node.key, 'is-disabled': node.kind === 'fault' && node.enabled === false, 'is-dimmed': isNodeDimmed(node) }]"
                  :transform="`translate(${node.x} ${node.y})`"
                  :data-kg-node-key="node.key"
                  role="button"
                  :aria-label="`${nodeKindLabel(node.kind)}：${node.label}`"
                  @pointerdown.stop
                  @click.stop="selectNode(node)"
                >
                  <title>{{ node.label }}</title>
                  <rect :x="-nodeHalfWidth(node)" y="-22" :width="nodeHalfWidth(node) * 2" height="44" rx="9"></rect>
                  <circle :cx="-nodeHalfWidth(node) + 23" cy="0" r="13"></circle>
                  <text class="knowledge-graph-node__glyph" :x="-nodeHalfWidth(node) + 23" y="4" text-anchor="middle">{{ nodeGlyph(node.kind) }}</text>
                  <text class="knowledge-graph-node__label" :x="-nodeHalfWidth(node) + 43" y="4" :clip-path="`url(#knowledge-graph-label-clip-${index})`">{{ nodeDisplayLabel(node) }}</text>
                </g>
              </g>
            </g>
          </svg>
          <div v-if="!visibleNodes.length" class="knowledge-graph-canvas__empty">没有符合当前筛选条件的节点。</div>
          <div class="knowledge-graph-canvas__hint">滚轮缩放 · 拖动画布平移 · {{ viewMode === 'maintenance' ? '点击故障显示现象；点击设备或连线查看关系' : viewMode === 'specification' ? '点击设备设置操作要求与测量仪器' : '点击节点查看关系' }}</div>
        </main>

        <aside v-if="viewMode === 'maintenance' && selectedNode?.kind === 'fault'" class="knowledge-graph-detail knowledge-graph-maintenance-detail" aria-live="polite">
          <button type="button" class="knowledge-graph-detail__close" aria-label="关闭故障现象" @click="clearSelectedNode">×</button>
          <span class="knowledge-graph-detail__kind">{{ nodeKindLabel(selectedNode.kind) }}</span>
          <h2>{{ selectedNode.label }}</h2>
          <code>{{ selectedNode.id }}</code>
          <dl class="knowledge-graph-detail__properties">
            <div><dt>关联度</dt><dd>{{ selectedNode.degree }}</dd></div>
            <div v-for="property in selectedProperties" :key="property.key"><dt>{{ property.key }}</dt><dd>{{ property.value }}</dd></div>
          </dl>
          <h3>关联关系（{{ selectedRelations.length }}）</h3>
          <ol class="knowledge-graph-detail__relations">
            <li v-for="relation in selectedRelations" :key="relation.id">
              <span>{{ relation.label }}</span>
              <p>{{ relatedNodeLabel(relation, 'source') }} → {{ relatedNodeLabel(relation, 'target') }}</p>
              <small v-if="relation.source">{{ relation.source.kind }} → {{ relation.target.kind }}</small>
            </li>
          </ol>
          <h3>故障测点现象</h3>
          <p class="knowledge-graph-maintenance-detail__intro">各测点的现象仅对应当前故障。每行填写一条，修改后单独保存。</p>
          <p v-if="!selectedMaintenancePoints.length" class="knowledge-graph-maintenance-detail__empty">该故障暂无可检测测点。</p>
          <section v-for="point in selectedMaintenancePoints" :key="point.id" class="knowledge-graph-maintenance-detail__point">
            <h3>{{ point.code }} {{ point.label }}</h3>
            <label :for="`phenomena-${point.id}`">现象（每行一条）</label>
            <textarea :id="`phenomena-${point.id}`" v-model="phenomenonDrafts[point.id]" :data-knowledge-graph-phenomena="point.id" maxlength="2000" placeholder="例如：输出幅值低于正常范围" @input="phenomenonNotices[point.id] = ''"></textarea>
            <div class="knowledge-graph-maintenance-detail__actions">
              <small>{{ phenomenonNotices[point.id] || '未填写时该测点不显示现象。' }}</small>
              <button type="button" :data-save-knowledge-graph-phenomena="point.id" @click="savePointPhenomena(point.id)">保存现象</button>
            </div>
          </section>
        </aside>

        <aside v-if="viewMode === 'specification' && selectedNode?.kind === 'component'" class="knowledge-graph-detail knowledge-graph-specification-detail" aria-live="polite">
          <button type="button" class="knowledge-graph-detail__close" aria-label="关闭规范细则" @click="clearSelectedNode">×</button>
          <span class="knowledge-graph-detail__kind">设备规范细则</span>
          <h2>{{ selectedNode.label }}</h2>
          <p class="knowledge-graph-specification-detail__intro">每行填写一条，保存后在图谱中生成一个独立节点。</p>
          <section v-for="item in specificationFields" :key="item.field" class="knowledge-graph-specification-detail__section">
            <h3>{{ item.label }}</h3>
            <label :for="`specification-${item.field}`">{{ item.label }}（每行一条）</label>
            <textarea :id="`specification-${item.field}`" v-model="specificationDrafts[item.field]" :data-specification-field="item.field" maxlength="8000" :placeholder="item.placeholder" @input="specificationNotices[item.field] = ''"></textarea>
            <div class="knowledge-graph-specification-detail__actions">
              <small>{{ specificationNotices[item.field] || '未填写时不生成节点。' }}</small>
              <button type="button" :data-save-specification="item.field" @click="saveDeviceSpecification(item.field)">保存{{ item.label }}</button>
            </div>
          </section>
        </aside>

        <aside v-if="selectedNode && (viewMode === 'entity' || viewMode === 'propagation' || (viewMode === 'maintenance' && selectedNode.kind !== 'fault'))" class="knowledge-graph-detail" aria-live="polite">
          <button type="button" class="knowledge-graph-detail__close" aria-label="关闭节点详情" @click="clearSelectedNode">×</button>
          <span class="knowledge-graph-detail__kind">{{ nodeKindLabel(selectedNode.kind) }}</span>
          <h2>{{ selectedNode.label }}</h2>
          <code>{{ selectedNode.id }}</code>
          <dl class="knowledge-graph-detail__properties">
            <div><dt>关联度</dt><dd>{{ selectedNode.degree }}</dd></div>
            <div v-for="property in selectedProperties" :key="property.key"><dt>{{ property.key }}</dt><dd>{{ property.value }}</dd></div>
          </dl>
          <h3>关联关系（{{ selectedRelations.length }}）</h3>
          <ol class="knowledge-graph-detail__relations">
            <li v-for="relation in selectedRelations" :key="relation.id">
              <span>{{ relation.label }}</span>
              <p>{{ relatedNodeLabel(relation, 'source') }} → {{ relatedNodeLabel(relation, 'target') }}</p>
              <small v-if="relation.source">{{ relation.source.kind }} → {{ relation.target.kind }}</small>
            </li>
          </ol>
        </aside>
      </div>
    </section>
  </Teleport>
</template>

<style scoped>
/* .knowledge-graph-page：定位方式=fixed；叠放顺序=2200；布局方式=flex；最小宽度=720px。 */
/* 使用弹性布局；子项沿 column 排列，剩余空间由 flex 属性分配。 */
/* 采用固定定位并脱离普通文档流；没有建立新包含块的祖先时以视口为参照。 */
/* 叠放层级设为 2200；比较范围受所在层叠上下文限制。 */
.knowledge-graph-page{position:fixed;inset:0;z-index:2200;display:flex;min-width:720px;min-height:500px;flex-direction:column;background:var(--bg-base);color:var(--text);font-family:var(--font-ui)}
/* .knowledge-graph-page__header：布局方式=grid；网格列分配=minmax(260px,1fr) auto auto；交叉轴对齐=center；元素间距=18px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.knowledge-graph-page__header{display:grid;grid-template-columns:minmax(260px,1fr) auto auto;align-items:center;gap:18px;padding:10px 16px;border-bottom:1px solid var(--border);background:var(--bg-panel);box-shadow:var(--shadow-sm)}
/* .knowledge-graph-page__eyebrow：布局方式=block；文字颜色=var(--blue)；字号=9px；字重=600。 */
.knowledge-graph-page__eyebrow{display:block;margin-bottom:3px;color:var(--blue);font-family:var(--font-data);font-size:9px;font-weight:600;letter-spacing:.7px}
/* .knowledge-graph-page__header h1：字号=17px；行高=1.2。 */
.knowledge-graph-page__header h1{font-size:17px;line-height:1.2}
/* .knowledge-graph-page__header p：文字颜色=var(--text2)；字号=10px。 */
.knowledge-graph-page__header p{margin-top:3px;color:var(--text2);font-size:10px}
/* .knowledge-graph-page__live-dot：布局方式=inline-block；宽度=7px；高度=7px；圆角=50%。 */
.knowledge-graph-page__live-dot{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:var(--green);box-shadow:0 0 0 3px var(--green-bg);vertical-align:1px}
/* .knowledge-graph-page__summary：布局方式=flex；元素间距=8px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.knowledge-graph-page__summary{display:flex;gap:8px}
/* .knowledge-graph-page__summary span：布局方式=grid；最小宽度=64px；元素间距=1px；内边距=5px 8px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.knowledge-graph-page__summary span{display:grid;min-width:64px;gap:1px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--bg-card);color:var(--textm);font-size:8px;text-align:center}
/* .knowledge-graph-page__summary b：文字颜色=var(--text)；字号=14px。 */
.knowledge-graph-page__summary b{color:var(--text);font-family:var(--font-data);font-size:14px}
/* .knowledge-graph-page button,.knowledge-graph-page input,.knowledge-graph-page select：font=inherit。 */
.knowledge-graph-page button,.knowledge-graph-page input,.knowledge-graph-page select{font:inherit}
/* .knowledge-graph-page__close,.knowledge-graph-page__toolbar button：高度=30px；内边距=0 12px；边框=1px solid var(--border-mid)；圆角=5px。 */
.knowledge-graph-page__close,.knowledge-graph-page__toolbar button{height:30px;padding:0 12px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-panel);color:var(--text2);cursor:pointer}
/* .knowledge-graph-page__close:hover,.knowledge-graph-page__toolbar button:hover：文字颜色=var(--blue)。 */
.knowledge-graph-page__close:hover,.knowledge-graph-page__toolbar button:hover{border-color:var(--blue);color:var(--blue)}
/* .knowledge-graph-page__toolbar：定位方式=relative；叠放顺序=5；布局方式=flex；换行规则=wrap。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 叠放层级设为 5；比较范围受所在层叠上下文限制。 */
.knowledge-graph-page__toolbar{position:relative;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:7px 16px;border-bottom:1px solid var(--border);background:var(--bg-card)}
/* .knowledge-graph-page__toolbar>label:not(.knowledge-graph-page__check)：布局方式=flex；交叉轴对齐=center；元素间距=7px；文字颜色=var(--textm)。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.knowledge-graph-page__toolbar>label:not(.knowledge-graph-page__check){display:flex;align-items:center;gap:7px;color:var(--textm);font-size:9px}
/* .knowledge-graph-page__toolbar input[type="search"],.knowledge-graph-page__toolbar select：高度=30px；最小宽度=150px；内边距=0 9px；边框=1px solid var(--border-mid)。 */
.knowledge-graph-page__toolbar input[type="search"],.knowledge-graph-page__toolbar select{height:30px;min-width:150px;padding:0 9px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-panel);color:var(--text);outline:none}
/* .knowledge-graph-page__toolbar input[type="search"]:focus,.knowledge-graph-page__toolbar select:focus：阴影=var(--ring-blue)。 */
.knowledge-graph-page__toolbar input[type="search"]:focus,.knowledge-graph-page__toolbar select:focus{border-color:var(--blue);box-shadow:var(--ring-blue)}
/* .knowledge-graph-page__check：布局方式=flex；交叉轴对齐=center；元素间距=6px；高度=30px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.knowledge-graph-page__check{display:flex;align-items:center;gap:6px;height:30px;color:var(--text2);font-size:10px;white-space:nowrap}
/* .knowledge-graph-page__check input：accent-color=var(--blue)。 */
.knowledge-graph-page__check input{accent-color:var(--blue)}
/* .knowledge-graph-page__modes：布局方式=flex；内边距=2px；边框=1px solid var(--border)；圆角=6px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.knowledge-graph-page__modes{display:flex;padding:2px;border:1px solid var(--border);border-radius:6px;background:var(--bg-panel)}
/* .knowledge-graph-page__modes button：高度=26px；边框=0；背景=transparent。 */
.knowledge-graph-page__modes button{height:26px;border:0;background:transparent}
/* .knowledge-graph-page__modes button.is-active：背景=var(--blue)；文字颜色=#fff。 */
.knowledge-graph-page__modes button.is-active{background:var(--blue);color:#fff}
/* .knowledge-graph-page__search：弹性空间分配=0 1 330px。 */
.knowledge-graph-page__search{flex:0 1 330px}
/* .knowledge-graph-page__search input：宽度=100%。 */
.knowledge-graph-page__search input{width:100%}
/* .knowledge-graph-page__filters：定位方式=relative。 */
.knowledge-graph-page__filters{position:relative}
/* .knowledge-graph-page__filters summary：高度=30px；内边距=0 12px；边框=1px solid var(--border-mid)；圆角=5px。 */
.knowledge-graph-page__filters summary{height:30px;padding:0 12px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-panel);color:var(--text2);font-size:10px;line-height:28px;list-style:none;cursor:pointer}
/* .knowledge-graph-page__filters summary::-webkit-details-marker：布局方式=none。 */
.knowledge-graph-page__filters summary::-webkit-details-marker{display:none}
/* .knowledge-graph-page__filters[open] summary：文字颜色=var(--blue)。 */
.knowledge-graph-page__filters[open] summary{border-color:var(--blue);color:var(--blue)}
/* .knowledge-graph-page__filters>div：定位方式=absolute；顶部偏移=37px；右侧偏移=0；叠放顺序=8。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 叠放层级设为 8；比较范围受所在层叠上下文限制。 */
.knowledge-graph-page__filters>div{position:absolute;top:37px;right:0;z-index:8;display:grid;width:250px;gap:8px;padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--bg-panel);box-shadow:var(--shadow-lg)}
/* .knowledge-graph-page__filters>div>label:not(.knowledge-graph-page__check)：布局方式=grid；元素间距=4px；文字颜色=var(--textm)；字号=9px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.knowledge-graph-page__filters>div>label:not(.knowledge-graph-page__check){display:grid;gap:4px;color:var(--textm);font-size:9px}
/* .knowledge-graph-page__filters select：宽度=100%。 */
.knowledge-graph-page__filters select{width:100%}
/* .knowledge-graph-page__reset：margin-left=auto。 */
.knowledge-graph-page__reset{margin-left:auto}
/* .knowledge-graph-page__export：背景=var(--blue)；文字颜色=#fff。 */
.knowledge-graph-page__export{border-color:var(--blue)!important;background:var(--blue)!important;color:#fff!important}
/* .knowledge-graph-page__export:hover：filter=brightness(.94)。 */
.knowledge-graph-page__export:hover{filter:brightness(.94)}
/* .knowledge-graph-page__export-status：定位方式=absolute；右侧偏移=16px；顶部偏移=45px；叠放顺序=9。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 叠放层级设为 9；比较范围受所在层叠上下文限制。 */
.knowledge-graph-page__export-status{position:absolute;right:16px;top:45px;z-index:9;padding:6px 10px;border:1px solid var(--green);border-radius:5px;background:var(--green-bg);color:var(--green);font-size:10px;box-shadow:var(--shadow-sm)}
/* .knowledge-graph-page__export-status:empty：布局方式=none。 */
.knowledge-graph-page__export-status:empty{display:none}
/* .knowledge-graph-page__body：定位方式=relative；布局方式=flex；弹性空间分配=1；最小高度=0。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
.knowledge-graph-page__body{position:relative;display:flex;flex:1;min-height:0}
/* .knowledge-graph-canvas：定位方式=relative；弹性空间分配=1；最小宽度=0；最小高度=0。 */
/* 允许内容宽度小于其固有最小宽度，避免长文本或画布撑开父级布局。 */
/* 允许内容高度在父级约束内收缩，使内部滚动区域能够按可用高度布局。 */
/* 溢出内容在边界处裁剪，防止覆盖相邻界面区域。 */
.knowledge-graph-canvas{position:relative;flex:1;min-width:0;min-height:0;overflow:hidden;background-color:var(--bg-panel);background-image:radial-gradient(circle,var(--border) 1px,transparent 1px);background-size:22px 22px}
/* .knowledge-graph-svg：布局方式=block；宽度=100%；高度=100%；指针样式=grab。 */
.knowledge-graph-svg{display:block;width:100%;height:100%;cursor:grab;touch-action:none}
/* .knowledge-graph-svg:active：指针样式=grabbing。 */
.knowledge-graph-svg:active{cursor:grabbing}
/* .knowledge-graph-relations path：状态过渡=opacity .15s,stroke .15s。 */
.knowledge-graph-relations path{fill:none;stroke:var(--border-dark);stroke-width:1.5;vector-effect:non-scaling-stroke;transition:opacity .15s,stroke .15s}
/* .knowledge-graph-relations path.is-detectability：stroke=var(--green)。 */
.knowledge-graph-relations path.is-detectability{stroke:var(--green)}
/* .knowledge-graph-relations path.is-detectability.is-negative：stroke=var(--textd)；stroke-dasharray=5 4。 */
.knowledge-graph-relations path.is-detectability.is-negative{stroke:var(--textd);stroke-dasharray:5 4}
/* .knowledge-graph-relations path.is-manifests_as：stroke=var(--purple)。 */
.knowledge-graph-relations path.is-manifests_as{stroke:var(--purple)}
/* .knowledge-graph-relations path.is-requires_operation：stroke=var(--orange)。 */
.knowledge-graph-relations path.is-requires_operation{stroke:var(--orange)}
/* .knowledge-graph-relations path.is-allows_instrument：stroke=var(--purple)。 */
.knowledge-graph-relations path.is-allows_instrument{stroke:var(--purple)}
/* .knowledge-graph-relations path.is-resolved_by_replacing：stroke=var(--red)。 */
.knowledge-graph-relations path.is-resolved_by_replacing{stroke:var(--red)}
/* .knowledge-graph-relations path.is-dimmed,.knowledge-graph-relations text.is-dimmed：透明度=.13。 */
.knowledge-graph-relations path.is-dimmed,.knowledge-graph-relations text.is-dimmed{opacity:.13}
/* .knowledge-graph-relations text：字号=9px；指针命中规则=none。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
.knowledge-graph-relations text{paint-order:stroke;stroke:var(--bg-panel);stroke-width:4px;fill:var(--text2);font-family:var(--font-ui);font-size:9px;pointer-events:none}
/* #knowledge-graph-arrow path：fill=var(--textm)。 */
#knowledge-graph-arrow path{fill:var(--textm)}
/* .knowledge-graph-nodes>g：指针样式=pointer；状态过渡=opacity .15s。 */
.knowledge-graph-nodes>g{cursor:pointer;transition:opacity .15s}
/* .knowledge-graph-nodes>g.is-dimmed：透明度=.18。 */
.knowledge-graph-nodes>g.is-dimmed{opacity:.18}
/* .knowledge-graph-nodes rect：fill=var(--bg-panel)；stroke=var(--border-mid)。 */
.knowledge-graph-nodes rect{fill:var(--bg-panel);stroke:var(--border-mid);stroke-width:1.5;vector-effect:non-scaling-stroke;filter:drop-shadow(0 3px 4px rgba(30,58,95,.08))}
/* .knowledge-graph-svg.is-panning：指针样式=grabbing。 */
.knowledge-graph-svg.is-panning{cursor:grabbing}
/* .knowledge-graph-svg.is-panning .knowledge-graph-nodes rect：filter=none。 */
.knowledge-graph-svg.is-panning .knowledge-graph-nodes rect{filter:none}
/* .knowledge-graph-nodes circle：fill=var(--blue-bg)；stroke=var(--blue)。 */
.knowledge-graph-nodes circle{fill:var(--blue-bg);stroke:var(--blue);stroke-width:1.3;vector-effect:non-scaling-stroke}
/* .knowledge-graph-nodes .is-fault rect：stroke=var(--red-border)。 */
.knowledge-graph-nodes .is-fault rect{stroke:var(--red-border)}
/* .knowledge-graph-nodes .is-fault circle：fill=var(--red-bg)；stroke=var(--red)。 */
.knowledge-graph-nodes .is-fault circle{fill:var(--red-bg);stroke:var(--red)}
/* .knowledge-graph-nodes .is-fault.is-disabled rect：stroke=var(--textm)；stroke-dasharray=5 4。 */
.knowledge-graph-nodes .is-fault.is-disabled rect{stroke:var(--textm);stroke-dasharray:5 4;fill:var(--bg-card)}
/* .knowledge-graph-nodes .is-fault.is-disabled circle：fill=var(--bg-card)；stroke=var(--textm)。 */
.knowledge-graph-nodes .is-fault.is-disabled circle{fill:var(--bg-card);stroke:var(--textm)}
/* .knowledge-graph-nodes .is-signalEdge rect：stroke=#f2c795。 */
.knowledge-graph-nodes .is-signalEdge rect{stroke:#f2c795}
/* .knowledge-graph-nodes .is-signalEdge circle：fill=var(--orange-bg)；stroke=var(--orange)。 */
.knowledge-graph-nodes .is-signalEdge circle{fill:var(--orange-bg);stroke:var(--orange)}
/* .knowledge-graph-nodes .is-measurementPoint rect：stroke=#9ed4ae。 */
.knowledge-graph-nodes .is-measurementPoint rect{stroke:#9ed4ae}
/* .knowledge-graph-nodes .is-measurementPoint circle：fill=var(--green-bg)；stroke=var(--green)。 */
.knowledge-graph-nodes .is-measurementPoint circle{fill:var(--green-bg);stroke:var(--green)}
/* .knowledge-graph-nodes .is-phenomenon rect：fill=var(--purple-bg)；stroke=var(--purple)。 */
.knowledge-graph-nodes .is-phenomenon rect{fill:var(--purple-bg);stroke:var(--purple)}
/* .knowledge-graph-nodes .is-phenomenon circle：fill=var(--purple-bg)；stroke=var(--purple)。 */
.knowledge-graph-nodes .is-phenomenon circle{fill:var(--purple-bg);stroke:var(--purple)}
/* .knowledge-graph-nodes .is-operationRequirement rect,.knowledge-graph-nodes .is-operationRequirement circle：fill=var(--orange-bg)；stroke=var(--orange)。 */
.knowledge-graph-nodes .is-operationRequirement rect,.knowledge-graph-nodes .is-operationRequirement circle{fill:var(--orange-bg);stroke:var(--orange)}
/* .knowledge-graph-nodes .is-measurementInstrument rect,.knowledge-graph-nodes .is-measurementInstrument circle：fill=var(--purple-bg)；stroke=var(--purple)。 */
.knowledge-graph-nodes .is-measurementInstrument rect,.knowledge-graph-nodes .is-measurementInstrument circle{fill:var(--purple-bg);stroke:var(--purple)}
/* .knowledge-graph-nodes .is-selected rect：stroke=var(--blue)；stroke-width=2.5。 */
.knowledge-graph-nodes .is-selected rect{stroke:var(--blue);stroke-width:2.5;filter:drop-shadow(0 5px 8px rgba(29,111,191,.2))}
/* .knowledge-graph-node__glyph：字号=9px；字重=600；指针命中规则=none。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
.knowledge-graph-node__glyph{fill:var(--text);font-family:var(--font-data);font-size:9px;font-weight:600;pointer-events:none}
/* .knowledge-graph-node__label：字号=10px；字重=600；指针命中规则=none。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
.knowledge-graph-node__label{fill:var(--text);font-size:10px;font-weight:600;pointer-events:none}
/* .knowledge-graph-node__id：字号=7.5px；指针命中规则=none。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
.knowledge-graph-node__id{fill:var(--textm);font-family:var(--font-data);font-size:7.5px;pointer-events:none}
/* .knowledge-graph-legend：定位方式=absolute；顶部偏移=12px；左侧偏移=14px；叠放顺序=2。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
/* 叠放层级设为 2；比较范围受所在层叠上下文限制。 */
.knowledge-graph-legend{position:absolute;top:12px;left:14px;z-index:2;display:flex;flex-wrap:wrap;gap:8px 16px;max-width:calc(100% - 28px);padding:10px 12px;border:1px solid var(--border);border-radius:7px;background:rgba(255,255,255,.9);color:var(--text2);font-size:11px;line-height:1.4;pointer-events:none}
/* .knowledge-graph-legend span：布局方式=flex；交叉轴对齐=center；元素间距=6px；空白与换行规则=nowrap。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
/* 禁止文本自动换行，内容超出时由宽度和溢出规则决定显示方式。 */
.knowledge-graph-legend span{display:flex;align-items:center;gap:6px;white-space:nowrap}
/* .knowledge-graph-legend i：宽度=12px；高度=12px；弹性空间分配=0 0 12px；圆角=3px。 */
.knowledge-graph-legend i{width:12px;height:12px;flex:0 0 12px;border-radius:3px;background:var(--blue)}
/* .knowledge-graph-legend .is-fault i：背景=var(--red)。 */
.knowledge-graph-legend .is-fault i{background:var(--red)}
/* .knowledge-graph-legend .is-fault.is-disabled i：边框=1px dashed var(--textm)；背景=var(--bg-card)。 */
.knowledge-graph-legend .is-fault.is-disabled i{border:1px dashed var(--textm);background:var(--bg-card)}
/* .knowledge-graph-legend .is-signalEdge i：背景=var(--orange)。 */
.knowledge-graph-legend .is-signalEdge i{background:var(--orange)}
/* .knowledge-graph-legend .is-measurementPoint i,.knowledge-graph-legend .is-detectable i：背景=var(--green)。 */
.knowledge-graph-legend .is-measurementPoint i,.knowledge-graph-legend .is-detectable i{background:var(--green)}
/* .knowledge-graph-legend .is-phenomenon i：背景=var(--purple)。 */
.knowledge-graph-legend .is-phenomenon i{background:var(--purple)}
/* .knowledge-graph-legend .is-operationRequirement i：背景=var(--orange)。 */
.knowledge-graph-legend .is-operationRequirement i{background:var(--orange)}
/* .knowledge-graph-legend .is-measurementInstrument i：背景=var(--purple)。 */
.knowledge-graph-legend .is-measurementInstrument i{background:var(--purple)}
/* .knowledge-graph-legend .is-undetectable i：边框=1px dashed var(--textm)；背景=transparent。 */
.knowledge-graph-legend .is-undetectable i{border:1px dashed var(--textm);background:transparent}
/* .knowledge-graph-canvas__hint：定位方式=absolute；右侧偏移=12px；底部偏移=10px；内边距=5px 8px。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
.knowledge-graph-canvas__hint{position:absolute;right:12px;bottom:10px;padding:5px 8px;border-radius:5px;background:rgba(255,255,255,.9);color:var(--textm);font-size:9px;pointer-events:none}
/* .knowledge-graph-canvas__empty：定位方式=absolute；布局方式=grid；文字颜色=var(--textm)；字号=12px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 此区域不作为指针事件的命中目标；启用命中的子元素仍可接收事件。 */
.knowledge-graph-canvas__empty{position:absolute;inset:0;display:grid;place-items:center;color:var(--textm);font-size:12px;pointer-events:none}
/* .knowledge-graph-detail：定位方式=absolute；顶部偏移=12px；右侧偏移=12px；底部偏移=12px。 */
/* 内容超出边界时才显示滚动条，保持该区域尺寸约束。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
/* 叠放层级设为 4；比较范围受所在层叠上下文限制。 */
.knowledge-graph-detail{position:absolute;top:12px;right:12px;bottom:12px;z-index:4;width:300px;overflow:auto;padding:18px;border:1px solid var(--border);border-radius:9px;background:rgba(255,255,255,.97);box-shadow:var(--shadow-lg)}
/* .knowledge-graph-detail__close：定位方式=absolute；顶部偏移=10px；右侧偏移=10px；宽度=28px。 */
/* 采用绝对定位并脱离普通文档流；偏移量以最近的定位祖先为参照。 */
.knowledge-graph-detail__close{position:absolute;top:10px;right:10px;width:28px;height:28px;border:1px solid var(--border);border-radius:5px;background:var(--bg-panel);color:var(--text2);font-size:18px;cursor:pointer}
/* .knowledge-graph-detail__kind：布局方式=inline-block；内边距=3px 7px；圆角=999px；背景=var(--blue-bg)。 */
.knowledge-graph-detail__kind{display:inline-block;margin-bottom:6px;padding:3px 7px;border-radius:999px;background:var(--blue-bg);color:var(--blue);font-size:9px;font-weight:600}
/* .knowledge-graph-detail h2：字号=16px；行高=1.35。 */
.knowledge-graph-detail h2{padding-right:30px;font-size:16px;line-height:1.35;word-break:break-word}
/* .knowledge-graph-detail>code：布局方式=block；文字颜色=var(--textm)；字号=9px。 */
.knowledge-graph-detail>code{display:block;margin-top:5px;color:var(--textm);font-family:var(--font-data);font-size:9px;word-break:break-all}
/* .knowledge-graph-detail__properties：布局方式=grid；元素间距=0；外边距=16px 0。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.knowledge-graph-detail__properties{display:grid;gap:0;margin:16px 0}
/* .knowledge-graph-detail__properties div：布局方式=grid；网格列分配=90px 1fr；元素间距=8px；内边距=7px 0。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.knowledge-graph-detail__properties div{display:grid;grid-template-columns:90px 1fr;gap:8px;padding:7px 0;border-bottom:1px solid var(--border);font-size:10px}
/* .knowledge-graph-detail__properties dt：文字颜色=var(--textm)。 */
.knowledge-graph-detail__properties dt{color:var(--textm);word-break:break-word}
/* .knowledge-graph-detail__properties dd：文字颜色=var(--text)。 */
.knowledge-graph-detail__properties dd{color:var(--text);text-align:right;word-break:break-word}
/* .knowledge-graph-detail h3：外边距=18px 0 8px；字号=11px。 */
.knowledge-graph-detail h3{margin:18px 0 8px;font-size:11px}
/* .knowledge-graph-detail__relations：布局方式=grid；元素间距=7px。 */
/* 使用网格布局；列宽和行高由本规则中的网格轨道设置共同约束。 */
.knowledge-graph-detail__relations{display:grid;gap:7px;list-style:none}
/* .knowledge-graph-detail__relations li：内边距=8px 9px；边框=1px solid var(--border)；圆角=6px；背景=var(--bg-panel)。 */
.knowledge-graph-detail__relations li{padding:8px 9px;border:1px solid var(--border);border-radius:6px;background:var(--bg-panel)}
/* .knowledge-graph-detail__relations span：文字颜色=var(--blue)；字号=9px；字重=600。 */
.knowledge-graph-detail__relations span{color:var(--blue);font-size:9px;font-weight:600}
/* .knowledge-graph-detail__relations p：外边距=4px 0；文字颜色=var(--text)；字号=10px；行高=1.5。 */
.knowledge-graph-detail__relations p{margin:4px 0;color:var(--text);font-size:10px;line-height:1.5;word-break:break-word}
/* .knowledge-graph-detail__relations small：文字颜色=var(--textm)；字号=8px。 */
.knowledge-graph-detail__relations small{color:var(--textm);font-family:var(--font-data);font-size:8px}
/* .knowledge-graph-maintenance-detail：宽度=370px。 */
.knowledge-graph-maintenance-detail{width:370px}
/* .knowledge-graph-maintenance-detail__intro,.knowledge-graph-maintenance-detail__empty：外边距=8px 0 14px；文字颜色=var(--textm)；字号=10px；行高=1.6。 */
.knowledge-graph-maintenance-detail__intro,.knowledge-graph-maintenance-detail__empty{margin:8px 0 14px;color:var(--textm);font-size:10px;line-height:1.6}
/* .knowledge-graph-maintenance-detail__point：内边距=12px；边框=1px solid var(--border)；圆角=7px；背景=var(--bg-panel)。 */
.knowledge-graph-maintenance-detail__point{margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:7px;background:var(--bg-panel)}
/* .knowledge-graph-maintenance-detail__point h3：外边距=0 0 9px；字号=11px；行高=1.5。 */
.knowledge-graph-maintenance-detail__point h3{margin:0 0 9px;font-size:11px;line-height:1.5}
/* .knowledge-graph-maintenance-detail__point label：布局方式=block；文字颜色=var(--textm)；字号=9px。 */
.knowledge-graph-maintenance-detail__point label{display:block;margin-bottom:5px;color:var(--textm);font-size:9px}
/* .knowledge-graph-maintenance-detail__point textarea：布局方式=block；宽度=100%；最小高度=76px；内边距=8px。 */
.knowledge-graph-maintenance-detail__point textarea{display:block;width:100%;min-height:76px;resize:vertical;padding:8px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-card);color:var(--text);font:inherit;font-size:10px;line-height:1.5}
/* .knowledge-graph-maintenance-detail__point textarea:focus：阴影=var(--ring-blue)。 */
.knowledge-graph-maintenance-detail__point textarea:focus{outline:0;border-color:var(--blue);box-shadow:var(--ring-blue)}
/* .knowledge-graph-maintenance-detail__actions：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；元素间距=8px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.knowledge-graph-maintenance-detail__actions{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
/* .knowledge-graph-maintenance-detail__actions small：文字颜色=var(--textm)；字号=9px；行高=1.4。 */
.knowledge-graph-maintenance-detail__actions small{color:var(--textm);font-size:9px;line-height:1.4}
/* .knowledge-graph-maintenance-detail__actions button：弹性空间分配=none；高度=27px；内边距=0 9px；边框=1px solid var(--blue)。 */
.knowledge-graph-maintenance-detail__actions button{flex:none;height:27px;padding:0 9px;border:1px solid var(--blue);border-radius:5px;background:var(--blue);color:#fff;cursor:pointer;font-size:10px}
/* .knowledge-graph-specification-detail：宽度=390px。 */
.knowledge-graph-specification-detail{width:390px}
/* .knowledge-graph-specification-detail__intro：外边距=8px 0 14px；文字颜色=var(--textm)；字号=10px；行高=1.6。 */
.knowledge-graph-specification-detail__intro{margin:8px 0 14px;color:var(--textm);font-size:10px;line-height:1.6}
/* .knowledge-graph-specification-detail__section：内边距=12px；边框=1px solid var(--border)；圆角=7px；背景=var(--bg-panel)。 */
.knowledge-graph-specification-detail__section{margin-top:12px;padding:12px;border:1px solid var(--border);border-radius:7px;background:var(--bg-panel)}
/* .knowledge-graph-specification-detail__section h3：外边距=0 0 9px；字号=11px。 */
.knowledge-graph-specification-detail__section h3{margin:0 0 9px;font-size:11px}
/* .knowledge-graph-specification-detail__section label：布局方式=block；文字颜色=var(--textm)；字号=9px。 */
.knowledge-graph-specification-detail__section label{display:block;margin-bottom:5px;color:var(--textm);font-size:9px}
/* .knowledge-graph-specification-detail__section textarea：布局方式=block；宽度=100%；最小高度=90px；内边距=8px。 */
.knowledge-graph-specification-detail__section textarea{display:block;width:100%;min-height:90px;resize:vertical;padding:8px;border:1px solid var(--border-mid);border-radius:5px;background:var(--bg-card);color:var(--text);font:inherit;font-size:10px;line-height:1.5}
/* .knowledge-graph-specification-detail__section textarea:focus：阴影=var(--ring-blue)。 */
.knowledge-graph-specification-detail__section textarea:focus{outline:0;border-color:var(--blue);box-shadow:var(--ring-blue)}
/* .knowledge-graph-specification-detail__actions：布局方式=flex；交叉轴对齐=center；主轴对齐=space-between；元素间距=8px。 */
/* 使用弹性布局；子项沿 row（默认横向） 排列，剩余空间由 flex 属性分配。 */
.knowledge-graph-specification-detail__actions{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px}
/* .knowledge-graph-specification-detail__actions small：文字颜色=var(--textm)；字号=9px；行高=1.4。 */
.knowledge-graph-specification-detail__actions small{color:var(--textm);font-size:9px;line-height:1.4}
/* .knowledge-graph-specification-detail__actions button：弹性空间分配=none；高度=27px；内边距=0 9px；边框=1px solid var(--blue)。 */
.knowledge-graph-specification-detail__actions button{flex:none;height:27px;padding:0 9px;border:1px solid var(--blue);border-radius:5px;background:var(--blue);color:#fff;cursor:pointer;font-size:10px}
@media (max-width:980px){/* .knowledge-graph-page__header：元素间距=10px。 */
.knowledge-graph-page__header{gap:10px}/* .knowledge-graph-page__summary span：最小宽度=52px。 */
.knowledge-graph-page__summary span{min-width:52px}/* .knowledge-graph-page__toolbar：换行规则=wrap。 */
.knowledge-graph-page__toolbar{flex-wrap:wrap}/* .knowledge-graph-page__search：弹性空间分配=1 1 260px。 */
.knowledge-graph-page__search{flex:1 1 260px}/* .knowledge-graph-page__reset：margin-left=0。 */
.knowledge-graph-page__reset{margin-left:0}/* .knowledge-graph-detail：宽度=270px。 */
.knowledge-graph-detail{width:270px}}
</style>
