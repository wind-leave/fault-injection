// 模块定位：src/services/backendExecutablePackageService.js。
// 公开接口：remapSubsystemBoundaryReferences、buildBackendExecutablePackage。
// 依赖入口：./signalSourceDomainService.js、../constants/displayConsoleConfig.js。
import {
  getRfVectorValues,
  getSignalSourceScalarFallback,
  isRfComplexEnvelopeOutput,
  isRfComplexEnvelopeVectorOutput,
  isRfVectorOutput,
  normalizeSignalSourceProps
} from './signalSourceDomainService.js';
import { DISPLAY_CONSOLE_INPUTS, DISPLAY_CONSOLE_PRESETS, DISPLAY_CONSOLE_VECTOR_PORT_ID, createDisplayConsoleConfig, createDisplayConsoleVectorPort } from '../constants/displayConsoleConfig.js';

/**
 * 支持的节点类型集合（SUPPORTED_NODE_TYPES）。
 * 初始值：new Set([ 'signal_source', 'flow_block', 'simulation_block', 'gain_block', 'sum_block', 'mux_block', 'instrument_scope', 'instrument_spectrum', 'instr。
 */
const SUPPORTED_NODE_TYPES = new Set([
  'signal_source',
  'flow_block',
  'simulation_block',
  'gain_block',
  'sum_block',
  'mux_block',
  'instrument_scope',
  'instrument_spectrum',
  'instrument_logger',
  'instrument_multimeter',
  'display_console'
]);

/**
 * 清洗数值（sanitizeNumber）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：Number.isFinite(numeric) ? numeric : fallback。
 */
function sanitizeNumber(value, fallback = 0) {
  /**
   * Sanitize number.
   * Return case: the numeric value or the fallback value.
   */
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

/**
 * 清洗数值向量（sanitizeNumericVector）。
 * @param value 值。
 * 返回路径：null。
 * 返回路径：vector.every(Number.isFinite) ? vector : null。
 * 分支条件：!Array.isArray(value) || !value.length；满足时进入对应处理路径。
 */
function sanitizeNumericVector(value) {
  /**
   * Sanitize numeric vector.
   * Return case: null.
   * Return case: the vector value or null.
   * Early exit when !Array.isArray(value) || !value.length: null.
   * Delegates to value.map, vector.every.
   */
  if (!Array.isArray(value) || !value.length) {
    return null;
  }
  const vector = value.map((item) => Number(item));
  return vector.every(Number.isFinite) ? vector : null;
}

/**
 * 选取数值参数（pickNumericParameters）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：Object.fromEntries( Object.entries(props) .flatMap(([key, value]) => { if (key === 'outputPortId') return []; const vect。
 */
function pickNumericParameters(props = {}) {
  /**
   * Coordinate pick numeric parameters.
   * Return case: the result of Object.fromEntries.
   */
  return Object.fromEntries(
    Object.entries(props)
      .flatMap(([key, value]) => {
        /**
         * Callback within pickNumericParameters for the enclosing operation.
         * @param [key, value] [key, value] supplied by the caller.
         * @returns an empty array.
         * @returns an array of 1 entries.
         * Early exit when key === 'outputPortId': an empty array.
         * Delegates to sanitizeNumericVector.
         */
        if (key === 'outputPortId') return [];
        const vector = key === 'value' ? sanitizeNumericVector(value) : null;
        if (vector) return [[key, vector]];
        return String(value ?? '').trim() !== '' && Number.isFinite(Number(value))
          ? [[key, Number(value)]]
          : [];
      })
  );
}

/**
 * 解析频率Hz（parseFrequencyHz）。
 * @param value 值。
 * @param unit 单位；省略时使用 ''。
 * 返回路径：0。
 * 返回路径：numeric * (multipliers[String(detectedUnit).toLowerCase()] ?? 1)。
 * 分支条件：!Number.isFinite(numeric)；满足时进入对应处理路径。
 */
function parseFrequencyHz(value, unit = '') {
  /**
   * Parse frequency hz.
   * Return case: 0.
   * Return case: numeric * (multipliers[String(detectedUnit).toLowerCase()] ?? 1).
   * Early exit when !Number.isFinite(numeric): 0.
   * Delegates to text.match.
   */
  const text = String(value ?? '').trim();
  const numeric = Number.parseFloat(text);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  const detectedUnit = text.match(/(GHz|MHz|kHz|Hz)\s*$/i)?.[1] || String(unit ?? '').trim();
  const multipliers = { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 };
  return numeric * (multipliers[String(detectedUnit).toLowerCase()] ?? 1);
}

// 射频功率按标准 50 Ω 系统换算为正弦载波的峰值电压。
/**
 * 解析射频功率Peak电压（parseRfPowerPeakVoltage）。
 * @param value 值。
 * @param unit 单位；省略时使用 'dBm'。
 * 返回路径：0。
 * 返回路径：Math.sqrt(Math.max(0, watts) * 50 * 2)。
 * 分支条件：!Number.isFinite(numeric)；满足时进入对应处理路径。
 */
function parseRfPowerPeakVoltage(value, unit = 'dBm') {
  /**
   * Parse rf power peak voltage.
   * Return case: 0.
   * Return case: the result of Math.sqrt.
   * Early exit when !Number.isFinite(numeric): 0.
   * Delegates to text.match, detectedUnit.toLowerCase.
   */
  const text = String(value ?? '').trim();
  const numeric = Number.parseFloat(text);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  const detectedUnit = text.match(/(dBm|mW|W)\s*$/i)?.[1] || String(unit ?? '').trim();
  const normalizedUnit = detectedUnit.toLowerCase();
  const watts = normalizedUnit === 'dbm'
    ? 1e-3 * Math.pow(10, numeric / 10)
    : normalizedUnit === 'mw'
      ? numeric * 1e-3
      : numeric;
  return Math.sqrt(Math.max(0, watts) * 50 * 2);
}

/**
 * 解析持续时间Seconds（parseDurationSeconds）。
 * @param value 值。
 * @param unit 单位；省略时使用 ''。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：fallback。
 * 返回路径：numeric * 1e-9。
 * 分支条件：!Number.isFinite(numeric)；满足时进入对应处理路径。
 * 分支条件：/ns\s*$/i.test(text)；满足时进入对应处理路径。
 * 后续分支条件：/(?:us|µs)\s*$/i.test(text)；按函数中的先后顺序参与处理。
 * 后续分支条件：/ms\s*$/i.test(text)；按函数中的先后顺序参与处理。
 * 后续分支条件：normalizedUnit === 'ns'；按函数中的先后顺序参与处理。
 */
function parseDurationSeconds(value, unit = '', fallback = 0) {
  /**
   * Parse duration seconds.
   * Return case: the fallback value.
   * Return case: numeric * 1e-9.
   * Return case: numeric * 1e-6.
   * Return case: numeric * 1e-3.
   * Early exit when !Number.isFinite(numeric): the fallback value.
   * Early exit when /ns\s*$/i.test(text): numeric * 1e-9.
   * Early exit when /(?:us|µs)\s*$/i.test(text): numeric * 1e-6.
   */
  const text = String(value ?? '').trim();
  const numeric = Number.parseFloat(text);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  if (/ns\s*$/i.test(text)) return numeric * 1e-9;
  if (/(?:us|µs)\s*$/i.test(text)) return numeric * 1e-6;
  if (/ms\s*$/i.test(text)) return numeric * 1e-3;
  const normalizedUnit = String(unit ?? '').trim().toLowerCase().replace('µ', 'μ');
  if (normalizedUnit === 'ns') return numeric * 1e-9;
  if (normalizedUnit === 'us' || normalizedUnit === 'μs') return numeric * 1e-6;
  if (normalizedUnit === 'ms') return numeric * 1e-3;
  return numeric;
}

/**
 * 添加信号源执行参数（addSignalSourceExecutionParameters）。
 * @param parameters 参数。
 * @param rawProps 原始组件属性；省略时使用 {}。
 * @param normalizedProps 规范化后的组件属性；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：String(rawProps.signalDomain ?? '').trim()；满足时进入对应处理路径。
 * 分支条件：String(rawProps.waveType ?? '').trim()；满足时进入对应处理路径。
 * 后续分支条件：normalizedProps.signalDomain === 'rf'；按函数中的先后顺序参与处理。
 * 后续分支条件：!complexEnvelope；按函数中的先后顺序参与处理。
 * 后续分支条件：isRfVectorOutput(normalizedProps)；按函数中的先后顺序参与处理。
 * 成员写入：parameters.signalDomain、parameters.waveType、parameters.rfModulation、parameters.centerFrequencyHz、parameters.amplitude、parameters.frequency、parameters.modulationRateHz、parameters.modulationDepthRatio、parameters.frequencyDeviationHz、parameters.phaseDeviationRad；调用时需考虑这些状态变更。
 */
function addSignalSourceExecutionParameters(parameters, rawProps = {}, normalizedProps = {}) {
  /**
   * Add signal source execution parameters.
   * Updates member state: parameters.signalDomain, parameters.waveType, parameters.rfModulation.
   * Updates member state: parameters.centerFrequencyHz, parameters.amplitude, parameters.frequency.
   * Updates member state: parameters.modulationRateHz, parameters.modulationDepthRatio, parameters.frequencyDeviationHz.
   * Delegates to isRfComplexEnvelopeOutput, parseFrequencyHz, parseRfPowerPeakVoltage.
   * Delegates to sanitizeNumber, parseDurationSeconds, isRfVectorOutput.
   * Delegates to getRfVectorValues, isRfComplexEnvelopeVectorOutput.
   */
  if (String(rawProps.signalDomain ?? '').trim()) {
    parameters.signalDomain = normalizedProps.signalDomain;
  }
  if (String(rawProps.waveType ?? '').trim()) {
    parameters.waveType = String(rawProps.waveType).trim();
  }
  if (normalizedProps.signalDomain === 'rf') {
    const complexEnvelope = isRfComplexEnvelopeOutput(normalizedProps);
    const modulation = complexEnvelope ? 'pulse' : String(normalizedProps.modulation || 'cw').trim().toLowerCase();
    const centerFrequencyHz = parseFrequencyHz(
      normalizedProps.centerFrequency,
      normalizedProps.centerFrequencyUnit
    );
    const amplitude = parseRfPowerPeakVoltage(normalizedProps.power, normalizedProps.powerUnit);
    parameters.rfModulation = modulation;
    parameters.centerFrequencyHz = centerFrequencyHz;
    parameters.amplitude = amplitude;
    parameters.frequency = centerFrequencyHz;
    parameters.modulationRateHz = parseFrequencyHz(normalizedProps.modulationRate, 1);
    parameters.modulationDepthRatio = Math.max(0, Math.min(100, sanitizeNumber(normalizedProps.modulationDepth, 0))) / 100;
    parameters.frequencyDeviationHz = Math.max(0, parseFrequencyHz(normalizedProps.frequencyDeviation, 0));
    parameters.phaseDeviationRad = sanitizeNumber(normalizedProps.phaseDeviation, 0);
    parameters.initialPhaseRad = sanitizeNumber(normalizedProps.phase, 0);
    parameters.pulseWidthSeconds = Math.max(0, parseDurationSeconds(normalizedProps.pulseWidth, normalizedProps.pulseWidthUnit, 0));
    parameters.pulsePeriodSeconds = Math.max(0, parseDurationSeconds(normalizedProps.pulsePeriod, normalizedProps.pulsePeriodUnit, 0));
    if (!complexEnvelope) {
      parameters.riseTimeSeconds = Math.max(0, parseDurationSeconds(normalizedProps.riseTime, normalizedProps.riseTimeUnit, 0));
      parameters.fallTimeSeconds = Math.max(0, parseDurationSeconds(normalizedProps.fallTime, normalizedProps.fallTimeUnit, 0));
    }
    parameters.bandwidthHz = complexEnvelope ? 0 : Math.max(0, parseFrequencyHz(normalizedProps.bandwidth, 0));
    parameters.nominalBandwidthHz = parameters.bandwidthHz;
    parameters.impedanceOhm = 50;
    parameters.rfComplexEnvelopeOutput = complexEnvelope ? 1 : 0;
    parameters.symbolRateHz = Math.max(0, parseFrequencyHz(normalizedProps.symbolRate, 0));
    parameters.sampleRateHz = Math.max(0, parseFrequencyHz(normalizedProps.sampleRate, 0));
    parameters.snrDb = sanitizeNumber(normalizedProps.snr, 0);
    // Executable-package parameters have a numeric-only backend contract.
    // Use 0/1 rather than a boolean so adding RF noise cannot make backend
    // session creation fail and silently fall back to the legacy runtime.
    parameters.additiveNoiseEnabled = ['on', 'true', '1', 'yes'].includes(String(normalizedProps.noiseEnabled || '').trim().toLowerCase()) ? 1 : 0;
    parameters.additiveNoiseSnrDb = sanitizeNumber(normalizedProps.noiseSnr, 20);
    parameters.additiveNoiseBandwidthHz = Math.max(
      0,
      parseFrequencyHz(normalizedProps.noiseBandwidth, normalizedProps.noiseBandwidthUnit)
    );
    if (isRfVectorOutput(normalizedProps)) {
      parameters.rfVectorLength = Number(normalizedProps.rfVectorLength);
      parameters.rfVectorValues = getRfVectorValues(
        normalizedProps.rfVectorValues,
        normalizedProps.rfVectorLength
      );
    }
    if (isRfComplexEnvelopeVectorOutput(normalizedProps)) {
      parameters.rfComplexEnvelopeVectorLength = Number(normalizedProps.rfVectorLength);
    }
    if (modulation === 'cw') {
      // The backend already evaluates generic sine sources from these fields.
      // Map CW to that executable representation instead of its scalar fallback.
      parameters.waveType = 'sine';
      parameters.phase = 0;
      parameters.offset = 0;
    } else {
      parameters.waveType = `rf_${modulation}`;
    }
  }
}

/**
 * 规范化Sum块Signs（normalizeSumBlockSigns）。
 * @param signs signs。
 * @param inputCount 输入数量。
 * 返回路径：Array.from({ length: Math.max(0, Math.trunc(inputCount)) }, (_, index) => ( source[index] === '-' ? '-' : '+' ))。
 */
function normalizeSumBlockSigns(signs, inputCount) {
  /**
   * Normalize sum block signs.
   * Return case: the result of Array.from.
   */
  const source = Array.isArray(signs)
    ? signs
    : String(signs || '').split(/[,\s]+/).filter(Boolean);
  return Array.from({ length: Math.max(0, Math.trunc(inputCount)) }, (_, index) => (
    source[index] === '-' ? '-' : '+'
  ));
}

/**
 * 添加Sum块执行参数（addSumBlockExecutionParameters）。
 * @param parameters 参数。
 * @param rawProps 原始组件属性；省略时使用 {}。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 成员写入：parameters.inputCount、parameters.signs；调用时需考虑这些状态变更。
 */
function addSumBlockExecutionParameters(parameters, rawProps = {}) {
  /**
   * Add sum block execution parameters.
   * Updates member state: parameters.inputCount, parameters.signs.
   * Delegates to sanitizeNumber, normalizeSumBlockSigns.
   */
  const inputCount = sanitizeNumber(rawProps.inputCount ?? parameters.inputCount, 2);
  parameters.inputCount = Math.max(2, Math.trunc(inputCount));
  parameters.signs = normalizeSumBlockSigns(rawProps.signs, parameters.inputCount);
}

/**
 * 规范化端口数据类型（normalizePortDataType）。
 * @param value 值。
 * 返回路径：'scalar'。
 * 返回路径：'vector'。
 * 分支条件：['scalar', '标量', 'float', 'number'].includes(text)；满足时进入对应处理路径。
 * 分支条件：['vector', '向量'].includes(text)；满足时进入对应处理路径。
 * 后续分支条件：['rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'].includes(text)；按函数中的先后顺序参与处理。
 */
function normalizePortDataType(value) {
  /**
   * Normalize port data type.
   * Return case: "scalar".
   * Return case: "vector".
   * Return case: "rf_complex_envelope".
   * Early exit when ['scalar', '标量', 'float', 'number'].includes(text): "scalar".
   * Early exit when ['vector', '向量'].includes(text): "vector".
   * Early exit when ['rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'].includes(text): "rf_complex_envelope".
   */
  const text = String(value ?? 'scalar').trim().toLowerCase();
  if (['scalar', '标量', 'float', 'number'].includes(text)) return 'scalar';
  if (['vector', '向量'].includes(text)) return 'vector';
  if (['rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'].includes(text)) return 'rf_complex_envelope';
  return 'scalar';
}

/**
 * 规范化射频复数包络值（normalizeRfComplexEnvelopeValue）。
 * @param value 值。
 * @param fallbackReferenceFrequencyHz 回退值Reference频率Hz；省略时使用 0。
 * 返回路径：null。
 * 返回路径：normalized。
 * 分支条件：!value || typeof value !== 'object' || Array.isArray(value)；满足时进入对应处理路径。
 * 分支条件：!Number.isFinite(i) || !Number.isFinite(q) || !Number.isFinite(referenceFrequencyHz) || referenceFrequencyHz < 0；满足时进入对应处理路径。
 * 后续分支条件：Number.isFinite(impedanceOhm) && impedanceOhm > 0；按函数中的先后顺序参与处理。
 * 后续分支条件：String(value.unit ?? '').trim()；按函数中的先后顺序参与处理。
 * 成员写入：normalized.impedanceOhm、normalized.unit；调用时需考虑这些状态变更。
 */
function normalizeRfComplexEnvelopeValue(value, fallbackReferenceFrequencyHz = 0) {
  /**
   * Normalize rf complex envelope value.
   * Return case: null.
   * Return case: the normalized value.
   * Early exit when !value || typeof value !== 'object' || Array.isArray(value): null.
   * Early exit when !Number.isFinite(i) || !Number.isFinite(q) || !Number.isFinite(referenceFrequencyHz) || referenceFre: null.
   * Updates member state: normalized.impedanceOhm, normalized.unit.
   */
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const i = Number(value.i ?? value.re);
  const q = Number(value.q ?? value.im ?? 0);
  const referenceFrequencyHz = Number(value.referenceFrequencyHz ?? fallbackReferenceFrequencyHz);
  if (!Number.isFinite(i) || !Number.isFinite(q) || !Number.isFinite(referenceFrequencyHz) || referenceFrequencyHz < 0) {
    return null;
  }
  const normalized = { i, q, referenceFrequencyHz };
  const impedanceOhm = Number(value.impedanceOhm);
  if (Number.isFinite(impedanceOhm) && impedanceOhm > 0) normalized.impedanceOhm = impedanceOhm;
  if (String(value.unit ?? '').trim()) normalized.unit = String(value.unit).trim();
  return normalized;
}

/**
 * 规范化射频复数包络向量（normalizeRfComplexEnvelopeVector）。
 * @param value 值。
 * @param fallbackReferenceFrequencyHz 回退值Reference频率Hz；省略时使用 0。
 * 返回路径：null。
 * 返回路径：envelopes.every(Boolean) ? envelopes : null。
 * 分支条件：!Array.isArray(value) || value.length === 0；满足时进入对应处理路径。
 */
function normalizeRfComplexEnvelopeVector(value, fallbackReferenceFrequencyHz = 0) {
  /**
   * Normalize rf complex envelope vector.
   * Return case: null.
   * Return case: the envelopes value or null.
   * Early exit when !Array.isArray(value) || value.length === 0: null.
   * Delegates to value.map, envelopes.every.
   */
  if (!Array.isArray(value) || value.length === 0) return null;
  const envelopes = value.map((item) => normalizeRfComplexEnvelopeValue(item, fallbackReferenceFrequencyHz));
  return envelopes.every(Boolean) ? envelopes : null;
}

/**
 * 规范化端口集合（normalizePorts）。
 * @param ports 端口集合；省略时使用 []。
 * 返回路径：Array.isArray(ports) ? ports.map((port) => { const name = String(port?.varName ?? port?.name ?? port?.label ?? ''); cons。
 */
function normalizePorts(ports = []) {
  /**
   * Normalize ports.
   * Return case: ports.map((port) => { const name = String(port?.varName ?? port?.name ?? port?.label ?? ''); const i or an empty array.
   * Delegates to ports.map.
   */
  return Array.isArray(ports)
    ? ports.map((port) => {
      /**
       * Callback for ports.map within normalizePorts.
       * @param port Port metadata for the selected component interface.
       * @returns an object with name, id, dataType; spread fields preserve the supplied base record.
       * Delegates to normalizePortDataType, port.vectorElementNames.map.
       */
      const name = String(port?.varName ?? port?.name ?? port?.label ?? '');
      const id = String(port?.portId ?? port?.id ?? port?.key ?? name);
      const dataType = normalizePortDataType(port?.dataType ?? port?.type);
      const shapeLength = Array.isArray(port?.shape) ? Number(port.shape[0]) : NaN;
      const vectorLength = Number(port?.vectorLength ?? port?.length ?? shapeLength);
      const vectorElementNames = Array.isArray(port?.vectorElementNames)
        ? port.vectorElementNames
          .map((elementName) => String(elementName ?? '').trim())
          .slice(0, vectorLength)
        : [];
      const elementNames = (Array.isArray(port?.elementNames) ? port.elementNames : [port?.elementName])
        .map((elementName) => String(elementName ?? '').trim())
        .filter(Boolean)
        .slice(0, 1);
      return {
        name,
        id,
        dataType,
        ...(port?.collectionKind === 'vector' ? { collectionKind: 'vector' } : {}),
        ...(port?.allowsVector ? { allowsVector: true } : {}),
        ...(port?.unit ? { unit: String(port.unit) } : {}),
        ...(dataType === 'rf_complex_envelope' && Number.isFinite(Number(port?.referenceFrequencyHz))
          ? { referenceFrequencyHz: Number(port.referenceFrequencyHz) }
          : {}),
        ...(dataType === 'rf_complex_envelope' && Number(port?.impedanceOhm) > 0
          ? { impedanceOhm: Number(port.impedanceOhm) }
          : {}),
        ...(elementNames.length ? { elementNames } : {}),
        ...((dataType === 'vector' || dataType === 'rf_complex_envelope') && Number.isInteger(vectorLength) && vectorLength > 0
          ? {
            vectorLength,
            ...(vectorElementNames.length ? { vectorElementNames } : {})
          }
          : {})
      };
    }).filter((port) => port.name)
    : [];
}

/**
 * 规范化节点端口集合（normalizeNodePorts）。
 * @param node 节点；省略时使用 {}。
 * @param direction 方向。
 * 返回路径：configured。
 * 返回路径：direct.map((port, index) => { const configuredPort = configured[index]; if (!configuredPort) return port; return { ...po。
 * 分支条件：!direct.length；满足时进入对应处理路径。
 */
function normalizeNodePorts(node = {}, direction) {
  // Python-backed components keep their executable signal contract in
  // `node.ports`. Their `props.inputs` / `props.outputs` are also used by the
  // legacy property panel and can intentionally show the generic display type
  // “标量”. Exporting those display rows would downgrade a 复数包络 port to a
  // scalar port and make backend graph validation reject an otherwise valid
  // connection.
  /**
   * Normalize node ports.
   * Return case: the configured value.
   * Return case: the mapped collection.
   * Early exit when !direct.length: the configured value.
   * Delegates to normalizePorts, direct.map.
   */
  const configured = normalizePorts(node?.pythonBinding?.portMapping?.[direction]);
  const declared = normalizePorts(node?.ports?.[direction]);
  const direct = declared.length
    ? declared
    : normalizePorts(node?.[direction] ?? node?.props?.[direction]);
  if (!direct.length) return configured;
  return direct.map((port, index) => {
    /**
     * Callback for direct.map within normalizeNodePorts.
     * @param port Port metadata for the selected component interface.
     * @param index Zero-based position in the current sequence.
     * @returns the port value.
     * @returns an object with ; spread fields preserve the supplied base record.
     * Early exit when !configuredPort: the port value.
     */
    const configuredPort = configured[index];
    if (!configuredPort) return port;
    return {
      ...port,
      ...(Array.isArray(configuredPort.elementNames)
        ? { elementNames: configuredPort.elementNames }
        : {}),
      ...(Array.isArray(configuredPort.vectorElementNames)
        ? { vectorElementNames: configuredPort.vectorElementNames }
        : {})
    };
  });
}

/**
 * 默认示波器输入（defaultScopeInput）。
 * @param index 索引。
 * @param props 组件属性；省略时使用 {}。
 * 返回字段：name（名称）、id（标识）、dataType（数据类型）。
 */
function defaultScopeInput(index, props = {}) {
  /**
   * Coordinate default scope input.
   * Return case: an object with name, id, dataType.
   * Delegates to channel.toLowerCase.
   */
  const channel = `CH${index + 1}`;
  return {
    name: String(props[`inputPortNameCh${index + 1}`] || channel),
    id: channel.toLowerCase(),
    dataType: 'scalar'
  };
}

/**
 * 规范化示波器输入集合（normalizeScopeInputs）。
 * @param node 节点；省略时使用 {}。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：declared ?? [defaultScopeInput(0, props), defaultScopeInput(1, props)]。
 */
function normalizeScopeInputs(node = {}, props = {}) {
  /**
   * Normalize scope inputs.
   * Return case: declared ?? [defaultScopeInput(0, props), defaultScopeInput(1, props)].
   * Delegates to candidates.map, defaultScopeInput.
   */
  const candidates = [node.inputs, node.props?.inputs, node.ports?.inputs];
  const declared = candidates
    .map(normalizePorts)
    .find((ports) => ports.length);
  return declared ?? [defaultScopeInput(0, props), defaultScopeInput(1, props)];
}

/**
 * 规范化显示控制台输入集合（normalizeDisplayConsoleInputs）。
 * @param node 节点；省略时使用 {}。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：ports.map((port, portIndex) => { const portInputs = Array.isArray(port?.inputs) ? port.inputs : inputs; const configured。
 */
function normalizeDisplayConsoleInputs(node = {}, props = {}) {
  /**
   * Normalize display console inputs.
   * Return case: the mapped collection.
   * Delegates to createDisplayConsoleConfig, ports.map.
   */
  const preset = DISPLAY_CONSOLE_PRESETS[node.templateId || node.paletteKey];
  const config = preset ? createDisplayConsoleConfig(preset) : props.displayConfig;
  const inputs = Array.isArray(config?.inputs) ? config.inputs : [];
  const names = Array.isArray(props.inputPortNames) ? props.inputPortNames : [];
  const ports = Array.isArray(config?.ports) && config.ports.length ? config.ports : [{}];
  return ports.map((port, portIndex) => {
    /**
     * Callback for ports.map within normalizeDisplayConsoleInputs.
     * @param port Port metadata for the selected component interface.
     * @param portIndex Zero-based port index.
     * @returns the result of createDisplayConsoleVectorPort.
     * Delegates to createDisplayConsoleVectorPort.
     */
    const portInputs = Array.isArray(port?.inputs) ? port.inputs : inputs;
    const configured = Array.from({ length: DISPLAY_CONSOLE_INPUTS.length }, (_, index) => ({
      label: portInputs[index]?.label || inputs[index]?.label || names[index]
    }));
    return createDisplayConsoleVectorPort(configured, {
      id: port?.id || (portIndex === 0 ? DISPLAY_CONSOLE_VECTOR_PORT_ID : `${DISPLAY_CONSOLE_VECTOR_PORT_ID}-${portIndex + 1}`),
      name: port?.name
    });
  });
}

/**
 * align示波器输入集合WithConnected信号集合（alignScopeInputsWithConnectedSignals）。
 * @param nodes 节点集合。
 * @param edges 连线集合。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
function alignScopeInputsWithConnectedSignals(nodes, edges) {
  /**
   * Coordinate align scope inputs with connected signals.
   * Delegates to nodes.map, edges.forEach.
   */
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  edges.forEach((edge) => {
    /**
     * Callback for edges.forEach within alignScopeInputsWithConnectedSignals.
     * @param edge Connection record joining source and target ports.
     * @returns undefined.
     * Early exit when edge.lineType === 'power': undefined.
     * Updates member state: target.inputs, target.inputs[].
     * Delegates to nodesById.get, target.inputs.push, defaultScopeInput.
     */
    if (edge.lineType === 'power') return;
    const target = nodesById.get(edge.targetNodeId);
    if (target?.type !== 'instrument_scope') return;
    const source = nodesById.get(edge.sourceNodeId);
    const sourcePort = source?.outputs?.[Number(edge.sourcePortIndex) || 0];
    if (!sourcePort) return;

    const targetPortIndex = Math.max(0, Math.trunc(Number(edge.targetPortIndex) || 0));
    while (target.inputs.length <= targetPortIndex) {
      target.inputs.push(defaultScopeInput(target.inputs.length));
    }
    const current = target.inputs[targetPortIndex];
    target.inputs[targetPortIndex] = {
      ...current,
      dataType: sourcePort.dataType,
      ...(sourcePort.dataType === 'rf_complex_envelope' && Number.isFinite(Number(sourcePort.referenceFrequencyHz))
        ? { referenceFrequencyHz: Number(sourcePort.referenceFrequencyHz) }
        : {}),
      ...(sourcePort.dataType === 'rf_complex_envelope' && Number(sourcePort.impedanceOhm) > 0
        ? { impedanceOhm: Number(sourcePort.impedanceOhm) }
        : {}),
      ...(sourcePort.dataType === 'rf_complex_envelope' && String(sourcePort.unit || '').trim()
        ? { unit: String(sourcePort.unit).trim() }
        : {}),
      ...((sourcePort.dataType === 'vector' || sourcePort.dataType === 'rf_complex_envelope') && Number.isInteger(sourcePort.vectorLength)
        ? {
          vectorLength: sourcePort.vectorLength,
          ...(Array.isArray(sourcePort.vectorElementNames) && sourcePort.vectorElementNames.length
            ? { vectorElementNames: [...sourcePort.vectorElementNames] }
            : {})
        }
        : {})
    };
    if (sourcePort.dataType !== 'vector' && sourcePort.dataType !== 'rf_complex_envelope') {
      delete target.inputs[targetPortIndex].vectorLength;
      delete target.inputs[targetPortIndex].vectorElementNames;
    }
    if (sourcePort.dataType !== 'rf_complex_envelope') {
      delete target.inputs[targetPortIndex].referenceFrequencyHz;
      delete target.inputs[targetPortIndex].impedanceOhm;
      delete target.inputs[targetPortIndex].unit;
    }
  });
}

/**
 * align信号Generator输出集合With目标端口集合（alignSignalGeneratorOutputsWithTargetPorts）。
 * @param nodes 节点集合。
 * @param edges 连线集合。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 * 分支条件：node.componentId !== 'XHFSQ'；满足时进入对应处理路径。
 * 分支条件：shapes.some((item) => item !== length)；满足时进入对应处理路径。
 * 后续分支条件：!output；按函数中的先后顺序参与处理。
 * 后续分支条件：length > 0；按函数中的先后顺序参与处理。
 * 成员写入：output.collectionKind、output.vectorLength、node.parameters.rfComplexEnvelopeVectorLength；调用时需考虑这些状态变更。
 * 显式抛错：Error；由上层调用链处理失败结果。
 */
function alignSignalGeneratorOutputsWithTargetPorts(nodes, edges) {
  /**
   * Coordinate align signal generator outputs with target ports.
   * Updates member state: output.collectionKind, output.vectorLength, node.parameters.rfComplexEnvelopeVectorLength.
   * Delegates to nodes.map, edges.filter, shapes.some.
   * Throws new Error('信号发生器连接的输入端口需要相同的输出形态和向量长度').
   */
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    if (node.componentId !== 'XHFSQ') continue;
    const shapes = edges
      .filter((edge) => edge.sourceNodeId === node.id && edge.lineType !== 'power')
      .map((edge) => {
        /**
         * Callback within alignSignalGeneratorOutputsWithTargetPorts for the enclosing operation.
         * @param edge Connection record joining source and target ports.
         * @returns the length value or 0.
         * Delegates to nodesById.get.
         */
        const target = nodesById.get(edge.targetNodeId);
        const port = target?.inputs?.[edge.targetPortIndex];
        const length = Number(port?.vectorLength);
        return port?.collectionKind === 'vector' && Number.isInteger(length) && length > 0
          ? length : 0;
      });
    const length = shapes[0] ?? 0;
    if (shapes.some((item) => item !== length)) {
      throw new Error('信号发生器连接的输入端口需要相同的输出形态和向量长度');
    }
    const output = node.outputs[0];
    if (!output) continue;
    delete output.collectionKind;
    delete output.vectorLength;
    delete node.parameters.rfVectorLength;
    delete node.parameters.rfComplexEnvelopeVectorLength;
    delete node.parameters.value;
    if (length > 0) {
      output.collectionKind = 'vector';
      output.vectorLength = length;
      node.parameters.rfComplexEnvelopeVectorLength = length;
    }
  }
}

/**
 * 规范化功率端口集合（normalizePowerPorts）。
 * @param ports 端口集合；省略时使用 []。
 * 返回路径：Array.isArray(ports) ? ports.map((port, index) => ({ id: String(port?.portId ?? port?.id ?? `power-${index}`), name: Str。
 */
function normalizePowerPorts(ports = []) {
  /**
   * Normalize power ports.
   * Return case: ports.map((port, index) => ({ id: String(port?.portId ?? port?.id ?? `power-${index}`), name: String or an empty array.
   * Delegates to ports.map.
   */
  return Array.isArray(ports)
    ? ports.map((port, index) => ({
      id: String(port?.portId ?? port?.id ?? `power-${index}`),
      name: String(port?.name ?? port?.displayName ?? `power-${index}`),
      voltage: String(port?.voltage ?? ''),
      supplyType: String(port?.supplyType ?? 'DC').toUpperCase() === 'AC' ? 'AC' : 'DC'
    })).filter((port) => port.name)
    : [];
}

/**
 * 仿真块Requires功率（simulationBlockRequiresPower）。
 * @param node 节点。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：false。
 * 返回路径：!new Set(['DZDK_A', 'DZDK_B', 'DZDK_C', 'DZDK_D']).has(String(node?.templateId ?? node?.pythonBinding?.moduleId ?? ''))。
 * 分支条件：props.requiresPower === false；满足时进入对应处理路径。
 */
function simulationBlockRequiresPower(node, props = {}) {
  /**
   * Coordinate simulation block requires power.
   * Return case: false.
   * Return case: a boolean indicating whether the condition is absent.
   * Early exit when props.requiresPower === false: false.
   */
  if (props.requiresPower === false) return false;
  return !new Set(['DZDK_A', 'DZDK_B', 'DZDK_C', 'DZDK_D']).has(String(node?.templateId ?? node?.pythonBinding?.moduleId ?? ''));
}

/**
 * 选取Declared仿真参数（pickDeclaredSimulationParameters）。
 * @param props 组件属性；省略时使用 {}。
 * 返回路径：Object.fromEntries(definitions.flatMap((definition) => { const key = String(definition?.key ?? definition?.varName ?? de。
 */
function pickDeclaredSimulationParameters(props = {}) {
  /**
   * Coordinate pick declared simulation parameters.
   * Return case: the result of Object.fromEntries.
   * Delegates to definitions.flatMap.
   */
  const definitions = Array.isArray(props.parameters) ? props.parameters : [];
  const configured = props.parameterValues && typeof props.parameterValues === 'object'
    ? props.parameterValues
    : {};
  return Object.fromEntries(definitions.flatMap((definition) => {
    /**
     * Callback for definitions.flatMap within pickDeclaredSimulationParameters.
     * @param definition Definition supplied by the caller.
     * @returns an empty array.
     * @returns an array of 1 entries or an empty array.
     * Early exit when !key: an empty array.
     */
    const key = String(definition?.key ?? definition?.varName ?? definition?.name ?? '').trim();
    if (!key) return [];
    const value = configured[key] ?? definition?.value ?? definition?.default;
    return Number.isFinite(Number(value)) ? [[key, Number(value)]] : [];
  }));
}

/**
 * 规范化信号源输出集合（normalizeSignalSourceOutputs）。
 * @param node 节点。
 * @param props 组件属性。
 * 返回路径：[{ name: primary.name || String(props.outputPortName || '输出'), id: primaryId, dataType: 'rf_complex_envelope', ...(isRfC。
 * 返回路径：outputs.length ? (props.signalDomain === 'rf' ? outputs.map((output, index) => index === 0 ? { ...output, id: primaryId 。
 * 分支条件：isRfComplexEnvelopeOutput(props)；满足时进入对应处理路径。
 * 分支条件：!isRfVectorOutput(props)；满足时进入对应处理路径。
 */
function normalizeSignalSourceOutputs(node, props) {
  // Older canvases can carry an empty top-level `outputs` array while the
  // actual port declaration lives in props (or is implicit for a source).
  // An empty declaration must not cause graph compilation to classify a
  // normal signal edge as a power edge and silently drop the source value.
  /**
   * Normalize signal source outputs.
   * Return case: an array of 1 entries.
   * Return case: the mapped collection or the outputs value or an array of 1 entries.
   * Early exit when isRfComplexEnvelopeOutput(props): an array of 1 entries.
   * Early exit when !isRfVectorOutput(props): the mapped collection or the outputs value or an array of 1 entries.
   * Delegates to normalizePorts, isRfComplexEnvelopeOutput, isRfComplexEnvelopeVectorOutput.
   * Delegates to parseFrequencyHz, isRfVectorOutput, outputs.map.
   */
  const directOutputs = normalizePorts(node.outputs);
  const outputs = directOutputs.length
    ? directOutputs
    : normalizePorts(node.props?.outputs);
  const primary = outputs[0] ?? {};
  const primaryId = props.signalDomain === 'rf'
    ? String(props.outputPortId || primary.id || 'signal')
    : (primary.id || 'signal');
  if (isRfComplexEnvelopeOutput(props)) {
    return [{
      name: primary.name || String(props.outputPortName || '输出'),
      id: primaryId,
      dataType: 'rf_complex_envelope',
      ...(isRfComplexEnvelopeVectorOutput(props)
        ? { collectionKind: 'vector', vectorLength: Number(props.rfVectorLength) }
        : {}),
      referenceFrequencyHz: parseFrequencyHz(props.centerFrequency, props.centerFrequencyUnit),
      impedanceOhm: 50,
      unit: 'V'
    }];
  }
  if (!isRfVectorOutput(props)) {
    return outputs.length
      ? (props.signalDomain === 'rf'
        ? outputs.map((output, index) => index === 0 ? { ...output, id: primaryId } : output)
        : outputs)
      : [{
      name: String(props.outputPortName || 'output'),
      id: primaryId,
      dataType: 'scalar'
    }];
  }
  const vectorLength = Number(props.rfVectorLength);
  return [{
    name: primary.name || String(props.outputPortName || '输出'),
    id: primaryId,
    dataType: 'vector',
    ...(Number.isInteger(vectorLength) && vectorLength > 0 ? { vectorLength } : {})
  }];
}

/**
 * 规范化节点（normalizeNode）。
 * @param node 节点。
 * 返回路径：normalized。
 * 分支条件：node.type === 'signal_source'；满足时进入对应处理路径。
 * 分支条件：node.type === 'sum_block'；满足时进入对应处理路径。
 * 后续分支条件：node.templateId === 'XHFSQ'；按函数中的先后顺序参与处理。
 * 后续分支条件：node.type === 'simulation_block'；按函数中的先后顺序参与处理。
 * 成员写入：parameters.value、normalized.componentId、normalized.pythonBinding、normalized.powerInputs、normalized.powerOutputs；调用时需考虑这些状态变更。
 */
function normalizeNode(node) {
  /**
   * Normalize node.
   * Return case: the normalized value.
   * Updates member state: parameters.value, normalized.componentId, normalized.pythonBinding.
   * Updates member state: normalized.powerInputs, normalized.powerOutputs.
   * Delegates to normalizeSignalSourceProps, normalizeSignalSourceOutputs, pickNumericParameters.
   * Delegates to pickDeclaredSimulationParameters, addSignalSourceExecutionParameters, normalizeRfComplexEnvelopeVector.
   * Delegates to normalizeRfComplexEnvelopeValue, isRfVectorOutput, getRfVectorValues.
   */
  const rawProps = node.templateId === 'XHFSQ'
    ? {
        ...(node.props ?? node.parameters ?? {}),
        signalDomain: 'rf',
        outputFormat: '复数包络',
        outputPortId: 'XHFSQ_X1'
      }
    : (node.props ?? node.parameters ?? {});
  const props = node.type === 'signal_source'
    ? normalizeSignalSourceProps(rawProps)
    : rawProps;
  const sourceOutputs = node.type === 'signal_source'
    ? normalizeSignalSourceOutputs(node, props)
    : null;
  const parameters = {
    ...pickNumericParameters(rawProps),
    ...(node.type === 'simulation_block' ? pickDeclaredSimulationParameters(rawProps) : {})
  };
  if (node.type === 'signal_source') {
    addSignalSourceExecutionParameters(parameters, rawProps, props);
    const primaryOutput = sourceOutputs[0];
    const complexEnvelope = primaryOutput?.dataType === 'rf_complex_envelope'
      ? (normalizeRfComplexEnvelopeVector(rawProps.value, primaryOutput.referenceFrequencyHz)
        ?? normalizeRfComplexEnvelopeValue(rawProps.value, primaryOutput.referenceFrequencyHz))
      : null;
    parameters.value = complexEnvelope
      ?? (isRfVectorOutput(props)
        ? getRfVectorValues(props.rfVectorValues, props.rfVectorLength)
        : (sanitizeNumericVector(rawProps.value) ?? getSignalSourceScalarFallback(props)));
  }
  if (node.type === 'sum_block') {
    addSumBlockExecutionParameters(parameters, rawProps);
  }

  const normalized = {
    id: String(node.id),
    name: String(node.props?.name ?? node.name ?? node.label ?? node.id),
    type: node.type,
    parameters,
    inputs: node.type === 'instrument_scope'
      ? normalizeScopeInputs(node, props)
      : node.type === 'display_console'
        ? normalizeDisplayConsoleInputs(node, props)
        : normalizeNodePorts(node, 'inputs'),
    outputs: node.type === 'signal_source'
      ? sourceOutputs
      : normalizeNodePorts(node, 'outputs')
  };

  if (node.templateId === 'XHFSQ') {
    normalized.componentId = 'XHFSQ';
  }

  if (node.type === 'simulation_block') {
    const moduleId = String(node.pythonBinding?.moduleId ?? '').trim() || 'passthrough';
    normalized.pythonBinding = {
      // A blank simulation block is a connection-only component until a
      // Python model is bound.  It must not make the whole backend session
      // invalid merely because it is present on the canvas.
      moduleId,
      entryFunction: String(node.pythonBinding?.entryFunction ?? 'process')
    };
    // Power terminals are deliberately separate from model signal ports: they
    // carry the execution precondition, rather than an argument to Python.
    normalized.powerInputs = simulationBlockRequiresPower(node, rawProps)
      ? normalizePowerPorts(rawProps.powerInputs)
      : [];
    normalized.powerOutputs = [];
  }

  return normalized;
}

/**
 * 规范化连线（normalizeEdge）。
 * @param edge 连线。
 * 返回字段：id（标识）、label（标签）、labelCustomized（标签Customized）、sourceNodeId（源节点标识）、sourcePortIndex（源端口索引）、targetNodeId（目标节点标识）、targetPortIndex（目标端口索引）、lineType（line类型）。
 */
function normalizeEdge(edge) {
  /**
   * Normalize edge.
   * Return case: an object with id, label, labelCustomized, sourceNodeId, sourcePortIndex, targetNodeId, targetPortIndex, lineType.
   * Delegates to sanitizeNumber.
   */
  return {
    id: String(edge.id),
    label: String(edge.label ?? edge.name ?? edge.signalId ?? edge.id),
    labelCustomized: Boolean(edge.labelCustomized),
    sourceNodeId: String(edge.sourceNodeId),
    sourcePortIndex: sanitizeNumber(edge.sourcePortIndex, 0),
    targetNodeId: String(edge.targetNodeId),
    targetPortIndex: sanitizeNumber(edge.targetPortIndex, 0),
    lineType: ['power', 'can'].includes(edge.lineType) ? edge.lineType : 'normal'
  };
}

/**
 * 首个Present（firstPresent）。
 * @param ...values 按字段解构的输入。
 * 返回路径：values.find((value) => value !== null && value !== undefined && value !== '') ?? ''。
 */
function firstPresent(...values) {
  /**
   * Coordinate first present.
   * Return case: values.find((value) => value !== null && value !== undefined && value !== '') ?? ''.
   * Delegates to values.find.
   */
  return values.find((value) => value !== null && value !== undefined && value !== '') ?? '';
}

/**
 * 规范化参数目标字段（normalizeParameterTargetField）。
 * @param value 值。
 * 返回路径：match ? `params.${match[1]}` : targetField。
 */
function normalizeParameterTargetField(value) {
  /**
   * Normalize parameter target field.
   * Return case: formatted text assembled from the current values or the target field value.
   * Delegates to targetField.match.
   */
  const targetField = String(value ?? '').trim();
  const match = targetField.match(/^(?:params|parameter|parameters)\.([A-Za-z_$][\w$]*)$/i);
  return match ? `params.${match[1]}` : targetField;
}

/**
 * 规范化故障类型（normalizeFaultType）。
 * @param fault 故障；省略时使用 {}。
 * 返回路径：'parameter_degradation'。
 * 返回路径：'parameter_freeze'。
 * 分支条件：parameterFault；满足时进入对应处理路径。
 * 分支条件：/degradation|degrade|scale/.test(key)；满足时进入对应处理路径。
 * 后续分支条件：/freeze/.test(key)；按函数中的先后顺序参与处理。
 * 后续分支条件：/random|noise/.test(key)；按函数中的先后顺序参与处理。
 * 后续分支条件：/drift/.test(key) || fault.parameters?.rate !== undefined；按函数中的先后顺序参与处理。
 */
function normalizeFaultType(fault = {}) {
  /**
   * Normalize fault type.
   * Return case: "parameter_degradation".
   * Return case: "parameter_freeze".
   * Return case: "parameter_random".
   * Return case: "parameter_drift".
   * Early exit when /degradation|degrade|scale/.test(key): "parameter_degradation".
   * Early exit when /freeze/.test(key): "parameter_freeze".
   * Early exit when /random|noise/.test(key): "parameter_random".
   * Delegates to firstPresent, normalizeParameterTargetField, targetField.startsWith.
   */
  const key = String(firstPresent(
    fault.faultType,
    fault.backendFaultType,
    fault.runtimeBehavior,
    fault.faultTypeId,
    fault.modelId,
    fault.faultModelId
  )).trim().toLowerCase();
  const injectionForm = String(fault.injectionForm ?? '').trim().toLowerCase();
  const targetField = normalizeParameterTargetField(fault.targetField).toLowerCase();
  const parameterFault = targetField.startsWith('params.')
    || (injectionForm === 'module-variable'
      && Boolean(String(fault.parameterKey ?? fault.targetParameter ?? '').trim()));

  if (parameterFault) {
    if (/degradation|degrade|scale/.test(key)) {
      return 'parameter_degradation';
    }
    if (/freeze/.test(key)) {
      return 'parameter_freeze';
    }
    if (/random|noise/.test(key)) {
      return 'parameter_random';
    }
    if (/drift/.test(key) || fault.parameters?.rate !== undefined) {
      return 'parameter_drift';
    }
    if (/step/.test(key) || fault.parameters?.target_value !== undefined || fault.parameters?.targetValue !== undefined || fault.parameters?.step_value !== undefined || fault.parameters?.stepValue !== undefined) {
      return 'parameter_step';
    }
    if (/bias|offset|parameter/.test(key) || fault.parameters?.bias !== undefined || fault.parameters?.offset !== undefined) {
      return 'parameter_bias';
    }
  }

  if (/loss|dropout|packet/.test(key)) {
    return 'link_loss';
  }
  if (/delay|jitter/.test(key)) {
    return 'link_delay';
  }
  if (/stuck|freeze|lock/.test(key)) {
    return 'signal_stuck';
  }
  if (/data_cutoff|disconnect|cutoff/.test(key)) {
    return 'signal_cutoff';
  }
  if (/noise/.test(key)) {
    return 'noise_increase';
  }
  if (/attenuation|attenuate/.test(key)) {
    return 'signal_attenuation';
  }
  if (/efficiency/.test(key)) {
    return 'motor_efficiency_loss';
  }
  if (/physical_parameter_step|parameter_step/.test(key)) {
    return 'parameter_step';
  }
  if (/physical_parameter_drift|parameter_drift/.test(key)) {
    return 'parameter_drift';
  }
  if (/physical_parameter_bias|parameter_bias|parameter_scale/.test(key)) {
    return 'parameter_bias';
  }
  if (/bias|offset|drift|step|sensor_additive/.test(key)) {
    return 'sensor_bias';
  }

  return key || 'sensor_bias';
}

/**
 * 规范化故障参数（normalizeFaultParameters）。
 * @param fault 故障；省略时使用 {}。
 * 返回路径：parameters。
 * 分支条件：bias !== ''；满足时进入对应处理路径。
 * 分支条件：targetValue !== ''；满足时进入对应处理路径。
 * 后续分支条件：driftRate !== ''；按函数中的先后顺序参与处理。
 * 后续分支条件：amplitude !== ''；按函数中的先后顺序参与处理。
 * 后续分支条件：delaySteps !== ''；按函数中的先后顺序参与处理。
 * 成员写入：parameters.bias、parameters.targetValue、parameters.rate、parameters.amplitude、parameters.delaySteps、parameters.efficiency、parameters.scale、parameters.attenuation_db、parameters.seed、parameters.std；调用时需考虑这些状态变更。
 */
function normalizeFaultParameters(fault = {}) {
  /**
   * Normalize fault parameters.
   * Return case: the parameters value.
   * Updates member state: parameters.bias, parameters.targetValue, parameters.rate.
   * Updates member state: parameters.amplitude, parameters.delaySteps, parameters.efficiency.
   * Updates member state: parameters.scale, parameters.attenuation_db, parameters.seed.
   * Delegates to firstPresent, sanitizeNumber.
   */
  const parameters = { ...(fault.parameters ?? {}) };
  const bias = firstPresent(parameters.bias, parameters.offset, parameters.delta_p, fault.bias, fault.offset);
  if (bias !== '') {
    parameters.bias = sanitizeNumber(bias, 0);
  }
  const targetValue = firstPresent(
    parameters.targetValue,
    parameters.target_value,
    parameters.value,
    parameters.stepValue,
    parameters.step_value,
    parameters.step,
    parameters.delta_p
  );
  if (targetValue !== '') {
    parameters.targetValue = sanitizeNumber(targetValue, 0);
  }
  const driftRate = firstPresent(parameters.rate, parameters.driftRate);
  if (driftRate !== '') {
    parameters.rate = sanitizeNumber(driftRate, 0);
  }
  const amplitude = firstPresent(parameters.amplitude, parameters.std);
  if (amplitude !== '') {
    parameters.amplitude = sanitizeNumber(amplitude, 0.1);
  }
  const delaySteps = firstPresent(parameters.delaySteps, parameters.delay_steps);
  if (delaySteps !== '') {
    parameters.delaySteps = Math.max(0, Math.trunc(sanitizeNumber(delaySteps, 1)));
  }
  const efficiency = firstPresent(parameters.efficiency, parameters.scale);
  if (efficiency !== '') {
    parameters.efficiency = sanitizeNumber(efficiency, 0.5);
  }
  if (parameters.scale !== undefined) {
    parameters.scale = sanitizeNumber(parameters.scale, 1);
  }
  if (parameters.attenuation_db !== undefined || parameters.attenuationDb !== undefined) {
    parameters.attenuation_db = Math.max(0, sanitizeNumber(firstPresent(parameters.attenuation_db, parameters.attenuationDb), 0));
  }
  if (parameters.seed !== undefined) {
    parameters.seed = sanitizeNumber(parameters.seed, 1);
  }
  if (parameters.std !== undefined) {
    parameters.std = Math.max(0, sanitizeNumber(parameters.std, 0));
  }
  const value = firstPresent(parameters.value, parameters.hold_value, parameters.lock_value, parameters.fault_value);
  if (value !== '') {
    parameters.value = sanitizeNumber(value, 0);
  }
  return parameters;
}

/**
 * 规范化故障参数键（normalizeFaultParameterKey）。
 * @param fault 故障；省略时使用 {}。
 * 返回路径：explicit。
 * 返回路径：match ? match[1] : ''。
 * 分支条件：explicit；满足时进入对应处理路径。
 */
function normalizeFaultParameterKey(fault = {}) {
  /**
   * Normalize fault parameter key.
   * Return case: the explicit value.
   * Return case: match[1] or "".
   * Early exit when explicit: the explicit value.
   * Delegates to normalizeParameterTargetField, targetField.match.
   */
  const explicit = String(fault.parameterKey ?? fault.targetParameter ?? '').trim();
  if (explicit) {
    return explicit;
  }
  const targetField = normalizeParameterTargetField(fault.targetField);
  const match = targetField.match(/^params\.([A-Za-z_$][\w$]*)$/);
  return match ? match[1] : '';
}

/**
 * 规范化故障实例（normalizeFaultInstance）。
 * @param fault 故障；省略时使用 {}。
 * @param index 索引；省略时使用 0。
 * 返回字段：faultId（故障标识）、faultType（故障类型）、targetId（目标标识）、targetField（目标字段）、parameterKey（参数键）、enabled（启用）、startTime（启动时间）、duration（持续时间）、parameters（参数）。
 */
function normalizeFaultInstance(fault = {}, index = 0) {
  /**
   * Normalize fault instance.
   * Return case: an object with faultId, faultType, targetId, targetField, parameterKey, enabled, startTime, duration, parameters; spread fields preserve the supplied base record.
   * Delegates to normalizeFaultParameters, firstPresent, normalizeFaultType.
   * Delegates to normalizeParameterTargetField, normalizeFaultParameterKey, sanitizeNumber.
   */
  const parameters = normalizeFaultParameters(fault);
  const faultTypeId = String(firstPresent(fault.faultTypeId, fault.modelId, fault.faultModelId, fault.faultType));
  const targetId = String(firstPresent(fault.targetId, fault.targetNodeId, fault.targetEdgeId));
  const slotId = String(firstPresent(fault.slotId, fault.targetSlotId));
  const fallbackId = [faultTypeId || 'fault', targetId, slotId].filter(Boolean).join('::') || `fault-${index + 1}`;

  return {
    ...fault,
    faultId: String(firstPresent(fault.faultId, fault.instanceId, fault.id, fallbackId)),
    faultType: normalizeFaultType(fault),
    targetId,
    targetField: normalizeParameterTargetField(fault.targetField),
    parameterKey: normalizeFaultParameterKey(fault),
    enabled: fault.enabled ?? fault.active !== false,
    startTime: sanitizeNumber(firstPresent(fault.startTime, fault.start, parameters.start), 0),
    duration: sanitizeNumber(firstPresent(fault.duration, parameters.duration), 0),
    parameters
  };
}

/**
 * 判断激活状态故障实例（isActiveFaultInstance）。
 * @param fault 故障；省略时使用 {}。
 * 返回路径：fault.active !== false && fault.enabled !== false。
 */
function isActiveFaultInstance(fault = {}) {
  /**
   * Determine active fault instance.
   * Return case: fault.active !== false && fault.enabled !== false.
   */
  return fault.active !== false && fault.enabled !== false;
}

/**
 * 示波器通道名称（scopeChannelName）。
 * @param portIndex 端口索引。
 * 返回路径：`ch${index + 1}`。
 */
function scopeChannelName(portIndex) {
  /**
   * Coordinate scope channel name.
   * Return case: formatted text assembled from the current values.
   * Delegates to sanitizeNumber.
   */
  const index = Math.max(0, Math.trunc(sanitizeNumber(portIndex, 0)));
  return `ch${index + 1}`;
}

/**
 * 通道端口索引（channelPortIndex）。
 * @param channel 通道。
 * 返回路径：match ? Math.max(0, Number(match[1]) - 1) : 0。
 */
function channelPortIndex(channel) {
  /**
   * Coordinate channel port index.
   * Return case: the result of Math.max or 0.
   */
  const match = String(channel ?? '').trim().toLowerCase().match(/^ch(\d+)$/);
  return match ? Math.max(0, Number(match[1]) - 1) : 0;
}

/**
 * 通道名称从点（channelNameFromPoint）。
 * @param point 点；省略时使用 {}。
 * 返回路径：`ch${Math.max(1, Number(idMatch[1]))}`。
 * 返回路径：String(point.channel ?? 'ch1').trim().toLowerCase() || 'ch1'。
 * 分支条件：idMatch；满足时进入对应处理路径。
 */
function channelNameFromPoint(point = {}) {
  /**
   * Coordinate channel name from point.
   * Return case: formatted text assembled from the current values.
   * Return case: String(point.channel ?? 'ch1').trim().toLowerCase() || 'ch1'.
   * Early exit when idMatch: formatted text assembled from the current values.
   */
  const idMatch = String(point.id ?? '').trim().toLowerCase().match(/\.ch(\d+)$/);
  if (idMatch) {
    return `ch${Math.max(1, Number(idMatch[1]))}`;
  }
  return String(point.channel ?? 'ch1').trim().toLowerCase() || 'ch1';
}

/**
 * 规范化测量向量索引（normalizeMeasurementVectorIndex）。
 * @param value 值。
 * 返回路径：Number.isFinite(selectedChannel) && selectedChannel > 0 ? selectedChannel - 1 : 0。
 */
function normalizeMeasurementVectorIndex(value) {
  /**
   * Normalize measurement vector index.
   * Return case: selectedChannel - 1 or 0.
   */
  const selectedChannel = Math.trunc(Number(value));
  return Number.isFinite(selectedChannel) && selectedChannel > 0 ? selectedChannel - 1 : 0;
}

/**
 * 向量索引面向示波器通道（vectorIndexForScopeChannel）。
 * @param scopeNode 示波器节点；省略时使用 {}。
 * @param targetPortIndex 目标端口索引。
 * @param edges 连线集合；省略时使用 []。
 * @param nodesById 节点集合按标识；省略时使用 new Map()。
 * 返回路径：null。
 * 返回路径：normalizeMeasurementVectorIndex(scopeNode?.parameters?.[property])。
 * 分支条件：sourcePort?.dataType !== 'vector'；满足时进入对应处理路径。
 */
function vectorIndexForScopeChannel(scopeNode = {}, targetPortIndex, edges = [], nodesById = new Map()) {
  /**
   * Coordinate vector index for scope channel.
   * Return case: null.
   * Return case: the result of normalizeMeasurementVectorIndex.
   * Early exit when sourcePort?.dataType !== 'vector': null.
   * Delegates to edges.find, nodesById.get, normalizeMeasurementVectorIndex.
   */
  const edge = edges.find((item) => (
    item.targetNodeId === scopeNode.id && Number(item.targetPortIndex) === Number(targetPortIndex)
  ));
  const sourceNode = edge ? nodesById.get(edge.sourceNodeId) : null;
  const sourcePort = sourceNode?.outputs?.[Number(edge?.sourcePortIndex) || 0];
  if (sourcePort?.dataType !== 'vector') {
    return null;
  }
  const property = Number(targetPortIndex) === 1 ? 'vectorChannelCh2' : 'vectorChannelCh1';
  return normalizeMeasurementVectorIndex(scopeNode?.parameters?.[property]);
}

/**
 * 规范化测量点（normalizeMeasurementPoint）。
 * @param point 点；省略时使用 {}。
 * @param edges 连线集合；省略时使用 []。
 * 返回字段：id（标识）、scopeNodeId（示波器节点标识）、channel（通道）、targetPortIndex（目标端口索引）。
 */
function normalizeMeasurementPoint(point = {}, edges = []) {
  /**
   * Normalize measurement point.
   * Return case: an object with id, scopeNodeId, channel, targetPortIndex; spread fields preserve the supplied base record.
   * Delegates to channelNameFromPoint, channelPortIndex, edges.find.
   * Delegates to scopeChannelName.
   */
  const scopeNodeId = String(point.scopeNodeId);
  const channel = channelNameFromPoint(point);
  const byChannel = channelPortIndex(channel);
  const targetPortIndex = edges.find((edge) => (
    edge.targetNodeId === scopeNodeId && edge.targetPortIndex === byChannel
  ))?.targetPortIndex ?? byChannel;

  return {
    ...point,
    id: String(point.id ?? `${scopeNodeId}.${scopeChannelName(targetPortIndex)}`),
    scopeNodeId,
    channel: scopeChannelName(targetPortIndex),
    targetPortIndex
  };
}

/**
 * 构建测量点集合（buildMeasurementPoints）。
 * @param state 状态。
 * @param nodes 节点集合。
 * @param edges 连线集合。
 * 返回路径：[...pointsById.values()]。
 */
function buildMeasurementPoints(state, nodes, edges) {
  /**
   * Build measurement points.
   * Return case: an array of 1 entries.
   * Delegates to nodes.filter, nodes.map, state.measurementPoints.filter.
   * Delegates to explicitPoints.map, edges.filter, pointsById.values.
   */
  const scopeNodeIds = new Set(nodes.filter((node) => node.type === 'instrument_scope').map((node) => node.id));
  const scopeNodes = new Map(nodes.filter((node) => node.type === 'instrument_scope').map((node) => [node.id, node]));
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const explicitPoints = Array.isArray(state.measurementPoints)
    ? state.measurementPoints
      .filter((point) => scopeNodeIds.has(String(point?.scopeNodeId)))
      .map((point) => {
        /**
         * Callback within buildMeasurementPoints for the enclosing operation.
         * @param point Measurement-point metadata.
         * @returns the normalized value or an object with vectorIndex; spread fields preserve the supplied base record.
         * Delegates to normalizeMeasurementPoint, vectorIndexForScopeChannel, scopeNodes.get.
         */
        const normalized = normalizeMeasurementPoint(point, edges);
        const vectorIndex = point.vectorIndex == null
          ? vectorIndexForScopeChannel(scopeNodes.get(normalized.scopeNodeId), normalized.targetPortIndex, edges, nodesById)
          : Math.max(0, Math.trunc(Number(point.vectorIndex) || 0));
        return vectorIndex === null ? normalized : { ...normalized, vectorIndex };
      })
    : [];
  const pointsById = new Map(explicitPoints.map((point) => [String(point.id ?? ''), point]));

  edges
    .filter((edge) => scopeNodeIds.has(edge.targetNodeId))
    .forEach((edge) => {
      /**
       * Callback within buildMeasurementPoints for the enclosing operation.
       * @param edge Connection record joining source and target ports.
       * Updates member state: pointsById.
       * Delegates to scopeChannelName, pointsById.has, scopeNodes.get.
       */
      const channel = scopeChannelName(edge.targetPortIndex);
      const id = `${edge.targetNodeId}.${channel}`;
      if (!pointsById.has(id)) {
        const scopeNode = scopeNodes.get(edge.targetNodeId);
        const vectorIndex = vectorIndexForScopeChannel(scopeNode, edge.targetPortIndex, edges, nodesById);
        pointsById.set(id, {
          id,
          scopeNodeId: edge.targetNodeId,
          channel,
          ...(vectorIndex === null ? {} : { vectorIndex })
        });
      }
    });

  return [...pointsById.values()];
}

/**
 * configured诊断点集合（configuredDiagnosticPoints）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：[ ...(Array.isArray(state.manualDiagnosticTestPoints) ? state.manualDiagnosticTestPoints : []), ...(Array.isArray(state.。
 */
function configuredDiagnosticPoints(state = {}) {
  /**
   * Coordinate configured diagnostic points.
   * Return case: an array of 5 entries.
   */
  return [
    ...(Array.isArray(state.manualDiagnosticTestPoints) ? state.manualDiagnosticTestPoints : []),
    ...(Array.isArray(state.diagnosticTestPoints) ? state.diagnosticTestPoints : []),
    ...(Array.isArray(state.testPoints) ? state.testPoints : []),
    ...(Array.isArray(state.diagnosticModel?.testPoints) ? state.diagnosticModel.testPoints : []),
    ...(Array.isArray(state.activeModelPackage?.diagnosticModel?.testPoints)
      ? state.activeModelPackage.diagnosticModel.testPoints
      : [])
  ];
}

/**
 * trace点连线标识（tracePointEdgeId）。
 * @param point 点；省略时使用 {}。
 * 返回路径：String( point.edgeId ?? point.edgeID ?? point.targetEdgeId ?? point.targetId ?? '' ).trim()。
 */
function tracePointEdgeId(point = {}) {
  /**
   * Coordinate trace point edge id.
   * Return case: String( point.edgeId ?? point.edgeID ?? point.targetEdgeId ?? point.targetId ?? '' ).trim().
   */
  return String(
    point.edgeId
    ?? point.edgeID
    ?? point.targetEdgeId
    ?? point.targetId
    ?? ''
  ).trim();
}

/**
 * 构建Reported节点标识集合（buildReportedNodeIds）。
 * @param state 状态。
 * @param nodes 节点集合。
 * @param edges 连线集合。
 * @param edgeIdMap 连线标识映射。
 * 返回路径：[...selected]。
 */
function buildReportedNodeIds(state, nodes, edges, edgeIdMap) {
  // Component traces are intentionally restricted to consumers that are
  // visible outside the simulation engine.  Diagnostic test points can be
  // attached to ordinary signal wires, so they must be included alongside
  // display consoles and measurement instruments.
  /**
   * Build reported node ids.
   * Return case: an array of 1 entries.
   * Delegates to nodes.map, nodes.filter, edges.forEach.
   * Delegates to configuredDiagnosticPoints, points.map, points.forEach.
   */
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const instrumentTypes = new Set([
    'instrument_scope',
    'instrument_spectrum',
    'instrument_logger',
    'instrument_multimeter'
  ]);
  const selected = new Set(nodes
    .filter((node) => node.type === 'display_console')
    .map((node) => node.id));

  edges.forEach((edge) => {
    /**
     * Callback for edges.forEach within buildReportedNodeIds.
     * @param edge Connection record joining source and target ports.
     * Updates member state: selected.
     * Delegates to nodesById.get, instrumentTypes.has, selected.add.
     */
    const target = nodesById.get(edge.targetNodeId);
    if (edge.lineType !== 'power' && (target?.type === 'display_console' || instrumentTypes.has(target?.type))) {
      selected.add(edge.sourceNodeId);
    }
  });

  const points = configuredDiagnosticPoints(state);
  const pointEdgeIds = new Set(points.map(tracePointEdgeId).filter(Boolean));
  const flattenedPointEdgeIds = new Set([...pointEdgeIds].map((id) => edgeIdMap.get(id) ?? id));
  edges.forEach((edge) => {
    /**
     * Callback for edges.forEach within buildReportedNodeIds.
     * @param edge Connection record joining source and target ports.
     * Updates member state: selected.
     * Delegates to flattenedPointEdgeIds.has, selected.add.
     */
    if (flattenedPointEdgeIds.has(edge.id) && edge.lineType !== 'power') {
      selected.add(edge.sourceNodeId);
    }
  });

  points.forEach((point) => {
    /**
     * Callback for points.forEach within buildReportedNodeIds.
     * @param point Measurement-point metadata.
     * Updates member state: selected.
     * Delegates to nodesById.has, selected.add.
     */
    const sourceNodeId = String(point?.measurementSourceNodeId ?? point?.sourceNodeId ?? point?.nodeId ?? '').trim();
    if (nodesById.has(sourceNodeId)) {
      selected.add(sourceNodeId);
    }
  });

  return [...selected];
}

/**
 * 端点键（endpointKey）。
 * @param direction 方向。
 * @param nodeId 节点标识。
 * @param portIndex 端口索引；省略时使用 0。
 * 返回路径：`${direction}:${String(nodeId)}:${Math.max(0, Math.trunc(Number(portIndex) || 0))}`。
 */
function endpointKey(direction, nodeId, portIndex = 0) {
  /**
   * Coordinate endpoint key.
   * Return case: formatted text assembled from the current values.
   */
  return `${direction}:${String(nodeId)}:${Math.max(0, Math.trunc(Number(portIndex) || 0))}`;
}

/**
 * 解析端点键（parseEndpointKey）。
 * @param key 键。
 * 返回字段：direction（direction）、nodeId（节点标识）、portIndex（端口索引）。
 */
function parseEndpointKey(key) {
  /**
   * Parse endpoint key.
   * Return case: an object with direction, nodeId, portIndex.
   * Updates member state: parts.
   * Delegates to parts.pop, parts.join.
   */
  const [direction, ...parts] = String(key).split(':');
  const portIndex = Number(parts.pop());
  return {
    direction,
    nodeId: parts.join(':'),
    portIndex: Math.max(0, Math.trunc(Number(portIndex) || 0))
  };
}

/**
 * 子系统接口（subsystemInterface）。
 * @param node 节点。
 * @param role 角色。
 * 返回路径：Array.isArray(items) ? items : []。
 */
function subsystemInterface(node, role) {
  /**
   * Coordinate subsystem interface.
   * Return case: the items value or an empty array.
   */
  const items = node?.props?.interface?.[role];
  return Array.isArray(items) ? items : [];
}

/**
 * boundary节点面向接口（boundaryNodeForInterface）。
 * @param canvas 画布。
 * @param role 角色。
 * @param item 项。
 * @param index 索引。
 * 返回路径：boundaries.find((node) => Number(node?.props?.order) === index) ?? boundaries.find((node) => String(node?.props?.interfa。
 */
function boundaryNodeForInterface(canvas, role, item, index) {
  /**
   * Coordinate boundary node for interface.
   * Return case: boundaries.find((node) => Number(node?.props?.order) === index) ?? boundaries.find((node) => String(.
   * Delegates to boundaries.find.
   */
  const type = role === 'inputs' ? 'subsystem_in_port' : 'subsystem_out_port';
  const boundaries = (canvas?.nodes ?? []).filter((node) => node?.type === type);
  return boundaries.find((node) => Number(node?.props?.order) === index)
    ?? boundaries.find((node) => String(node?.props?.interfacePortId ?? '') === String(item?.id ?? ''));
}

/**
 * reachable画布记录集合（reachableCanvasRecords）。
 * @param state 状态；省略时使用 {}。
 * 返回路径：[{ id: state.rootCanvasId || 'canvas-root', nodes: state.modelNodes ?? state.nodes ?? [], edges: state.modelEdges ?? sta。
 * 返回路径：[]。
 * 分支条件：!canvases；满足时进入对应处理路径。
 * 分支条件：!rootCanvasId；满足时进入对应处理路径。
 */
function reachableCanvasRecords(state = {}) {
  /**
   * Coordinate reachable canvas records.
   * Return case: an array of 1 entries.
   * Return case: an empty array.
   * Return case: the records value.
   * Early exit when !canvases: an array of 1 entries.
   * Early exit when !rootCanvasId: an empty array.
   * Delegates to visit.
   */
  const canvases = state.canvases && typeof state.canvases === 'object' ? state.canvases : null;
  if (!canvases) {
    return [{
      id: state.rootCanvasId || 'canvas-root',
      nodes: state.modelNodes ?? state.nodes ?? [],
      edges: state.modelEdges ?? state.edges ?? []
    }];
  }
  const rootCanvasId = canvases[state.rootCanvasId]
    ? state.rootCanvasId
    : canvases['canvas-root']
      ? 'canvas-root'
      : Object.keys(canvases)[0];
  if (!rootCanvasId) return [];

  const records = [];
  const visited = new Set();
  /**
   * 遍历（visit）。
   * @param canvasId 画布标识。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!canvasId || visited.has(canvasId) || !canvases[canvasId]；满足时进入对应处理路径。
   */
  const visit = (canvasId) => {
    /**
     * Coordinate visit.
     * @param canvasId Stable identifier of the canvas record.
     * @returns undefined.
     * Early exit when !canvasId || visited.has(canvasId) || !canvases[canvasId]: undefined.
     * Updates member state: visited, records.
     * Delegates to visited.has, visited.add, records.push.
     */
    if (!canvasId || visited.has(canvasId) || !canvases[canvasId]) return;
    visited.add(canvasId);
    const canvas = canvases[canvasId];
    records.push(canvas);
    (canvas.nodes ?? [])
      .filter((node) => node?.type === 'subsystem_block')
      .forEach((node) => visit(node.targetCanvasId));
  };
  visit(rootCanvasId);
  return records;
}

/**
 * 子系统导出上下文（subsystemExportContext）。
 * @param state 状态；省略时使用 {}。
 * @param reservedIds reserved标识集合；省略时使用 new Set()。
 * 返回路径：context。
 * 分支条件：!state.includeSubsystemNodes || !state.canvases || typeof state.canvases !== 'object'；满足时进入对应处理路径。
 */
function subsystemExportContext(state = {}, reservedIds = new Set()) {
  /**
   * Coordinate subsystem export context.
   * Return case: the context value.
   * Early exit when !state.includeSubsystemNodes || !state.canvases || typeof state.canvases !== 'object': the context value.
   * Delegates to visit.
   */
  const context = {
    nodes: [],
    nodeSubsystemPaths: new Map(),
    resultIdBySubsystemNodeId: new Map()
  };
  if (!state.includeSubsystemNodes || !state.canvases || typeof state.canvases !== 'object') return context;

  const rootCanvasId = state.canvases[state.rootCanvasId]
    ? state.rootCanvasId
    : state.canvases['canvas-root']
      ? 'canvas-root'
      : Object.keys(state.canvases)[0];
  const visited = new Set();
  /**
   * reserve结果标识（reserveResultId）。
   * @param node 节点。
   * 返回路径：''。
   * 返回路径：id。
   * 分支条件：!baseId；满足时进入对应处理路径。
   */
  const reserveResultId = (node) => {
    /**
     * Coordinate reserve result id.
     * @param node Component or canvas-node record.
     * @returns "".
     * @returns the id value.
     * Early exit when !baseId: "".
     * Updates member state: reservedIds, context.resultIdBySubsystemNodeId, context.nodes.
     * Delegates to reservedIds.has, reservedIds.add, context.resultIdBySubsystemNodeId.set.
     * Delegates to context.nodes.push.
     */
    const internalId = String(node?.id ?? '').trim();
    const baseId = String(node?.props?.subsystemId ?? '').trim() || internalId;
    if (!baseId) return '';
    let id = baseId;
    let suffix = 2;
    while (reservedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    reservedIds.add(id);
    context.resultIdBySubsystemNodeId.set(internalId, id);
    context.nodes.push({
      id,
      name: String(node.props?.name ?? node.name ?? id),
      type: 'subsystem_block',
      parameters: {},
      inputs: [],
      outputs: []
    });
    return id;
  };
  /**
   * 遍历（visit）。
   * @param canvasId 画布标识。
   * @param subsystemPath 子系统路径；省略时使用 []。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!canvasId || visited.has(canvasId) || !state.canvases[canvasId]；满足时进入对应处理路径。
   */
  const visit = (canvasId, subsystemPath = []) => {
    /**
     * Coordinate visit.
     * @param canvasId Stable identifier of the canvas record.
     * @param subsystemPath Subsystem path supplied by the caller. Defaults to [].
     * @returns undefined.
     * Early exit when !canvasId || visited.has(canvasId) || !state.canvases[canvasId]: undefined.
     * Updates member state: visited.
     * Delegates to visited.has, visited.add, nodes.forEach.
     * Delegates to nodes.filter.
     */
    if (!canvasId || visited.has(canvasId) || !state.canvases[canvasId]) return;
    visited.add(canvasId);
    const canvas = state.canvases[canvasId];
    const nodes = Array.isArray(canvas?.nodes) ? canvas.nodes : [];
    nodes.forEach((node) => {
      if (node?.id) context.nodeSubsystemPaths.set(String(node.id), [...subsystemPath]);
    });
    nodes.filter((node) => node?.type === 'subsystem_block').forEach((node) => {
      reserveResultId(node);
      visit(node.targetCanvasId, [...subsystemPath, String(node.id)]);
    });
  };
  visit(rootCanvasId, []);
  return context;
}

/**
 * remap子系统Boundary连线（remapSubsystemBoundaryEdge）。
 * @param edge 连线。
 * @param context 上下文。
 * 返回字段：sourceNodeId（源节点标识）、targetNodeId（目标节点标识）。
 */
function remapSubsystemBoundaryEdge(edge, context) {
  /**
   * Coordinate remap subsystem boundary edge.
   * Return case: an object with sourceNodeId, targetNodeId; spread fields preserve the supplied base record.
   * Delegates to context.nodeSubsystemPaths.get, context.resultIdBySubsystemNodeId.get.
   */
  const sourcePath = context.nodeSubsystemPaths.get(String(edge?.sourceNodeId)) ?? [];
  const targetPath = context.nodeSubsystemPaths.get(String(edge?.targetNodeId)) ?? [];
  let commonLength = 0;
  while (commonLength < sourcePath.length
    && commonLength < targetPath.length
    && sourcePath[commonLength] === targetPath[commonLength]) {
    commonLength += 1;
  }
  const sourceSubsystemNodeId = sourcePath[commonLength];
  const targetSubsystemNodeId = targetPath[commonLength];
  return {
    ...edge,
    sourceNodeId: sourceSubsystemNodeId
      ? (context.resultIdBySubsystemNodeId.get(sourceSubsystemNodeId) ?? edge.sourceNodeId)
      : edge.sourceNodeId,
    targetNodeId: targetSubsystemNodeId
      ? (context.resultIdBySubsystemNodeId.get(targetSubsystemNodeId) ?? edge.targetNodeId)
      : edge.targetNodeId
  };
}

/**
 * remap子系统BoundaryReferences（remapSubsystemBoundaryReferences）。
 * @param state 状态；省略时使用 {}。
 * @param records 记录集合；省略时使用 []。
 * 返回路径：records。
 * 返回路径：records.map((record) => { const originalEdgeId = String(record?.edgeId ?? record?.edgeID ?? record?.targetEdgeId ?? reco。
 * 分支条件：!state.includeSubsystemNodes || !Array.isArray(records)；满足时进入对应处理路径。
 */
export function remapSubsystemBoundaryReferences(state = {}, records = []) {
  /**
   * Coordinate remap subsystem boundary references.
   * Return case: the records value.
   * Return case: the mapped collection.
   * Early exit when !state.includeSubsystemNodes || !Array.isArray(records): the records value.
   * Delegates to flattenSubsystemGraph, flattened.nodes.map, subsystemExportContext.
   * Delegates to flattened.edges.map, records.map.
   */
  if (!state.includeSubsystemNodes || !Array.isArray(records)) return records;
  const flattened = flattenSubsystemGraph(state);
  const reservedIds = new Set(flattened.nodes.map((node) => String(node.id)));
  const context = subsystemExportContext(state, reservedIds);
  const edgesById = new Map(flattened.edges
    .map((edge) => remapSubsystemBoundaryEdge(edge, context))
    .map((edge) => [String(edge.id), edge]));

  return records.map((record) => {
    /**
     * Callback for records.map within remapSubsystemBoundaryReferences.
     * @param record Record supplied by the caller.
     * @returns an object with ; spread fields preserve the supplied base record.
     * @returns the next value.
     * Early exit when !edge: an object with ; spread fields preserve the supplied base record.
     * Delegates to flattened.edgeIdMap.get, edgesById.get.
     */
    const originalEdgeId = String(record?.edgeId ?? record?.edgeID ?? record?.targetEdgeId ?? record?.targetId ?? '');
    const lookupEdgeId = flattened.edgeIdMap.get(originalEdgeId) ?? originalEdgeId;
    const edge = edgesById.get(lookupEdgeId);
    if (!edge) return { ...record };
    const next = { ...record };
    ['measurementSourceNodeId', 'sourceNodeId', 'sourceDeviceId'].forEach((key) => {
      if (Object.hasOwn(next, key)) next[key] = edge.sourceNodeId;
    });
    ['measurementTargetNodeId', 'targetNodeId', 'targetDeviceId'].forEach((key) => {
      if (Object.hasOwn(next, key)) next[key] = edge.targetNodeId;
    });
    return next;
  });
}

/**
 * flattened连线标识（flattenedEdgeId）。
 * @param pathEdges 路径连线集合。
 * @param usedIds used标识集合。
 * 返回路径：id。
 */
function flattenedEdgeId(pathEdges, usedIds) {
  /**
   * Coordinate flattened edge id.
   * Return case: the id value.
   * Updates member state: usedIds.
   * Delegates to pathEdges.find, usedIds.has, usedIds.add.
   */
  const preferred = pathEdges.find((edge) => !edge?.subsystemBoundaryMapping)?.id
    || pathEdges[0]?.id
    || 'flattened-edge';
  let id = String(preferred);
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `${preferred}::flat-${suffix}`;
    suffix += 1;
  }
  usedIds.add(id);
  return id;
}

/**
 * flattened连线标签（flattenedEdgeLabel）。
 * @param pathEdges 路径连线集合。
 * @param fallbackId 回退值标识。
 * 返回路径：String(edge?.label ?? edge?.name ?? edge?.signalId ?? fallbackId)。
 */
function flattenedEdgeLabel(pathEdges, fallbackId) {
  /**
   * Coordinate flattened edge label.
   * Return case: the result of String.
   * Delegates to pathEdges.find.
   */
  const edge = pathEdges.find(item => item?.label || item?.name || item?.signalId);
  return String(edge?.label ?? edge?.name ?? edge?.signalId ?? fallbackId);
}

/**
 * flattened连线类型（flattenedLineType）。
 * @param pathEdges 路径连线集合。
 * 返回路径：'power'。
 * 返回路径：'can'。
 * 分支条件：pathEdges.some((edge) => edge?.lineType === 'power')；满足时进入对应处理路径。
 * 分支条件：pathEdges.some((edge) => edge?.lineType === 'can')；满足时进入对应处理路径。
 */
function flattenedLineType(pathEdges) {
  /**
   * Coordinate flattened line type.
   * Return case: "power".
   * Return case: "can".
   * Return case: "normal".
   * Early exit when pathEdges.some((edge) => edge?.lineType === 'power'): "power".
   * Early exit when pathEdges.some((edge) => edge?.lineType === 'can'): "can".
   * Delegates to pathEdges.some.
   */
  if (pathEdges.some((edge) => edge?.lineType === 'power')) return 'power';
  if (pathEdges.some((edge) => edge?.lineType === 'can')) return 'can';
  return 'normal';
}

/**
 * 展平子系统图（flattenSubsystemGraph）。
 * @param state 状态；省略时使用 {}。
 * 返回字段：nodes（节点集合）、edges（连线集合）、edgeIdMap（连线标识映射）。
 */
function flattenSubsystemGraph(state = {}) {
  /**
   * Coordinate flatten subsystem graph.
   * Return case: an object with nodes, edges, edgeIdMap.
   * Delegates to reachableCanvasRecords, canvases.flatMap, allNodes.filter.
   * Delegates to executableNodes.map, allEdges.forEach, canvases.forEach.
   * Delegates to executableNodes.forEach.
   */
  const canvases = reachableCanvasRecords(state);
  const allNodes = canvases.flatMap((canvas) => Array.isArray(canvas?.nodes) ? canvas.nodes : []);
  const allEdges = canvases.flatMap((canvas) => Array.isArray(canvas?.edges) ? canvas.edges : []);
  const nodeById = new Map(allNodes.filter((node) => node?.id).map((node) => [String(node.id), node]));
  const executableNodes = allNodes.filter((node) => node?.id && SUPPORTED_NODE_TYPES.has(node.type));
  const executableNodeIds = new Set(executableNodes.map((node) => String(node.id)));
  const adjacency = new Map();
  /**
   * 添加Transition（addTransition）。
   * @param from 从。
   * @param to 转换为。
   * @param pathEdges 路径连线集合；省略时使用 []。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：!from || !to；满足时进入对应处理路径。
   */
  const addTransition = (from, to, pathEdges = []) => {
    /**
     * Add transition.
     * @param from From supplied by the caller.
     * @param to To supplied by the caller.
     * @param pathEdges Path edges supplied by the caller. Defaults to [].
     * @returns undefined.
     * Early exit when !from || !to: undefined.
     * Updates member state: transitions, adjacency.
     * Delegates to adjacency.get, transitions.push, adjacency.set.
     */
    if (!from || !to) return;
    const transitions = adjacency.get(from) ?? [];
    transitions.push({ to, pathEdges });
    adjacency.set(from, transitions);
  };

  allEdges.forEach((edge) => {
    /**
     * Callback for allEdges.forEach within flattenSubsystemGraph.
     * @param edge Connection record joining source and target ports.
     * @returns undefined.
     * Early exit when !nodeById.has(String(edge?.sourceNodeId)) || !nodeById.has(String(edge?.targetNodeId)): undefined.
     * Delegates to nodeById.has, addTransition, endpointKey.
     */
    if (!nodeById.has(String(edge?.sourceNodeId)) || !nodeById.has(String(edge?.targetNodeId))) return;
    addTransition(
      endpointKey('out', edge.sourceNodeId, edge.sourcePortIndex),
      endpointKey('in', edge.targetNodeId, edge.targetPortIndex),
      [edge]
    );
  });

  canvases.forEach((canvas) => {
    /**
     * Callback for canvases.forEach within flattenSubsystemGraph.
     * @param canvas Canvas supplied by the caller.
     */
    (canvas?.nodes ?? []).filter((node) => node?.type === 'subsystem_block').forEach((subsystemNode) => {
      /**
       * Callback within flattenSubsystemGraph for the enclosing operation.
       * @param subsystemNode Subsystem node supplied by the caller.
       * @returns undefined.
       * Early exit when !childCanvas: undefined.
       * Delegates to subsystemInterface.
       */
      const childCanvas = state.canvases?.[subsystemNode.targetCanvasId];
      if (!childCanvas) return;
      subsystemInterface(subsystemNode, 'inputs').forEach((item, index) => {
        /**
         * Callback within flattenSubsystemGraph for the enclosing operation.
         * @param item Item supplied by the caller.
         * @param index Zero-based position in the current sequence.
         * Delegates to boundaryNodeForInterface, addTransition, endpointKey.
         */
        const boundary = boundaryNodeForInterface(childCanvas, 'inputs', item, index);
        if (boundary) {
          addTransition(endpointKey('in', subsystemNode.id, index), endpointKey('out', boundary.id, 0));
        } else if (item?.componentNodeId) {
          addTransition(
            endpointKey('in', subsystemNode.id, index),
            endpointKey('in', item.componentNodeId, item.componentPortIndex)
          );
        }
      });
      subsystemInterface(subsystemNode, 'outputs').forEach((item, index) => {
        /**
         * Callback within flattenSubsystemGraph for the enclosing operation.
         * @param item Item supplied by the caller.
         * @param index Zero-based position in the current sequence.
         * Delegates to boundaryNodeForInterface, addTransition, endpointKey.
         */
        const boundary = boundaryNodeForInterface(childCanvas, 'outputs', item, index);
        if (boundary) {
          addTransition(endpointKey('in', boundary.id, 0), endpointKey('out', subsystemNode.id, index));
        } else if (item?.componentNodeId) {
          addTransition(
            endpointKey('out', item.componentNodeId, item.componentPortIndex),
            endpointKey('out', subsystemNode.id, index)
          );
        }
      });
    });
  });

  const flattenedEdges = [];
  const usedIds = new Set();
  const edgeIdMap = new Map();
  const connectionIdsBySignature = new Map();
  /**
   * 遍历（walk）。
   * @param source 源。
   * @param currentKey 当前键。
   * @param pathEdges 路径连线集合。
   * @param visited visited。
   * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
   * 分支条件：visited.has(currentKey)；满足时进入对应处理路径。
   * 分支条件：endpoint.direction === 'in' && executableNodeIds.has(endpoint.nodeId)；满足时进入对应处理路径。
   * 后续分支条件：connectionIdsBySignature.has(signature)；按函数中的先后顺序参与处理。
   */
  const walk = (source, currentKey, pathEdges, visited) => {
    /**
     * Coordinate walk.
     * @param source Source record or source value for this operation.
     * @param currentKey Current key supplied by the caller.
     * @param pathEdges Path edges supplied by the caller.
     * @param visited Visited supplied by the caller.
     * @returns undefined.
     * Early exit when visited.has(currentKey): undefined.
     * Updates member state: nextVisited, connectionIdsBySignature, flattenedEdges.
     * Delegates to visited.has, nextVisited.add, parseEndpointKey.
     * Delegates to executableNodeIds.has, connectionIdsBySignature.has, connectionIdsBySignature.get.
     * Delegates to pathEdges.forEach, flattenedEdgeId, connectionIdsBySignature.set.
     */
    if (visited.has(currentKey)) return;
    const nextVisited = new Set(visited);
    nextVisited.add(currentKey);
    const endpoint = parseEndpointKey(currentKey);
    if (endpoint.direction === 'in' && executableNodeIds.has(endpoint.nodeId)) {
      const signature = `${source.nodeId}:${source.portIndex}>${endpoint.nodeId}:${endpoint.portIndex}`;
      if (connectionIdsBySignature.has(signature)) {
        const existingId = connectionIdsBySignature.get(signature);
        pathEdges.forEach((edge) => {
          if (edge?.id) edgeIdMap.set(String(edge.id), existingId);
        });
        return;
      }
      const id = flattenedEdgeId(pathEdges, usedIds);
      connectionIdsBySignature.set(signature, id);
      const flattened = {
        id,
        label: flattenedEdgeLabel(pathEdges, id),
        labelCustomized: pathEdges.some((edge) => edge?.labelCustomized === true),
        sourceNodeId: source.nodeId,
        sourcePortIndex: source.portIndex,
        targetNodeId: endpoint.nodeId,
        targetPortIndex: endpoint.portIndex,
        lineType: flattenedLineType(pathEdges)
      };
      flattenedEdges.push(flattened);
      pathEdges.forEach((edge) => {
        if (edge?.id) edgeIdMap.set(String(edge.id), id);
      });
      return;
    }
    (adjacency.get(currentKey) ?? []).forEach((transition) => {
      walk(source, transition.to, [...pathEdges, ...transition.pathEdges], nextVisited);
    });
  };

  executableNodes.forEach((node) => {
    /**
     * Callback for executableNodes.forEach within flattenSubsystemGraph.
     * @param node Component or canvas-node record.
     * Delegates to adjacency.keys.
     */
    const nodeId = String(node.id);
    [...adjacency.keys()]
      .filter((key) => {
        const endpoint = parseEndpointKey(key);
        return endpoint.direction === 'out' && endpoint.nodeId === nodeId;
      })
      .forEach((key) => {
        const endpoint = parseEndpointKey(key);
        walk({ nodeId, portIndex: endpoint.portIndex }, key, [], new Set());
      });
  });

  return { nodes: executableNodes, edges: flattenedEdges, edgeIdMap };
}

/**
 * 可执行故障实例集合（executableFaultInstances）。
 * @param state 状态。
 * @param nodeIds 节点标识集合。
 * @param edgeIds 连线标识集合。
 * @param edgeIdMap 连线标识映射。
 * 返回路径：(Array.isArray(state.faultInstances) ? state.faultInstances : []) .filter(isActiveFaultInstance) .map((fault) => { const。
 */
function executableFaultInstances(state, nodeIds, edgeIds, edgeIdMap) {
  /**
   * Coordinate executable fault instances.
   * Return case: (Array.isArray(state.faultInstances) ? state.faultInstances : []) .filter(isActiveFaultInstance) .ma.
   */
  return (Array.isArray(state.faultInstances) ? state.faultInstances : [])
    .filter(isActiveFaultInstance)
    .map((fault) => {
      /**
       * Callback within executableFaultInstances for the enclosing operation.
       * @param fault Fault supplied by the caller.
       * @returns an object with targetId; spread fields preserve the supplied base record.
       * Delegates to firstPresent, edgeIdMap.get.
       */
      const targetId = String(firstPresent(fault.targetId, fault.targetNodeId, fault.targetEdgeId));
      const remappedTargetId = edgeIdMap.get(targetId) ?? targetId;
      return { ...fault, targetId: remappedTargetId };
    })
    .filter((fault) => nodeIds.has(String(fault.targetId)) || edgeIds.has(String(fault.targetId)))
    .map(normalizeFaultInstance);
}

/**
 * 构建后端可执行包（buildBackendExecutablePackage）。
 * @param state 状态；省略时使用 {}。
 * 返回字段：schemaVersion（结构定义版本）、packageId（包标识）、simulationConfig（仿真配置）、nodes（节点集合）、edges（连线集合）、faultInstances（故障Instances）、measurementPoints（测量点集合）、reportedNodeIds（reported节点标识集合）。
 */
export function buildBackendExecutablePackage(state = {}) {
  /**
   * Build backend executable package.
   * Return case: an object with schemaVersion, packageId, simulationConfig, nodes, edges, faultInstances, measurementPoints, reportedNodeIds.
   * Delegates to flattenSubsystemGraph, flattened.nodes.map, allExecutableNodes.map.
   * Delegates to subsystemExportContext, subsystemContext.resultIdBySubsystemNodeId.entries, subsystemContext.nodes.filter.
   * Delegates to nodes.map, flattened.edges.map, normalizedEdges.map.
   */
  const simulationConfig = state.simulationConfig ?? {};
  const flattened = flattenSubsystemGraph(state);
  const allExecutableNodes = flattened.nodes.map(normalizeNode);
  const reservedNodeIds = new Set(allExecutableNodes.map((node) => node.id));
  const subsystemContext = subsystemExportContext(state, reservedNodeIds);
  const visibleSubsystemResultIds = new Set(
    [...subsystemContext.resultIdBySubsystemNodeId.entries()]
      .filter(([nodeId]) => (
        (subsystemContext.nodeSubsystemPaths.get(String(nodeId)) ?? []).length === 0
      ))
      .map(([, resultId]) => resultId)
  );
  const nodes = [
    // Public result data keeps the executable components visible, including
    // components inside a subsystem. Only subsystem-boundary connections are
    // projected onto the subsystem node; the internal component itself must
    // not disappear from the public device catalogue.
    ...allExecutableNodes,
    ...subsystemContext.nodes.filter((node) => visibleSubsystemResultIds.has(node.id))
  ];
  const nodeIds = new Set(nodes.map((node) => node.id));
  const normalizedEdges = flattened.edges.map(normalizeEdge);
  const presentationEdges = state.includeSubsystemNodes
    ? normalizedEdges.map((edge) => remapSubsystemBoundaryEdge(edge, subsystemContext))
    : normalizedEdges;
  const edges = presentationEdges.filter((edge) => (
    nodeIds.has(String(edge?.sourceNodeId)) && nodeIds.has(String(edge?.targetNodeId))
  ));
  // Infer from executable endpoints: presentation edges can end at a
  // subsystem shell, which has no executable input-port declaration.
  alignSignalGeneratorOutputsWithTargetPorts(nodes, normalizedEdges);
  alignScopeInputsWithConnectedSignals(nodes, edges);
  const edgeIds = new Set(edges.map((edge) => edge.id));
  return {
    schemaVersion: 1,
    packageId: String(state.packageId ?? state.modelPackageId ?? 'frontend-package'),
    simulationConfig: {
      duration: sanitizeNumber(simulationConfig.duration, 10),
      stepSize: sanitizeNumber(simulationConfig.stepSize, 0.1)
    },
    nodes,
    edges,
    faultInstances: executableFaultInstances(state, nodeIds, edgeIds, flattened.edgeIdMap),
    measurementPoints: buildMeasurementPoints(state, nodes, edges),
    reportedNodeIds: buildReportedNodeIds(state, nodes, edges, flattened.edgeIdMap)
  };
}
