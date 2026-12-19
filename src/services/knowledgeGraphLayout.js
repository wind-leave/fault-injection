// 模块定位：src/services/knowledgeGraphLayout.js。
// 公开接口：KNOWLEDGE_GRAPH_NODE_KINDS、KNOWLEDGE_GRAPH_RELATION_LABELS、normalizeKnowledgeGraph、createKnowledgeGraphLayout、createMaintenanceKnowledgeGraphLayout、createSpecificationKnowledgeGraphLayout、getKnowledgeGraphNodeKindLabel。
/**
 * 知识图节点KINDS（KNOWLEDGE_GRAPH_NODE_KINDS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const KNOWLEDGE_GRAPH_NODE_KINDS = Object.freeze([
  { value: 'fault', label: '故障' },
  { value: 'component', label: '设备' },
  { value: 'signalEdge', label: '连线' },
  { value: 'measurementPoint', label: '测点' },
  { value: 'phenomenon', label: '现象' },
  { value: 'operationRequirement', label: '操作要求' },
  { value: 'measurementInstrument', label: '测量仪器' }
]);

/**
 * 知识图关系标签集合（KNOWLEDGE_GRAPH_RELATION_LABELS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const KNOWLEDGE_GRAPH_RELATION_LABELS = Object.freeze({
  // 输出集合转换为（OUTPUTS_TO）：映射值为 '输出到'。
  OUTPUTS_TO: '输出到',
  // 输入集合转换为（INPUTS_TO）：映射值为 '输入到'。
  INPUTS_TO: '输入到',
  OBSERVES: '观测',
  // OCCURS响应（OCCURS_ON）：映射值为 '发生于'。
  OCCURS_ON: '发生于',
  DETECTABILITY: '可检测性',
  // MANIFESTS转换为（MANIFESTS_AS）：映射值为 '表现为'。
  MANIFESTS_AS: '表现为',
  // REQUIRES操作（REQUIRES_OPERATION）：映射值为 '操作要求'。
  REQUIRES_OPERATION: '操作要求',
  ALLOWS_INSTRUMENT: '允许使用',
  // 解析后的按REPLACING（RESOLVED_BY_REPLACING）：映射值为 '更换修复'。
  RESOLVED_BY_REPLACING: '更换修复'
});

/**
 * 文本（text）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：normalized || fallback。
 */
function text(value, fallback = '') {
  /**
   * Coordinate text.
   * Return case: normalized || fallback.
   */
  const normalized = String(value ?? '').trim();
  return normalized || fallback;
}

/**
 * 端点键（endpointKey）。
 * @param endpoint 端点。
 * 返回路径：''。
 * 返回路径：kind && id ? `${kind}:${id}` : ''。
 * 分支条件：!endpoint || typeof endpoint !== 'object'；满足时进入对应处理路径。
 */
function endpointKey(endpoint) {
  /**
   * Coordinate endpoint key.
   * Return case: "".
   * Return case: formatted text assembled from the current values or "".
   * Early exit when !endpoint || typeof endpoint !== 'object': "".
   * Delegates to text.
   */
  if (!endpoint || typeof endpoint !== 'object') return '';
  const kind = text(endpoint.kind);
  const id = text(endpoint.id);
  return kind && id ? `${kind}:${id}` : '';
}

/**
 * 规范化知识图（normalizeKnowledgeGraph）。
 * @param graph 图。
 * 返回字段：nodes（节点集合）、relations（relations）、summary（summary）、source（源）。
 */
export function normalizeKnowledgeGraph(graph) {
  /**
   * Normalize knowledge graph.
   * Return case: an object with nodes, relations, summary, source.
   * Delegates to nodesByKey.keys, relations.forEach, nodesByKey.values.
   * Delegates to text.
   */
  const source = graph && typeof graph === 'object' ? graph : {};
  const nodesByKey = new Map();

  (Array.isArray(source.nodes) ? source.nodes : []).forEach((node) => {
    /**
     * Callback within normalizeKnowledgeGraph for the enclosing operation.
     * @param node Component or canvas-node record.
     * @returns undefined.
     * Early exit when !node || typeof node !== 'object': undefined.
     * Updates member state: nodesByKey.
     * Delegates to text, nodesByKey.set.
     */
    if (!node || typeof node !== 'object') return;
    const kind = text(node.kind, 'unknown');
    const id = text(node.id);
    if (!id) return;
    const key = `${kind}:${id}`;
    nodesByKey.set(key, {
      ...node,
      id,
      kind,
      key,
      label: text(node.label, id)
    });
  });

  const relations = (Array.isArray(source.relations) ? source.relations : [])
    .map((relation, index) => {
      /**
       * Callback within normalizeKnowledgeGraph for the enclosing operation.
       * @param relation Relation supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns null.
       * @returns an object with id, type, sourceKey, targetKey, detectable, label; spread fields preserve the supplied base record.
       * Early exit when !relation || typeof relation !== 'object': null.
       * Delegates to endpointKey, nodesByKey.has, text.
       */
      if (!relation || typeof relation !== 'object') return null;
      const sourceKey = endpointKey(relation.source);
      const targetKey = endpointKey(relation.target);
      if (!sourceKey || !targetKey || !nodesByKey.has(sourceKey) || !nodesByKey.has(targetKey)) return null;
      const type = text(relation.type, 'RELATED_TO');
      const detectable = type === 'DETECTABILITY' ? Boolean(relation.detectable) : null;
      return {
        ...relation,
        id: `${type}:${sourceKey}:${targetKey}:${index}`,
        type,
        sourceKey,
        targetKey,
        detectable,
        label: type === 'DETECTABILITY'
          ? (detectable ? '可检测（1）' : '不可检测（0）')
          : text(KNOWLEDGE_GRAPH_RELATION_LABELS[type], type)
      };
    })
    .filter(Boolean);

  const degree = new Map([...nodesByKey.keys()].map((key) => [key, 0]));
  relations.forEach((relation) => {
    degree.set(relation.sourceKey, (degree.get(relation.sourceKey) || 0) + 1);
    degree.set(relation.targetKey, (degree.get(relation.targetKey) || 0) + 1);
  });

  return {
    nodes: [...nodesByKey.values()].map((node) => ({ ...node, degree: degree.get(node.key) || 0 })),
    relations,
    summary: source.summary && typeof source.summary === 'object' ? { ...source.summary } : {},
    source: text(source.source)
  };
}

/**
 * 创建知识图布局（createKnowledgeGraphLayout）。
 * @param graph 图。
 * @param options 选项；省略时使用 {}。
 * 返回字段：nodes（节点集合）、width（宽度）、height（高度）、kinds（kinds）。
 */
export function createKnowledgeGraphLayout(graph, options = {}) {
  /**
   * Create knowledge graph layout.
   * Return case: an object with nodes, width, height, kinds; spread fields preserve the supplied base record.
   * Delegates to normalizeKnowledgeGraph, KNOWLEDGE_GRAPH_NODE_KINDS.map, order.filter.
   * Delegates to normalized.nodes.map, presentKinds.map, normalized.nodes.forEach.
   * Delegates to groups.forEach, groups.values, presentKinds.forEach.
   */
  const normalized = normalizeKnowledgeGraph(graph);
  const width = Number.isFinite(options.width) ? Math.max(640, options.width) : 1200;
  const order = KNOWLEDGE_GRAPH_NODE_KINDS.map((item) => item.value);
  const presentKinds = [
    ...order.filter((kind) => normalized.nodes.some((node) => node.kind === kind)),
    ...[...new Set(normalized.nodes.map((node) => node.kind))].filter((kind) => !order.includes(kind)).sort()
  ];
  const groups = new Map(presentKinds.map((kind) => [kind, []]));
  normalized.nodes.forEach((node) => groups.get(node.kind)?.push(node));
  groups.forEach((nodes) => nodes.sort((left, right) => left.label.localeCompare(right.label, 'zh-CN')));
  const maximumRows = Math.max(1, ...[...groups.values()].map((nodes) => nodes.length));
  const height = Number.isFinite(options.height)
    ? Math.max(480, options.height)
    : Math.max(620, (maximumRows * 68) + 100);
  const columnWidth = width / Math.max(1, presentKinds.length);
  const positionedNodes = [];

  presentKinds.forEach((kind, columnIndex) => {
    /**
     * Callback for presentKinds.forEach within createKnowledgeGraphLayout.
     * @param kind Kind supplied by the caller.
     * @param columnIndex Zero-based column index.
     * Delegates to groups.get, nodes.forEach.
     */
    const nodes = groups.get(kind) || [];
    nodes.forEach((node, rowIndex) => {
      /**
       * Callback for nodes.forEach within createKnowledgeGraphLayout.
       * @param node Component or canvas-node record.
       * @param rowIndex Zero-based row index.
       * Updates member state: positionedNodes.
       * Delegates to positionedNodes.push.
       */
      positionedNodes.push({
        ...node,
        x: (columnIndex * columnWidth) + (columnWidth / 2),
        y: ((rowIndex + 1) * height) / (nodes.length + 1)
      });
    });
  });

  return {
    ...normalized,
    nodes: positionedNodes,
    width,
    height,
    kinds: presentKinds
  };
}

/**
 * alignRelated列（alignRelatedColumn）。
 * @param nodes 节点集合。
 * @param parentIdForNode 父级标识面向节点。
 * @param parentY 父级纵坐标。
 * @param height 高度。
 * @param compareSiblings 比较Siblings。
 * 返回路径：new Map()。
 * 返回路径：new Map(ordered.map((item, index) => [item.key, positions[index]]))。
 * 分支条件：!ordered.length；满足时进入对应处理路径。
 * 分支条件：overflow > 0；满足时进入对应处理路径。
 * 后续分支条件：positions[0] < margin；按函数中的先后顺序参与处理。
 * 后续分支条件：positions.at(-1) > height - margin；按函数中的先后顺序参与处理。
 */
function alignRelatedColumn(nodes, parentIdForNode, parentY, height, compareSiblings) {
  /**
   * Coordinate align related column.
   * Return case: new Map().
   * Return case: new Map(ordered.map((item, index) => [item.key, positions[index]])).
   * Early exit when !ordered.length: new Map().
   * Delegates to nodes.forEach, grouped.entries, ordered.forEach.
   * Delegates to positions.at, positions.forEach, ordered.map.
   */
  const gap = 62;
  const margin = 46;
  const grouped = new Map();
  nodes.forEach((node) => {
    /**
     * Callback for nodes.forEach within alignRelatedColumn.
     * @param node Component or canvas-node record.
     * Updates member state: siblings, grouped.
     * Delegates to parentIdForNode, grouped.get, siblings.push.
     */
    const parentId = parentIdForNode(node);
    const siblings = grouped.get(parentId) || [];
    siblings.push(node);
    grouped.set(parentId, siblings);
  });
  const ordered = [...grouped.entries()]
    .sort(([left], [right]) => (parentY.get(left) ?? height / 2) - (parentY.get(right) ?? height / 2))
    .flatMap(([parentId, siblings]) => siblings
      .sort(compareSiblings)
      .map((node, index) => ({
        key: node.key,
        desiredY: (parentY.get(parentId) ?? height / 2) + ((index - ((siblings.length - 1) / 2)) * gap)
      })));
  if (!ordered.length) return new Map();
  const positions = [];
  ordered.forEach(({ desiredY }, index) => {
    positions.push(Math.max(desiredY, index ? positions[index - 1] + gap : margin));
  });
  const overflow = positions.at(-1) - (height - margin);
  if (overflow > 0) positions.forEach((position, index) => { positions[index] = position - overflow; });
  if (positions[0] < margin) {
    const correction = margin - positions[0];
    positions.forEach((position, index) => { positions[index] = position + correction; });
  }
  if (positions.at(-1) > height - margin) {
    positions.forEach((position, index) => { positions[index] = margin + (index * gap); });
  }
  return new Map(ordered.map((item, index) => [item.key, positions[index]]));
}

/**
 * 创建Maintenance知识图布局（createMaintenanceKnowledgeGraphLayout）。
 * @param graph 图。
 * @param options 选项；省略时使用 {}。
 * 返回字段：width（宽度）、height（高度）、nodes（节点集合）。
 */
export function createMaintenanceKnowledgeGraphLayout(graph, options = {}) {
  /**
   * Create maintenance knowledge graph layout.
   * Return case: an object with width, height, nodes; spread fields preserve the supplied base record.
   * Delegates to createKnowledgeGraphLayout, layout.nodes.filter, faults.forEach.
   * Delegates to points.forEach, layout.relations.forEach, alignRelatedColumn.
   * Delegates to layout.nodes.map.
   */
  const layout = createKnowledgeGraphLayout(graph, options);
  const width = Math.max(800, layout.width);
  const faults = layout.nodes.filter((node) => node.kind === 'fault')
    .sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'));
  const entities = layout.nodes.filter((node) => node.kind === 'component' || node.kind === 'signalEdge');
  const points = layout.nodes.filter((node) => node.kind === 'measurementPoint')
    .sort((left, right) => String(left.pointCode || left.label).localeCompare(String(right.pointCode || right.label), 'zh-CN', { numeric: true }));
  const phenomena = layout.nodes.filter((node) => node.kind === 'phenomenon');
  const height = Math.max(layout.height, Math.max(faults.length, entities.length, points.length, phenomena.length, 1) * 68 + 100);
  const yByKey = new Map();
  const faultY = new Map();
  faults.forEach((node, index) => {
    /**
     * Callback for faults.forEach within createMaintenanceKnowledgeGraphLayout.
     * @param node Component or canvas-node record.
     * @param index Zero-based position in the current sequence.
     * Updates member state: yByKey, faultY.
     * Delegates to yByKey.set, faultY.set.
     */
    const y = ((index + 1) * height) / (faults.length + 1);
    yByKey.set(node.key, y);
    faultY.set(node.id, y);
  });
  const pointY = new Map();
  points.forEach((node, index) => {
    /**
     * Callback for points.forEach within createMaintenanceKnowledgeGraphLayout.
     * @param node Component or canvas-node record.
     * @param index Zero-based position in the current sequence.
     * Updates member state: yByKey, pointY.
     * Delegates to yByKey.set, pointY.set.
     */
    const y = ((index + 1) * height) / (points.length + 1);
    yByKey.set(node.key, y);
    pointY.set(node.id, y);
  });
  const entityFault = new Map();
  layout.relations.forEach((relation) => {
    /**
     * Callback for layout.relations.forEach within createMaintenanceKnowledgeGraphLayout.
     * @param relation Relation supplied by the caller.
     * Updates member state: entityFault.
     * Delegates to entityFault.get, faultY.get, entityFault.set.
     */
    if ((relation.type === 'OCCURS_ON' || relation.type === 'RESOLVED_BY_REPLACING')
      && relation.source?.kind === 'fault'
      && (relation.target?.kind === 'component' || relation.target?.kind === 'signalEdge')) {
      const previous = entityFault.get(relation.targetKey);
      if (!previous || (faultY.get(relation.source.id) ?? Infinity) < (faultY.get(previous) ?? Infinity)) {
        entityFault.set(relation.targetKey, relation.source.id);
      }
    }
  });
  alignRelatedColumn(entities, (node) => entityFault.get(node.key), faultY, height,
    (left, right) => left.label.localeCompare(right.label, 'zh-CN'))
    .forEach((y, key) => yByKey.set(key, y));
  alignRelatedColumn(phenomena, (node) => node.pointId, pointY, height,
    (left, right) => (left.phenomenonOrder ?? 0) - (right.phenomenonOrder ?? 0))
    .forEach((y, key) => yByKey.set(key, y));
  const columnX = { fault: width * 0.12, component: width * 0.36, signalEdge: width * 0.36, measurementPoint: width * 0.62, phenomenon: width * 0.86 };
  return {
    ...layout,
    width,
    height,
    nodes: layout.nodes.map((node) => ({ ...node, x: columnX[node.kind] ?? node.x, y: yByKey.get(node.key) ?? node.y }))
  };
}

/**
 * 创建Specification知识图布局（createSpecificationKnowledgeGraphLayout）。
 * @param graph 图。
 * @param options 选项；省略时使用 {}。
 * 返回字段：width（宽度）、height（高度）、nodes（节点集合）。
 */
export function createSpecificationKnowledgeGraphLayout(graph, options = {}) {
  /**
   * Create specification knowledge graph layout.
   * Return case: an object with width, height, nodes; spread fields preserve the supplied base record.
   * Delegates to createKnowledgeGraphLayout, layout.nodes.filter, devices.forEach.
   * Delegates to alignRelatedColumn, layout.nodes.map.
   */
  const layout = createKnowledgeGraphLayout(graph, options);
  const width = Math.max(800, layout.width);
  const devices = layout.nodes.filter((node) => node.kind === 'component')
    .sort((left, right) => left.label.localeCompare(right.label, 'zh-CN'));
  const requirements = layout.nodes.filter((node) => node.kind === 'operationRequirement');
  const instruments = layout.nodes.filter((node) => node.kind === 'measurementInstrument');
  const height = Math.max(layout.height, Math.max(devices.length, requirements.length, instruments.length, 1) * 68 + 100);
  const deviceY = new Map();
  devices.forEach((node, index) => deviceY.set(node.id, ((index + 1) * height) / (devices.length + 1)));
  /**
   * 按Order（byOrder）。
   * @param left 左侧。
   * @param right 右侧。
   * 返回路径：(left.itemOrder ?? 0) - (right.itemOrder ?? 0)。
   */
  const byOrder = (left, right) => (left.itemOrder ?? 0) - (right.itemOrder ?? 0);
  const requirementY = alignRelatedColumn(requirements, (node) => node.deviceId, deviceY, height, byOrder);
  const instrumentY = alignRelatedColumn(instruments, (node) => node.deviceId, deviceY, height, byOrder);
  return {
    ...layout,
    width,
    height,
    nodes: layout.nodes.map((node) => {
      /**
       * Callback for layout.nodes.map within createSpecificationKnowledgeGraphLayout.
       * @param node Component or canvas-node record.
       * @returns an object with x, y; spread fields preserve the supplied base record.
       * @returns the node value.
       * Early exit when node.kind === 'component': an object with x, y; spread fields preserve the supplied base record.
       * Delegates to deviceY.get, requirementY.get, instrumentY.get.
       */
      if (node.kind === 'component') return { ...node, x: width * 0.5, y: deviceY.get(node.id) };
      if (node.kind === 'operationRequirement') return { ...node, x: width * 0.18, y: requirementY.get(node.key) ?? node.y };
      if (node.kind === 'measurementInstrument') return { ...node, x: width * 0.82, y: instrumentY.get(node.key) ?? node.y };
      return node;
    })
  };
}

/**
 * 获取知识图节点类别标签（getKnowledgeGraphNodeKindLabel）。
 * @param kind 类别。
 * 返回路径：KNOWLEDGE_GRAPH_NODE_KINDS.find((item) => item.value === kind)?.label || kind || '未知'。
 */
export function getKnowledgeGraphNodeKindLabel(kind) {
  /**
   * Resolve knowledge graph node kind label.
   * Return case: KNOWLEDGE_GRAPH_NODE_KINDS.find((item) => item.value === kind)?.label || kind || '未知'.
   * Delegates to KNOWLEDGE_GRAPH_NODE_KINDS.find.
   */
  return KNOWLEDGE_GRAPH_NODE_KINDS.find((item) => item.value === kind)?.label || kind || '未知';
}
