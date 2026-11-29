// 模块定位：src/services/simulationInterfaceLockService.js。
// 公开接口：initializeSimulationInterfaceLock、lockSimulationInterfaces。
/**
 * 端口KINDS（PORT_KINDS）。
 * 按声明顺序保存 3 个初始条目；消费者可据此保持配置顺序。
 */
const PORT_KINDS = ['inputs', 'outputs', 'middleVars'];

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 */
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * 判断仿真块（isSimulationBlock）。
 * @param node 节点。
 * 返回路径：node?.type === 'simulation_block'。
 */
function isSimulationBlock(node) {
  return node?.type === 'simulation_block';
}

/**
 * 列表（list）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function list(value) {
  return Array.isArray(value) ? value : [];
}

/**
 * 获取定义（getDefinition）。
 * @param node 节点。
 * 返回字段：name（名称）、ports（端口集合）、pythonPortMapping（Python端口Mapping）。
 */
function getDefinition(node) {
  return {
    name: String(node?.props?.name ?? ''),
    ports: Object.fromEntries(PORT_KINDS.map((kind) => [
      kind,
      clone(list(node?.props?.[kind]))
    ])),
    pythonPortMapping: Object.fromEntries(PORT_KINDS.map((kind) => [
      kind,
      clone(list(node?.pythonBinding?.portMapping?.[kind]))
    ]))
  };
}

/**
 * 应用定义（applyDefinition）。
 * @param node 节点。
 * @param definition 定义。
 * 返回路径：next。
 * 分支条件：next.pythonBinding?.bound；满足时进入对应处理路径。
 * 成员写入：next.props、next.pythonBinding.portMapping、next.simulationInterfaceDefinition；调用时需考虑这些状态变更。
 */
function applyDefinition(node, definition) {
  const next = clone(node);
  next.props = {
    ...(next.props ?? {}),
    name: definition.name
  };
  PORT_KINDS.forEach((kind) => {
    next.props[kind] = clone(definition.ports?.[kind] ?? []);
  });

  if (next.pythonBinding?.bound) {
    next.pythonBinding.portMapping = {
      ...(next.pythonBinding.portMapping ?? {}),
      ...Object.fromEntries(PORT_KINDS.map((kind) => [
        kind,
        clone(definition.pythonPortMapping?.[kind] ?? [])
      ]))
    };
  }

  next.simulationInterfaceDefinition = clone(definition);
  return next;
}

/**
 * 收集节点集合（collectNodes）。
 * @param snapshot 快照；省略时使用 {}。
 * 返回路径：nodes。
 */
function collectNodes(snapshot = {}) {
  const safeSnapshot = snapshot && typeof snapshot === 'object' ? snapshot : {};
  const nodes = [];
  const seenIds = new Set();
  /**
   * 追加（append）。
   * @param items 项集合。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   */
  const append = (items) => {
    list(items).forEach((node) => {
      if (!node || (node.id && seenIds.has(node.id))) {
        return;
      }
      if (node.id) {
        seenIds.add(node.id);
      }
      nodes.push(node);
    });
  };

  append(safeSnapshot.modelNodes);
  Object.values(safeSnapshot.canvases ?? {}).forEach((canvas) => append(canvas?.nodes));
  return nodes;
}

/**
 * 锁定节点（lockNode）。
 * @param node 节点。
 * @param definition 定义。
 * 返回路径：clone(node)。
 * 返回路径：applyDefinition(node, definition ?? node.simulationInterfaceDefinition ?? getDefinition(node))。
 * 分支条件：!isSimulationBlock(node)；满足时进入对应处理路径。
 */
function lockNode(node, definition) {
  if (!isSimulationBlock(node)) {
    return clone(node);
  }
  return applyDefinition(node, definition ?? node.simulationInterfaceDefinition ?? getDefinition(node));
}

/**
 * 锁定节点集合（lockNodeCollection）。
 * @param nodes 节点集合。
 * @param definitionsById 定义集合按标识。
 * 返回路径：list(nodes).map((node) => lockNode(node, definitionsById.get(node?.id)))。
 */
function lockNodeCollection(nodes, definitionsById) {
  return list(nodes).map((node) => lockNode(node, definitionsById.get(node?.id)));
}

/**
 * 初始化仿真接口锁定（initializeSimulationInterfaceLock）。
 * @param node 节点。
 * @param { replace = false } 按字段解构的输入；省略时使用 {}。
 * 返回路径：clone(node)。
 * 返回路径：applyDefinition(node, definition)。
 * 分支条件：!isSimulationBlock(node)；满足时进入对应处理路径。
 */
export function initializeSimulationInterfaceLock(node, { replace = false } = {}) {
  if (!isSimulationBlock(node)) {
    return clone(node);
  }
  const definition = !replace && node.simulationInterfaceDefinition
    ? node.simulationInterfaceDefinition
    : getDefinition(node);
  return applyDefinition(node, definition);
}

/**
 * 锁定仿真Interfaces（lockSimulationInterfaces）。
 * @param snapshot 快照；省略时使用 {}。
 * @param { existingSnapshot = null } 按字段解构的输入；省略时使用 {}。
 * 返回路径：next。
 * 分支条件：next.canvases && typeof next.canvases === 'object' && !Array.isArray(next.canvases)；满足时进入对应处理路径。
 * 成员写入：next.modelNodes、next.canvases；调用时需考虑这些状态变更。
 */
export function lockSimulationInterfaces(snapshot = {}, { existingSnapshot = null } = {}) {
  const definitionsById = new Map(
    collectNodes(existingSnapshot)
      .filter(isSimulationBlock)
      .map((node) => {
        const locked = initializeSimulationInterfaceLock(node);
        return [locked.id, locked.simulationInterfaceDefinition];
      })
  );
  const next = clone(snapshot);
  next.modelNodes = lockNodeCollection(next.modelNodes, definitionsById);

  if (next.canvases && typeof next.canvases === 'object' && !Array.isArray(next.canvases)) {
    next.canvases = Object.fromEntries(Object.entries(next.canvases).map(([canvasId, canvas]) => [
      canvasId,
      {
        ...canvas,
        nodes: lockNodeCollection(canvas?.nodes, definitionsById)
      }
    ]));
  }

  return next;
}
