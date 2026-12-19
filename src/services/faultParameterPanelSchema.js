// 模块定位：src/services/faultParameterPanelSchema.js。
// 公开接口：getFaultParameterLabel、getFaultParameterChoices、getFaultParameterChoiceLabel、renderFaultParameterControl、renderFaultParameterRows、readFaultParameterValuesFromPanel。
/**
 * 故障参数标签集合（FAULT_PARAMETER_LABELS）。
 * 字段索引：value、bias、std、seed、start、duration、mode、rate、step、scale、attenuation_db、attenuationDb、delay_steps、delay_seconds、drop_rate、dropRate。
 */
const FAULT_PARAMETER_LABELS = {
  // 值（value）：映射值为 '注入值'。
  value: '注入值',
  // 偏置（bias）：映射值为 '偏置值'。
  bias: '偏置值',
  std: '噪声标准差',
  // 种子（seed）：映射值为 '随机种子'。
  seed: '随机种子',
  // 启动（start）：映射值为 '开始时间'。
  start: '开始时间',
  // 持续时间（duration）：映射值为 '持续时间'。
  duration: '持续时间',
  // 模式（mode）：映射值为 '写入方式'。
  mode: '写入方式',
  // 速率（rate）：映射值为 '漂移速率'。
  rate: '漂移速率',
  // 阶跃（step）：映射值为 '突变量'。
  step: '突变量',
  // 缩放（scale）：映射值为 '衰减系数'。
  scale: '衰减系数',
  // 衰减db（attenuation_db）：映射值为 '衰减量 (dB)'。
  attenuation_db: '衰减量 (dB)',
  // 衰减Db（attenuationDb）：映射值为 '衰减量 (dB)'。
  attenuationDb: '衰减量 (dB)',
  // 延迟步数（delay_steps）：映射值为 '延迟步数'。
  delay_steps: '延迟步数',
  // 延迟seconds（delay_seconds）：映射值为 '延迟时间'。
  delay_seconds: '延迟时间',
  // drop速率（drop_rate）：映射值为 '丢包率'。
  drop_rate: '丢包率',
  // drop速率（dropRate）：映射值为 '丢包率'。
  dropRate: '丢包率',
  // 丢失速率（loss_rate）：映射值为 '丢包率'。
  loss_rate: '丢包率',
  // 噪声类型（noise_type）：映射值为 '噪声类型'。
  noise_type: '噪声类型',
  probability: '发生概率',
  // 幅度（amplitude）：映射值为 '幅值'。
  amplitude: '幅值',
  // 频率（frequency）：映射值为 '频率'。
  frequency: '频率',
  // 阈值（threshold）：映射值为 '阈值'。
  threshold: '阈值',
  // hold值（hold_value）：映射值为 '保持值'。
  hold_value: '保持值',
  // 故障值（fault_value）：映射值为 '故障值'。
  fault_value: '故障值'
};

/**
 * 故障参数CHOICES（FAULT_PARAMETER_CHOICES）。
 * 字段索引：mode、noise_type。
 */
const FAULT_PARAMETER_CHOICES = {
  // 模式（mode）：以数组保存对应的 5 项配置。
  mode: [
    { value: 'overwrite', label: '覆盖写入' },
    { value: 'add', label: '叠加' },
    { value: 'multiply', label: '倍率调整' },
    { value: 'zero', label: '置零卡住' },
    { value: 'hold', label: '保持原值' }
  ],
  // 噪声类型（noise_type）：以数组保存对应的 3 项配置。
  noise_type: [
    { value: 'gaussian', label: '高斯噪声' },
    { value: 'uniform', label: '均匀噪声' },
    { value: 'impulse', label: '脉冲噪声' }
  ]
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
 * 获取故障参数标签（getFaultParameterLabel）。
 * @param key 键。
 * 返回路径：FAULT_PARAMETER_LABELS[key] || key。
 */
export function getFaultParameterLabel(key) {
  /**
   * Resolve fault parameter label.
   * Return case: FAULT_PARAMETER_LABELS[key] || key.
   */
  return FAULT_PARAMETER_LABELS[key] || key;
}

/**
 * 获取故障参数Choices（getFaultParameterChoices）。
 * @param key 键。
 * 返回路径：FAULT_PARAMETER_CHOICES[key] || []。
 */
export function getFaultParameterChoices(key) {
  /**
   * Resolve fault parameter choices.
   * Return case: FAULT_PARAMETER_CHOICES[key] || [].
   */
  return FAULT_PARAMETER_CHOICES[key] || [];
}

/**
 * 获取故障参数Choice标签（getFaultParameterChoiceLabel）。
 * @param key 键。
 * @param value 值。
 * 返回路径：match?.label || String(value ?? '')。
 */
export function getFaultParameterChoiceLabel(key, value) {
  /**
   * Resolve fault parameter choice label.
   * Return case: match?.label || String(value ?? '').
   * Delegates to getFaultParameterChoices.
   */
  const match = getFaultParameterChoices(key).find((option) => String(option.value) === String(value));
  return match?.label || String(value ?? '');
}

/**
 * 渲染故障参数控制（renderFaultParameterControl）。
 * @param key 键。
 * @param value 值。
 * @param dataAttributeName 数据属性名称；省略时使用 'data-fault-param'。
 * 返回路径：` <details class="fault-param-dropdown" data-fault-param-dropdown="${escapeHtml(key)}"> <summary> <span data-fault-param。
 * 返回路径：`<input ${attrName}="${attrValue}" value="${escapeHtml(value)}" aria-label="${escapeHtml(getFaultParameterLabel(key))}">。
 * 分支条件：choices.length；满足时进入对应处理路径。
 */
export function renderFaultParameterControl(key, value, dataAttributeName = 'data-fault-param') {
  /**
   * Render fault parameter control.
   * Return case: formatted text assembled from the current values.
   * Delegates to escapeHtml, getFaultParameterChoices, choices.some.
   * Delegates to getFaultParameterChoiceLabel, choices.map, getFaultParameterLabel.
   */
  const attrName = String(dataAttributeName || 'data-fault-param');
  const attrValue = escapeHtml(key);
  const choices = getFaultParameterChoices(key);

  if (choices.length) {
    const selected = choices.some((option) => String(option.value) === String(value))
      ? String(value)
      : String(choices[0].value);
    const label = getFaultParameterChoiceLabel(key, selected);

    return `
      <details class="fault-param-dropdown" data-fault-param-dropdown="${escapeHtml(key)}">
        <summary>
          <span data-fault-param-choice-label>${escapeHtml(label)}</span>
          <span class="fault-param-dropdown__caret">⌄</span>
        </summary>
        <div class="fault-param-dropdown__menu">
          ${choices.map((option) => `
            <button type="button" data-fault-param-choice data-fault-param-choice-value="${escapeHtml(option.value)}" aria-selected="${String(option.value) === selected ? 'true' : 'false'}">${escapeHtml(option.label)}</button>
          `).join('')}
        </div>
        <input type="hidden" ${attrName}="${attrValue}" value="${escapeHtml(selected)}">
      </details>
    `;
  }

  return `<input ${attrName}="${attrValue}" value="${escapeHtml(value)}" aria-label="${escapeHtml(getFaultParameterLabel(key))}">`;
}

/**
 * 渲染故障参数行集合（renderFaultParameterRows）。
 * @param parameters 参数；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回路径：emptyHtml。
 * 返回路径：entries.map(([key, value]) => ` <label class="${escapeHtml(rowClassName)}"> <span>${escapeHtml(getFaultParameterLabel(ke。
 * 分支条件：!entries.length；满足时进入对应处理路径。
 */
export function renderFaultParameterRows(parameters = {}, options = {}) {
  /**
   * Render fault parameter rows.
   * Return case: the empty html value.
   * Return case: entries.map(([key, value]) => ` <label class="${escapeHtml(rowClassName)}"> <span>${escapeHtml(getFa.
   * Early exit when !entries.length: the empty html value.
   * Delegates to entries.map.
   */
  const dataAttributeName = options.dataAttributeName || 'data-fault-param';
  const rowClassName = options.rowClassName || 'target-fault-param-row';
  const emptyHtml = options.emptyHtml || '<div class="target-fault-param-empty">No parameters</div>';
  const entries = Object.entries(parameters || {});

  if (!entries.length) {
    return emptyHtml;
  }

  return entries.map(([key, value]) => `
      <label class="${escapeHtml(rowClassName)}">
        <span>${escapeHtml(getFaultParameterLabel(key))}</span>
        ${renderFaultParameterControl(key, value, dataAttributeName)}
      </label>`).join('');
}

/**
 * 读取故障参数值集合从面板（readFaultParameterValuesFromPanel）。
 * @param host host。
 * @param dataAttributeName 数据属性名称；省略时使用 'data-fault-param'。
 * 返回路径：draft。
 */
export function readFaultParameterValuesFromPanel(host, dataAttributeName = 'data-fault-param') {
  /**
   * Read fault parameter values from panel.
   * Return case: the draft value.
   * Delegates to host.querySelectorAll.
   */
  const draft = {};
  host?.querySelectorAll?.(`[${dataAttributeName}]`)?.forEach((input) => {
    /**
     * Callback within readFaultParameterValuesFromPanel for the enclosing operation.
     * @param input Input supplied by the caller.
     * Updates member state: draft[].
     * Delegates to input.getAttribute.
     */
    const key = input.getAttribute(dataAttributeName);
    if (key) {
      draft[key] = input.value;
    }
  });
  return draft;
}
