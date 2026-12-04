// 模块定位：src/services/simulationPropertyPanelSchema.js。
// 公开接口：renderSimulationBlockFieldsFromSchema、readSimulationBlockValuesFromPanel。
/**
 * 默认模块类型集合（DEFAULT_MODULE_TYPES）。
 * 按声明顺序保存 3 个初始条目；消费者可据此保持配置顺序。
 */
const DEFAULT_MODULE_TYPES = ['一阶函数', '微分', '积分'];
/**
 * 默认端口FORMATS（DEFAULT_PORT_FORMATS）。
 * 按声明顺序保存 5 个初始条目；消费者可据此保持配置顺序。
 */
const DEFAULT_PORT_FORMATS = ['标量', '向量', '矩阵', '布尔', '事件'];
/**
 * 默认接口限制集合（DEFAULT_INTERFACE_LIMITS）。
 * 字段索引：inputs、outputs、middleVars。
 */
const DEFAULT_INTERFACE_LIMITS = {
  // 输入集合（inputs）：以数组保存对应的 2 项配置。
  inputs: [1, 32],
  // 输出集合（outputs）：以数组保存对应的 2 项配置。
  outputs: [1, 64],
  middleVars: [0, 6]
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
 * 侧位置（sidePosition）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 1。
 * 返回路径：Number.isInteger(numeric) && numeric > 0 ? numeric : fallback。
 */
function sidePosition(value, fallback = 1) {
  /**
   * Coordinate side position.
   * Return case: the numeric value or the fallback value.
   */
  const numeric = Number.parseInt(value, 10);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : fallback;
}

/**
 * 向量长度（vectorLength）。
 * @param item 项。
 * 返回路径：isVector && Number.isInteger(length) && length > 0 ? length : 0。
 */
function vectorLength(item) {
  /**
   * Coordinate vector length.
   * Return case: the length value or 0.
   */
  const type = String(item?.dataType ?? item?.type ?? '').trim().toLowerCase();
  const length = Number(item?.vectorLength ?? item?.length ?? item?.shape?.[0]);
  // A complex-envelope port retains its RF data type while declaring that it
  // carries a vector. Treat that collection contract exactly like a regular
  // vector so its individual routes can be displayed and named.
  const isVector = item?.collectionKind === 'vector'
    || ['vector', '向量', 'number[]', 'array', 'list'].includes(type);
  return isVector
    && Number.isInteger(length) && length > 0
    ? length
    : 0;
}

/**
 * 向量元素名称集合（vectorElementNames）。
 * @param item 项。
 * @param length 长度。
 * 返回路径：Array.from({ length }, (_, index) => textValue(item?.vectorElementNames?.[index], `元素 ${index + 1}`))。
 */
function vectorElementNames(item, length) {
  /**
   * Coordinate vector element names.
   * Return case: the result of Array.from.
   */
  return Array.from({ length }, (_, index) => textValue(item?.vectorElementNames?.[index], `元素 ${index + 1}`));
}

/**
 * 标量元素名称集合（scalarElementNames）。
 * @param item 项。
 * 返回路径：[textValue(configured, '元素 1')]。
 */
function scalarElementNames(item) {
  /**
   * Coordinate scalar element names.
   * Return case: an array of 1 entries.
   * Delegates to textValue.
   */
  const configured = Array.isArray(item?.elementNames) ? item.elementNames[0] : item?.elementName;
  return [textValue(configured, '元素 1')];
}

/**
 * 限制接口数量（clampInterfaceCount）。
 * @param value 值。
 * @param limits 限制集合；省略时使用 [0, 6]。
 * 返回路径：Math.min( Number.isFinite(Number(limits[1])) ? Number(limits[1]) : count, Math.max(fallback, count) )。
 */
function clampInterfaceCount(value, limits = [0, 6]) {
  /**
   * Coordinate clamp interface count.
   * Return case: the result of Math.min.
   */
  const parsed = Number.parseInt(value, 10);
  const fallback = Number.isFinite(Number(limits[0])) ? Number(limits[0]) : 0;
  const count = Number.isFinite(parsed) ? parsed : fallback;
  return Math.min(
    Number.isFinite(Number(limits[1])) ? Number(limits[1]) : count,
    Math.max(fallback, count)
  );
}

/**
 * 规范化仿真接口列表（normalizeSimulationInterfaceList）。
 * @param items 项集合。
 * @param prefix prefix。
 * @param fallbackType 回退值类型；省略时使用 '标量'。
 * @param count 数量；省略时使用 items.length。
 * 返回路径：base.slice(0, count)。
 */
function normalizeSimulationInterfaceList(items, prefix, fallbackType = '标量', count = items.length) {
  /**
   * Normalize simulation interface list.
   * Return case: the result of base.slice.
   * Updates member state: base.
   * Delegates to list, base.push, base.slice.
   */
  const defaultSide = prefix === '输出' ? 'right' : 'left';
  const base = list(items).map((item, index) => ({
    name: textValue(item?.name, `${prefix} ${index + 1}`),
    type: textValue(item?.type, fallbackType),
    ...(prefix === '中间变量' ? {} : {
      side: item?.side === 'right' ? 'right' : (item?.side === 'left' ? 'left' : defaultSide),
      sidePosition: sidePosition(item?.sidePosition, index + 1)
    })
  }));

  while (base.length < count) {
    base.push({
      name: `${prefix} ${base.length + 1}`,
      type: fallbackType,
      ...(prefix === '中间变量' ? {} : { side: defaultSide, sidePosition: base.length + 1 })
    });
  }

  return base.slice(0, count);
}

/**
 * 读取仿真接口行集合（readSimulationInterfaceRows）。
 * @param documentLike 文档同形。
 * @param role 角色。
 * @param fallbackType 回退值类型；省略时使用 '标量'。
 * 返回路径：[]。
 * 返回路径：[...documentLike.querySelectorAll(`.sim-intf-row[data-role="${role}"]`)].map((row, index) => ({ name: textValue(row.quer。
 * 分支条件：!documentLike?.querySelectorAll；满足时进入对应处理路径。
 */
function readSimulationInterfaceRows(documentLike, role, fallbackType = '标量') {
  /**
   * Read simulation interface rows.
   * Return case: an empty array.
   * Return case: [...documentLike.querySelectorAll(`.sim-intf-row[data-role="${role}"]`)].map((row, index) => ({ name.
   * Early exit when !documentLike?.querySelectorAll: an empty array.
   * Delegates to documentLike.querySelectorAll.
   */
  if (!documentLike?.querySelectorAll) {
    return [];
  }

  return [...documentLike.querySelectorAll(`.sim-intf-row[data-role="${role}"]`)].map((row, index) => ({
    name: textValue(row.querySelector('[data-sim-field="name"]')?.value, `${role} ${index + 1}`),
    type: textValue(row.querySelector('[data-sim-field="type"]')?.value, fallbackType),
    ...(role === '中间变量' ? {} : {
      side: row.querySelector('[data-sim-field="side"]')?.value === 'right' ? 'right' : 'left',
      sidePosition: sidePosition(row.querySelector('[data-sim-field="sidePosition"]')?.value, index + 1)
    })
  }));
}

/**
 * 渲染仿真接口行集合（renderSimulationInterfaceRows）。
 * @param items 项集合。
 * @param prefix prefix。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：list(items).map((item, index) => ` <div class="sim-intf-row" data-role="${escape(prefix)}" data-index="${index}"> <div c。
 */
function renderSimulationInterfaceRows(items, prefix, helpers = {}) {
  /**
   * Render simulation interface rows.
   * Return case: list(items).map((item, index) => ` <div class="sim-intf-row" data-role="${escape(prefix)}" data-inde.
   * Delegates to list.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const portFormats = helpers.portFormats || DEFAULT_PORT_FORMATS;

  const supportsSide = prefix !== '中间变量';
  const defaultSide = prefix === '输出' ? 'right' : 'left';
  return list(items).map((item, index) => `
      <div class="sim-intf-row" data-role="${escape(prefix)}" data-index="${index}">
        <div class="props-field">
          <label>${escape(prefix)}名称 ${index + 1}</label>
          <input data-sim-field="name" value="${escape(item?.name || `${prefix} ${index + 1}`)}">
        </div>
        <div class="props-field">
          <label>${escape(prefix)}类型</label>
          <select data-sim-field="type">${buildSelectOptions(portFormats, item?.type || '标量', helpers.buildSelectOptions)}</select>
        </div>
        ${supportsSide ? `<div class="props-field">
          <label>画布位置</label>
          <select data-sim-field="side">${buildSelectOptions(['left', 'right'], item?.side || defaultSide, (options, selected) => options.map((side) => `<option value="${side}"${side === selected ? ' selected' : ''}>${side === 'left' ? '左侧' : '右侧'}</option>`).join(''))}</select>
        </div><div class="props-field">
          <label>侧内序号</label>
          <input data-sim-field="sidePosition" type="number" min="1" step="1" value="${sidePosition(item?.sidePosition, index + 1)}">
        </div>` : ''}
      </div>`).join('');
}

/**
 * 功率端口集合（powerPorts）。
 * @param props 组件属性；省略时使用 {}。
 * 返回字段：inputs（输入集合）、outputs（输出集合）。
 */
function powerPorts(props = {}) {
  /**
   * Coordinate power ports.
   * Return case: an object with inputs, outputs.
   * Delegates to list.
   */
  return {
    inputs: list(props.powerInputs).length
      ? list(props.powerInputs)
      : [{ name: '电源输入', type: '电源', voltage: '28V' }],
    outputs: list(props.powerOutputs).length
      ? list(props.powerOutputs)
      : [{ name: '电源地', type: '电源', voltage: '0V' }]
  };
}

/**
 * 渲染功率接口分组（renderPowerInterfaceGroup）。
 * @param props 组件属性。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="pgroup"> <div class="pglbl">电源接口</div> <div class="props-help">上边为电源输入端口，下边为电源输出（地）端口；中间变量不会显示在画布边缘。</div>。
 */
function renderPowerInterfaceGroup(props, helpers = {}) {
  /**
   * Render power interface group.
   * Return case: formatted text assembled from the current values.
   * Delegates to powerPorts, ports.inputs.map, ports.outputs.map.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const ports = powerPorts(props);
  /**
   * 渲染端口（renderPort）。
   * @param item 项。
   * @param position 位置。
   * @param index 索引。
   * 返回路径：` <div class="props-port-card"> <div class="props-port-card__head"> <span class="props-port-card__kind">${escape(positio。
   */
  const renderPort = (item, position, index) => `
    <div class="props-port-card">
      <div class="props-port-card__head">
        <span class="props-port-card__kind">${escape(position)}电源端口 ${index + 1}</span>
        <span class="pv pv-ok">已配置</span>
      </div>
      <div class="props-port-card__meta"><span>${escape(item?.name || '电源')}</span><span>${escape(item?.voltage || '--')}</span></div>
    </div>`;

  return `
    <div class="pgroup">
      <div class="pglbl">电源接口</div>
      <div class="props-help">上边为电源输入端口，下边为电源输出（地）端口；中间变量不会显示在画布边缘。</div>
      <div class="props-port-list">
        ${ports.inputs.map((item, index) => renderPort(item, '上侧', index)).join('')}
        ${ports.outputs.map((item, index) => renderPort(item, '下侧', index)).join('')}
      </div>
    </div>`;
}

/**
 * 渲染Supply接口分组（renderSupplyInterfaceGroup）。
 * @param props 组件属性。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="pgroup" data-simulation-supply-interface> <div class="pglbl">电源接口</div> <div class="props-help">只有接入类型和额定电。
 */
function renderSupplyInterfaceGroup(props, helpers = {}) {
  /**
   * Render supply interface group.
   * Return case: formatted text assembled from the current values.
   * Delegates to list, inputs.map.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const inputs = list(props.powerInputs).length
    ? list(props.powerInputs)
    : [{ name: '电源输入', voltage: '28V', supplyType: 'DC' }];

  return `
    <div class="pgroup" data-simulation-supply-interface>
      <div class="pglbl">电源接口</div>
      <div class="props-help">只有接入类型和额定电压均匹配的电源，仿真组件才能运行。</div>
      <div class="props-port-list">${inputs.map((item, index) => `
        <div class="props-port-card">
          <div class="props-port-card__head">
            <span class="props-port-card__kind">电源输入 ${index + 1}</span>
            <span class="pv pv-ok">已配置</span>
          </div>
          <div class="props-row">
            <div class="props-field"><label>电源类型</label><select data-simulation-power-type="${index}">${buildSelectOptions(['DC', 'AC'], item?.supplyType || 'DC', helpers.buildSelectOptions)}</select></div>
            <div class="props-field"><label>额定电压（V）</label><input type="number" min="0" step="any" data-simulation-power-voltage="${index}" value="${escape(String(item?.voltage || '28').replace(/\s*V(?:AC|DC)?\s*$/i, ''))}"></div>
          </div>
          <div class="props-port-card__meta"><span>${escape(item?.name || '电源输入')}</span><span>${escape(item?.supplyType || 'DC')} · ${escape(item?.voltage || '28V')}</span></div>
        </div>`).join('')}</div>
    </div>`;
}

/**
 * 判断是否需要渲染Supply接口（shouldRenderSupplyInterface）。
 * @param node 节点。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：!helpers.isElectricalComponent(node)。
 * 分支条件：node?.props?.requiresPower === false || powerOptionalTemplates.has(String(node?.templateId || ''))；满足时进入对应处理路径。
 * 分支条件：typeof helpers.isElectricalComponent === 'function'；满足时进入对应处理路径。
 */
function shouldRenderSupplyInterface(node, helpers = {}) {
  /**
   * Determine whether to render supply interface.
   * Return case: false.
   * Return case: a boolean indicating whether the condition is absent.
   * Early exit when node?.props?.requiresPower === false || powerOptionalTemplates.has(String(node?.templateId || '')): false.
   * Early exit when typeof helpers.isElectricalComponent === 'function': a boolean indicating whether the condition is absent.
   * Delegates to powerOptionalTemplates.has, helpers.isElectricalComponent.
   */
  const powerOptionalTemplates = new Set(['DZDK_A', 'DZDK_B', 'DZDK_C', 'DZDK_D']);
  if (node?.props?.requiresPower === false || powerOptionalTemplates.has(String(node?.templateId || ''))) {
    return false;
  }
  if (typeof helpers.isElectricalComponent === 'function') {
    return !helpers.isElectricalComponent(node);
  }
  return !String(node?.templateId || node?.type || '').startsWith('electrical_');
}

/**
 * 渲染Unbound仿真字段集合（renderUnboundSimulationFields）。
 * @param node 节点。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="pgroup"> <div class="pglbl">仿真接口</div> <div class="props-field"><label>模块名称</label><input id="prop-name" v。
 */
function renderUnboundSimulationFields(node, helpers = {}) {
  /**
   * Render unbound simulation fields.
   * Return case: formatted text assembled from the current values.
   * Delegates to list, escape, buildSelectOptions.
   * Delegates to renderSimulationInterfaceRows, shouldRenderSupplyInterface, renderSupplyInterfaceGroup.
   * Delegates to renderSimulationParameterFields.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const props = node?.props || {};
  const moduleTypes = helpers.moduleTypes || DEFAULT_MODULE_TYPES;
  const limits = helpers.interfaceLimits || DEFAULT_INTERFACE_LIMITS;
  const inputs = list(props.inputs);
  const outputs = list(props.outputs);
  const middleVars = list(props.middleVars);

  return `
      <div class="pgroup">
        <div class="pglbl">仿真接口</div>
        <div class="props-field"><label>模块名称</label><input id="prop-name" value="${escape(props.name || '')}"></div>
        <div class="props-field"><label>模块类型</label><select id="prop-moduleType">${buildSelectOptions(moduleTypes, props.moduleType, helpers.buildSelectOptions)}</select></div>
        <div class="sim-intf-toolbar">
          <div class="sim-intf-counts">
            <div class="props-field"><label>输入数量</label><input id="sim-input-count" type="number" min="${escape(limits.inputs?.[0] ?? 1)}" max="${escape(limits.inputs?.[1] ?? 6)}" value="${inputs.length}"></div>
            <div class="props-field"><label>输出数量</label><input id="sim-output-count" type="number" min="${escape(limits.outputs?.[0] ?? 1)}" max="${escape(limits.outputs?.[1] ?? 6)}" value="${outputs.length}"></div>
            <div class="props-field"><label>中间变量数量</label><input id="sim-middle-count" type="number" min="${escape(limits.middleVars?.[0] ?? 0)}" max="${escape(limits.middleVars?.[1] ?? 6)}" value="${middleVars.length}"></div>
          </div>
          <button class="props-secondary" type="button" onclick="syncSimulationInterfaceCounts()">同步接口数量</button>
          <div class="sim-intf-note">中间变量仅作为内部可观测数据，不显示为画布端口；如需写入中间变量，请使用“中间变量赋值块”。</div>
        </div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">输入端口</div>
          <div class="sim-intf-meta">${inputs.length} 个端口，可设左侧或右侧</div>
        </div>
        <div class="sim-intf-list">${renderSimulationInterfaceRows(inputs, '输入', helpers)}</div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">输出端口</div>
          <div class="sim-intf-meta">${outputs.length} 个端口，可设左侧或右侧</div>
        </div>
        <div class="sim-intf-list">${renderSimulationInterfaceRows(outputs, '输出', helpers)}</div>
      </div>
      <div class="sim-intf-group">
        <div class="sim-intf-head">
          <div class="sim-intf-title">中间变量</div>
          <div class="sim-intf-meta">${middleVars.length} 个内部观测量</div>
        </div>
        <div class="sim-intf-list">${middleVars.length ? renderSimulationInterfaceRows(middleVars, '中间变量', helpers) : '<div class="sim-intf-note">当前没有暴露的中间变量端口。</div>'}</div>
      </div>
      ${shouldRenderSupplyInterface(node, helpers) ? renderSupplyInterfaceGroup(props, helpers) : ''}
      <div class="props-field"><label>函数说明</label><textarea id="prop-ffunctionNote">${escape(props.ffunctionNote || '')}</textarea></div>
      ${renderSimulationParameterFields(node, helpers)}
      <div class="pgroup">
        <div class="pglbl">Python 绑定</div>
        <div class="props-help">仿真块可以绑定 Python 文件。绑定后输入、输出和中间变量端口会由 Python 接口自动生成，端口显示名优先使用代码注释中的中文说明。</div>
      </div>`;
}

/**
 * 渲染Python端口行集合（renderPythonPortRows）。
 * @param binding 绑定。
 * @param kind 类别。
 * @param helpers 辅助函数集合。
 * 返回路径：'<div class="props-help">当前没有可用端口</div>'。
 * 返回路径：`<div class="props-port-list">${items.map((item, index) => { const fallbackName = item?.displayName || item?.varName || 。
 * 分支条件：!items.length；满足时进入对应处理路径。
 */
function renderPythonPortRows(binding, kind, helpers) {
  /**
   * Render python port rows.
   * Return case: "<div class=\"props-help\">当前没有可用端口</div>".
   * Return case: formatted text assembled from the current values.
   * Early exit when !items.length: "<div class=\"props-help\">当前没有可用端口</div>".
   * Delegates to list, items.map.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const items = list(binding?.portMapping?.[kind]);
  const kindLabel = {
    inputs: '输入端口',
    outputs: '输出端口',
    middleVars: '中间变量'
  }[kind] || '端口';
  if (!items.length) {
    return '<div class="props-help">当前没有可用端口</div>';
  }
  return `<div class="props-port-list">${items.map((item, index) => {
    /**
     * Callback for items.map within renderPythonPortRows.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns formatted text assembled from the current values.
     * Delegates to vectorLength, vectorElementNames, escape.
     */
    const fallbackName = item?.displayName || item?.varName || item?.name || `${kind} ${index + 1}`;
    const status = kind === 'inputs'
      ? (item?.connected ? '<span class="pv pv-ok">已连接</span>' : '<span class="pv pv-fault">未连接</span>')
      : '<span class="pv pv-ok">已暴露</span>';
    const length = vectorLength(item);
    const elementNames = vectorElementNames(item, length);
    const elementFields = length
      ? `
        <div class="props-port-card__vector" data-python-port-vector-elements data-python-port-kind="${escape(kind)}" data-python-port-index="${index}">
          <div class="props-port-card__vector-title">向量元素名称 · ${length} 项</div>
          ${elementNames.map((elementName, elementIndex) => `
            <div class="props-field props-port-card__vector-field">
              <label>元素 ${elementIndex + 1}</label>
              <input data-python-port-vector-element-name data-python-port-kind="${escape(kind)}" data-python-port-index="${index}" data-python-port-vector-element-index="${elementIndex}" value="${escape(elementName)}">
            </div>`).join('')}
        </div>`
      : kind === 'inputs' || kind === 'outputs'
        ? `
          <div class="props-port-card__vector" data-python-port-scalar-elements data-python-port-kind="${escape(kind)}" data-python-port-index="${index}">
            <div class="props-port-card__vector-title">元素名称 · 1 项</div>
            <div class="props-field props-port-card__vector-field">
              <label>元素 1</label>
              <input data-python-port-scalar-element-name data-python-port-kind="${escape(kind)}" data-python-port-index="${index}" value="${escape(scalarElementNames(item)[0])}">
            </div>
          </div>`
        : '';
    return `
      <div class="props-port-card props-port-card--editable">
        <div class="props-port-card__head">
          <span class="props-port-card__kind">${escape(kindLabel)} ${index + 1}</span>
          ${status}
        </div>
        <div class="props-field">
          <label>端口名称</label>
          <input data-python-port-display-name data-python-port-kind="${escape(kind)}" data-python-port-index="${index}" value="${escape(fallbackName)}">
        </div>
        <div class="props-port-card__meta"><span>${escape(item?.type || 'any')}</span></div>
        ${elementFields}
      </div>`;
  }).join('')}</div>`;
}

/**
 * 仿真参数（simulationParameters）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：list(props.parameters) .map((item, index) => { const key = textValue(item?.key ?? item?.varName ?? item?.name, ''); if (。
 */
function simulationParameters(props = {}) {
  /**
   * Coordinate simulation parameters.
   * Return case: list(props.parameters) .map((item, index) => { const key = textValue(item?.key ?? item?.varName ?? i.
   * Delegates to list.
   */
  return list(props.parameters)
    .map((item, index) => {
      /**
       * Callback within simulationParameters for the enclosing operation.
       * @param item Item supplied by the caller.
       * @param index Zero-based position in the current sequence.
       * @returns null.
       * @returns an object with key, name, baseUnit, unit, value, min, max, step, control, options, index.
       * Early exit when !key: null.
       * Delegates to textValue, frequencyUnits, convertFrequencyValue.
       */
      const key = textValue(item?.key ?? item?.varName ?? item?.name, '');
      if (!key) return null;
      const baseUnit = textValue(item?.unit, '');
      const selectedUnit = frequencyUnits(baseUnit).includes(props.parameterUnits?.[key])
        ? props.parameterUnits[key]
        : baseUnit;
      const storedValue = props.parameterValues?.[key] ?? item?.value ?? item?.default ?? '';
      return {
        key,
        name: textValue(item?.name ?? item?.displayName, key),
        baseUnit,
        unit: selectedUnit,
        value: convertFrequencyValue(storedValue, baseUnit, selectedUnit),
        min: item?.min,
        max: item?.max,
        step: item?.step,
        control: textValue(item?.control, ''),
        options: list(item?.options)
          .map((option) => ({
            value: option?.value,
            label: textValue(option?.label, option?.value)
          }))
          .filter((option) => option.value !== undefined && option.value !== null),
        index
      };
    })
    .filter(Boolean);
}

/**
 * 频率单位FACTORS（FREQUENCY_UNIT_FACTORS）。
 * 字段索引：hz、khz、mhz、ghz。
 */
const FREQUENCY_UNIT_FACTORS = {
  hz: 1,
  khz: 1e3,
  mhz: 1e6,
  ghz: 1e9
};

/**
 * 规范化频率单位（normalizeFrequencyUnit）。
 * @param value 值。
 * 返回路径：Object.hasOwn(FREQUENCY_UNIT_FACTORS, normalized) ? normalized : ''。
 */
function normalizeFrequencyUnit(value) {
  /**
   * Normalize frequency unit.
   * Return case: the normalized value or "".
   */
  const normalized = String(value ?? '').trim().toLowerCase();
  return Object.hasOwn(FREQUENCY_UNIT_FACTORS, normalized) ? normalized : '';
}

/**
 * 频率单位集合（frequencyUnits）。
 * @param baseUnit 基础单位。
 * 返回路径：normalizeFrequencyUnit(baseUnit) ? ['Hz', 'kHz', 'MHz', 'GHz'] : []。
 */
function frequencyUnits(baseUnit) {
  /**
   * Coordinate frequency units.
   * Return case: an array of 4 entries or an empty array.
   * Delegates to normalizeFrequencyUnit.
   */
  return normalizeFrequencyUnit(baseUnit)
    ? ['Hz', 'kHz', 'MHz', 'GHz']
    : [];
}

/**
 * 转换频率值（convertFrequencyValue）。
 * @param value 值。
 * @param fromUnit 从单位。
 * @param toUnit 转换为单位。
 * 返回路径：Number.isFinite(numeric) && fromFactor && toFactor ? numeric * fromFactor / toFactor : value。
 */
function convertFrequencyValue(value, fromUnit, toUnit) {
  /**
   * Coordinate convert frequency value.
   * Return case: numeric * fromFactor / toFactor or the value value.
   * Delegates to normalizeFrequencyUnit.
   */
  const numeric = Number(value);
  const fromFactor = FREQUENCY_UNIT_FACTORS[normalizeFrequencyUnit(fromUnit)];
  const toFactor = FREQUENCY_UNIT_FACTORS[normalizeFrequencyUnit(toUnit)];
  return Number.isFinite(numeric) && fromFactor && toFactor
    ? numeric * fromFactor / toFactor
    : value;
}

/**
 * 渲染仿真参数字段集合（renderSimulationParameterFields）。
 * @param node 节点。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：''。
 * 返回路径：` <div class="pgroup" data-simulation-parameters> <div class="pglbl">模型参数</div> <div class="props-help">修改后将在下一次初始化仿真时应用。
 * 分支条件：!parameters.length；满足时进入对应处理路径。
 */
function renderSimulationParameterFields(node, helpers = {}) {
  /**
   * Render simulation parameter fields.
   * Return case: "".
   * Return case: formatted text assembled from the current values.
   * Early exit when !parameters.length: "".
   * Delegates to simulationParameters, parameters.map.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const parameters = simulationParameters(node?.props);
  if (!parameters.length) {
    return '';
  }

  return `
      <div class="pgroup" data-simulation-parameters>
        <div class="pglbl">模型参数</div>
        <div class="props-help">修改后将在下一次初始化仿真时应用到后端模型。</div>
        ${parameters.map((parameter) => {
          /**
           * Callback for parameters.map within renderSimulationParameterFields.
           * @param parameter Parameter supplied by the caller.
           * @returns formatted text assembled from the current values.
           * Delegates to escape, frequencyUnits, buildSelectOptions.
           */
          const limits = [parameter.min !== undefined ? `min="${escape(parameter.min)}"` : '', parameter.max !== undefined ? `max="${escape(parameter.max)}"` : '', parameter.step !== undefined ? `step="${escape(parameter.step)}"` : 'step="any"'].filter(Boolean).join(' ');
          const units = frequencyUnits(parameter.baseUnit);
          const unit = units.length
            ? `<select class="props-unit-select" data-simulation-parameter-unit="${escape(parameter.key)}">${buildSelectOptions(units, parameter.unit, helpers.buildSelectOptions)}</select>`
            : parameter.unit ? `<span class="props-unit">${escape(parameter.unit)}</span>` : '';
          const selectedOption = parameter.options.find((option) => String(option.value) === String(parameter.value)) || parameter.options[0];
          const input = parameter.options.length && parameter.control === 'stepper'
            ? `<div class="simulation-parameter-mode-switch" data-simulation-parameter-mode-switch="${escape(parameter.key)}">${parameter.options.map((option) => `<button type="button" class="${String(option.value) === String(selectedOption?.value) ? 'is-active' : ''}" data-simulation-parameter-mode-select="${escape(option.value)}" data-simulation-parameter-mode-key="${escape(parameter.key)}">${escape(option.label)}</button>`).join('')}<input type="hidden" data-simulation-parameter="${escape(parameter.key)}" value="${escape(selectedOption?.value ?? parameter.value)}"></div>`
            : parameter.options.length
              ? `<select data-simulation-parameter="${escape(parameter.key)}">${parameter.options.map((option) => `<option value="${escape(option.value)}" ${String(option.value) === String(parameter.value) ? 'selected' : ''}>${escape(option.label)}</option>`).join('')}</select>`
            : `<input id="sim-parameter-${parameter.index}" data-simulation-parameter="${escape(parameter.key)}" type="number" ${limits} value="${escape(parameter.value)}">`;
          return `
            <div class="props-field" data-simulation-parameter-row="${escape(parameter.key)}">
              <label for="sim-parameter-${parameter.index}">${escape(parameter.name)}</label>
              <div class="props-input-with-unit">
                ${input}
                ${unit}
              </div>
            </div>`;
        }).join('')}
      </div>`;
}

/**
 * 读取仿真参数值集合（readSimulationParameterValues）。
 * @param node 节点。
 * @param documentLike 文档同形。
 * 返回路径：values。
 */
function readSimulationParameterValues(node, documentLike) {
  /**
   * Read simulation parameter values.
   * Return case: the values value.
   * Delegates to simulationParameters, documentLike.querySelectorAll.
   */
  const existing = node?.props?.parameterValues && typeof node.props.parameterValues === 'object'
    ? node.props.parameterValues
    : {};
  const definitions = new Map(simulationParameters(node?.props).map((parameter) => [parameter.key, parameter]));
  const values = { ...existing };
  [...(documentLike?.querySelectorAll?.('[data-simulation-parameter]') || [])].forEach((element) => {
    /**
     * Callback within readSimulationParameterValues for the enclosing operation.
     * @param element DOM element participating in the current interaction.
     * @returns undefined.
     * Early exit when !key || !parameter || !Number.isFinite(numeric): undefined.
     * Updates member state: values[].
     * Delegates to definitions.get, documentLike.querySelector, convertFrequencyValue.
     */
    const key = String(element.dataset?.simulationParameter ?? '').trim();
    const parameter = definitions.get(key);
    const numeric = Number(element.value);
    if (!key || !parameter || !Number.isFinite(numeric)) return;
    const selectedUnit = documentLike?.querySelector?.(`[data-simulation-parameter-unit="${key}"]`)?.value || parameter.unit;
    values[key] = convertFrequencyValue(numeric, selectedUnit, parameter.baseUnit);
  });
  return values;
}

/**
 * 读取仿真参数单位集合（readSimulationParameterUnits）。
 * @param node 节点。
 * @param documentLike 文档同形。
 * 返回路径：units。
 */
function readSimulationParameterUnits(node, documentLike) {
  /**
   * Read simulation parameter units.
   * Return case: the units value.
   * Delegates to simulationParameters, documentLike.querySelectorAll.
   */
  const definitions = new Map(simulationParameters(node?.props).map((parameter) => [parameter.key, parameter]));
  const units = { ...(node?.props?.parameterUnits ?? {}) };
  [...(documentLike?.querySelectorAll?.('[data-simulation-parameter-unit]') || [])].forEach((element) => {
    /**
     * Callback within readSimulationParameterUnits for the enclosing operation.
     * @param element DOM element participating in the current interaction.
     * Updates member state: units[].
     * Delegates to definitions.has, frequencyUnits, definitions.get.
     */
    const key = String(element.dataset?.simulationParameterUnit ?? '').trim();
    if (key && definitions.has(key) && frequencyUnits(definitions.get(key).baseUnit).includes(element.value)) {
      units[key] = element.value;
    }
  });
  return units;
}

/**
 * 渲染已绑定仿真字段集合（renderBoundSimulationFields）。
 * @param node 节点。
 * @param binding 绑定。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="pgroup"> <div class="pglbl">仿真块设置</div> <div class="props-field"><label>模块名称</label><input id="prop-name" 。
 */
function renderBoundSimulationFields(node, binding, helpers = {}) {
  /**
   * Render bound simulation fields.
   * Return case: formatted text assembled from the current values.
   * Delegates to escape, renderPythonPortRows, shouldRenderSupplyInterface.
   * Delegates to renderSupplyInterfaceGroup, renderSimulationParameterFields.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const props = node?.props || {};

  return `
      <div class="pgroup">
        <div class="pglbl">仿真块设置</div>
        <div class="props-field"><label>模块名称</label><input id="prop-name" value="${escape(props.name || '')}"></div>
        <div class="props-field"><label>绑定文件</label><input value="${escape(binding?.fileName || '')}" disabled></div>
        <div class="props-row">
          <div class="props-field"><label>模块名</label><input value="${escape(binding?.moduleName || '-')}" disabled></div>
          <div class="props-field"><label>入口函数</label><input value="${escape(binding?.entryFunction || 'process')}" disabled></div>
        </div>
        <div class="props-help">${escape(binding?.description || '已绑定 Python 接口，端口由解析结果自动生成。')}</div>
      </div>
      <div class="pgroup">
        <div class="pglbl">输入端口</div>
        ${renderPythonPortRows(binding, 'inputs', helpers)}
      </div>
      <div class="pgroup">
        <div class="pglbl">输出端口</div>
        ${renderPythonPortRows(binding, 'outputs', helpers)}
      </div>
      ${shouldRenderSupplyInterface(node, helpers) ? renderSupplyInterfaceGroup(props, helpers) : ''}
      ${renderSimulationParameterFields(node, helpers)}`;
}

/**
 * 读取功率输入集合（readPowerInputs）。
 * @param props 组件属性。
 * @param documentLike 文档同形。
 * 返回路径：current.map((item, index) => { const type = String(documentLike?.querySelector?.(`[data-simulation-power-type="${index}"。
 */
function readPowerInputs(props, documentLike) {
  /**
   * Read power inputs.
   * Return case: the mapped collection.
   * Delegates to list, current.map.
   */
  const current = list(props.powerInputs).length
    ? list(props.powerInputs)
    : [{ name: '电源输入', voltage: '28V', supplyType: 'DC' }];
  return current.map((item, index) => {
    /**
     * Callback for current.map within readPowerInputs.
     * @param item Item supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns an object with name, type, supplyType, voltage; spread fields preserve the supplied base record.
     * Delegates to documentLike.querySelector.
     */
    const type = String(documentLike?.querySelector?.(`[data-simulation-power-type="${index}"]`)?.value || item?.supplyType || 'DC').toUpperCase() === 'AC' ? 'AC' : 'DC';
    const voltageValue = Number(documentLike?.querySelector?.(`[data-simulation-power-voltage="${index}"]`)?.value);
    const fallback = Number.parseFloat(String(item?.voltage || '28'));
    const voltage = Number.isFinite(voltageValue) && voltageValue >= 0
      ? voltageValue
      : (Number.isFinite(fallback) ? fallback : 28);
    return { ...item, name: item?.name || '电源输入', type: '电源', supplyType: type, voltage: `${voltage}V` };
  });
}

/**
 * 渲染仿真块字段集合从结构定义（renderSimulationBlockFieldsFromSchema）。
 * @param node 节点。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：renderBoundSimulationFields(node, binding, helpers)。
 * 返回路径：renderUnboundSimulationFields(node, helpers)。
 * 分支条件：binding?.bound；满足时进入对应处理路径。
 */
export function renderSimulationBlockFieldsFromSchema(node, helpers = {}) {
  /**
   * Render simulation block fields from schema.
   * Return case: the result of renderBoundSimulationFields.
   * Return case: the result of renderUnboundSimulationFields.
   * Early exit when binding?.bound: the result of renderBoundSimulationFields.
   * Delegates to renderBoundSimulationFields, renderUnboundSimulationFields.
   */
  const binding = helpers.binding || null;
  if (binding?.bound) {
    return renderBoundSimulationFields(node, binding, helpers);
  }
  return renderUnboundSimulationFields(node, helpers);
}

/**
 * 读取仿真块值集合从面板（readSimulationBlockValuesFromPanel）。
 * @param node 节点。
 * @param documentLike 文档同形。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回字段：values（值集合）、portDisplayNames（端口显示Names）、shouldPruneInvalidEdges（判断是否需要Prune无效连线集合）。
 * 分支条件：binding?.bound；满足时进入对应处理路径。
 */
export function readSimulationBlockValuesFromPanel(node, documentLike, helpers = {}) {
  /**
   * Read simulation block values from panel.
   * Return case: an object with values, portDisplayNames, shouldPruneInvalidEdges; spread fields preserve the supplied base record.
   * Return case: an object with values, shouldPruneInvalidEdges.
   * Delegates to shouldRenderSupplyInterface, readPowerInputs, textValue.
   * Delegates to documentLike.getElementById, readSimulationParameterValues, readSimulationParameterUnits.
   * Delegates to clampInterfaceCount, list, normalizeSimulationInterfaceList.
   */
  const props = node?.props || {};
  const binding = helpers.binding || null;
  const supplyValues = shouldRenderSupplyInterface(node, helpers)
    ? { powerInputs: readPowerInputs(props, documentLike), powerOutputs: [] }
    : {};

  if (binding?.bound) {
    const portDisplayNames = ['inputs', 'outputs', 'middleVars'].reduce((result, kind) => {
      /**
       * Callback within readSimulationBlockValuesFromPanel for the enclosing operation.
       * @param result Result produced by an earlier stage of the operation.
       * @param kind Kind supplied by the caller.
       * @returns the result value.
       * Updates member state: result[].
       * Delegates to documentLike.querySelectorAll.
       */
      result[kind] = [...(documentLike?.querySelectorAll?.(`[data-python-port-display-name][data-python-port-kind="${kind}"]`) || [])]
        .map((element, index) => textValue(element.value, list(binding?.portMapping?.[kind])[index]?.displayName || ''));
      return result;
    }, {});
    const portVectorElementNames = ['inputs', 'outputs'].reduce((result, kind) => {
      /**
       * Callback within readSimulationBlockValuesFromPanel for the enclosing operation.
       * @param result Result produced by an earlier stage of the operation.
       * @param kind Kind supplied by the caller.
       * @returns the result value.
       * Updates member state: result[].
       * Delegates to list.
       */
      result[kind] = list(binding?.portMapping?.[kind]).map((port, portIndex) => {
        /**
         * Callback within readSimulationBlockValuesFromPanel for the enclosing operation.
         * @param port Port metadata for the selected component interface.
         * @param portIndex Zero-based port index.
         * @returns an empty array.
         * @returns the result of Array.from.
         * Early exit when !length: an empty array.
         * Delegates to vectorLength, vectorElementNames.
         */
        const length = vectorLength(port);
        if (!length) return [];
        const currentNames = vectorElementNames(port, length);
        return Array.from({ length }, (_, elementIndex) => textValue(
          documentLike?.querySelector?.(`[data-python-port-vector-element-name][data-python-port-kind="${kind}"][data-python-port-index="${portIndex}"][data-python-port-vector-element-index="${elementIndex}"]`)?.value,
          currentNames[elementIndex]
        ));
      });
      return result;
    }, {});
    const hasVectorElementNames = Object.values(portVectorElementNames).some((ports) => ports.some((names) => names.length));
    const portScalarElementNames = ['inputs', 'outputs'].reduce((result, kind) => {
      /**
       * Callback within readSimulationBlockValuesFromPanel for the enclosing operation.
       * @param result Result produced by an earlier stage of the operation.
       * @param kind Kind supplied by the caller.
       * @returns the result value.
       * Updates member state: result[].
       * Delegates to list.
       */
      result[kind] = list(binding?.portMapping?.[kind]).map((port, portIndex) => {
        /**
         * Callback within readSimulationBlockValuesFromPanel for the enclosing operation.
         * @param port Port metadata for the selected component interface.
         * @param portIndex Zero-based port index.
         * @returns an empty array.
         * @returns an array of 1 entries.
         * Early exit when vectorLength(port): an empty array.
         * Delegates to vectorLength, scalarElementNames, textValue.
         */
        if (vectorLength(port)) return [];
        const currentName = scalarElementNames(port)[0];
        return [textValue(
          documentLike?.querySelector?.(`[data-python-port-scalar-element-name][data-python-port-kind="${kind}"][data-python-port-index="${portIndex}"]`)?.value,
          currentName
        )];
      });
      return result;
    }, {});
    const hasScalarElementNames = Object.values(portScalarElementNames).some((ports) => ports.some((names) => names.length));
    return {
      values: {
        name: textValue(documentLike?.getElementById?.('prop-name')?.value, props.name || ''),
        parameterValues: readSimulationParameterValues(node, documentLike),
        parameterUnits: readSimulationParameterUnits(node, documentLike),
        ...supplyValues
      },
      portDisplayNames,
      ...(hasVectorElementNames ? { portVectorElementNames } : {}),
      ...(hasScalarElementNames ? { portScalarElementNames } : {}),
      shouldPruneInvalidEdges: false
    };
  }

  const name = textValue(documentLike?.getElementById?.('prop-name')?.value, props.name || '');
  const limits = helpers.interfaceLimits || DEFAULT_INTERFACE_LIMITS;
  const inputCount = clampInterfaceCount(documentLike?.getElementById?.('sim-input-count')?.value, limits.inputs);
  const outputCount = clampInterfaceCount(documentLike?.getElementById?.('sim-output-count')?.value, limits.outputs);
  const middleCount = clampInterfaceCount(documentLike?.getElementById?.('sim-middle-count')?.value, limits.middleVars);
  const inputFallbackType = list(props.inputs)[0]?.type || '标量';
  const outputFallbackType = list(props.outputs)[0]?.type || '标量';
  const middleFallbackType = list(props.middleVars)[0]?.type || '标量';

  return {
    values: {
      name,
      moduleType: documentLike?.getElementById?.('prop-moduleType')?.value || props.moduleType,
      inputs: normalizeSimulationInterfaceList(
        readSimulationInterfaceRows(documentLike, '输入', '标量').slice(0, inputCount),
        '输入',
        inputFallbackType,
        inputCount
      ),
      outputs: normalizeSimulationInterfaceList(
        readSimulationInterfaceRows(documentLike, '输出', '标量').slice(0, outputCount),
        '输出',
        outputFallbackType,
        outputCount
      ),
      middleVars: normalizeSimulationInterfaceList(
        readSimulationInterfaceRows(documentLike, '中间变量', '标量').slice(0, middleCount),
        '中间变量',
        middleFallbackType,
        middleCount
      ),
      ffunctionNote: textValue(documentLike?.getElementById?.('prop-ffunctionNote')?.value, props.ffunctionNote || ''),
      parameterValues: readSimulationParameterValues(node, documentLike),
      parameterUnits: readSimulationParameterUnits(node, documentLike),
      ...supplyValues
    },
    shouldPruneInvalidEdges: true
  };
}
