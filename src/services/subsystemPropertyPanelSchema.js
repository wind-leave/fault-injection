// 模块定位：src/services/subsystemPropertyPanelSchema.js。
// 公开接口：renderSubsystemBlockFieldsFromSchema、readSubsystemBlockValuesFromPanel、renderSubsystemBoundaryPortFieldsFromSchema。
/**
 * 默认端口FORMATS（DEFAULT_PORT_FORMATS）。
 * 按声明顺序保存 5 个初始条目；消费者可据此保持配置顺序。
 */
const DEFAULT_PORT_FORMATS = ['标量', '向量', '矩阵', '布尔', '事件'];
/**
 * 默认接口限制集合（DEFAULT_INTERFACE_LIMITS）。
 * 字段索引：inputs、outputs。
 */
const DEFAULT_INTERFACE_LIMITS = {
  // 输入集合（inputs）：以数组保存对应的 2 项配置。
  inputs: [0, 6],
  // 输出集合（outputs）：以数组保存对应的 2 项配置。
  outputs: [0, 6]
};

/**
 * 转义HTML（escapeHtml）。
 * @param value 值；省略时使用 ''。
 * 返回路径：String(value) .replaceAll('&', '&amp;') .replaceAll('<', '&lt;') .replaceAll('>', '&gt;') .replaceAll('"', '&quot;') .re。
 */
function escapeHtml(value = '') {
  /**
   * Coordinate escape html.
   * Return case: String(value) .replaceAll('&', '&amp;') .replaceAll('<', '&lt;') .replaceAll('>', '&gt;') .replaceAl.
   */
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * 列表（list）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function list(value) {
  /**
   * Coordinate list.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
}

/**
 * 文本值（textValue）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：text || fallback。
 */
function textValue(value, fallback = '') {
  /**
   * Coordinate text value.
   * Return case: text || fallback.
   */
  const text = String(value ?? '').trim();
  return text || fallback;
}

/**
 * 构建选择选项（buildSelectOptions）。
 * @param options 选项。
 * @param selected 所选。
 * @param helper helper。
 * 返回路径：helper(options, selected)。
 * 返回路径：options.map((option) => { const optionText = String(option); const selectedAttr = optionText === String(selected) ? ' se。
 * 分支条件：typeof helper === 'function'；满足时进入对应处理路径。
 */
function buildSelectOptions(options, selected, helper) {
  /**
   * Build select options.
   * Return case: the result of helper.
   * Return case: options.map((option) => { const optionText = String(option); const selectedAttr = optionText === Str.
   * Early exit when typeof helper === 'function': the result of helper.
   * Delegates to helper, options.map.
   */
  if (typeof helper === 'function') {
    return helper(options, selected);
  }

  return options.map((option) => {
    /**
     * Callback for options.map within buildSelectOptions.
     * @param option Option supplied by the caller.
     * @returns formatted text assembled from the current values.
     * Delegates to escapeHtml.
     */
    const optionText = String(option);
    const selectedAttr = optionText === String(selected) ? ' selected' : '';
    return `<option value="${escapeHtml(optionText)}"${selectedAttr}>${escapeHtml(optionText)}</option>`;
  }).join('');
}

/**
 * 获取角色Prefix（getRolePrefix）。
 * @param role 角色。
 * 返回路径：role === 'input' ? '输入' : '输出'。
 */
function getRolePrefix(role) {
  /**
   * Resolve role prefix.
   * Return case: "输入" or "输出".
   */
  return role === 'input' ? '输入' : '输出';
}

/**
 * 限制接口数量（clampInterfaceCount）。
 * @param value 值。
 * @param limits 限制集合；省略时使用 [0, 6]。
 * 返回路径：Math.min(maximum, Math.max(minimum, count))。
 */
function clampInterfaceCount(value, limits = [0, 6]) {
  /**
   * Coordinate clamp interface count.
   * Return case: the result of Math.min.
   */
  const parsed = Number.parseInt(value, 10);
  const minimum = Number.isFinite(Number(limits[0])) ? Number(limits[0]) : 0;
  const maximum = Number.isFinite(Number(limits[1])) ? Number(limits[1]) : Math.max(minimum, parsed || minimum);
  const count = Number.isFinite(parsed) ? parsed : minimum;
  return Math.min(maximum, Math.max(minimum, count));
}

/**
 * 规范化子系统接口列表（normalizeSubsystemInterfaceList）。
 * @param items 项集合。
 * @param prefix prefix。
 * @param minCount 最小值数量；省略时使用 0。
 * 返回路径：normalized.slice(0, targetCount).map((item, index) => ({ ...item, order: index }))。
 */
function normalizeSubsystemInterfaceList(items, prefix, minCount = 0) {
  /**
   * Normalize subsystem interface list.
   * Return case: normalized.slice(0, targetCount).map((item, index) => ({ ...item, order: index })).
   * Updates member state: normalized.
   * Delegates to list, normalized.push, normalized.slice.
   */
  const normalized = list(items).map((item, index) => ({
    ...(item && typeof item === 'object' ? item : {}),
    id: textValue(item?.id, `${prefix}-${index + 1}`),
    name: textValue(item?.name, `${prefix} ${index + 1}`),
    type: textValue(item?.type, '标量'),
    order: Number.isFinite(Number(item?.order)) ? Number(item.order) : index
  }));

  while (normalized.length < minCount) {
    normalized.push({
      id: `${prefix}-${normalized.length + 1}`,
      name: `${prefix} ${normalized.length + 1}`,
      type: '标量',
      order: normalized.length
    });
  }

  const targetCount = Math.max(minCount, normalized.length);
  return normalized.slice(0, targetCount).map((item, index) => ({
    ...item,
    order: index
  }));
}

/**
 * 渲染Automatic子系统接口行集合（renderAutomaticSubsystemInterfaceRows）。
 * @param items 项集合。
 * @param role 角色。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：list(items).map((item, index) => { const vectorLength = Math.max(0, Number.parseInt(item.vectorLength, 10) || item.vecto。
 */
function renderAutomaticSubsystemInterfaceRows(items, role, helpers = {}) {
  /**
   * Render automatic subsystem interface rows.
   * Return case: list(items).map((item, index) => { const vectorLength = Math.max(0, Number.parseInt(item.vectorLengt.
   * Delegates to getRolePrefix, list.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const prefix = getRolePrefix(role);
  return list(items).map((item, index) => {
    /**
     * Callback within renderAutomaticSubsystemInterfaceRows for the enclosing operation.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns formatted text assembled from the current values.
     * Delegates to escape, elementNames.map.
     */
    const vectorLength = Math.max(0, Number.parseInt(item.vectorLength, 10) || item.vectorElementNames?.length || 0);
    const elementNames = vectorLength
      ? Array.from({ length: vectorLength }, (_, elementIndex) => item.vectorElementNames?.[elementIndex] || `元素 ${elementIndex + 1}`)
      : [item.elementNames?.[0] || item.elementName || item.componentPortName || '元素 1'];
    return `
      <div class="sim-intf-row subsystem-intf-row" data-subsystem-role="${role}" data-index="${index}" data-port-id="${escape(item.id)}" data-source-component-id="${escape(item.componentNodeId || '')}">
        <div class="props-field">
          <label>${prefix} ${index + 1}</label>
          <input value="${escape(item.name)}" readonly>
        </div>
        <div class="props-field">
          <label>端口 ID</label>
          <input data-subsystem-field="id" value="${escape(item.id)}" readonly>
        </div>
        ${elementNames.map((name, elementIndex) => `
          <div class="props-field">
            <label>元素名称 ${elementIndex + 1}</label>
            <input data-subsystem-element-index="${elementIndex}" value="${escape(name)}" readonly>
          </div>`).join('')}
        <div class="props-field">
          <label>来源组件</label>
          <input value="${escape(item.componentName || item.componentNodeId || '--')}" readonly>
        </div>
        <div class="props-field">
          <label>来源端口</label>
          <input value="${escape(item.componentPortName || '--')}" readonly>
        </div>
      </div>`;
  }).join('');
}

/**
 * 确保子系统接口（ensureSubsystemInterface）。
 * @param nodeOrProps 节点或组件属性。
 * 返回字段：inputs（输入集合）、outputs（输出集合）。
 */
function ensureSubsystemInterface(nodeOrProps) {
  /**
   * Ensure subsystem interface.
   * Return case: an object with inputs, outputs.
   * Delegates to normalizeSubsystemInterfaceList.
   */
  const props = nodeOrProps?.props || nodeOrProps || {};
  const source = props.interface && typeof props.interface === 'object' ? props.interface : {};

  return {
    inputs: normalizeSubsystemInterfaceList(source.inputs, '输入', 0),
    outputs: normalizeSubsystemInterfaceList(source.outputs, '输出', 0)
  };
}

/**
 * 渲染子系统接口行集合（renderSubsystemInterfaceRows）。
 * @param items 项集合。
 * @param role 角色。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：list(items).map((item, index) => ` <div class="sim-intf-row subsystem-intf-row" data-subsystem-role="${role}" data-index。
 */
function renderSubsystemInterfaceRows(items, role, helpers = {}) {
  /**
   * Render subsystem interface rows.
   * Return case: list(items).map((item, index) => ` <div class="sim-intf-row subsystem-intf-row" data-subsystem-role=.
   * Delegates to getRolePrefix, list.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const portFormats = helpers.portFormats || DEFAULT_PORT_FORMATS;
  const prefix = getRolePrefix(role);

  return list(items).map((item, index) => `
      <div class="sim-intf-row subsystem-intf-row" data-subsystem-role="${role}" data-index="${index}" data-port-id="${escape(item.id)}">
        <div class="props-field">
          <label>${prefix}名称 ${index + 1}</label>
          <input data-subsystem-field="name" value="${escape(item.name)}">
        </div>
        <div class="props-field">
          <label>${prefix}类型</label>
          <select data-subsystem-field="type">${buildSelectOptions(portFormats, item.type, helpers.buildSelectOptions)}</select>
        </div>
      </div>`).join('');
}

/**
 * 读取子系统接口行集合（readSubsystemInterfaceRows）。
 * @param documentLike 文档同形。
 * @param role 角色。
 * 返回路径：[]。
 * 返回路径：[...documentLike.querySelectorAll(`.subsystem-intf-row[data-subsystem-role="${role}"]`)].map((row, index) => ({ id: row.。
 * 分支条件：!documentLike?.querySelectorAll；满足时进入对应处理路径。
 */
function readSubsystemInterfaceRows(documentLike, role) {
  /**
   * Read subsystem interface rows.
   * Return case: an empty array.
   * Return case: [...documentLike.querySelectorAll(`.subsystem-intf-row[data-subsystem-role="${role}"]`)].map((row, i.
   * Early exit when !documentLike?.querySelectorAll: an empty array.
   * Delegates to getRolePrefix, documentLike.querySelectorAll.
   */
  const prefix = getRolePrefix(role);
  if (!documentLike?.querySelectorAll) {
    return [];
  }

  return [...documentLike.querySelectorAll(`.subsystem-intf-row[data-subsystem-role="${role}"]`)].map((row, index) => ({
    id: row.dataset.portId || `${prefix}-${index + 1}`,
    name: textValue(row.querySelector('[data-subsystem-field="name"]')?.value, `${prefix} ${index + 1}`),
    type: textValue(row.querySelector('[data-subsystem-field="type"]')?.value, '标量'),
    order: index
  }));
}

/**
 * 渲染子系统块字段集合从结构定义（renderSubsystemBlockFieldsFromSchema）。
 * @param node 节点。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="pgroup"> <div class="pglbl">子系统设置</div> <div class="props-field"><label>模块名称</label><input id="prop-name" 。
 * 分支条件：automatic；满足时进入对应处理路径。
 */
export function renderSubsystemBlockFieldsFromSchema(node, helpers = {}) {
  /**
   * Render subsystem block fields from schema.
   * Return case: formatted text assembled from the current values.
   * Early exit when automatic: formatted text assembled from the current values.
   * Delegates to ensureSubsystemInterface, escape, renderAutomaticSubsystemInterfaceRows.
   * Delegates to renderSubsystemInterfaceRows.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const props = node?.props || {};
  const subsystemId = props.subsystemId || node?.id || '';
  const intf = ensureSubsystemInterface(node);
  const limits = helpers.interfaceLimits || DEFAULT_INTERFACE_LIMITS;
  const canvasId = helpers.canvasId || node?.targetCanvasId || '--';
  const automatic = props.interfaceMode === 'auto';

  if (automatic) {
    return `
      <div class="pgroup">
        <div class="pglbl">子系统设置</div>
        <div class="props-field"><label>模块名称</label><input id="prop-name" value="${escape(props.name || '')}"></div>
        <div class="props-field"><label>子系统 ID</label><input id="prop-subsystem-id" value="${escape(subsystemId)}" placeholder="请输入子系统 ID"></div>
        <div class="props-field"><label>模块说明</label><textarea id="prop-description" rows="3" readonly>${escape(props.description || '')}</textarea></div>
        <div class="prow"><span class="pk">子画布 ID</span><span class="pv">${escape(canvasId || '--')}</span></div>
      </div>
      <div class="sim-intf-toolbar">
        <div class="sim-intf-note">输入输出接口根据子系统内部所有未连接端口自动生成；内部连线变化后会自动刷新。</div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">自动输入接口</div>
          <div class="sim-intf-meta">${intf.inputs.length} 个未连接输入端口</div>
        </div>
        <div class="sim-intf-list">${intf.inputs.length ? renderAutomaticSubsystemInterfaceRows(intf.inputs, 'input', helpers) : '<div class="sim-intf-note">内部组件没有未连接的输入端口。</div>'}</div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">自动输出接口</div>
          <div class="sim-intf-meta">${intf.outputs.length} 个未连接输出端口</div>
        </div>
        <div class="sim-intf-list">${intf.outputs.length ? renderAutomaticSubsystemInterfaceRows(intf.outputs, 'output', helpers) : '<div class="sim-intf-note">内部组件没有未连接的输出端口。</div>'}</div>
      </div>`;
  }

  return `
      <div class="pgroup">
        <div class="pglbl">子系统设置</div>
        <div class="props-field"><label>模块名称</label><input id="prop-name" value="${escape(props.name || '')}"></div>
        <div class="props-field"><label>子系统 ID</label><input id="prop-subsystem-id" value="${escape(subsystemId)}" placeholder="请输入子系统 ID"></div>
        <div class="props-field"><label>模块说明</label><textarea id="prop-description" rows="3" placeholder="可填写子系统职责、输入输出说明">${escape(props.description || '')}</textarea></div>
        <div class="prow"><span class="pk">子画布 ID</span><span class="pv">${escape(canvasId || '--')}</span></div>
      </div>
      <div class="sim-intf-toolbar">
        <div class="sim-intf-counts">
          <div class="props-field"><label>输入数量</label><input id="subsystem-input-count" type="number" min="${escape(limits.inputs?.[0] ?? 0)}" max="${escape(limits.inputs?.[1] ?? 6)}" value="${intf.inputs.length}"></div>
          <div class="props-field"><label>输出数量</label><input id="subsystem-output-count" type="number" min="${escape(limits.outputs?.[0] ?? 0)}" max="${escape(limits.outputs?.[1] ?? 6)}" value="${intf.outputs.length}"></div>
        </div>
        <button class="props-secondary" type="button" onclick="syncSubsystemInterfaceCounts()">同步接口数量</button>
        <div class="sim-intf-note">父层子系统块显示这些稳定端口；进入子系统后会自动同步为内部边界输入/输出节点。</div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">输入接口</div>
          <div class="sim-intf-meta">${intf.inputs.length} 个父层输入</div>
        </div>
        <div class="sim-intf-list">${intf.inputs.length ? renderSubsystemInterfaceRows(intf.inputs, 'input', helpers) : '<div class="sim-intf-note">当前没有输入接口。</div>'}</div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">输出接口</div>
          <div class="sim-intf-meta">${intf.outputs.length} 个父层输出</div>
        </div>
        <div class="sim-intf-list">${intf.outputs.length ? renderSubsystemInterfaceRows(intf.outputs, 'output', helpers) : '<div class="sim-intf-note">当前没有输出接口。</div>'}</div>
      </div>`;
}

/**
 * 读取子系统块值集合从面板（readSubsystemBlockValuesFromPanel）。
 * @param node 节点。
 * @param documentLike 文档同形。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回字段：values（值集合）、shouldSyncBoundaryNodes（判断是否需要同步Boundary节点集合）、shouldPruneInvalidEdges（判断是否需要Prune无效连线集合）。
 */
export function readSubsystemBlockValuesFromPanel(node, documentLike, helpers = {}) {
  /**
   * Read subsystem block values from panel.
   * Return case: an object with values, shouldSyncBoundaryNodes, shouldPruneInvalidEdges.
   * Delegates to clampInterfaceCount, documentLike.getElementById, textValue.
   * Delegates to normalizeSubsystemInterfaceList, readSubsystemInterfaceRows.
   */
  const props = node?.props || {};
  const limits = helpers.interfaceLimits || DEFAULT_INTERFACE_LIMITS;
  const inputCount = clampInterfaceCount(documentLike?.getElementById?.('subsystem-input-count')?.value, limits.inputs);
  const outputCount = clampInterfaceCount(documentLike?.getElementById?.('subsystem-output-count')?.value, limits.outputs);

  return {
    values: {
      name: textValue(documentLike?.getElementById?.('prop-name')?.value, props.name || ''),
      subsystemId: textValue(
        documentLike?.getElementById?.('prop-subsystem-id')?.value,
        props.subsystemId || node?.id || ''
      ),
      description: textValue(documentLike?.getElementById?.('prop-description')?.value, ''),
      interface: {
        inputs: normalizeSubsystemInterfaceList(
          readSubsystemInterfaceRows(documentLike, 'input').slice(0, inputCount),
          '输入',
          inputCount
        ),
        outputs: normalizeSubsystemInterfaceList(
          readSubsystemInterfaceRows(documentLike, 'output').slice(0, outputCount),
          '输出',
          outputCount
        )
      }
    },
    shouldSyncBoundaryNodes: true,
    shouldPruneInvalidEdges: true
  };
}

/**
 * 渲染子系统Boundary端口字段集合从结构定义（renderSubsystemBoundaryPortFieldsFromSchema）。
 * @param node 节点。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="pgroup"> <div class="props-title">${escape(node?.props?.name || metaLabel)}</div> <div class="props-sub">$。
 */
export function renderSubsystemBoundaryPortFieldsFromSchema(node, helpers = {}) {
  /**
   * Render subsystem boundary port fields from schema.
   * Return case: formatted text assembled from the current values.
   * Delegates to escape.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const metaLabel = helpers.label || (node?.type === 'subsystem_in_port' ? '子系统输入边界' : '子系统输出边界');
  const role = node?.type === 'subsystem_in_port' ? '输入边界' : '输出边界';

  return `
      <div class="pgroup">
        <div class="props-title">${escape(node?.props?.name || metaLabel)}</div>
        <div class="props-sub">${escape(metaLabel)} · 边界端口</div>
      </div>
      <div class="pgroup">
        <div class="pglbl">边界映射</div>
        <div class="prow"><span class="pk">边界类型</span><span class="pv">${escape(role)}</span></div>
        <div class="prow"><span class="pk">接口 ID</span><span class="pv">${escape(node?.props?.interfacePortId || '--')}</span></div>
        <div class="prow"><span class="pk">信号类型</span><span class="pv">${escape(node?.props?.portType || '标量')}</span></div>
      </div>
      <div class="pgroup">
        <div class="props-help">边界端口由父层子系统接口自动生成。请返回父层子系统块编辑接口，不要直接修改这里。</div>
      </div>`;
}
