// 模块定位：src/services/canvasGraph.js。
// 公开接口：getCanvasModeLabel、getPythonBindingPortCounts、canvasNumber、isFiniteCanvasPoint、resolvePortInfo、resolvePortInfos、buildEdgePath。
/**
 * 获取画布模式标签（getCanvasModeLabel）。
 * @param lineType 连线类型；省略时使用 'normal'。
 * 返回路径：'电源线'。
 * 返回路径：'CAN 总线'。
 * 分支条件：lineType === 'power'；满足时进入对应处理路径。
 * 分支条件：lineType === 'can'；满足时进入对应处理路径。
 */
export function getCanvasModeLabel(lineType = 'normal') {
  /**
   * Resolve canvas mode label.
   * Return case: "电源线".
   * Return case: "CAN 总线".
   * Return case: "普通连接线".
   * Early exit when lineType === 'power': "电源线".
   * Early exit when lineType === 'can': "CAN 总线".
   */
  if (lineType === 'power') return '电源线';
  if (lineType === 'can') return 'CAN 总线';
  return '普通连接线';
}

/**
 * 获取Python绑定端口Counts（getPythonBindingPortCounts）。
 * @param node 节点。
 * 返回字段：inputs（输入集合）、outputs（输出集合）、middleVars（middleVars）。
 * 分支条件：!binding?.bound；满足时进入对应处理路径。
 */
export function getPythonBindingPortCounts(node) {
  /**
   * Resolve python binding port counts.
   * Return case: an object with inputs, outputs, middleVars.
   * Early exit when !binding?.bound: an object with inputs, outputs, middleVars.
   */
  const binding = node?.pythonBinding;
  if (!binding?.bound) {
    return {
      inputs: 1,
      outputs: 1,
      middleVars: 0
    };
  }

  return {
    inputs: binding.portMapping.inputs.length,
    outputs: binding.portMapping.outputs.length,
    middleVars: binding.portMapping.middleVars.length
  };
}

/**
 * 画布数值（canvasNumber）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：Number.isFinite(numeric) ? numeric : fallback。
 */
export function canvasNumber(value, fallback = 0) {
  /**
   * Coordinate canvas number.
   * Return case: the numeric value or the fallback value.
   */
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/**
 * 判断有限画布点（isFiniteCanvasPoint）。
 * @param point 点。
 * 返回路径：Boolean(point) && Number.isFinite(point.x) && Number.isFinite(point.y)。
 */
export function isFiniteCanvasPoint(point) {
  /**
   * Determine finite canvas point.
   * Return case: Boolean(point) && Number.isFinite(point.x) && Number.isFinite(point.y).
   */
  return Boolean(point) && Number.isFinite(point.x) && Number.isFinite(point.y);
}

/**
 * 侧位置（sidePosition）。
 * @param value 值。
 * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : null。
 */
function sidePosition(value) {
  /**
   * Coordinate side position.
   * Return case: the numeric value or null.
   */
  const numeric = Number.parseInt(value, 10);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : null;
}

/**
 * 解析侧槽位（resolveSideSlot）。
 * @param portEntries 端口条目集合。
 * @param port 端口。
 * @param side 侧。
 * 返回字段：slot（slot）、slotCount（slot数量）。
 */
function resolveSideSlot(portEntries, port, side) {
  /**
   * Resolve side slot.
   * Return case: an object with slot, slotCount.
   * Delegates to portEntries.filter, sidePorts.forEach, slots.get.
   */
  const sidePorts = portEntries.filter(({ item, defaultSide }) => (item.side || defaultSide) === side);
  const slots = new Map();
  const occupied = new Set();

  sidePorts.forEach(({ item }) => {
    /**
     * Callback for sidePorts.forEach within resolveSideSlot.
     * @param { item } { item } supplied by the caller.
     * Updates member state: slots, occupied.
     * Delegates to sidePosition, occupied.has, slots.set.
     */
    const configured = sidePosition(item.sidePosition);
    if (configured && !occupied.has(configured)) {
      slots.set(item, configured);
      occupied.add(configured);
    }
  });

  let nextAvailable = 1;
  sidePorts.forEach(({ item }) => {
    /**
     * Callback for sidePorts.forEach within resolveSideSlot.
     * @param { item } { item } supplied by the caller.
     * @returns undefined.
     * Early exit when slots.has(item): undefined.
     * Updates member state: slots, occupied.
     * Delegates to slots.has, occupied.has, slots.set.
     */
    if (slots.has(item)) return;
    while (occupied.has(nextAvailable)) nextAvailable += 1;
    slots.set(item, nextAvailable);
    occupied.add(nextAvailable);
  });

  return {
    slot: slots.get(port) || 1,
    slotCount: Math.max(sidePorts.length, ...occupied, 1)
  };
}

/**
 * 解析端口Info（resolvePortInfo）。
 * @param node 节点。
 * @param direction 方向。
 * @param index 索引；省略时使用 0。
 * @param options 选项；省略时使用 {}。
 * 返回字段：direction（direction）、side（side）、index（索引）、localX（本地X）、localY（本地Y）、x（x）、y（y）。
 * 返回路径：null。
 * 分支条件：!node；满足时进入对应处理路径。
 * 分支条件：!port；满足时进入对应处理路径。
 * 后续分支条件：side === 'top' || side === 'bottom'；按函数中的先后顺序参与处理。
 */
export function resolvePortInfo(node, direction, index = 0, options = {}) {
  /**
   * Resolve port info.
   * Return case: null.
   * Return case: an object with direction, side, index, localX, localY, x, y; spread fields preserve the supplied base record.
   * Early exit when !node: null.
   * Early exit when !port: null.
   * Delegates to canvasNumber, resolveSideSlot.
   */
  if (!node) {
    return null;
  }

  const ports = options.ports || { inputs: [], outputs: [] };
  const portList = ports[direction === 'input' ? 'inputs' : 'outputs'] || [];
  const port = portList[index];
  if (!port) {
    return null;
  }

  const side = port.side || (direction === 'input' ? 'left' : 'right');
  const portEntries = [
    ...(ports.inputs || []).map((item) => ({ item, defaultSide: 'left' })),
    ...(ports.outputs || []).map((item) => ({ item, defaultSide: 'right' }))
  ];
  const componentLibrary = options.componentLibrary || {};
  const meta = componentLibrary[node.type] || {};
  const nodeW = canvasNumber(node.w, canvasNumber(meta.width, 120));
  const nodeH = canvasNumber(node.h, canvasNumber(meta.height, 70));
  const nodeX = canvasNumber(node.x, 0);
  const nodeY = canvasNumber(node.y, 0);
  let localX = direction === 'input' ? 0 : nodeW;
  let localY = Math.round(nodeH / 2);

  if (side === 'top' || side === 'bottom') {
    const placement = resolveSideSlot(portEntries, port, side);
    const horizontalGap = nodeW / (placement.slotCount + 1);
    localX = Math.round(horizontalGap * placement.slot);
    localY = side === 'top' ? 0 : nodeH;
  } else {
    const placement = resolveSideSlot(portEntries, port, side);
    const gap = nodeH / (placement.slotCount + 1);
    localY = Math.round(gap * placement.slot);
    localX = side === 'left' ? 0 : nodeW;
  }

  return {
    ...port,
    direction,
    side,
    index,
    localX,
    localY,
    x: nodeX + localX,
    y: nodeY + localY
  };
}

/**
 * 解析端口Infos（resolvePortInfos）。
 * @param node 节点。
 * @param options 选项；省略时使用 {}。
 * 返回路径：result。
 * 分支条件：!node；满足时进入对应处理路径。
 */
export function resolvePortInfos(node, options = {}) {
  /**
   * Resolve port infos.
   * Return case: the result value.
   * Early exit when !node: the result value.
   * Delegates to entries.forEach, canvasNumber, bySide.forEach.
   */
  const result = { inputs: [], outputs: [] };
  if (!node) return result;
  const ports = options.ports || result;
  const entries = [
    ...(ports.inputs || []).map((item, index) => ({ item, index, direction: 'input', side: item.side || 'left' })),
    ...(ports.outputs || []).map((item, index) => ({ item, index, direction: 'output', side: item.side || 'right' }))
  ];
  const bySide = new Map();
  entries.forEach((entry) => {
    if (!bySide.has(entry.side)) bySide.set(entry.side, []);
    bySide.get(entry.side).push(entry);
  });
  const meta = (options.componentLibrary || {})[node.type] || {};
  const nodeW = canvasNumber(node.w, canvasNumber(meta.width, 120));
  const nodeH = canvasNumber(node.h, canvasNumber(meta.height, 70));
  const nodeX = canvasNumber(node.x, 0);
  const nodeY = canvasNumber(node.y, 0);

  bySide.forEach((sideEntries, side) => {
    /**
     * Callback for bySide.forEach within resolvePortInfos.
     * @param sideEntries Side entries supplied by the caller.
     * @param side Connection endpoint side, typically source or target.
     * Delegates to sideEntries.forEach.
     */
    const occupied = new Set();
    sideEntries.forEach((entry) => {
      /**
       * Callback for sideEntries.forEach within resolvePortInfos.
       * @param entry Entry supplied by the caller.
       * Updates member state: entry.slot, occupied.
       * Delegates to sidePosition, occupied.has, occupied.add.
       */
      const configured = sidePosition(entry.item.sidePosition);
      if (configured && !occupied.has(configured)) {
        entry.slot = configured;
        occupied.add(configured);
      }
    });
    let nextAvailable = 1;
    sideEntries.forEach((entry) => {
      /**
       * Callback for sideEntries.forEach within resolvePortInfos.
       * @param entry Entry supplied by the caller.
       * @returns undefined.
       * Early exit when entry.slot: undefined.
       * Updates member state: entry.slot, occupied.
       * Delegates to occupied.has, occupied.add.
       */
      if (entry.slot) return;
      while (occupied.has(nextAvailable)) nextAvailable += 1;
      entry.slot = nextAvailable;
      occupied.add(nextAvailable);
    });
    const slotCount = Math.max(sideEntries.length, ...occupied, 1);
    sideEntries.forEach((entry) => {
      /**
       * Callback for sideEntries.forEach within resolvePortInfos.
       * @param entry Entry supplied by the caller.
       * Updates member state: result[][].
       */
      const horizontal = side === 'top' || side === 'bottom';
      const localX = horizontal
        ? Math.round(nodeW * entry.slot / (slotCount + 1))
        : side === 'left' ? 0 : nodeW;
      const localY = horizontal
        ? side === 'top' ? 0 : nodeH
        : Math.round(nodeH * entry.slot / (slotCount + 1));
      result[entry.direction === 'input' ? 'inputs' : 'outputs'][entry.index] = {
        ...entry.item,
        direction: entry.direction,
        side,
        index: entry.index,
        localX,
        localY,
        x: nodeX + localX,
        y: nodeY + localY
      };
    });
  });
  return result;
}

/**
 * 构建连线路径（buildEdgePath）。
 * @param start 启动。
 * @param end 结束。
 * 返回路径：'M 0 0 C 0 0, 0 0, 0 0'。
 * 返回路径：`M ${start.x} ${start.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${end.x} ${end.y}`。
 * 分支条件：!isFiniteCanvasPoint(start) || !isFiniteCanvasPoint(end)；满足时进入对应处理路径。
 */
export function buildEdgePath(start, end) {
  /**
   * Build edge path.
   * Return case: "M 0 0 C 0 0, 0 0, 0 0".
   * Return case: formatted text assembled from the current values.
   * Early exit when !isFiniteCanvasPoint(start) || !isFiniteCanvasPoint(end): "M 0 0 C 0 0, 0 0, 0 0".
   * Delegates to isFiniteCanvasPoint.
   */
  if (!isFiniteCanvasPoint(start) || !isFiniteCanvasPoint(end)) {
    return 'M 0 0 C 0 0, 0 0, 0 0';
  }

  const deltaX = Math.max(64, Math.abs(end.x - start.x) * 0.42);
  const deltaY = Math.max(48, Math.abs(end.y - start.y) * 0.38);
  const cp1 = {
    x: start.side === 'right' ? start.x + deltaX : (start.side === 'left' ? start.x - deltaX : start.x),
    y: start.side === 'top' ? start.y - deltaY : (start.side === 'bottom' ? start.y + deltaY : start.y)
  };
  const cp2 = {
    x: end.side === 'right' ? end.x + deltaX : (end.side === 'left' ? end.x - deltaX : end.x),
    y: end.side === 'top' ? end.y - deltaY : (end.side === 'bottom' ? end.y + deltaY : end.y)
  };

  return `M ${start.x} ${start.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${end.x} ${end.y}`;
}
