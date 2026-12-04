// 模块定位：src/services/diagnosticDetectabilityService.js。
// 公开接口：faultId、affectedEdgeIds、defaultDetectsFault、effectiveDetects、detectabilityOverrides。
/**
 * 列表（list）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
const list = (value) => Array.isArray(value) ? value : [];

/**
 * 故障标识（faultId）。
 * @param fault 故障。
 * 返回路径：fault?.id || fault?.faultModelId || fault?.faultTypeId || fault?.modelId || fault?.faultId || ''。
 */
export function faultId(fault) {
  /**
   * Coordinate fault id.
   * Return case: fault?.id || fault?.faultModelId || fault?.faultTypeId || fault?.modelId || fault?.faultId || ''.
   */
  return fault?.id || fault?.faultModelId || fault?.faultTypeId || fault?.modelId || fault?.faultId || '';
}

/**
 * affected连线标识集合（affectedEdgeIds）。
 * @param fault 故障。
 * @param edges 连线集合；省略时使用 []。
 * 返回路径：affected。
 * 返回路径：reached。
 * 分支条件：explicit.length && (explicit.length > 1 || explicit[0] !== targetEdgeId)；满足时进入对应处理路径。
 * 分支条件：available.has(targetEdgeId)；满足时进入对应处理路径。
 * 后续分支条件：localOnly；按函数中的先后顺序参与处理。
 */
export function affectedEdgeIds(fault, edges = []) {
  /**
   * Coordinate affected edge ids.
   * Return case: the affected value.
   * Return case: the reached value.
   * Early exit when localOnly: the reached value.
   * Delegates to list, available.forEach, explicit.forEach.
   * Delegates to available.has, addEdge, available.get.
   * Delegates to outgoing.get.
   */
  const available = new Map(list(edges).filter((edge) => edge?.id).map((edge) => [edge.id, edge]));
  const boundaryMappings = new Map();
  available.forEach((edge) => {
    /**
     * Callback for available.forEach within affectedEdgeIds.
     * @param edge Connection record joining source and target ports.
     * @returns undefined.
     * Early exit when !edge.subsystemBoundaryMapping || !available.has(edge.linkedExternalEdgeId): undefined.
     * Updates member state: linked, boundaryMappings.
     * Delegates to available.has, boundaryMappings.get, linked.push.
     */
    if (!edge.subsystemBoundaryMapping || !available.has(edge.linkedExternalEdgeId)) return;
    const linked = boundaryMappings.get(edge.linkedExternalEdgeId) || [];
    linked.push(edge);
    boundaryMappings.set(edge.linkedExternalEdgeId, linked);
  });
  /**
   * 映射角色（mappingRole）。
   * @param edge 连线。
   * 返回路径：edge.subsystemBoundaryRole || (String(edge.id).includes('-auto-input-') ? 'input' : '') || (String(edge.id).includes('-a。
   */
  const mappingRole = (edge) => edge.subsystemBoundaryRole
    || (String(edge.id).includes('-auto-input-') ? 'input' : '')
    || (String(edge.id).includes('-auto-output-') ? 'output' : '');
  const targetKind = fault?.targetKind || fault?.target?.kind || '';
  const targetId = fault?.targetId || fault?.target?.id || '';
  const targetEdgeId = fault?.targetEdgeId || fault?.injectionDesign?.targetEdgeId
    || fault?.injectionTarget?.edgeId || (targetKind === 'edge' ? targetId : '') || '';
  const targetNodeId = fault?.targetNodeId || fault?.hostNodeId
    || fault?.injectionDesign?.targetNodeId || fault?.injectionTarget?.nodeId
    || (targetKind === 'node' ? targetId : '') || '';
  const explicit = [...list(fault?.affectedEdges), ...list(fault?.affectedTestPointEdges)]
    .filter((id) => available.has(id));
  if (explicit.length && (explicit.length > 1 || explicit[0] !== targetEdgeId)) {
    const affected = new Set(explicit);
    explicit.forEach((id) => {
      /**
       * Callback for explicit.forEach within affectedEdgeIds.
       * @param id Stable identifier supplied by the caller.
       * Updates member state: affected.
       * Delegates to available.get, available.has, affected.add.
       */
      const edge = available.get(id);
      if (edge?.subsystemBoundaryMapping && available.has(edge.linkedExternalEdgeId)) {
        affected.add(edge.linkedExternalEdgeId);
      }
      list(boundaryMappings.get(id)).forEach((mapping) => affected.add(mapping.id));
    });
    return affected;
  }
  const outgoing = new Map();
  available.forEach((edge) => {
    /**
     * Callback for available.forEach within affectedEdgeIds.
     * @param edge Connection record joining source and target ports.
     * Updates member state: outgoing.
     * Delegates to outgoing.has, outgoing.set, outgoing.get.
     */
    const source = edge.sourceNodeId || edge.source || edge.from || edge.sourceId;
    if (!outgoing.has(source)) outgoing.set(source, []);
    outgoing.get(source).push(edge);
  });

  const reached = new Set();
  const queue = [];
  /**
   * 添加连线（addEdge）。
   * @param edge 连线。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!edge || reached.has(edge.id)；满足时进入对应处理路径。
   * 分支条件：edge.subsystemBoundaryMapping && available.has(edge.linkedExternalEdgeId)；满足时进入对应处理路径。
   * 后续分支条件：!linkedMappings.some((mapping) => mappingRole(mapping) === 'input')；按函数中的先后顺序参与处理。
   */
  const addEdge = (edge) => {
    /**
     * Add edge.
     * @param edge Connection record joining source and target ports.
     * @returns undefined.
     * Early exit when !edge || reached.has(edge.id): undefined.
     * Updates member state: reached, queue.
     * Delegates to reached.has, reached.add, available.has.
     * Delegates to addEdge, available.get, boundaryMappings.get.
     * Delegates to linkedMappings.forEach, linkedMappings.some, queue.push.
     */
    if (!edge || reached.has(edge.id)) return;
    reached.add(edge.id);
    if (edge.subsystemBoundaryMapping && available.has(edge.linkedExternalEdgeId)) {
      addEdge(available.get(edge.linkedExternalEdgeId));
    }
    const linkedMappings = boundaryMappings.get(edge.id) || [];
    linkedMappings.forEach(addEdge);
    // A subsystem input continues through its mapped child input. Traversing
    // the shell node would incorrectly mark every output of the subsystem.
    if (!linkedMappings.some((mapping) => mappingRole(mapping) === 'input')) {
      queue.push(edge.targetNodeId || edge.target || edge.to || edge.targetId);
    }
  };
  if (available.has(targetEdgeId)) addEdge(available.get(targetEdgeId));
  else list(outgoing.get(targetNodeId)).forEach(addEdge);
  // A physical parameter fault is local to the component configuration, but
  // its changed output can still be measured on downstream connections.
  const affectsParameter = fault?.layer === 'physical'
    || fault?.propagationMode === 'localParameter'
    || String(fault?.targetField || '').startsWith('params.');
  const localOnly = !affectsParameter
    && (fault?.canPropagate === false || fault?.propagationMode === 'localOnly');
  if (localOnly) return reached;

  for (let index = 0; index < queue.length; index += 1) {
    list(outgoing.get(queue[index])).forEach(addEdge);
  }
  return reached;
}

/**
 * 默认Detects故障（defaultDetectsFault）。
 * @param point 点。
 * @param fault 故障。
 * @param edges 连线集合；省略时使用 []。
 * 返回路径：Boolean(point?.edgeId && affectedEdgeIds(fault, edges).has(point.edgeId))。
 */
export function defaultDetectsFault(point, fault, edges = []) {
  /**
   * Coordinate default detects fault.
   * Return case: the result of Boolean.
   * Delegates to affectedEdgeIds.
   */
  return Boolean(point?.edgeId && affectedEdgeIds(fault, edges).has(point.edgeId));
}

/**
 * 生效的Detects（effectiveDetects）。
 * @param point 点。
 * @param faults 故障集合；省略时使用 []。
 * @param edges 连线集合；省略时使用 []。
 * 返回路径：[...new Set(list(point?.detects))]。
 * 返回路径：[...new Set([...inferred, ...Object.keys(overrides).filter((id) => overrides[id] === true)])]。
 * 分支条件：point?.detectabilityMode !== 'auto'；满足时进入对应处理路径。
 */
export function effectiveDetects(point, faults = [], edges = []) {
  /**
   * Coordinate effective detects.
   * Return case: an array of 1 entries.
   * Early exit when point?.detectabilityMode !== 'auto': an array of 1 entries.
   * Delegates to list.
   */
  if (point?.detectabilityMode !== 'auto') return [...new Set(list(point?.detects))];
  const overrides = point.detectabilityOverrides || {};
  const inferred = list(faults).filter((fault) => {
    /**
     * Callback within effectiveDetects for the enclosing operation.
     * @param fault Fault supplied by the caller.
     * @returns id && (Object.prototype.hasOwnProperty.call(overrides, id) ? Boolean(overrides[id]) : defaultDetects.
     * Delegates to faultId, defaultDetectsFault.
     */
    const id = faultId(fault);
    return id && (Object.prototype.hasOwnProperty.call(overrides, id)
      ? Boolean(overrides[id])
      : defaultDetectsFault(point, fault, edges));
  }).map(faultId);
  return [...new Set([...inferred, ...Object.keys(overrides).filter((id) => overrides[id] === true)])];
}

/**
 * 可检测性Overrides（detectabilityOverrides）。
 * @param point 点。
 * @param selectedFaultIds 所选故障标识集合；省略时使用 []。
 * @param faults 故障集合；省略时使用 []。
 * @param edges 连线集合；省略时使用 []。
 * 返回路径：overrides。
 */
export function detectabilityOverrides(point, selectedFaultIds = [], faults = [], edges = []) {
  /**
   * Coordinate detectability overrides.
   * Return case: the overrides value.
   * Delegates to list.
   */
  const selected = new Set(selectedFaultIds);
  const overrides = { ...(point?.detectabilityOverrides || {}) };
  list(faults).forEach((fault) => {
    /**
     * Callback within detectabilityOverrides for the enclosing operation.
     * @param fault Fault supplied by the caller.
     * @returns undefined.
     * Early exit when !id: undefined.
     * Updates member state: overrides[].
     * Delegates to faultId, selected.has, defaultDetectsFault.
     */
    const id = faultId(fault);
    if (!id) return;
    const value = selected.has(id);
    if (value === defaultDetectsFault(point, fault, edges)) delete overrides[id];
    else overrides[id] = value;
  });
  return overrides;
}
