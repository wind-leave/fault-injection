// 模块定位：src/services/faultSlotPanelSchema.js。
// 公开接口：DEFAULT_FAULT_SLOT_LAYERS、DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES、DEFAULT_FAULT_SLOT_LABELS、DEFAULT_FAULT_SLOT_ROLE_LABELS、renderFaultSlotEditorFromSchema、filterFaultSlotDeclarationByVariableRoles、readFaultSlotDeclarationFromPanel。
/**
 * 默认故障槽位层集合（DEFAULT_FAULT_SLOT_LAYERS）。
 * 按声明顺序保存 3 个初始条目；消费者可据此保持配置顺序。
 */
export const DEFAULT_FAULT_SLOT_LAYERS = ['physical', 'electrical', 'protocol'];

/**
 * 默认故障槽位角色层RULES（DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES）。
 * 字段索引：parameter、input、output。
 */
export const DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES = {
  // 参数（parameter）：以数组保存对应的 1 项配置。
  parameter: ['physical'],
  // 输入（input）：以数组保存对应的 1 项配置。
  input: ['electrical'],
  // 输出（output）：以数组保存对应的 1 项配置。
  output: ['electrical']
};

/**
 * 默认故障槽位标签集合（DEFAULT_FAULT_SLOT_LABELS）。
 * 字段索引：physical、electrical、protocol。
 */
export const DEFAULT_FAULT_SLOT_LABELS = {
  // 物理（physical）：映射值为 '物理层'。
  physical: '物理层',
  // 电气（electrical）：映射值为 '电气层'。
  electrical: '电气层',
  // 协议（protocol）：映射值为 '协议层'。
  protocol: '协议层'
};

/**
 * 默认故障槽位角色标签集合（DEFAULT_FAULT_SLOT_ROLE_LABELS）。
 * 字段索引：parameter、input、output、middle、protocol。
 */
export const DEFAULT_FAULT_SLOT_ROLE_LABELS = {
  // 参数（parameter）：映射值为 '参数'。
  parameter: '参数',
  // 输入（input）：映射值为 '输入'。
  input: '输入',
  // 输出（output）：映射值为 '输出'。
  output: '输出',
  middle: '中间量',
  // 协议（protocol）：映射值为 '协议'。
  protocol: '协议'
};

/**
 * 默认复制（DEFAULT_COPY）。
 * 字段索引：title、description、variableHeader、layerHeader、empty、help。
 */
const DEFAULT_COPY = {
  // 标题（title）：映射值为 '可注入变量声明'。
  title: '可注入变量声明',
  // 说明（description）：映射值为 '选择组件变量可被哪些故障层级关联。'。
  description: '选择组件变量可被哪些故障层级关联。',
  // 变量头部（variableHeader）：映射值为 '变量'。
  variableHeader: '变量',
  // 层头部（layerHeader）：映射值为 '故障层级'。
  layerHeader: '故障层级',
  // 空（empty）：映射值为 'No fault slot variables available'。
  empty: 'No fault slot variables available',
  // 帮助（help）：映射值为 '组件自己声明哪些参数、输入、输出或中间变量允许被物理层、电气层、协议层故障关联。'。
  help: '组件自己声明哪些参数、输入、输出或中间变量允许被物理层、电气层、协议层故障关联。'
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
 * 规范化层集合（normalizeLayers）。
 * @param layers 层集合；省略时使用 DEFAULT_FAULT_SLOT_LAYERS。
 * 返回路径：normalized.length ? normalized : DEFAULT_FAULT_SLOT_LAYERS。
 */
function normalizeLayers(layers = DEFAULT_FAULT_SLOT_LAYERS) {
  /**
   * Normalize layers.
   * Return case: the normalized value or the default fault slot layers value.
   * Delegates to list.
   */
  const normalized = list(layers).map((layer) => String(layer)).filter(Boolean);
  return normalized.length ? normalized : DEFAULT_FAULT_SLOT_LAYERS;
}

/**
 * 获取允许的层集合面向变量（getAllowedLayersForVariable）。
 * @param variable 变量；省略时使用 {}。
 * @param layers 层集合；省略时使用 DEFAULT_FAULT_SLOT_LAYERS。
 * @param roleLayerRules 角色层Rules；省略时使用 DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES。
 * 返回路径：filtered.length ? filtered : normalizedLayers。
 */
function getAllowedLayersForVariable(variable = {}, layers = DEFAULT_FAULT_SLOT_LAYERS, roleLayerRules = DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES) {
  /**
   * Resolve allowed layers for variable.
   * Return case: the filtered value or the normalized layers value.
   * Delegates to normalizeLayers, normalizedLayers.filter.
   */
  const normalizedLayers = normalizeLayers(layers);
  const role = String(variable?.role || '');
  const allowed = Array.isArray(roleLayerRules?.[role]) ? roleLayerRules[role] : normalizedLayers;
  const allowedSet = new Set(allowed);
  const filtered = normalizedLayers.filter((layer) => allowedSet.has(layer));
  return filtered.length ? filtered : normalizedLayers;
}

/**
 * 规范化Declaration（normalizeDeclaration）。
 * @param declaration declaration；省略时使用 {}。
 * @param layers 层集合；省略时使用 DEFAULT_FAULT_SLOT_LAYERS。
 * 返回路径：normalizeLayers(layers).reduce((draft, layer) => { draft[layer] = list(declaration?.[layer]).map((key) => String(key)).f。
 */
function normalizeDeclaration(declaration = {}, layers = DEFAULT_FAULT_SLOT_LAYERS) {
  /**
   * Normalize declaration.
   * Return case: normalizeLayers(layers).reduce((draft, layer) => { draft[layer] = list(declaration?.[layer]).map((ke.
   * Delegates to normalizeLayers.
   */
  return normalizeLayers(layers).reduce((draft, layer) => {
    draft[layer] = list(declaration?.[layer]).map((key) => String(key)).filter(Boolean);
    return draft;
  }, {});
}

/**
 * 获取角色标签（getRoleLabel）。
 * @param role 角色。
 * @param roleLabels 角色标签集合；省略时使用 DEFAULT_FAULT_SLOT_ROLE_LABELS。
 * 返回路径：roleLabels?.[role] || role || '变量'。
 */
function getRoleLabel(role, roleLabels = DEFAULT_FAULT_SLOT_ROLE_LABELS) {
  /**
   * Resolve role label.
   * Return case: roleLabels?.[role] || role || '变量'.
   */
  return roleLabels?.[role] || role || '变量';
}

/**
 * 渲染故障槽位Editor从结构定义（renderFaultSlotEditorFromSchema）。
 * @param options 选项；省略时使用 {}。
 * 返回路径：` <div class="pgroup props-fault-section" data-fault-slot-editor> <div class="props-section-head"> <div> <div class="pgl。
 */
export function renderFaultSlotEditorFromSchema(options = {}) {
  /**
   * Render fault slot editor from schema.
   * Return case: formatted text assembled from the current values.
   * Delegates to normalizeLayers, list, normalizeDeclaration.
   * Delegates to variables.map, variableLayerEntries.reduce, variableLayerEntries.map.
   * Delegates to escapeHtml.
   */
  const layers = normalizeLayers(options.layers);
  const layerLabels = options.layerLabels || DEFAULT_FAULT_SLOT_LABELS;
  const roleLabels = options.roleLabels || DEFAULT_FAULT_SLOT_ROLE_LABELS;
  const roleLayerRules = options.roleLayerRules || DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES;
  const copy = { ...DEFAULT_COPY, ...(options.copy || {}) };
  const variables = list(options.variables);
  const declaration = normalizeDeclaration(options.declaration, layers);
  const variableLayerEntries = variables.map((variable) => ({
    variable,
    allowedLayers: getAllowedLayersForVariable(variable, layers, roleLayerRules)
  }));
  const configuredVariableCount = variableLayerEntries.reduce((count, entry) => {
    const key = String(entry.variable?.key || '');
    return count + (entry.allowedLayers.some((layer) => declaration[layer].includes(key)) ? 1 : 0);
  }, 0);

  const rows = variableLayerEntries.map(({ variable, allowedLayers }) => {
    /**
     * Callback for variableLayerEntries.map within renderFaultSlotEditorFromSchema.
     * @param { variable, allowedLayers } { variable, allowed layers } supplied by the caller.
     * @returns formatted text assembled from the current values.
     * Delegates to allowedLayers.map, escapeHtml, getRoleLabel.
     */
    const key = String(variable?.key || '');
    const layerChecks = allowedLayers.map((layer) => {
      /**
       * Callback for allowedLayers.map within renderFaultSlotEditorFromSchema.
       * @param layer Layer supplied by the caller.
       * @returns formatted text assembled from the current values.
       * Delegates to declaration[].includes, escapeHtml.
       */
      const checked = declaration[layer].includes(key) ? 'checked' : '';
      return `
          <label class="props-layer-toggle">
            <input type="checkbox" data-fault-slot-layer="${escapeHtml(layer)}" data-fault-slot-var="${escapeHtml(key)}" ${checked}>
            <span>${escapeHtml(layerLabels?.[layer] || layer)}</span>
          </label>`;
    }).join('');

    return `
        <div class="props-fault-slot-row" data-fault-slot-variable="${escapeHtml(key)}">
          <div class="props-fault-variable">
            <strong>${escapeHtml(variable?.name || key)}</strong>
            <span><b>${escapeHtml(getRoleLabel(variable?.role, roleLabels))}</b><code>${escapeHtml(key)}</code></span>
          </div>
          <div class="props-fault-slot-layers">${layerChecks}</div>
        </div>`;
  }).join('');

  return `
      <div class="pgroup props-fault-section" data-fault-slot-editor>
        <div class="props-section-head">
          <div>
            <div class="pglbl">${escapeHtml(copy.title)}</div>
            <p>${escapeHtml(copy.description)}</p>
          </div>
          <span class="props-section-count" data-fault-slot-count>${escapeHtml(configuredVariableCount)} / ${escapeHtml(variables.length)}</span>
        </div>
        <div class="props-fault-slot-table">
          <div class="props-fault-slot-head">
            <span>${escapeHtml(copy.variableHeader)}</span>
            <span>${escapeHtml(copy.layerHeader)}</span>
          </div>
          ${rows || `<div class="props-empty-state">${escapeHtml(copy.empty)}</div>`}
        </div>
        <div class="props-help">${escapeHtml(copy.help)}</div>
      </div>`;
}

/**
 * 滤波故障槽位Declaration按变量Roles（filterFaultSlotDeclarationByVariableRoles）。
 * @param declaration declaration；省略时使用 {}。
 * @param variables variables；省略时使用 []。
 * @param layers 层集合；省略时使用 DEFAULT_FAULT_SLOT_LAYERS。
 * @param roleLayerRules 角色层Rules；省略时使用 DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES。
 * 返回路径：normalizedLayers.reduce((draft, layer) => { draft[layer] = list(declaration?.[layer]) .map((key) => String(key)) .filter。
 */
export function filterFaultSlotDeclarationByVariableRoles(
  declaration = {},
  variables = [],
  layers = DEFAULT_FAULT_SLOT_LAYERS,
  roleLayerRules = DEFAULT_FAULT_SLOT_ROLE_LAYER_RULES
) {
  /**
   * Filter fault slot declaration by variable roles.
   * Return case: the result of normalizedLayers.reduce.
   * Delegates to normalizeLayers, list, normalizedLayers.reduce.
   */
  const normalizedLayers = normalizeLayers(layers);
  const variablesByKey = new Map(list(variables).map((variable) => [String(variable?.key || ''), variable]));
  return normalizedLayers.reduce((draft, layer) => {
    /**
     * Callback for normalizedLayers.reduce within filterFaultSlotDeclarationByVariableRoles.
     * @param draft Draft supplied by the caller.
     * @param layer Layer supplied by the caller.
     * @returns the draft value.
     * Updates member state: draft[].
     * Delegates to list.
     */
    draft[layer] = list(declaration?.[layer])
      .map((key) => String(key))
      .filter((key) => {
        /**
         * Callback within filterFaultSlotDeclarationByVariableRoles for the enclosing operation.
         * @param key Lookup key within the relevant configuration or cache.
         * @returns true.
         * @returns getAllowedLayersForVariable(variable, normalizedLayers, roleLayerRules).includes(layer).
         * Early exit when !variable: true.
         * Delegates to variablesByKey.get, getAllowedLayersForVariable.
         */
        const variable = variablesByKey.get(key);
        if (!variable) {
          return true;
        }
        return getAllowedLayersForVariable(variable, normalizedLayers, roleLayerRules).includes(layer);
      });
    return draft;
  }, {});
}

/**
 * 读取故障槽位Declaration从面板（readFaultSlotDeclarationFromPanel）。
 * @param host host。
 * @param layers 层集合；省略时使用 DEFAULT_FAULT_SLOT_LAYERS。
 * 返回路径：declaration。
 */
export function readFaultSlotDeclarationFromPanel(host, layers = DEFAULT_FAULT_SLOT_LAYERS) {
  /**
   * Read fault slot declaration from panel.
   * Return case: the declaration value.
   * Delegates to normalizeLayers, normalizedLayers.reduce, host.querySelectorAll.
   */
  const normalizedLayers = normalizeLayers(layers);
  const declaration = normalizedLayers.reduce((draft, layer) => {
    draft[layer] = [];
    return draft;
  }, {});

  host?.querySelectorAll?.('[data-fault-slot-layer][data-fault-slot-var]')?.forEach((input) => {
    /**
     * Callback within readFaultSlotDeclarationFromPanel for the enclosing operation.
     * @param input Input supplied by the caller.
     * @returns undefined.
     * Early exit when !input.checked: undefined.
     * Updates member state: declaration[].
     * Delegates to input.getAttribute, declaration[].includes, declaration[].push.
     */
    if (!input.checked) {
      return;
    }
    const layer = input.dataset?.faultSlotLayer || input.getAttribute('data-fault-slot-layer');
    const key = input.dataset?.faultSlotVar || input.getAttribute('data-fault-slot-var');
    if (!declaration[layer] || !key || declaration[layer].includes(key)) {
      return;
    }
    declaration[layer].push(key);
  });

  return declaration;
}
