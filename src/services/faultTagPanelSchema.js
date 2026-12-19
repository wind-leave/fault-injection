// 模块定位：src/services/faultTagPanelSchema.js。
// 公开接口：getFaultTagLayerLabel、getFaultTagRuntimeLabel、getFaultTagParameterLabel、getFaultTagTargetParameter、getFaultTagInjectedChannels、renderFaultTagOverviewPanel、renderFaultTagParameterPanel、readFaultTagParameterDraftFromPanel。
/**
 * 层标签集合（LAYER_LABELS）。
 * 字段索引：physical、electrical、protocol。
 */
const LAYER_LABELS = {
  // 物理（physical）：映射值为 '物理层'。
  physical: '物理层',
  // 电气（electrical）：映射值为 '电气层'。
  electrical: '电气层',
  // 协议（protocol）：映射值为 '协议层'。
  protocol: '协议层'
};

/**
 * 运行态标签集合（RUNTIME_LABELS）。
 * 字段索引：bias、stuck、freeze、tamper、delay、dropout、stale、overwrite。
 */
const RUNTIME_LABELS = {
  // 偏置（bias）：映射值为 '偏差故障'。
  bias: '偏差故障',
  stuck: '卡死故障',
  // 冻结（freeze）：映射值为 '卡死故障'。
  freeze: '卡死故障',
  // 篡改（tamper）：映射值为 '数据篡改'。
  tamper: '数据篡改',
  // 延迟（delay）：映射值为 '延迟故障'。
  delay: '延迟故障',
  dropout: '丢包故障',
  stale: '旧值重放',
  overwrite: '覆盖写入'
};

/**
 * 参数标签集合（PARAMETER_LABELS）。
 * 字段索引：scale、bias、value、start、duration、mode、drop_rate、delay、delay_steps、seed、lock_value、offset、std、period、duty。
 */
const PARAMETER_LABELS = {
  // 缩放（scale）：映射值为 '篡改倍率'。
  scale: '篡改倍率',
  // 偏置（bias）：映射值为 '偏置值'。
  bias: '偏置值',
  // 值（value）：映射值为 '故障值'。
  value: '故障值',
  // 启动（start）：映射值为 '开始时间'。
  start: '开始时间',
  // 持续时间（duration）：映射值为 '持续时间'。
  duration: '持续时间',
  // 模式（mode）：映射值为 '写入方式'。
  mode: '写入方式',
  // drop速率（drop_rate）：映射值为 '丢包率'。
  drop_rate: '丢包率',
  // 延迟（delay）：映射值为 '延迟时间'。
  delay: '延迟时间',
  // 延迟步数（delay_steps）：映射值为 '延迟步数'。
  delay_steps: '延迟步数',
  // 种子（seed）：映射值为 '随机种子'。
  seed: '随机种子',
  // 锁定值（lock_value）：映射值为 '卡死值'。
  lock_value: '卡死值',
  // 偏移（offset）：映射值为 '偏置值'。
  offset: '偏置值',
  std: '标准差',
  period: '周期',
  duty: '占空比'
};

/**
 * 复制（COPY）。
 * 字段索引：faultName、applyName、cleanNameStatus、dirtyNameStatus、overviewTitle、parametersTitle、targetObject、targetParameter、targetType、runtimeBehavior、injected、editParameters、reset、apply、cleanStatus、emptyParameters。
 */
const COPY = {
  // 故障名称（faultName）：映射值为 '\u6545\u969c\u540d\u79f0'。
  faultName: '\u6545\u969c\u540d\u79f0',
  // 应用名称（applyName）：映射值为 '\u5e94\u7528\u540d\u79f0'。
  applyName: '\u5e94\u7528\u540d\u79f0',
  // clean名称状态（cleanNameStatus）：映射值为 '\u540d\u79f0\u672a\u4fee\u6539'。
  cleanNameStatus: '\u540d\u79f0\u672a\u4fee\u6539',
  // dirty名称状态（dirtyNameStatus）：映射值为 '\u6709\u672a\u5e94\u7528\u7684\u540d\u79f0\u4fee\u6539'。
  dirtyNameStatus: '\u6709\u672a\u5e94\u7528\u7684\u540d\u79f0\u4fee\u6539',
  // overview标题（overviewTitle）：映射值为 '绑定概览'。
  overviewTitle: '绑定概览',
  // 参数标题（parametersTitle）：映射值为 '故障参数'。
  parametersTitle: '故障参数',
  // 目标对象（targetObject）：映射值为 '目标对象'。
  targetObject: '目标对象',
  // 目标参数（targetParameter）：映射值为 '目标参数'。
  targetParameter: '目标参数',
  // 目标类型（targetType）：映射值为 '目标类型'。
  targetType: '目标类型',
  // 运行态行为（runtimeBehavior）：映射值为 '运行行为'。
  runtimeBehavior: '运行行为',
  injected: '已注入',
  // edit参数（editParameters）：映射值为 '修改参数'。
  editParameters: '修改参数',
  // 重置（reset）：映射值为 '取消修改'。
  reset: '取消修改',
  // 应用（apply）：映射值为 '应用修改'。
  apply: '应用修改',
  // clean状态（cleanStatus）：映射值为 '参数未修改'。
  cleanStatus: '参数未修改',
  // 空参数（emptyParameters）：映射值为 '该故障没有额外参数。'。
  emptyParameters: '该故障没有额外参数。',
  // 回退值故障名称（fallbackFaultName）：映射值为 '故障'。
  fallbackFaultName: '故障',
  // 回退值层（fallbackLayer）：映射值为 '未指定层级'。
  fallbackLayer: '未指定层级',
  // 回退值目标参数（fallbackTargetParameter）：映射值为 '未关联'。
  fallbackTargetParameter: '未关联',
  // 回退值运行态（fallbackRuntime）：映射值为 '按故障库定义'。
  fallbackRuntime: '按故障库定义',
  // 已注入通道集合（injectedChannels）：映射值为 '\u6ce8\u5165\u8def\u6570'。
  injectedChannels: '\u6ce8\u5165\u8def\u6570'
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
 * 获取条目集合（getEntries）。
 * @param parameters 参数；省略时使用 {}。
 * 返回路径：Object.entries(parameters || {})。
 */
function getEntries(parameters = {}) {
  /**
   * Resolve entries.
   * Return case: the result of Object.entries.
   */
  return Object.entries(parameters || {});
}

/**
 * 获取故障标签层标签（getFaultTagLayerLabel）。
 * @param layer 层。
 * 返回路径：LAYER_LABELS[layer] || layer || COPY.fallbackLayer。
 */
export function getFaultTagLayerLabel(layer) {
  /**
   * Resolve fault tag layer label.
   * Return case: LAYER_LABELS[layer] || layer || COPY.fallbackLayer.
   */
  return LAYER_LABELS[layer] || layer || COPY.fallbackLayer;
}

/**
 * 获取故障标签运行态标签（getFaultTagRuntimeLabel）。
 * @param value 值。
 * 返回路径：RUNTIME_LABELS[String(value)] || value || COPY.fallbackRuntime。
 */
export function getFaultTagRuntimeLabel(value) {
  /**
   * Resolve fault tag runtime label.
   * Return case: RUNTIME_LABELS[String(value)] || value || COPY.fallbackRuntime.
   */
  return RUNTIME_LABELS[String(value)] || value || COPY.fallbackRuntime;
}

/**
 * 获取故障标签参数标签（getFaultTagParameterLabel）。
 * @param key 键。
 * 返回路径：PARAMETER_LABELS[key] || key。
 */
export function getFaultTagParameterLabel(key) {
  /**
   * Resolve fault tag parameter label.
   * Return case: PARAMETER_LABELS[key] || key.
   */
  return PARAMETER_LABELS[key] || key;
}

/**
 * 首个文本（firstText）。
 * @param ...values 按字段解构的输入。
 * 返回路径：value === undefined ? '' : String(value)。
 */
function firstText(...values) {
  /**
   * Coordinate first text.
   * Return case: "" or the result of String.
   * Delegates to values.find.
   */
  const value = values.find((item) => item !== undefined && item !== null && String(item).trim() !== '');
  return value === undefined ? '' : String(value);
}

/**
 * 获取故障标签目标参数（getFaultTagTargetParameter）。
 * @param tag 标签；省略时使用 {}。
 * 返回路径：firstText( tag.bindingObject, tag.targetVariable, tag.targetField, tag.injectedFault?.bindingObject, tag.injectedFault?.。
 */
export function getFaultTagTargetParameter(tag = {}) {
  /**
   * Resolve fault tag target parameter.
   * Return case: the result of firstText.
   * Delegates to firstText.
   */
  return firstText(
    tag.bindingObject,
    tag.targetVariable,
    tag.targetField,
    tag.injectedFault?.bindingObject,
    tag.injectedFault?.targetVariable,
    tag.injectedFault?.targetField,
    tag.slotName,
    tag.slotId,
    COPY.fallbackTargetParameter
  );
}

/**
 * 获取故障标签已注入通道集合（getFaultTagInjectedChannels）。
 * @param tag 标签；省略时使用 {}。
 * 返回路径：'\u5168\u90e8\u8def'。
 * 返回路径：Number.isInteger(index) && index >= 0 ? labelForIndex(index) : ''。
 * 分支条件：scope === 'all'；满足时进入对应处理路径。
 * 分支条件：scope === 'item'；满足时进入对应处理路径。
 * 后续分支条件：scope !== 'items' || !Array.isArray(indices)；按函数中的先后顺序参与处理。
 * 后续分支条件：!selected.length；按函数中的先后顺序参与处理。
 */
export function getFaultTagInjectedChannels(tag = {}) {
  /**
   * Resolve fault tag injected channels.
   * Return case: "全部路".
   * Return case: the result of labelForIndex or "".
   * Return case: "".
   * Return case: selected.map(labelForIndex).join('\u3001') or formatted text assembled from the current values.
   * Early exit when scope === 'all': "全部路".
   * Early exit when scope !== 'items' || !Array.isArray(indices): "".
   * Early exit when !selected.length: "".
   * Delegates to vectorElementNames.some, labelForIndex, indices.map.
   * Delegates to selected.map.
   */
  const source = tag.injectedFault ?? tag;
  const scope = String(tag.vectorInjectionScope ?? source.vectorInjectionScope ?? '').toLowerCase();
  const vectorElementNames = tag.vectorElementNames ?? source.vectorElementNames;
  const hasNamedElements = Array.isArray(vectorElementNames) && vectorElementNames.some((name) => String(name ?? '').trim());
  /**
   * 标签面向索引（labelForIndex）。
   * @param index 索引。
   * 返回路径：String(vectorElementNames?.[index] ?? '').trim() || `\u7b2c ${index + 1} \u8def`。
   */
  const labelForIndex = (index) => String(vectorElementNames?.[index] ?? '').trim() || `\u7b2c ${index + 1} \u8def`;
  if (scope === 'all') return '\u5168\u90e8\u8def';
  if (scope === 'item') {
    const index = Number(tag.vectorIndex ?? source.vectorIndex ?? 0);
    return Number.isInteger(index) && index >= 0 ? labelForIndex(index) : '';
  }
  const indices = tag.vectorIndices ?? source.vectorIndices;
  if (scope !== 'items' || !Array.isArray(indices)) return '';
  const selected = [...new Set(indices.map(Number).filter((index) => Number.isInteger(index) && index >= 0))]
    .sort((left, right) => left - right);
  if (!selected.length) return '';
  return hasNamedElements
    ? selected.map(labelForIndex).join('\u3001')
    : `\u7b2c ${selected.map((index) => index + 1).join('\u3001')} \u8def`;
}

/**
 * 渲染参数Preview行集合（renderParameterPreviewRows）。
 * @param parameters 参数；省略时使用 {}。
 * 返回路径：`<div class="props-empty-inline">${escapeHtml(COPY.emptyParameters)}</div>`。
 * 返回路径：params.map(([key, value]) => ` <div class="fault-tag-param-preview__row"> <span>${escapeHtml(getFaultTagParameterLabel(k。
 * 分支条件：!params.length；满足时进入对应处理路径。
 */
function renderParameterPreviewRows(parameters = {}) {
  /**
   * Render parameter preview rows.
   * Return case: formatted text assembled from the current values.
   * Return case: params.map(([key, value]) => ` <div class="fault-tag-param-preview__row"> <span>${escapeHtml(getFaul.
   * Early exit when !params.length: formatted text assembled from the current values.
   * Delegates to getEntries, escapeHtml, params.map.
   */
  const params = getEntries(parameters);

  if (!params.length) {
    return `<div class="props-empty-inline">${escapeHtml(COPY.emptyParameters)}</div>`;
  }

  return params.map(([key, value]) => `
      <div class="fault-tag-param-preview__row">
        <span>${escapeHtml(getFaultTagParameterLabel(key))}</span>
        <strong>${escapeHtml(value)}</strong>
      </div>
    `).join('');
}

/**
 * 渲染参数Editor行集合（renderParameterEditorRows）。
 * @param parameters 参数；省略时使用 {}。
 * 返回路径：`<div class="props-empty-inline">${escapeHtml(COPY.emptyParameters)}</div>`。
 * 返回路径：params.map(([key, value]) => ` <label class="fault-tag-param-row"> <span>${escapeHtml(getFaultTagParameterLabel(key))}</。
 * 分支条件：!params.length；满足时进入对应处理路径。
 */
function renderParameterEditorRows(parameters = {}) {
  /**
   * Render parameter editor rows.
   * Return case: formatted text assembled from the current values.
   * Return case: params.map(([key, value]) => ` <label class="fault-tag-param-row"> <span>${escapeHtml(getFaultTagPar.
   * Early exit when !params.length: formatted text assembled from the current values.
   * Delegates to getEntries, escapeHtml, params.map.
   */
  const params = getEntries(parameters);

  if (!params.length) {
    return `<div class="props-empty-inline">${escapeHtml(COPY.emptyParameters)}</div>`;
  }

  return params.map(([key, value]) => `
      <label class="fault-tag-param-row">
        <span>${escapeHtml(getFaultTagParameterLabel(key))}</span>
        <input value="${escapeHtml(value)}" data-fault-tag-param="${escapeHtml(key)}">
      </label>
    `).join('');
}

/**
 * 渲染故障标签Overview面板（renderFaultTagOverviewPanel）。
 * @param options 选项；省略时使用 {}。
 * 返回路径：` <div class="pgroup fault-tag-inspector fault-tag-overview-panel" data-fault-tag-inspector="${escapeHtml(tag.id)}"> <di。
 */
export function renderFaultTagOverviewPanel(options = {}) {
  /**
   * Render fault tag overview panel.
   * Return case: formatted text assembled from the current values.
   * Delegates to getFaultTagLayerLabel, getFaultTagRuntimeLabel, getFaultTagTargetParameter.
   * Delegates to getFaultTagInjectedChannels, escapeHtml.
   */
  const tag = options.tag || {};
  const parameters = options.parameters || tag.parameters || {};
  const layerLabel = options.layerLabel || getFaultTagLayerLabel(tag.layer);
  const runtimeValue = options.runtimeValue || tag.runtimeBehavior || tag.mathModel || tag.modelClass || '';
  const runtimeLabel = options.runtimeLabel || getFaultTagRuntimeLabel(runtimeValue);
  const targetName = options.targetName || tag.targetName || tag.targetId || '目标对象';
  const targetParameter = options.targetParameter || getFaultTagTargetParameter(tag);
  const injectedChannels = options.injectedChannels ?? getFaultTagInjectedChannels(tag);
  const targetKindLabel = options.targetKindLabel || (tag.targetKind === 'edge' ? '连接线' : '模块');

  return `
        <div class="pgroup fault-tag-inspector fault-tag-overview-panel" data-fault-tag-inspector="${escapeHtml(tag.id)}">
          <div class="pglbl">${escapeHtml(COPY.overviewTitle)}</div>
          <div class="fault-tag-name-editor" data-fault-tag-name-editor="${escapeHtml(tag.id)}">
            <label class="fault-tag-param-row">
              <span>${escapeHtml(COPY.faultName)}</span>
              <input value="${escapeHtml(tag.name || COPY.fallbackFaultName)}" data-fault-tag-name>
            </label>
            <div class="fault-tag-param-actions">
              <span data-fault-tag-name-status>${escapeHtml(COPY.cleanNameStatus)}</span>
              <div>
                <button type="button" class="props-secondary fault-tag-name-reset" data-fault-tag-name-reset disabled>${escapeHtml(COPY.reset)}</button>
                <button type="button" class="props-save fault-tag-name-apply" data-fault-tag-name-apply disabled>${escapeHtml(COPY.applyName)}</button>
              </div>
            </div>
          </div>
          <div class="fault-tag-binding-card">
            <div><span>${escapeHtml(COPY.targetObject)}</span><strong>${escapeHtml(targetName)}</strong></div>
            <div><span>${escapeHtml(COPY.targetParameter)}</span><strong>${escapeHtml(targetParameter)}</strong></div>
            ${injectedChannels ? `<div><span>${escapeHtml(COPY.injectedChannels)}</span><strong>${escapeHtml(injectedChannels)}</strong></div>` : ''}
            <div><span>${escapeHtml(COPY.targetType)}</span><strong>${escapeHtml(targetKindLabel)}</strong></div>
            <div><span>${escapeHtml(COPY.runtimeBehavior)}</span><strong>${escapeHtml(runtimeLabel)}</strong></div>
          </div>
        </div>
      `;
}

/**
 * 渲染故障标签参数面板（renderFaultTagParameterPanel）。
 * @param options 选项；省略时使用 {}。
 * 返回路径：` <div class="pgroup fault-tag-param-panel" data-fault-tag-param-panel="${escapeHtml(tag.id)}"> <div class="pglbl">${esc。
 */
export function renderFaultTagParameterPanel(options = {}) {
  /**
   * Render fault tag parameter panel.
   * Return case: formatted text assembled from the current values.
   * Delegates to getEntries, escapeHtml, renderParameterEditorRows.
   */
  const tag = options.tag || {};
  const parameters = options.parameters || tag.parameters || {};
  const params = getEntries(parameters);
  const enabled = tag.runtimeEnabled ?? tag.injectedFault?.active ?? tag.injectedFault?.enabled ?? true;

  return `
        <div class="pgroup fault-tag-param-panel" data-fault-tag-param-panel="${escapeHtml(tag.id)}">
          <div class="pglbl">${escapeHtml(COPY.parametersTitle)}</div>
          <label class="fault-tag-param-row">
            <span>是否启用</span>
            <select data-fault-tag-enabled aria-label="是否启用">
              <option value="true"${enabled ? ' selected' : ''}>启用</option>
              <option value="false"${enabled ? '' : ' selected'}>禁用</option>
            </select>
          </label>
          ${renderParameterEditorRows(parameters)}
          ${params.length ? `
            <div class="fault-tag-param-actions">
              <span data-fault-tag-param-status>${escapeHtml(COPY.cleanStatus)}</span>
              <div>
                <button type="button" class="props-secondary fault-tag-param-reset" data-fault-tag-reset disabled>${escapeHtml(COPY.reset)}</button>
                <button type="button" class="props-save fault-tag-param-apply" data-fault-tag-apply disabled>${escapeHtml(COPY.apply)}</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
}

/**
 * 读取故障标签参数草稿从面板（readFaultTagParameterDraftFromPanel）。
 * @param host host。
 * 返回路径：draft。
 */
export function readFaultTagParameterDraftFromPanel(host) {
  /**
   * Read fault tag parameter draft from panel.
   * Return case: the draft value.
   * Delegates to host.querySelectorAll.
   */
  const draft = {};
  host?.querySelectorAll?.('[data-fault-tag-param]')?.forEach((input) => {
    /**
     * Callback within readFaultTagParameterDraftFromPanel for the enclosing operation.
     * @param input Input supplied by the caller.
     * Updates member state: draft[].
     * Delegates to input.getAttribute.
     */
    const key = input.getAttribute('data-fault-tag-param');
    if (key) {
      draft[key] = input.value;
    }
  });
  return draft;
}
