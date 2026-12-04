// 模块定位：src/services/propertyPanelSchema.js。
// 公开接口：getComponentPropertySchema、renderPropertyFieldsFromSchema、renderPropertyOverviewFieldsFromSchema、readPropertyValuesFromSchema。
// 依赖入口：./signalSourceDomainService.js。
import {
  RF_VECTOR_LENGTH_LIMITS,
  formatRfVectorValues,
  getRfVectorValues,
  SIGNAL_DOMAINS,
  normalizeRfModulation,
  normalizeSignalSourceProps
} from './signalSourceDomainService.js';

/**
 * 端口FORMATS（PORT_FORMATS）。
 * 按声明顺序保存 5 个初始条目；消费者可据此保持配置顺序。
 */
const PORT_FORMATS = ['标量', '向量', '矩阵', '布尔', '事件'];

/**
 * WAVE类型选项（WAVE_TYPE_OPTIONS）。
 * 按声明顺序保存 6 个初始条目；消费者可据此保持配置顺序。
 */
const WAVE_TYPE_OPTIONS = [
  { value: 'sine', label: '正弦' },
  { value: 'step', label: '阶跃' },
  { value: 'constant', label: '常值' },
  { value: 'ramp', label: '斜坡' },
  { value: 'pulse', label: '脉冲' },
  { value: 'noise', label: '噪声' }
];

/**
 * WAVE类型别名集合（WAVE_TYPE_ALIASES）。
 * 字段索引：正弦、阶跃、常值、斜坡、脉冲、噪声。
 */
const WAVE_TYPE_ALIASES = {
  正弦: 'sine',
  阶跃: 'step',
  常值: 'constant',
  斜坡: 'ramp',
  脉冲: 'pulse',
  噪声: 'noise'
};

/**
 * DIGITAL模式选项（DIGITAL_MODE_OPTIONS）。
 * 按声明顺序保存 4 个初始条目；消费者可据此保持配置顺序。
 */
const DIGITAL_MODE_OPTIONS = [
  { value: 'boolean', label: '布尔取值' },
  { value: 'level', label: '双值电平' },
  { value: 'enum', label: '枚举取值' },
  { value: 'generic', label: '通用信号' }
];

/**
 * 命令类型选项（COMMAND_TYPE_OPTIONS）。
 * 按声明顺序保存 4 个初始条目；消费者可据此保持配置顺序。
 */
const COMMAND_TYPE_OPTIONS = [
  { value: 'control', label: '控制指令' },
  { value: 'bus-message', label: '总线报文' },
  { value: 'task', label: '任务指令' },
  { value: 'mode', label: '模式指令' }
];

/**
 * 射频MODULATION选项（RF_MODULATION_OPTIONS）。
 * 按声明顺序保存 6 个初始条目；消费者可据此保持配置顺序。
 */
const RF_MODULATION_OPTIONS = [
  { value: 'cw', label: '连续波（CW）' },
  { value: 'am', label: '幅度调制（AM）' },
  { value: 'fm', label: '频率调制（FM）' },
  { value: 'pm', label: '相位调制（PM）' },
  { value: 'pulse', label: '脉冲调制' },
  { value: 'digital', label: '数字调制' }
];

/**
 * 万用表模式选项（MULTIMETER_MODE_OPTIONS）。
 * 按声明顺序保存 6 个初始条目；消费者可据此保持配置顺序。
 */
const MULTIMETER_MODE_OPTIONS = [
  { value: '直流电压', label: '直流电压' },
  { value: '交流电压', label: '交流电压' },
  { value: '直流电流', label: '直流电流' },
  { value: '交流电流', label: '交流电流' },
  { value: '电阻', label: '电阻' },
  { value: '通断', label: '通断' }
];

/**
 * 选择选项OVERRIDES（SELECT_OPTION_OVERRIDES）。
 * 字段索引：waveType、digitalMode、commandType、measurementMode。
 */
const SELECT_OPTION_OVERRIDES = {
  // wave类型（waveType）：由 WAVE_TYPE_OPTIONS 提供。
  waveType: WAVE_TYPE_OPTIONS,
  // digital模式（digitalMode）：由 DIGITAL_MODE_OPTIONS 提供。
  digitalMode: DIGITAL_MODE_OPTIONS,
  // 命令类型（commandType）：由 COMMAND_TYPE_OPTIONS 提供。
  commandType: COMMAND_TYPE_OPTIONS,
  // 测量模式（measurementMode）：由 MULTIMETER_MODE_OPTIONS 提供。
  measurementMode: MULTIMETER_MODE_OPTIONS
};

/**
 * 属性SCHEMAS（PROPERTY_SCHEMAS）。
 * 字段索引：signal_source、flow_block、gain_block、sum_block、mux_block、instrument_scope、instrument_spectrum、instrument_logger、instrument_multimeter。
 */
const PROPERTY_SCHEMAS = {
  // 信号源（signal_source）：使用嵌套对象保存该项配置。
  signal_source: {
    type: 'signal_source',
    groups: [
      {
        label: '信号定义',
        placement: 'overview',
        help: '组件名称保存后会立即更新画布中的系统信号组件标题。',
        fields: [
          { key: 'name', label: '组件名称', type: 'text', fallback: '信号源' },
          { key: 'signalDomain', label: '信号域', type: 'select', options: SIGNAL_DOMAINS, fallback: 'analog', row: 'signal-domain' },
          { key: 'signalName', label: '信号名称', type: 'text', fallback: '', row: 'signal-id' },
          { key: 'signalId', label: '信号 ID', type: 'text', fallback: '', row: 'signal-id' },
          { key: 'unit', label: '单位', type: 'text', fallback: '', row: 'signal-meta' },
          { key: 'description', label: '说明', type: 'text', fallback: '', row: 'signal-meta' }
        ]
      },
      {
        label: '端口配置',
        fields: [
          { key: 'outputPortName', label: '输出端口名称', type: 'text', fallback: '输出' }
        ]
      },
      {
        label: '组件标识',
        placement: 'overview',
        domains: ['rf'],
        fields: [
          { key: 'componentId', label: '组件 ID', type: 'text' }
        ]
      },
      {
        label: '端口标识',
        domains: ['rf'],
        fields: [
          { key: 'outputPortId', label: '输出端口 ID', type: 'text', fallback: 'signal' }
        ]
      },
      {
        label: '数字信号配置',
        domains: ['digital'],
        fields: [
          { key: 'digitalMode', label: '取值类型', type: 'select', options: ['boolean', 'level', 'enum', 'generic'], fallback: 'boolean', row: 'digital-mode' },
          { key: 'digitalGearConfig', label: '挡位配置', type: 'digitalGearConfig' },
          { key: 'outputFormat', label: '输出格式', type: 'select', options: PORT_FORMATS, fallback: '布尔', row: 'digital-values' }
        ]
      },
      {
        label: '指令信号配置',
        domains: ['command'],
        fields: [
          { key: 'commandType', label: '指令类型', type: 'select', options: ['control', 'bus-message', 'task', 'mode'], fallback: 'control', row: 'command-type' },
          { key: 'commandName', label: '指令名称', type: 'text', fallback: '', row: 'command-type' },
          { key: 'protocol', label: '协议', type: 'select', options: ['CAN', 'CAN FD', 'UART', 'RS-485', 'Ethernet'], fallback: 'CAN', row: 'command-protocol' },
          { key: 'messageId', label: '报文 ID', type: 'text', fallback: '', row: 'command-protocol' },
          { key: 'payloadKind', label: '载荷类型', type: 'select', options: ['float32', 'float64', 'int8', 'int16', 'int32', 'uint8', 'uint16', 'uint32', 'boolean'], fallback: 'float32', row: 'command-payload' },
          { key: 'payloadValue', label: '载荷数值', type: 'text', fallback: '', row: 'command-payload' },
          { key: 'sendPeriod', label: '发送周期', type: 'text', fallback: '', row: 'command-timing' },
          { key: 'triggerCondition', label: '触发条件', type: 'text', fallback: '', row: 'command-timing' }
        ]
      },
      {
        label: '模拟信号配置',
        domains: ['analog'],
        fields: [
          { key: 'waveType', label: '波形', type: 'select', options: ['正弦', '阶跃', '常值', '脉冲', 'sine', 'step', 'constant', 'ramp', 'pulse', 'noise'], fallback: '正弦' },
          { key: 'amplitude', label: '幅值', type: 'text', fallback: '1.0', row: 'analog-basic', waveTypes: ['sine'] },
          { key: 'frequency', label: '频率 (Hz)', type: 'text', fallback: '1.0', row: 'analog-basic', waveTypes: ['sine'] },
          { key: 'phase', label: '相位 (°)', type: 'text', fallback: '0', row: 'analog-phase', waveTypes: ['sine'] },
          { key: 'offset', label: '偏置', type: 'text', fallback: '0', row: 'analog-phase', waveTypes: ['sine', 'noise'] },
          { key: 'initialValue', label: '初始值', type: 'text', fallback: '0', row: 'analog-step', waveTypes: ['step', 'ramp'] },
          { key: 'finalValue', label: '终值', type: 'text', fallback: '1.0', row: 'analog-step', waveTypes: ['step'] },
          { key: 'stepTime', label: '跃变时刻 (s)', type: 'text', fallback: '1.0', row: 'analog-step-time', waveTypes: ['step'] },
          { key: 'amplitude', label: '常值', type: 'text', fallback: '1.0', row: 'analog-constant', waveTypes: ['constant'] },
          { key: 'slope', label: '斜率 (单位/s)', type: 'text', fallback: '1.0', row: 'analog-ramp', waveTypes: ['ramp'] },
          { key: 'startTime', label: '开始时刻 (s)', type: 'text', fallback: '0', row: 'analog-ramp', waveTypes: ['ramp'] },
          { key: 'amplitude', label: '高电平', type: 'text', fallback: '1.0', row: 'analog-pulse', waveTypes: ['pulse'] },
          { key: 'lowValue', label: '低电平', type: 'text', fallback: '0', row: 'analog-pulse', waveTypes: ['pulse'] },
          { key: 'frequency', label: '频率 (Hz)', type: 'text', fallback: '1.0', row: 'analog-pulse', waveTypes: ['pulse'] },
          { key: 'dutyCycle', label: '占空比 (%)', type: 'text', fallback: '50', row: 'analog-pulse', waveTypes: ['pulse'] },
          { key: 'phase', label: '相位 (rad)', type: 'text', fallback: '0', row: 'analog-pulse', waveTypes: ['pulse'] },
          { key: 'amplitude', label: '噪声标准差', type: 'text', fallback: '1.0', row: 'analog-noise', waveTypes: ['noise'] }
        ]
      },
      {
        label: '射频信号配置',
        domains: ['rf'],
        fields: [
          { key: 'outputFormat', label: '输出格式', type: 'select', options: ['标量', '向量', '复数包络'], fallback: '标量', row: 'rf-output' },
          { key: 'rfComplexEnvelopeMode', label: '复数包络输出形态', type: 'select', options: [{ value: 'scalar', label: '单路' }, { value: 'vector', label: '向量' }], fallback: 'scalar', row: 'rf-complex-envelope-mode', rfOutputFormats: ['复数包络'] },
          { key: 'rfVectorLength', label: '向量长度', type: 'number', valueType: 'integer', min: RF_VECTOR_LENGTH_LIMITS.min, max: RF_VECTOR_LENGTH_LIMITS.max, fallback: 4, row: 'rf-vector-mode', rfOutputFormats: ['向量', '复数包络'], rfComplexVectorOnly: true },
          { key: 'rfVectorConfigMode', label: '配置方式', type: 'select', options: [{ value: 'batch', label: '集中配置' }, { value: 'item', label: '逐项配置' }], fallback: 'batch', row: 'rf-vector-mode', rfOutputFormats: ['向量'] },
          { key: 'rfVectorValues', label: '向量幅度系数', type: 'rfVectorValues', fallback: '1, 1, 1, 1', rfOutputFormats: ['向量'] },
          { key: 'centerFrequencyUnit', label: '\u9891\u7387\u5355\u4f4d', type: 'select', options: ['Hz', 'kHz', 'MHz', 'GHz'], fallback: 'GHz', row: 'rf-frequency', order: 2 },
          { key: 'centerFrequency', label: '中心频率', type: 'text', fallback: '', row: 'rf-frequency' },
          // dBm is logarithmic, so valid RF levels commonly fall below zero
          // (for example -30 dBm).  Keep the value unrestricted by a minimum.
          { key: 'power', label: '功率', type: 'number', step: 'any', fallback: '', row: 'rf-power' },
          { key: 'powerUnit', label: '功率单位', type: 'select', options: ['dBm', 'W', 'mW'], fallback: 'dBm', row: 'rf-power' },
          { key: 'modulation', label: '调制方式', type: 'select', options: RF_MODULATION_OPTIONS, fallback: 'cw', row: 'rf-modulation', excludeRfOutputFormats: ['复数包络'] },
          { key: 'noiseEnabled', label: '叠加噪声', type: 'select', options: [{ value: 'off', label: '关闭' }, { value: 'on', label: '开启' }], fallback: 'off', row: 'rf-noise-switch' },
          { key: 'noiseSnr', label: '噪声信噪比 (dB)', type: 'number', step: 'any', fallback: '20', row: 'rf-noise', order: 1, rfNoiseEnabled: ['on'] },
          { key: 'noiseBandwidth', label: '噪声带宽', type: 'text', fallback: '1', row: 'rf-noise', order: 2, rfNoiseEnabled: ['on'] },
          { key: 'noiseBandwidthUnit', label: '单位', type: 'select', options: ['Hz', 'kHz', 'MHz', 'GHz'], fallback: 'MHz', row: 'rf-noise', order: 3, rfNoiseEnabled: ['on'] },
          { key: 'modulationDepth', label: '调制度 (%)', type: 'text', fallback: '', row: 'rf-modulation-parameter', rfModulations: ['am'] },
          { key: 'frequencyDeviation', label: '频偏', type: 'text', fallback: '', row: 'rf-modulation-parameter', rfModulations: ['fm'] },
          { key: 'phaseDeviation', label: '相偏 (°)', type: 'text', fallback: '', row: 'rf-modulation-parameter', rfModulations: ['pm'] },
          { key: 'modulationRate', label: '调制频率', type: 'text', fallback: '', row: 'rf-modulation-rate', rfModulations: ['am', 'fm', 'pm'] },
          { key: 'pulseWidth', label: '脉宽', type: 'text', fallback: '', row: 'rf-pulse-width', order: 1, rfModulations: ['pulse'] },
          { key: 'pulseWidthUnit', label: '单位', type: 'select', options: ['ns', 'μs', 'ms', 's'], fallback: 'μs', row: 'rf-pulse-width', order: 2, rfModulations: ['pulse'] },
          { key: 'pulsePeriod', label: '重周', type: 'text', fallback: '', row: 'rf-pulse-period', order: 1, rfModulations: ['pulse'] },
          { key: 'pulsePeriodUnit', label: '单位', type: 'select', options: ['ns', 'μs', 'ms', 's'], fallback: 'ms', row: 'rf-pulse-period', order: 2, rfModulations: ['pulse'] },
          { key: 'bandwidth', label: '带宽', type: 'text', fallback: '', row: 'rf-digital', rfModulations: ['digital', 'noise'] },
          { key: 'symbolRate', label: '符号率', type: 'text', fallback: '', row: 'rf-digital', rfModulations: ['digital'] },
          { key: 'sampleRate', label: '基带采样率', type: 'text', fallback: '', row: 'rf-quality', rfModulations: ['digital'] },
          { key: 'snr', label: '信噪比', type: 'text', fallback: '', row: 'rf-quality', rfModulations: ['noise'] }
        ]
      }
    ]
  },
  // 流程块（flow_block）：使用嵌套对象保存该项配置。
  flow_block: {
    type: 'flow_block',
    groups: [
      {
        label: '信号适配配置',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '信号适配块' },
          { key: 'inputName', label: '输入名称', type: 'text', fallback: '输入信号', row: 'flow-input' },
          { key: 'inputFormat', label: '输入格式', type: 'select', options: PORT_FORMATS, fallback: '标量', row: 'flow-input' },
          { key: 'outputName', label: '输出名称', type: 'text', fallback: '输出信号', row: 'flow-output' },
          { key: 'outputFormat', label: '输出格式', type: 'select', options: PORT_FORMATS, fallback: '标量', row: 'flow-output' }
        ]
      }
    ]
  },
  // 增益块（gain_block）：使用嵌套对象保存该项配置。
  gain_block: {
    type: 'gain_block',
    groups: [
      {
        label: '增益配置',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '增益块' },
          { key: 'gain', label: '增益系数', type: 'text', fallback: '1.0' },
          { key: 'inputFormat', label: '输入类型', type: 'select', options: PORT_FORMATS, fallback: '标量', row: 'gain-formats' },
          { key: 'outputFormat', label: '输出类型', type: 'select', options: PORT_FORMATS, fallback: '标量', row: 'gain-formats' }
        ]
      }
    ]
  },
  sum_block: {
    type: 'sum_block',
    groups: [
      {
        label: '求和配置',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '求和块' },
          { key: 'inputCount', label: '输入数量', type: 'number', valueType: 'integer', min: 2, max: 6, fallback: 2, row: 'sum-inputs' },
          { key: 'signs', label: '符号序列', type: 'text', valueType: 'signs', fallback: ['+', '+'], inputCountKey: 'inputCount', row: 'sum-inputs' },
          { key: 'outputFormat', label: '输出类型', type: 'select', options: PORT_FORMATS, fallback: '标量' }
        ]
      }
    ]
  },
  mux_block: {
    type: 'mux_block',
    groups: [
      {
        label: 'Mux 配置',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '多路复用块' },
          { key: 'inputCount', label: '输入数量', type: 'number', valueType: 'integer', min: 2, max: 6, fallback: 2, row: 'mux-inputs' },
          { key: 'outputFormat', label: '输出类型', type: 'select', options: PORT_FORMATS, fallback: '向量', row: 'mux-inputs' }
        ]
      }
    ]
  },
  // instrument示波器（instrument_scope）：使用嵌套对象保存该项配置。
  instrument_scope: {
    type: 'instrument_scope',
    groups: [
      {
        label: '示波器配置',
        help: '也可以双击画布中的示波器打开波形窗口；右侧按钮提供同一入口，避免操作反馈不明显。',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '示波器' },
          { key: 'instrumentType', label: '仪器类型', type: 'readonly', fallback: '示波器', row: 'instrument-config' },
          { key: 'sampleRate', label: '采样率', type: 'text', fallback: '64kHz', row: 'instrument-config' },
          { key: 'signal', label: '通道说明', type: 'text', fallback: 'CH1 / CH2' },
          { key: 'inputPortNameCh1', label: 'CH1 输入端口名称', type: 'text', fallback: 'CH1', row: 'scope-port-names' },
          { key: 'inputPortNameCh2', label: 'CH2 输入端口名称', type: 'text', fallback: 'CH2', row: 'scope-port-names' }
        ]
      }
    ]
  },
  // instrument频谱（instrument_spectrum）：使用嵌套对象保存该项配置。
  instrument_spectrum: {
    type: 'instrument_spectrum',
    groups: [
      {
        label: '',
        fields: [
          { key: 'instrumentType', label: '仪器类型', type: 'readonly', fallback: '频谱分析' },
          { key: 'amplitudeUnit', label: '幅值单位', type: 'text', fallback: 'dB', row: 'spectrum-unit' },
          { key: 'signal', label: '观测信号', type: 'text', fallback: '输入信号', row: 'spectrum-unit' },
          { key: 'inputPortName', label: '输入端口名称', type: 'text', fallback: '观测输入' }
        ]
      }
    ]
  },
  instrument_logger: {
    type: 'instrument_logger',
    groups: [
      {
        label: '仪器配置',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '数据记录仪' },
          { key: 'instrumentType', label: '仪器类型', type: 'readonly', fallback: '数据记录' },
          { key: 'sampleRate', label: '采样率', type: 'text', fallback: '10Hz' },
          { key: 'signal', label: '观测信号', type: 'text', fallback: '输入信号' },
          { key: 'inputPortName', label: '输入端口名称', type: 'text', fallback: '观测输入' }
        ]
      }
    ]
  },
  instrument_multimeter: {
    type: 'instrument_multimeter',
    groups: [
      {
        label: '',
        fields: [
          { key: 'name', label: '模块名称', type: 'text', fallback: '数字万用表' },
          { key: 'instrumentType', label: '仪器类型', type: 'readonly', fallback: '数字万用表' }
        ]
      }
    ]
  }
};

/**
 * deep复制（deepClone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value))。
 */
function deepClone(value) {
  /**
   * Coordinate deep clone.
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value));
}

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
 * 规范化文本值（normalizeTextValue）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 ''。
 * 返回路径：text || fallback。
 */
function normalizeTextValue(value, fallback = '') {
  /**
   * Normalize text value.
   * Return case: text || fallback.
   */
  const text = String(value ?? '').trim();
  return text || fallback;
}

/**
 * 规范化Integer（normalizeInteger）。
 * @param value 值。
 * @param field 字段。
 * 返回路径：Number.isFinite(Number(field.max)) ? Math.min(Number(field.max), withMin) : withMin。
 */
function normalizeInteger(value, field) {
  /**
   * Normalize integer.
   * Return case: the result of Math.min or the with min value.
   */
  const fallback = Number.isFinite(Number(field.fallback)) ? Number(field.fallback) : 0;
  const parsed = Number.parseInt(value, 10);
  const initial = Number.isFinite(parsed) ? parsed : fallback;
  const withMin = Number.isFinite(Number(field.min)) ? Math.max(Number(field.min), initial) : initial;
  return Number.isFinite(Number(field.max)) ? Math.min(Number(field.max), withMin) : withMin;
}

/**
 * 规范化Signs（normalizeSigns）。
 * @param value 值。
 * @param inputCount 输入数量；省略时使用 2。
 * 返回路径：Array.from({ length: inputCount }, (_, index) => ( source[index] === '-' ? '-' : '+' ))。
 */
function normalizeSigns(value, inputCount = 2) {
  /**
   * Normalize signs.
   * Return case: the result of Array.from.
   */
  const source = Array.isArray(value)
    ? value
    : String(value ?? '').trim().includes(' ')
      ? String(value ?? '').trim().split(/\s+/)
      : String(value ?? '').match(/[+-]/g) || [];

  return Array.from({ length: inputCount }, (_, index) => (
    source[index] === '-' ? '-' : '+'
  ));
}

/**
 * 规范化万用表测量模式（normalizeMultimeterMeasurementMode）。
 * @param value 值。
 * 返回路径：aliases[raw] || raw || '直流电压'。
 */
function normalizeMultimeterMeasurementMode(value) {
  /**
   * Normalize multimeter measurement mode.
   * Return case: aliases[raw] || raw || '直流电压'.
   */
  const raw = String(value ?? '').trim();
  const aliases = {
    'DC Voltage': '直流电压',
    'AC Voltage': '交流电压',
    'DC Current': '直流电流',
    'AC Current': '交流电流',
    Resistance: '电阻',
    Continuity: '通断'
  };
  return aliases[raw] || raw || '直流电压';
}

/**
 * 获取字段值（getFieldValue）。
 * @param node 节点。
 * @param field 字段。
 * 返回路径：node?.id ?? ''。
 * 返回路径：normalizeSigns(raw ?? field.fallback, node?.props?.[field.inputCountKey] ?? 2).join(' ')。
 * 分支条件：field.key === 'componentId'；满足时进入对应处理路径。
 * 分支条件：field.valueType === 'signs'；满足时进入对应处理路径。
 * 后续分支条件：field.key === 'waveType'；按函数中的先后顺序参与处理。
 * 后续分支条件：field.key === 'measurementMode'；按函数中的先后顺序参与处理。
 * 后续分支条件：field.key === 'centerFrequency'；按函数中的先后顺序参与处理。
 */
function getFieldValue(node, field) {
  /**
   * Resolve field value.
   * Return case: node?.id ?? ''.
   * Return case: normalizeSigns(raw ?? field.fallback, node?.props?.[field.inputCountKey] ?? 2).join(' ').
   * Return case: WAVE_TYPE_ALIASES[value] || value.
   * Return case: the result of normalizeMultimeterMeasurementMode.
   * Early exit when field.key === 'componentId': node?.id ?? ''.
   * Early exit when field.valueType === 'signs': normalizeSigns(raw ?? field.fallback, node?.props?.[field.inputCountKey] ?? 2).join(' ').
   * Early exit when field.key === 'measurementMode': the result of normalizeMultimeterMeasurementMode.
   * Delegates to normalizeSigns, normalizeMultimeterMeasurementMode.
   */
  if (field.key === 'componentId') {
    return node?.id ?? '';
  }
  const raw = node?.props?.[field.key];
  if (field.valueType === 'signs') {
    return normalizeSigns(raw ?? field.fallback, node?.props?.[field.inputCountKey] ?? 2).join(' ');
  }
  if (field.key === 'waveType') {
    const value = raw ?? field.fallback ?? '';
    return WAVE_TYPE_ALIASES[value] || value;
  }
  if (field.key === 'measurementMode') {
    return normalizeMultimeterMeasurementMode(raw ?? field.fallback);
  }
  if (field.key === 'centerFrequency') {
    return String(raw ?? field.fallback ?? '').replace(/\s*(?:GHz|MHz|kHz|Hz)\s*$/i, '');
  }
  if (field.key === 'centerFrequencyUnit') {
    const legacyUnit = String(node?.props?.centerFrequency ?? '').match(/(?:GHz|MHz|kHz|Hz)\s*$/i)?.[0]?.trim();
    return legacyUnit ?? raw ?? field.fallback ?? '';
  }
  return raw ?? field.fallback ?? '';
}

/**
 * 构建选择选项（buildSelectOptions）。
 * @param options 选项。
 * @param selected 所选。
 * @param helper helper。
 * 返回路径：helper(options, selected)。
 * 返回路径：options.map((option) => { const optionValue = typeof option === 'object' ? String(option.value) : String(option); const 。
 * 分支条件：typeof helper === 'function'；满足时进入对应处理路径。
 */
function buildSelectOptions(options, selected, helper) {
  /**
   * Build select options.
   * Return case: the result of helper.
   * Return case: options.map((option) => { const optionValue = typeof option === 'object' ? String(option.value) : St.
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
    const optionValue = typeof option === 'object' ? String(option.value) : String(option);
    const optionLabel = typeof option === 'object' ? String(option.label) : optionValue;
    const isSelected = optionValue === String(selected);
    return `<option value="${escapeHtml(optionValue)}"${isSelected ? ' selected' : ''}>${escapeHtml(optionLabel)}</option>`;
  }).join('');
}

/**
 * splitDigitalGear值集合（splitDigitalGearValues）。
 * @param value 值。
 * 返回路径：String(value ?? '') .split(/[,，;；|]/) .map((item) => item.trim()) .filter(Boolean)。
 */
function splitDigitalGearValues(value) {
  /**
   * Split digital gear values.
   * Return case: String(value ?? '') .split(/[,，;；|]/) .map((item) => item.trim()) .filter(Boolean).
   */
  return String(value ?? '')
    .split(/[,，;；|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * 获取DigitalGear值集合（getDigitalGearValues）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：values.length ? values : ['0', '1']。
 * 返回路径：[ String(props.lowLevel ?? '0'), String(props.highLevel ?? '1') ]。
 * 分支条件：props.digitalMode === 'enum'；满足时进入对应处理路径。
 */
function getDigitalGearValues(props = {}) {
  /**
   * Resolve digital gear values.
   * Return case: the values value or an array of 2 entries.
   * Return case: an array of 2 entries.
   * Delegates to splitDigitalGearValues.
   */
  if (props.digitalMode === 'enum') {
    const values = splitDigitalGearValues(props.enumValues);
    return values.length ? values : ['0', '1'];
  }
  return [
    String(props.lowLevel ?? '0'),
    String(props.highLevel ?? '1')
  ];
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
 * 获取DigitalGenericBounds（getDigitalGenericBounds）。
 * @param props 组件属性；省略时使用 {}。
 * 返回字段：min（最小值）、max（最大值）。
 */
function getDigitalGenericBounds(props = {}) {
  /**
   * Resolve digital generic bounds.
   * Return case: an object with min, max.
   * Delegates to numberOrFallback.
   */
  const rawMin = numberOrFallback(props.minValue, 0);
  const rawMax = numberOrFallback(props.maxValue, 100);
  return {
    min: Math.min(rawMin, rawMax),
    max: Math.max(rawMin, rawMax)
  };
}

/**
 * 限制数值（clampNumber）。
 * @param value 值。
 * @param min 最小值。
 * @param max 最大值。
 * 返回路径：Math.min(max, Math.max(min, numeric))。
 */
function clampNumber(value, min, max) {
  /**
   * Coordinate clamp number.
   * Return case: the result of Math.min.
   * Delegates to numberOrFallback.
   */
  const numeric = numberOrFallback(value, min);
  return Math.min(max, Math.max(min, numeric));
}

/**
 * 获取DigitalGear索引（getDigitalGearIndex）。
 * @param value 值。
 * @param gears gears。
 * 返回路径：index >= 0 ? index : 0。
 */
function getDigitalGearIndex(value, gears) {
  /**
   * Resolve digital gear index.
   * Return case: the index value or 0.
   * Delegates to gears.findIndex.
   */
  const index = gears.findIndex((gear) => String(gear) === String(value));
  return index >= 0 ? index : 0;
}

/**
 * 渲染Digital当前值字段（renderDigitalCurrentValueField）。
 * @param node 节点。
 * @param field 字段。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="digital-current-control" data-digital-current-control> <div class="digital-current-control__row"> <input i。
 * 分支条件：props.digitalMode === 'generic'；满足时进入对应处理路径。
 */
function renderDigitalCurrentValueField(node, field, helpers = {}) {
  /**
   * Render digital current value field.
   * Return case: formatted text assembled from the current values.
   * Delegates to getDigitalGenericBounds, clampNumber, getFieldValue.
   * Delegates to escape, getDigitalGearValues, getDigitalGearIndex.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const props = node?.props ?? {};
  if (props.digitalMode === 'generic') {
    const { min, max } = getDigitalGenericBounds(props);
    const currentValue = String(clampNumber(getFieldValue(node, field), min, max));
    return `
    <div class="digital-current-control" data-digital-current-control>
      <div class="digital-current-control__row">
        <input id="prop-initialState-slider" class="digital-current-control__slider" data-digital-current-slider type="range" min="${escape(min)}" max="${escape(max)}" step="1" value="${escape(currentValue)}">
        <input id="prop-initialState" class="digital-current-control__value" data-digital-current-value value="${escape(currentValue)}">
      </div>
    </div>`;
  }

  const gears = getDigitalGearValues(props);
  const currentValue = String(getFieldValue(node, field) || gears[0] || '0');
  const selectedIndex = getDigitalGearIndex(currentValue, gears);
  const max = Math.max(gears.length - 1, 0);

  return `
    <div class="digital-current-control" data-digital-current-control>
      <div class="digital-current-control__row">
        <input id="prop-initialState-slider" class="digital-current-control__slider" data-digital-current-slider type="range" min="0" max="${escape(max)}" step="1" value="${escape(selectedIndex)}">
        <input id="prop-initialState" class="digital-current-control__value" data-digital-current-value value="${escape(currentValue)}">
      </div>
    </div>`;
}

/**
 * 渲染DigitalGear配置字段（renderDigitalGearConfigField）。
 * @param node 节点。
 * @param field 字段。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="digital-gear-config digital-gear-config--generic" data-digital-gear-config> <input id="prop-enumValues" ty。
 * 返回路径：` <div class="digital-gear-config" data-digital-gear-config> <input id="prop-enumValues" type="hidden" value="${escape(g。
 * 分支条件：props.digitalMode === 'generic'；满足时进入对应处理路径。
 * 分支条件：props.digitalMode === 'enum'；满足时进入对应处理路径。
 */
function renderDigitalGearConfigField(node, field, helpers = {}) {
  /**
   * Render digital gear config field.
   * Return case: formatted text assembled from the current values.
   * Early exit when props.digitalMode === 'generic': formatted text assembled from the current values.
   * Delegates to escape, getDigitalGearValues, gears.map.
   * Delegates to gears.join.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const props = node?.props ?? {};

  if (props.digitalMode === 'generic') {
    return `
    <div class="digital-gear-config digital-gear-config--generic" data-digital-gear-config>
      <input id="prop-enumValues" type="hidden" value="${escape(props.enumValues ?? '')}">
      <input id="prop-lowLevel" type="hidden" value="${escape(props.lowLevel ?? '0')}">
      <input id="prop-highLevel" type="hidden" value="${escape(props.highLevel ?? '1')}">
      <div class="digital-gear-row" data-digital-generic-bound-row>
        <span class="digital-gear-row__index">最低</span>
        <input id="prop-minValue" data-digital-generic-bound="min" value="${escape(props.minValue ?? '0')}" aria-label="最低值">
      </div>
      <div class="digital-gear-row" data-digital-generic-bound-row>
        <span class="digital-gear-row__index">最高</span>
        <input id="prop-maxValue" data-digital-generic-bound="max" value="${escape(props.maxValue ?? '100')}" aria-label="最高值">
      </div>
    </div>`;
  }

  if (props.digitalMode === 'enum') {
    const gears = getDigitalGearValues(props);
    const rows = gears.map((gear, index) => `
      <div class="digital-gear-row" data-digital-gear-row>
        <span class="digital-gear-row__index">${index + 1}</span>
        <input data-digital-gear-value value="${escape(gear)}" aria-label="枚举挡位 ${index + 1}">
        <button type="button" class="digital-gear-row__delete" data-digital-gear-delete aria-label="删除挡位">删除</button>
      </div>
    `).join('');
    return `
      <div class="digital-gear-config" data-digital-gear-config>
        <input id="prop-enumValues" type="hidden" value="${escape(gears.join(','))}">
        <input id="prop-lowLevel" type="hidden" value="${escape(props.lowLevel ?? '0')}">
        <input id="prop-highLevel" type="hidden" value="${escape(props.highLevel ?? '1')}">
        <div class="digital-gear-list" data-digital-gear-list>${rows}</div>
        <button type="button" class="props-secondary digital-gear-add" data-digital-gear-add>添加挡位</button>
      </div>`;
  }

  return `
    <div class="digital-gear-config" data-digital-gear-config>
      <input id="prop-enumValues" type="hidden" value="${escape(props.enumValues ?? '')}">
      <div class="digital-gear-row" data-digital-gear-row>
        <span class="digital-gear-row__index">低</span>
        <input id="prop-lowLevel" data-digital-fixed-gear="low" value="${escape(props.lowLevel ?? '0')}" aria-label="低挡位">
      </div>
      <div class="digital-gear-row" data-digital-gear-row>
        <span class="digital-gear-row__index">高</span>
        <input id="prop-highLevel" data-digital-fixed-gear="high" value="${escape(props.highLevel ?? '1')}" aria-label="高挡位">
      </div>
    </div>`;
}

/**
 * 渲染射频向量值集合字段（renderRfVectorValuesField）。
 * @param node 节点。
 * @param field 字段。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：` <div class="rf-vector-config" data-rf-vector-config="item"> <div class="props-help">每项为相对射频波形的幅度系数。</div> <div class="。
 * 返回路径：` <div class="rf-vector-config" data-rf-vector-config="batch"> <div class="props-help">按顺序输入 ${length} 项幅度系数，使用逗号分隔。</di。
 * 分支条件：props.rfVectorConfigMode === 'item'；满足时进入对应处理路径。
 */
function renderRfVectorValuesField(node, field, helpers = {}) {
  /**
   * Render rf vector values field.
   * Return case: formatted text assembled from the current values.
   * Early exit when props.rfVectorConfigMode === 'item': formatted text assembled from the current values.
   * Delegates to normalizeSignalSourceProps, getRfVectorValues, values.map.
   * Delegates to escape, formatRfVectorValues.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const props = normalizeSignalSourceProps(node?.props ?? {});
  const length = Math.min(
    RF_VECTOR_LENGTH_LIMITS.max,
    Math.max(RF_VECTOR_LENGTH_LIMITS.min, Number(props.rfVectorLength) || 4)
  );
  const values = getRfVectorValues(props.rfVectorValues, length);

  if (props.rfVectorConfigMode === 'item') {
    return `
      <div class="rf-vector-config" data-rf-vector-config="item">
        <div class="props-help">每项为相对射频波形的幅度系数。</div>
        <div class="rf-vector-items">${values.map((value, index) => `
          <div class="rf-vector-item">
            <label>第 ${index + 1} 项</label>
            <input type="number" step="any" data-rf-vector-value value="${escape(value)}" aria-label="向量第 ${index + 1} 项幅度系数">
          </div>`).join('')}</div>
      </div>`;
  }

  return `
    <div class="rf-vector-config" data-rf-vector-config="batch">
      <div class="props-help">按顺序输入 ${length} 项幅度系数，使用逗号分隔。</div>
      <input id="prop-${field.key}" value="${escape(formatRfVectorValues(values, length))}" aria-label="向量幅度系数">
    </div>`;
}

/**
 * 渲染字段（renderField）。
 * @param node 节点。
 * @param field 字段。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：renderDigitalCurrentValueField(node, field, helpers)。
 * 返回路径：renderDigitalGearConfigField(node, field, helpers)。
 * 分支条件：field.type === 'digitalCurrentValue'；满足时进入对应处理路径。
 * 分支条件：field.type === 'digitalGearConfig'；满足时进入对应处理路径。
 * 后续分支条件：field.type === 'rfVectorValues'；按函数中的先后顺序参与处理。
 * 后续分支条件：field.type === 'select'；按函数中的先后顺序参与处理。
 * 后续分支条件：field.type === 'number'；按函数中的先后顺序参与处理。
 */
function renderField(node, field, helpers = {}) {
  /**
   * Render field.
   * Return case: the result of renderDigitalCurrentValueField.
   * Return case: the result of renderDigitalGearConfigField.
   * Return case: the result of renderRfVectorValuesField.
   * Return case: formatted text assembled from the current values.
   * Early exit when field.type === 'digitalCurrentValue': the result of renderDigitalCurrentValueField.
   * Early exit when field.type === 'digitalGearConfig': the result of renderDigitalGearConfigField.
   * Early exit when field.type === 'rfVectorValues': the result of renderRfVectorValuesField.
   * Delegates to getFieldValue, renderDigitalCurrentValueField, renderDigitalGearConfigField.
   * Delegates to renderRfVectorValuesField, buildSelectOptions, escape.
   */
  const escape = helpers.escapeHtml || escapeHtml;
  const id = `prop-${field.key}`;
  const value = getFieldValue(node, field);
  const label = field.key === 'phase'
    ? '\u76f8\u4f4d (rad)'
    : field.key === 'phaseDeviation'
      ? '\u76f8\u504f (rad)'
      : field.label;

  if (field.type === 'digitalCurrentValue') {
    return renderDigitalCurrentValueField(node, field, helpers);
  }

  if (field.type === 'digitalGearConfig') {
    return renderDigitalGearConfigField(node, field, helpers);
  }

  if (field.type === 'rfVectorValues') {
    return renderRfVectorValuesField(node, field, helpers);
  }

  if (field.type === 'select') {
    const fieldOptions = SELECT_OPTION_OVERRIDES[field.key] || field.options || [];
    const options = buildSelectOptions(fieldOptions, value, helpers.buildSelectOptions);
    return `<div class="props-field"><label>${escape(label)}</label><select id="${id}">${options}</select></div>`;
  }

  if (field.type === 'number') {
    const min = field.min == null ? '' : ` min="${escape(field.min)}"`;
    const max = field.max == null ? '' : ` max="${escape(field.max)}"`;
    const step = field.step == null ? '' : ` step="${escape(field.step)}"`;
    return `<div class="props-field"><label>${escape(label)}</label><input id="${id}" type="number"${min}${max}${step} value="${escape(value)}"></div>`;
  }

  if (field.type === 'readonly') {
    return `<div class="props-field"><label>${escape(label)}</label><input value="${escape(value)}" disabled></div>`;
  }

  return `<div class="props-field"><label>${escape(label)}</label><input id="${id}" value="${escape(value)}"></div>`;
}

/**
 * 渲染字段集合In行集合（renderFieldsInRows）。
 * @param node 节点。
 * @param fields 字段集合。
 * @param helpers 辅助函数集合。
 * 返回路径：rows.join('')。
 */
function renderFieldsInRows(node, fields, helpers) {
  /**
   * Render fields in rows.
   * Return case: the result of rows.join.
   * Delegates to normalizeRfModulation, fields.filter, visibleFields.forEach.
   * Delegates to rows.join.
   */
  const waveType = WAVE_TYPE_ALIASES[node?.props?.waveType] || node?.props?.waveType || 'sine';
  const rfModulation = normalizeRfModulation(node?.props?.modulation);
  const rfNoiseEnabled = String(node?.props?.noiseEnabled || 'off').trim().toLowerCase();
  const visibleFields = fields.filter((field) => (
    (!field.waveTypes || field.waveTypes.includes(waveType))
    && (!field.rfModulations || field.rfModulations.includes(rfModulation))
    && (!field.rfNoiseEnabled || field.rfNoiseEnabled.includes(rfNoiseEnabled))
    && (!field.rfOutputFormats || field.rfOutputFormats.includes(node?.props?.outputFormat || '标量'))
    && (!field.rfComplexVectorOnly || node?.props?.outputFormat !== '复数包络' || node?.props?.rfComplexEnvelopeMode === 'vector')
    && (!field.excludeRfOutputFormats || !field.excludeRfOutputFormats.includes(node?.props?.outputFormat || '标量'))
  ));
  const rows = [];
  const consumed = new Set();

  visibleFields.forEach((field, index) => {
    /**
     * Callback for visibleFields.forEach within renderFieldsInRows.
     * @param field Field supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns undefined.
     * Early exit when !field.row || consumed.has(index): undefined.
     * Updates member state: rows.
     * Delegates to consumed.has, visibleFields.map, rowFields.forEach.
     */
    if (!field.row || consumed.has(index)) {
      return;
    }

    const rowFields = visibleFields
      .map((candidate, candidateIndex) => ({ candidate, candidateIndex }))
      .filter(({ candidate }) => candidate.row === field.row)
      .sort(({ candidate: left }, { candidate: right }) => (left.order ?? 0) - (right.order ?? 0));

    rowFields.forEach(({ candidateIndex }) => consumed.add(candidateIndex));
    rows.push(`<div class="props-row">${rowFields.map(({ candidate }) => renderField(node, candidate, helpers)).join('')}</div>`);
  });

  visibleFields.forEach((field, index) => {
    /**
     * Callback for visibleFields.forEach within renderFieldsInRows.
     * @param field Field supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * Updates member state: rows.
     * Delegates to consumed.has, rows.push, renderField.
     */
    if (!consumed.has(index)) {
      rows.push(renderField(node, field, helpers));
    }
  });

  return rows.join('');
}

/**
 * 获取可编辑字段集合面向结构定义（getEditableFieldsForSchema）。
 * @param schema 结构定义。
 * @param group 分组。
 * 返回路径：fields。
 * 返回路径：fields.filter((field) => field.key !== 'signalDomain')。
 * 分支条件：schema?.type !== 'signal_source'；满足时进入对应处理路径。
 */
function getEditableFieldsForSchema(schema, group) {
  /**
   * Resolve editable fields for schema.
   * Return case: the fields value.
   * Return case: the entries that satisfy the filter.
   * Early exit when schema?.type !== 'signal_source': the fields value.
   * Delegates to fields.filter.
   */
  const fields = group.fields || [];
  if (schema?.type !== 'signal_source') {
    return fields;
  }
  return fields.filter((field) => field.key !== 'signalDomain');
}

/**
 * 判断结构定义分组InPlacement（isSchemaGroupInPlacement）。
 * @param group 分组。
 * @param placement placement。
 * 返回路径：(group.placement || 'parameters') === placement。
 */
function isSchemaGroupInPlacement(group, placement) {
  /**
   * Determine schema group in placement.
   * Return case: the comparison result.
   */
  return (group.placement || 'parameters') === placement;
}

/**
 * 获取组件属性结构定义（getComponentPropertySchema）。
 * @param type 类型。
 * @param templateId 模板标识；省略时使用 ''。
 * 返回路径：null。
 * 返回路径：result。
 * 分支条件：!schema；满足时进入对应处理路径。
 * 分支条件：type === 'signal_source' && templateId === 'XHFSQ'；满足时进入对应处理路径。
 */
export function getComponentPropertySchema(type, templateId = '') {
  /**
   * Resolve component property schema.
   * Return case: null.
   * Return case: the result value.
   * Early exit when !schema: null.
   * Delegates to deepClone, result.groups.forEach.
   */
  const schema = PROPERTY_SCHEMAS[type];
  if (!schema) return null;
  const result = deepClone(schema);
  if (type === 'signal_source' && templateId === 'XHFSQ') {
    const hiddenFields = new Set([
      'signalName', 'signalId', 'unit', 'description',
      'rfComplexEnvelopeMode', 'rfVectorLength'
    ]);
    result.groups.forEach((group) => {
      /**
       * Callback for result.groups.forEach within getComponentPropertySchema.
       * @param group Group supplied by the caller.
       * Updates member state: group.fields.
       * Delegates to group.fields.filter.
       */
      group.fields = group.fields.filter((field) => !hiddenFields.has(field.key)).map((field) => {
        /**
         * Callback within getComponentPropertySchema for the enclosing operation.
         * @param field Field supplied by the caller.
         * @returns an object with key, label, type, fallback.
         * @returns an object with type; spread fields preserve the supplied base record.
         * Early exit when field.key === 'componentId': an object with key, label, type, fallback.
         */
        if (field.key === 'componentId') {
          return { key: 'generatorComponentId', label: '组件 ID', type: 'readonly', fallback: 'XHFSQ' };
        }
        if (field.key === 'outputPortId' || field.key === 'outputFormat') {
          return { ...field, type: 'readonly' };
        }
        return field;
      });
    });
  }
  return result;
}

/**
 * 属性节点面向渲染（propertyNodeForRender）。
 * @param node 节点。
 * @param schema 结构定义。
 * 返回字段：props（props）。
 * 返回路径：node。
 * 分支条件：schema.type !== 'signal_source'；满足时进入对应处理路径。
 * 分支条件：node?.templateId === 'XHFSQ'；满足时进入对应处理路径。
 */
function propertyNodeForRender(node, schema) {
  /**
   * Coordinate property node for render.
   * Return case: the node value.
   * Return case: an object with props; spread fields preserve the supplied base record.
   * Early exit when schema.type !== 'signal_source': the node value.
   * Delegates to normalizeSignalSourceProps.
   */
  if (schema.type !== 'signal_source') return node;
  const props = normalizeSignalSourceProps(node?.props ?? {});
  if (node?.templateId === 'XHFSQ') {
    Object.assign(props, { signalDomain: 'rf', outputFormat: '复数包络', outputPortId: 'XHFSQ_X1' });
  }
  return { ...node, props };
}

/**
 * 渲染属性字段集合从结构定义（renderPropertyFieldsFromSchema）。
 * @param node 节点。
 * @param schema 结构定义。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：''。
 * 返回路径：schema.groups .filter((group) => isSchemaGroupInPlacement(group, 'parameters')) .filter((group) => !group.domains || gro。
 * 分支条件：!schema?.groups?.length；满足时进入对应处理路径。
 */
export function renderPropertyFieldsFromSchema(node, schema, helpers = {}) {
  /**
   * Render property fields from schema.
   * Return case: "".
   * Return case: schema.groups .filter((group) => isSchemaGroupInPlacement(group, 'parameters')) .filter((group) => !.
   * Early exit when !schema?.groups?.length: "".
   * Delegates to propertyNodeForRender, schema.groups.filter.
   */
  if (!schema?.groups?.length) {
    return '';
  }

  const escape = helpers.escapeHtml || escapeHtml;
  const nodeForRender = propertyNodeForRender(node, schema);
  const domain = nodeForRender?.props?.signalDomain;

  return schema.groups
    .filter((group) => isSchemaGroupInPlacement(group, 'parameters'))
    .filter((group) => !group.domains || group.domains.includes(domain)).map((group) => `
      <div class="pgroup">
        ${group.label ? `<div class="pglbl">${escape(group.label)}</div>` : ''}
        ${renderFieldsInRows(nodeForRender, getEditableFieldsForSchema(schema, group), helpers)}
        ${group.help ? `<div class="props-help">${escape(group.help)}</div>` : ''}
      </div>`).join('');
}

/**
 * 渲染属性Overview字段集合从结构定义（renderPropertyOverviewFieldsFromSchema）。
 * @param node 节点。
 * @param schema 结构定义。
 * @param helpers 辅助函数集合；省略时使用 {}。
 * 返回路径：''。
 * 返回路径：schema.groups .filter((group) => isSchemaGroupInPlacement(group, 'overview')) .filter((group) => !group.domains || group。
 * 分支条件：!schema?.groups?.length；满足时进入对应处理路径。
 */
export function renderPropertyOverviewFieldsFromSchema(node, schema, helpers = {}) {
  /**
   * Render property overview fields from schema.
   * Return case: "".
   * Return case: schema.groups .filter((group) => isSchemaGroupInPlacement(group, 'overview')) .filter((group) => !gr.
   * Early exit when !schema?.groups?.length: "".
   * Delegates to propertyNodeForRender, schema.groups.filter.
   */
  if (!schema?.groups?.length) {
    return '';
  }

  const escape = helpers.escapeHtml || escapeHtml;
  const nodeForRender = propertyNodeForRender(node, schema);
  const domain = nodeForRender?.props?.signalDomain;

  return schema.groups
    .filter((group) => isSchemaGroupInPlacement(group, 'overview'))
    .filter((group) => !group.domains || group.domains.includes(domain)).map((group) => `
      <div class="pgroup">
        ${group.label ? `<div class="pglbl">${escape(group.label)}</div>` : ''}
        ${renderFieldsInRows(nodeForRender, getEditableFieldsForSchema(schema, group), helpers)}
        ${group.help ? `<div class="props-help">${escape(group.help)}</div>` : ''}
      </div>`).join('');
}

/**
 * 读取属性值集合从结构定义（readPropertyValuesFromSchema）。
 * @param schema 结构定义。
 * @param documentLike 文档同形。
 * 返回路径：null。
 * 返回路径：values。
 * 分支条件：!schema?.groups?.length || !documentLike；满足时进入对应处理路径。
 */
export function readPropertyValuesFromSchema(schema, documentLike) {
  /**
   * Read property values from schema.
   * Return case: null.
   * Return case: the values value.
   * Early exit when !schema?.groups?.length || !documentLike: null.
   * Delegates to schema.groups.flatMap, fields.forEach.
   */
  if (!schema?.groups?.length || !documentLike) {
    return null;
  }

  const values = {};
  const fields = schema.groups.flatMap((group) => getEditableFieldsForSchema(schema, group));

  fields.forEach((field) => {
    /**
     * Callback for fields.forEach within readPropertyValuesFromSchema.
     * @param field Field supplied by the caller.
     * @returns undefined.
     * Early exit when field.type === 'readonly': undefined.
     * Updates member state: values.lowLevel, values.highLevel, values.enumValues.
     * Updates member state: values.minValue, values.maxValue, values[].
     * Delegates to documentLike.getElementById, normalizeTextValue, documentLike.querySelectorAll.
     */
    if (field.type === 'readonly') {
      return;
    }

    if (field.type === 'digitalGearConfig') {
      const lowLevel = documentLike.getElementById('prop-lowLevel');
      const highLevel = documentLike.getElementById('prop-highLevel');
      const enumValues = documentLike.getElementById('prop-enumValues');
      const minValue = documentLike.getElementById('prop-minValue');
      const maxValue = documentLike.getElementById('prop-maxValue');
      if (lowLevel) {
        values.lowLevel = normalizeTextValue(lowLevel.value, '0');
      }
      if (highLevel) {
        values.highLevel = normalizeTextValue(highLevel.value, '1');
      }
      if (enumValues) {
        values.enumValues = normalizeTextValue(enumValues.value, '');
      }
      if (minValue) {
        values.minValue = normalizeTextValue(minValue.value, '0');
      }
      if (maxValue) {
        values.maxValue = normalizeTextValue(maxValue.value, '100');
      }
      return;
    }

    if (field.type === 'rfVectorValues') {
      const itemInputs = documentLike.querySelectorAll?.('[data-rf-vector-value]');
      if (itemInputs?.length) {
        values[field.key] = Array.from(itemInputs).map((input) => input.value).join(', ');
        return;
      }
      const batchInput = documentLike.getElementById(`prop-${field.key}`);
      if (batchInput) {
        values[field.key] = normalizeTextValue(batchInput.value, field.fallback ?? '');
      }
      return;
    }

    const element = documentLike.getElementById(`prop-${field.key}`);
    if (!element) {
      return;
    }

    if (field.valueType === 'integer') {
      values[field.key] = normalizeInteger(element.value, field);
      return;
    }

    if (field.valueType === 'signs') {
      const inputCount = values[field.inputCountKey] ?? field.fallback?.length ?? 2;
      values[field.key] = normalizeSigns(element.value, inputCount);
      return;
    }

    if (field.type === 'select') {
      values[field.key] = element.value || field.fallback || '';
      return;
    }

    values[field.key] = normalizeTextValue(element.value, field.fallback ?? '');
  });

  return values;
}
