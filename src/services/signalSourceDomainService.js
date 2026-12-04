// 模块定位：src/services/signalSourceDomainService.js。
// 公开接口：RF_VECTOR_LENGTH_LIMITS、normalizeRfModulation、normalizeRfVectorLength、getRfVectorValues、formatRfVectorValues、isRfVectorOutput、isRfComplexEnvelopeOutput、isRfComplexEnvelopeVectorOutput、SIGNAL_DOMAINS、SIGNAL_DOMAIN_VALUES、normalizeSignalDomain、createSignalSourceProps、normalizeSignalSourceProps、summarizeSignalSource、getSignalSourceScalarFallback。
/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value));
}

/**
 * 首个文本（firstText）。
 * @param ...values 按字段解构的输入。
 * 返回路径：values.find((value) => String(value ?? '').trim()) ?? ''。
 */
function firstText(...values) {
  /**
   * Coordinate first text.
   * Return case: values.find((value) => String(value ?? '').trim()) ?? ''.
   * Delegates to values.find.
   */
  return values.find((value) => String(value ?? '').trim()) ?? '';
}

/**
 * 数值或回退值（numberOrFallback）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：Number.isFinite(numeric) ? numeric : fallback。
 */
function numberOrFallback(value, fallback = 0) {
  /**
   * Coordinate number or fallback.
   * Return case: the numeric value or the fallback value.
   */
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/**
 * 射频向量长度限制集合（RF_VECTOR_LENGTH_LIMITS）。
 * 字段索引：min、max。
 */
export const RF_VECTOR_LENGTH_LIMITS = { min: 2, max: 64 };

/**
 * 射频MODULATION别名集合（RF_MODULATION_ALIASES）。
 * 字段索引：cw、连续波、连续波(cw)、连续波（cw）、am、幅度调制、幅度调制(am)、幅度调制（am）、fm、频率调制、频率调制(fm)、频率调制（fm）、pm、相位调制、相位调制(pm)、相位调制（pm）。
 */
const RF_MODULATION_ALIASES = {
  cw: 'cw',
  '连续波': 'cw',
  '连续波(cw)': 'cw',
  '连续波（cw）': 'cw',
  am: 'am',
  '幅度调制': 'am',
  '幅度调制(am)': 'am',
  '幅度调制（am）': 'am',
  fm: 'fm',
  '频率调制': 'fm',
  '频率调制(fm)': 'fm',
  '频率调制（fm）': 'fm',
  pm: 'pm',
  '相位调制': 'pm',
  '相位调制(pm)': 'pm',
  '相位调制（pm）': 'pm',
  // 脉冲（pulse）：映射值为 'pulse'。
  pulse: 'pulse',
  pulsed: 'pulse',
  '脉冲': 'pulse',
  '脉冲调制': 'pulse',
  '脉冲信号': 'pulse',
  digital: 'digital',
  '数字调制': 'digital',
  // 噪声（noise）：映射值为 'noise'。
  noise: 'noise',
  '噪声': 'noise',
  '干扰': 'noise',
  '噪声/干扰': 'noise'
};

// Older/imported models sometimes persist the display label rather than the
// select value.  Keep unknown values intact so that custom extensions are not
// discarded, while converting known labels to the runtime values.
/**
 * 规范化射频Modulation（normalizeRfModulation）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 'cw'。
 * 返回路径：fallback。
 * 返回路径：RF_MODULATION_ALIASES[key] || text。
 * 分支条件：!text；满足时进入对应处理路径。
 */
export function normalizeRfModulation(value, fallback = 'cw') {
  /**
   * Normalize rf modulation.
   * Return case: the fallback value.
   * Return case: RF_MODULATION_ALIASES[key] || text.
   * Early exit when !text: the fallback value.
   * Delegates to text.toLowerCase.
   */
  const text = String(value ?? '').trim();
  if (!text) return fallback;
  const key = text.toLowerCase().replace(/\s+/g, '');
  return RF_MODULATION_ALIASES[key] || text;
}

/**
 * 规范化射频向量长度（normalizeRfVectorLength）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 4。
 * 返回路径：Math.min(RF_VECTOR_LENGTH_LIMITS.max, Math.max(RF_VECTOR_LENGTH_LIMITS.min, base))。
 */
export function normalizeRfVectorLength(value, fallback = 4) {
  /**
   * Normalize rf vector length.
   * Return case: the result of Math.min.
   */
  const numeric = Math.trunc(Number(value));
  const base = Number.isFinite(numeric) ? numeric : fallback;
  return Math.min(RF_VECTOR_LENGTH_LIMITS.max, Math.max(RF_VECTOR_LENGTH_LIMITS.min, base));
}

/**
 * 获取射频向量值集合（getRfVectorValues）。
 * @param value 值。
 * @param length 长度；省略时使用 4。
 * 返回路径：Array.from({ length: expectedLength }, (_, index) => values[index] ?? 1)。
 */
export function getRfVectorValues(value, length = 4) {
  /**
   * Resolve rf vector values.
   * Return case: the result of Array.from.
   * Delegates to normalizeRfVectorLength, source.map.
   */
  const expectedLength = normalizeRfVectorLength(length);
  const source = Array.isArray(value)
    ? value
    : String(value ?? '').split(/[,，;；\s]+/);
  const values = source
    .map((item) => Number(String(item ?? '').trim()))
    .filter(Number.isFinite);
  return Array.from({ length: expectedLength }, (_, index) => values[index] ?? 1);
}

/**
 * 格式化射频向量值集合（formatRfVectorValues）。
 * @param value 值。
 * @param length 长度；省略时使用 4。
 * 返回路径：getRfVectorValues(value, length).join(', ')。
 */
export function formatRfVectorValues(value, length = 4) {
  /**
   * Format rf vector values.
   * Return case: getRfVectorValues(value, length).join(', ').
   * Delegates to getRfVectorValues.
   */
  return getRfVectorValues(value, length).join(', ');
}

/**
 * 判断射频向量输出（isRfVectorOutput）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：normalizeSignalDomain(props.signalDomain) === 'rf' && ['vector', '向量'].includes(String(props.outputFormat ?? '').trim().。
 */
export function isRfVectorOutput(props = {}) {
  /**
   * Determine rf vector output.
   * Return case: normalizeSignalDomain(props.signalDomain) === 'rf' && ['vector', '向量'].includes(String(props.outputF.
   * Delegates to normalizeSignalDomain.
   */
  return normalizeSignalDomain(props.signalDomain) === 'rf'
    && ['vector', '向量'].includes(String(props.outputFormat ?? '').trim().toLowerCase());
}

/**
 * 判断射频复数包络输出（isRfComplexEnvelopeOutput）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：normalizeSignalDomain(props.signalDomain) === 'rf' && ['rf_complex_envelope', 'rf-complex-envelope', '复数包络'].includes( S。
 */
export function isRfComplexEnvelopeOutput(props = {}) {
  /**
   * Determine rf complex envelope output.
   * Return case: normalizeSignalDomain(props.signalDomain) === 'rf' && ['rf_complex_envelope', 'rf-complex-envelope',.
   * Delegates to normalizeSignalDomain.
   */
  return normalizeSignalDomain(props.signalDomain) === 'rf'
    && ['rf_complex_envelope', 'rf-complex-envelope', '复数包络'].includes(
      String(props.outputFormat ?? '').trim().toLowerCase()
    );
}

/**
 * 判断射频复数包络向量输出（isRfComplexEnvelopeVectorOutput）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：isRfComplexEnvelopeOutput(props) && props.rfComplexEnvelopeMode === 'vector'。
 */
export function isRfComplexEnvelopeVectorOutput(props = {}) {
  /**
   * Determine rf complex envelope vector output.
   * Return case: isRfComplexEnvelopeOutput(props) && props.rfComplexEnvelopeMode === 'vector'.
   * Delegates to isRfComplexEnvelopeOutput.
   */
  return isRfComplexEnvelopeOutput(props) && props.rfComplexEnvelopeMode === 'vector';
}

/**
 * 信号DOMAINS（SIGNAL_DOMAINS）。
 * 按声明顺序保存 4 个初始条目；消费者可据此保持配置顺序。
 */
export const SIGNAL_DOMAINS = [
  { value: 'digital', label: '数字信号' },
  { value: 'command', label: '指令信号' },
  { value: 'analog', label: '模拟信号' },
  { value: 'rf', label: '射频信号' }
];

/**
 * 信号域值集合（SIGNAL_DOMAIN_VALUES）。
 * 初始化来源：SIGNAL_DOMAINS.map；调用结果作为该变量的初始值。
 */
export const SIGNAL_DOMAIN_VALUES = SIGNAL_DOMAINS.map((item) => item.value);

/**
 * COMMON默认值集合（COMMON_DEFAULTS）。
 * 字段索引：signalName、signalId、unit、description、outputPortName。
 */
const COMMON_DEFAULTS = {
  // 信号名称（signalName）：映射值为 ''。
  signalName: '',
  // 信号标识（signalId）：映射值为 ''。
  signalId: '',
  // 单位（unit）：映射值为 ''。
  unit: '',
  // 说明（description）：映射值为 ''。
  description: '',
  // 输出端口名称（outputPortName）：映射值为 '输出'。
  outputPortName: '输出'
};

/**
 * 域默认值集合（DOMAIN_DEFAULTS）。
 * 字段索引：digital、command、analog、rf。
 */
const DOMAIN_DEFAULTS = {
  digital: {
    name: '数字信号源',
    signalDomain: 'digital',
    digitalMode: 'boolean',
    initialState: '0',
    minValue: '0',
    maxValue: '100',
    highLevel: '1',
    lowLevel: '0',
    enumValues: '',
    outputFormat: '布尔'
  },
  // 命令（command）：使用嵌套对象保存该项配置。
  command: {
    name: '指令信号源',
    signalDomain: 'command',
    commandType: 'control',
    commandName: '',
    protocol: 'CAN',
    messageId: '',
    payloadKind: 'float32',
    payloadSchema: '',
    payloadValue: '',
    sendPeriod: '',
    triggerCondition: '',
    outputFormat: '事件'
  },
  analog: {
    name: '模拟信号源',
    signalDomain: 'analog',
    waveType: '正弦',
    amplitude: '1.0',
    frequency: '1.0',
    phase: '0',
    offset: '0',
    dutyCycle: '50',
    lowValue: '0',
    unit: '',
    outputFormat: '标量'
  },
  // 射频（rf）：使用嵌套对象保存该项配置。
  rf: {
    name: '射频信号源',
    signalDomain: 'rf',
    centerFrequency: '',
    bandwidth: '',
    // 0 dBm corresponds to a non-zero, 50-ohm RF carrier.  A source with an
    // unspecified level should not silently become a zero-amplitude source.
    power: '0',
    powerUnit: 'dBm',
    modulation: 'cw',
    modulationDepth: '',
    modulationRate: '',
    frequencyDeviation: '',
    phaseDeviation: '',
    symbolRate: '',
    phase: '',
    snr: '',
    noiseEnabled: 'off',
    noiseSnr: '20',
    noiseBandwidth: '1',
    noiseBandwidthUnit: 'MHz',
    sampleRate: '',
    pulseWidth: '',
    pulseWidthUnit: 'μs',
    pulsePeriod: '',
    pulsePeriodUnit: 'ms',
    riseTime: '',
    riseTimeUnit: 'ns',
    fallTime: '',
    fallTimeUnit: 'ns',
    channel: '',
    polarization: '',
    rfProfile: '',
    outputFormat: '标量',
    rfComplexEnvelopeMode: 'scalar',
    rfVectorLength: 4,
    rfVectorConfigMode: 'batch',
    rfVectorValues: '1, 1, 1, 1'
  }
};

/**
 * 规范化信号域（normalizeSignalDomain）。
 * @param value 值。
 * 返回路径：SIGNAL_DOMAIN_VALUES.includes(value) ? value : 'analog'。
 */
export function normalizeSignalDomain(value) {
  /**
   * Normalize signal domain.
   * Return case: the value value or "analog".
   * Delegates to SIGNAL_DOMAIN_VALUES.includes.
   */
  return SIGNAL_DOMAIN_VALUES.includes(value) ? value : 'analog';
}

/**
 * 创建信号源组件属性（createSignalSourceProps）。
 * @param domain 域；省略时使用 'analog'。
 * @param overrides overrides；省略时使用 {}。
 * 返回字段：signalDomain（信号Domain）。
 */
export function createSignalSourceProps(domain = 'analog', overrides = {}) {
  /**
   * Create signal source props.
   * Return case: an object with signalDomain; spread fields preserve the supplied base record.
   * Delegates to normalizeSignalDomain, clone.
   */
  const normalizedDomain = normalizeSignalDomain(domain);
  return {
    ...clone(COMMON_DEFAULTS),
    ...clone(DOMAIN_DEFAULTS[normalizedDomain]),
    ...clone(overrides),
    signalDomain: normalizedDomain
  };
}

/**
 * 规范化信号源组件属性（normalizeSignalSourceProps）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：normalized。
 * 分支条件：signalDomain === 'rf'；满足时进入对应处理路径。
 * 分支条件：!String(normalized.power ?? '').trim()；满足时进入对应处理路径。
 * 后续分支条件：isRfComplexEnvelopeOutput(normalized)；按函数中的先后顺序参与处理。
 * 后续分支条件：normalized.modulation === 'noise'；按函数中的先后顺序参与处理。
 * 后续分支条件：!String(original.noiseSnr ?? '').trim()；按函数中的先后顺序参与处理。
 * 成员写入：normalized.power、normalized.modulation、normalized.noiseEnabled、normalized.noiseSnr、normalized.noiseBandwidth、normalized.rfVectorLength、normalized.rfComplexEnvelopeMode、normalized.rfVectorConfigMode、normalized.rfVectorValues、normalized.pulsePeriod；调用时需考虑这些状态变更。
 */
export function normalizeSignalSourceProps(props = {}) {
  /**
   * Normalize signal source props.
   * Return case: the normalized value.
   * Updates member state: normalized.power, normalized.modulation, normalized.noiseEnabled.
   * Updates member state: normalized.noiseSnr, normalized.noiseBandwidth, normalized.rfVectorLength.
   * Updates member state: normalized.rfComplexEnvelopeMode, normalized.rfVectorConfigMode, normalized.rfVectorValues.
   * Delegates to clone, normalizeSignalDomain, createSignalSourceProps.
   * Delegates to normalizeRfModulation, isRfComplexEnvelopeOutput, normalizeRfVectorLength.
   * Delegates to formatRfVectorValues.
   */
  const original = clone(props ?? {});
  const signalDomain = normalizeSignalDomain(original.signalDomain);
  const normalized = {
    ...createSignalSourceProps(signalDomain),
    ...original,
    signalDomain
  };

  // 将旧模型中“250us”这类带单位的时长拆分成数值与单位，便于属性面板继续编辑。
  if (signalDomain === 'rf') {
    // Older canvases stored an empty string for an unedited RF power field.
    // Treat that as the source default so the backend does not export a zero
    // carrier solely because a legacy model lacks this optional UI value.
    if (!String(normalized.power ?? '').trim()) {
      normalized.power = '0';
    }
    normalized.modulation = normalizeRfModulation(normalized.modulation);
    if (isRfComplexEnvelopeOutput(normalized)) {
      // Complex-envelope output is intentionally the pulsed-RF model.  The
      // envelope itself supplies the only modulation needed at this stage.
      // Its pulse is ideal rectangular gating, so edge-time controls do not
      // belong to this source contract (including older saved models).
      normalized.modulation = 'pulse';
      delete normalized.riseTime;
      delete normalized.riseTimeUnit;
      delete normalized.fallTime;
      delete normalized.fallTimeUnit;
    }
    // “噪声”曾被当作一种调制方式。保留旧模型的效果，但将其迁移为
    // 连续波叠加噪声，使噪声配置与所有调制方式使用同一套参数。
    if (normalized.modulation === 'noise') {
      normalized.modulation = 'cw';
      normalized.noiseEnabled = 'on';
      if (!String(original.noiseSnr ?? '').trim()) normalized.noiseSnr = normalized.snr || '20';
      if (!String(original.noiseBandwidth ?? '').trim()) normalized.noiseBandwidth = normalized.bandwidth || '1';
    }
    normalized.rfVectorLength = normalizeRfVectorLength(normalized.rfVectorLength);
    normalized.rfComplexEnvelopeMode = normalized.rfComplexEnvelopeMode === 'vector' ? 'vector' : 'scalar';
    normalized.rfVectorConfigMode = normalized.rfVectorConfigMode === 'item' ? 'item' : 'batch';
    normalized.rfVectorValues = formatRfVectorValues(normalized.rfVectorValues, normalized.rfVectorLength);
    ['pulseWidth', 'pulsePeriod'].forEach((key) => {
      /**
       * Callback within normalizeSignalSourceProps for the enclosing operation.
       * @param key Lookup key within the relevant configuration or cache.
       * @returns undefined.
       * Early exit when Object.prototype.hasOwnProperty.call(original, unitKey): undefined.
       * Updates member state: normalized[].
       * Delegates to match[].toLowerCase.
       */
      const unitKey = `${key}Unit`;
      if (Object.prototype.hasOwnProperty.call(original, unitKey)) return;
      const match = String(original[key] ?? '').trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(ns|us|μs|µs|ms|s)\s*$/i);
      if (!match) return;
      normalized[key] = match[1];
      normalized[unitKey] = match[2].toLowerCase().replace(/^us$/, 'μs').replace('µ', 'μ');
    });
  }

  // Preserve pulse behavior for models saved before PRF was replaced by
  // the pulse repetition period (重周).
  if (signalDomain === 'rf' && !String(normalized.pulsePeriod ?? '').trim() && String(original.prf ?? '').trim()) {
    const text = String(original.prf).trim().toLowerCase();
    const value = Number.parseFloat(text);
    const multiplier = /ghz\s*$/.test(text) ? 1e9
      : /mhz\s*$/.test(text) ? 1e6
        : /khz\s*$/.test(text) ? 1e3
          : 1;
    if (Number.isFinite(value) && value > 0) {
      normalized.pulsePeriod = String(1000 / (value * multiplier));
      normalized.pulsePeriodUnit = 'ms';
    }
  }

  return normalized;
}

/**
 * summarize信号源（summarizeSignalSource）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：['数字', props.digitalMode, valueText !== '' ? `取值 ${valueText}` : ''].filter(Boolean).join(' · ')。
 * 返回路径：['指令', props.protocol || '协议', props.messageId || props.commandName || '未设置', props.payloadKind] .filter(Boolean) .join(。
 * 分支条件：props.signalDomain === 'digital'；满足时进入对应处理路径。
 * 分支条件：props.signalDomain === 'command'；满足时进入对应处理路径。
 * 后续分支条件：props.signalDomain === 'rf'；按函数中的先后顺序参与处理。
 */
export function summarizeSignalSource(node = {}) {
  /**
   * Coordinate summarize signal source.
   * Return case: ['数字', props.digitalMode, valueText !== '' ? `取值 ${valueText}` : ''].filter(Boolean).join(' · ').
   * Return case: ['指令', props.protocol || '协议', props.messageId || props.commandName || '未设置', props.payloadKind] .fi.
   * Return case: ['射频', props.centerFrequency || '未设置频点', props.bandwidth || '未设置带宽', fallbackSignal] .filter(Boolean.
   * Return case: ['模拟', props.waveType || '信号', amplitude, props.frequency].filter(Boolean).join(' · ').
   * Early exit when props.signalDomain === 'command': ['指令', props.protocol || '协议', props.messageId || props.commandName || '未设置', props.payloadKind] .fi.
   * Delegates to normalizeSignalSourceProps, firstText.
   */
  const props = normalizeSignalSourceProps(node.props ?? node);

  if (props.signalDomain === 'digital') {
    const valueText = firstText(props.initialState, props.value, props.lowLevel);
    return ['数字', props.digitalMode, valueText !== '' ? `取值 ${valueText}` : ''].filter(Boolean).join(' · ');
  }

  if (props.signalDomain === 'command') {
    return ['指令', props.protocol || '协议', props.messageId || props.commandName || '未设置', props.payloadKind]
      .filter(Boolean)
      .join(' · ');
  }

  if (props.signalDomain === 'rf') {
    const level = props.power === '' ? '' : `${props.power}${props.powerUnit || ''}`;
    const fallbackSignal = [props.modulation, level].filter(Boolean).join(' · ');
    return ['射频', props.centerFrequency || '未设置频点', props.bandwidth || '未设置带宽', fallbackSignal]
      .filter(Boolean)
      .join(' · ');
  }

  const amplitude = `${props.amplitude ?? '1.0'}${props.unit ?? ''}`;
  return ['模拟', props.waveType || '信号', amplitude, props.frequency].filter(Boolean).join(' · ');
}

/**
 * 获取信号源标量回退值（getSignalSourceScalarFallback）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：numberOrFallback(normalized.initialState, 0)。
 * 返回路径：numberOrFallback(firstText(normalized.commandValue, normalized.payloadValue), 0)。
 * 分支条件：normalized.signalDomain === 'digital'；满足时进入对应处理路径。
 * 分支条件：normalized.signalDomain === 'command'；满足时进入对应处理路径。
 * 后续分支条件：normalized.signalDomain === 'rf'；按函数中的先后顺序参与处理。
 */
export function getSignalSourceScalarFallback(props = {}) {
  /**
   * Resolve signal source scalar fallback.
   * Return case: the result of numberOrFallback.
   * Early exit when normalized.signalDomain === 'digital': the result of numberOrFallback.
   * Early exit when normalized.signalDomain === 'command': the result of numberOrFallback.
   * Early exit when normalized.signalDomain === 'rf': the result of numberOrFallback.
   * Delegates to normalizeSignalSourceProps, numberOrFallback, firstText.
   */
  const normalized = normalizeSignalSourceProps(props);

  if (normalized.signalDomain === 'digital') {
    return numberOrFallback(normalized.initialState, 0);
  }

  if (normalized.signalDomain === 'command') {
    return numberOrFallback(firstText(normalized.commandValue, normalized.payloadValue), 0);
  }

  if (normalized.signalDomain === 'rf') {
    return numberOrFallback(normalized.power, 0);
  }

  return numberOrFallback(firstText(normalized.value, normalized.amplitude), 0);
}
