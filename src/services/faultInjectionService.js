// 模块定位：src/services/faultInjectionService.js。
// 公开接口：FAULT_LAYER_LABELS、FAULT_RUNTIME_BEHAVIOR_BY_ID、FAULT_PROPAGATION_MODES、FAULT_TARGET_MODULES_BY_ID、getFaultRuntimeBehavior、inferFaultPropagationMode、resolveFaultParameters、isFaultActive、isComplexEnvelopeSample、isComplexEnvelopeVector、isComplexEnvelopeValue、applyComplexEnvelopeFault、applyScalarFault、createInjectedFaultPayload、createFaultBinding、appendFaultBinding、getFaultBindings、hasActiveFaultBinding、applyScalarFaultBindings、applyComplexEnvelopeFaultBindings、findCompatibleFaultTarget、buildFaultPythonModuleSpec、openElectricalFaultImport、openProtocolFaultImport。
/**
 * 故障层标签集合（FAULT_LAYER_LABELS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const FAULT_LAYER_LABELS = Object.freeze({
  // 物理（physical）：映射值为 '物理层'。
  physical: '物理层',
  // 电气（electrical）：映射值为 '电气层'。
  electrical: '电气层',
  // 协议（protocol）：映射值为 '协议层'。
  protocol: '协议层'
});

/**
 * 故障运行态行为按标识（FAULT_RUNTIME_BEHAVIOR_BY_ID）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const FAULT_RUNTIME_BEHAVIOR_BY_ID = Object.freeze({
  // 物理参数偏置（physical_parameter_bias）：映射值为 'parameter_bias'。
  physical_parameter_bias: 'parameter_bias',
  // 物理参数漂移（physical_parameter_drift）：映射值为 'parameter_drift'。
  physical_parameter_drift: 'parameter_drift',
  // 物理参数阶跃（physical_parameter_step）：映射值为 'parameter_step'。
  physical_parameter_step: 'parameter_step',
  // 执行器锁定或失败（actuator_lock_or_failure）：映射值为 'lock'。
  actuator_lock_or_failure: 'lock',
  // 饱和限制（saturation_limit）：映射值为 'saturation'。
  saturation_limit: 'saturation',
  // 传感器加性偏置（sensor_additive_bias）：映射值为 'additive_bias'。
  sensor_additive_bias: 'additive_bias',
  // 故障偏置叠加（fault_bias_overlay）：映射值为 'additive_bias'。
  fault_bias_overlay: 'additive_bias',
  // 传感器缩放失真（sensor_scale_distortion）：映射值为 'scale'。
  sensor_scale_distortion: 'scale',
  // 电气信号衰减（electrical_signal_attenuation）：映射值为 'attenuation'。
  electrical_signal_attenuation: 'attenuation',
  // 噪声增大（noise_increase）：映射值为 'noise'。
  noise_increase: 'noise',
  // 故障噪声注入（fault_noise_injection）：映射值为 'noise'。
  fault_noise_injection: 'noise',
  // 有色噪声（colored_noise）：映射值为 'colored_noise'。
  colored_noise: 'colored_noise',
  // 信号冻结（signal_freeze）：映射值为 'freeze'。
  signal_freeze: 'freeze',
  // 状态跳变或符号翻转（state_jump_or_sign_flip）：映射值为 'jump_or_invert'。
  state_jump_or_sign_flip: 'jump_or_invert',
  // 间歇异常（intermittent_anomaly）：映射值为 'intermittent'。
  intermittent_anomaly: 'intermittent',
  // 固定延迟（fixed_delay）：映射值为 'fixed_delay'。
  fixed_delay: 'fixed_delay',
  // 时间变化延迟（time_varying_delay）：映射值为 'jitter_delay'。
  time_varying_delay: 'jitter_delay',
  // 随机报文丢失（random_packet_loss）：映射值为 'packet_loss'。
  random_packet_loss: 'packet_loss',
  // 突发报文丢失（burst_packet_loss）：映射值为 'burst_loss'。
  burst_packet_loss: 'burst_loss',
  // 数据篡改（data_tamper）：映射值为 'tamper'。
  data_tamper: 'tamper',
  blocking_interrupt: 'interrupt'
});

/**
 * 故障传播MODES（FAULT_PROPAGATION_MODES）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const FAULT_PROPAGATION_MODES = Object.freeze({
  // 本地Only（localOnly）：映射值为 'localOnly'。
  localOnly: 'localOnly',
  // 信号Transform（signalTransform）：映射值为 'signalTransform'。
  signalTransform: 'signalTransform',
  // 参数Influence（parameterInfluence）：映射值为 'parameterInfluence'。
  parameterInfluence: 'parameterInfluence',
  // 协议连线（protocolEdge）：映射值为 'protocolEdge'。
  protocolEdge: 'protocolEdge',
  // derived残差（derivedResidual）：映射值为 'derivedResidual'。
  derivedResidual: 'derivedResidual'
});

/**
 * 故障传播模式值集合（FAULT_PROPAGATION_MODE_VALUES）。
 * 初始值：new Set(Object.values(FAULT_PROPAGATION_MODES))。
 */
const FAULT_PROPAGATION_MODE_VALUES = new Set(Object.values(FAULT_PROPAGATION_MODES));

/**
 * 故障目标模块集合按标识（FAULT_TARGET_MODULES_BY_ID）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const FAULT_TARGET_MODULES_BY_ID = Object.freeze({
  // 物理参数偏置（physical_parameter_bias）：以数组保存对应的 3 项配置。
  physical_parameter_bias: ['vehicle_dynamics', 'attitude_pid', 'control_allocation'],
  // 物理参数漂移（physical_parameter_drift）：以数组保存对应的 2 项配置。
  physical_parameter_drift: ['motor_model', 'barometer'],
  // 物理参数阶跃（physical_parameter_step）：以数组保存对应的 3 项配置。
  physical_parameter_step: ['motor_model', 'control_allocation', 'vehicle_dynamics'],
  // 执行器锁定或失败（actuator_lock_or_failure）：以数组保存对应的 2 项配置。
  actuator_lock_or_failure: ['motor_model', 'control_allocation'],
  // 饱和限制（saturation_limit）：以数组保存对应的 1 项配置。
  saturation_limit: ['motor_model'],
  // 传感器加性偏置（sensor_additive_bias）：以数组保存对应的 3 项配置。
  sensor_additive_bias: ['imu_gyro', 'barometer', 'gps_velocity'],
  // 故障偏置叠加（fault_bias_overlay）：以数组保存对应的 3 项配置。
  fault_bias_overlay: ['imu_gyro', 'barometer', 'gps_velocity'],
  // 传感器缩放失真（sensor_scale_distortion）：以数组保存对应的 2 项配置。
  sensor_scale_distortion: ['imu_accel', 'gps_velocity'],
  // 电气信号衰减（electrical_signal_attenuation）：以数组保存对应的 4 项配置。
  electrical_signal_attenuation: ['rf_downconverter', 'imu_gyro', 'imu_accel', 'barometer'],
  // 噪声增大（noise_increase）：以数组保存对应的 3 项配置。
  noise_increase: ['imu_gyro', 'imu_accel', 'barometer'],
  // 故障噪声注入（fault_noise_injection）：以数组保存对应的 3 项配置。
  fault_noise_injection: ['imu_gyro', 'imu_accel', 'barometer'],
  // 有色噪声（colored_noise）：以数组保存对应的 2 项配置。
  colored_noise: ['imu_gyro', 'barometer'],
  // 信号冻结（signal_freeze）：以数组保存对应的 1 项配置。
  signal_freeze: ['gps_velocity'],
  // 状态跳变或符号翻转（state_jump_or_sign_flip）：以数组保存对应的 2 项配置。
  state_jump_or_sign_flip: ['imu_gyro', 'attitude_pid'],
  // 间歇异常（intermittent_anomaly）：以数组保存对应的 3 项配置。
  intermittent_anomaly: ['imu_gyro', 'barometer', 'gps_velocity'],
  // 固定延迟（fixed_delay）：以数组保存对应的 3 项配置。
  fixed_delay: ['gps_velocity', 'imu_gyro', 'barometer'],
  // 时间变化延迟（time_varying_delay）：以数组保存对应的 3 项配置。
  time_varying_delay: ['gps_velocity', 'imu_gyro', 'barometer'],
  // 随机报文丢失（random_packet_loss）：以数组保存对应的 1 项配置。
  random_packet_loss: ['gps_velocity'],
  // 突发报文丢失（burst_packet_loss）：以数组保存对应的 1 项配置。
  burst_packet_loss: ['gps_velocity'],
  // 数据篡改（data_tamper）：以数组保存对应的 2 项配置。
  data_tamper: ['gps_velocity', 'attitude_pid'],
  blocking_interrupt: ['gps_velocity', 'imu_gyro', 'barometer']
});

/**
 * 协议故障代码行为（PROTOCOL_FAULT_CODE_BEHAVIOR）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const PROTOCOL_FAULT_CODE_BEHAVIOR = Object.freeze({
  // 延迟（delay）：映射值为 'fixed_delay'。
  delay: 'fixed_delay',
  // 丢失（loss）：映射值为 'packet_loss'。
  loss: 'packet_loss',
  bitflip: 'bitflip',
  replay: 'replay'
});

/**
 * 运行态行为别名集合（RUNTIME_BEHAVIOR_ALIASES）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const RUNTIME_BEHAVIOR_ALIASES = Object.freeze({
  // 偏置（bias）：映射值为 'additive_bias'。
  bias: 'additive_bias',
  // 漂移（drift）：映射值为 'parameter_drift'。
  drift: 'parameter_drift',
  // 阶跃（step）：映射值为 'parameter_step'。
  step: 'parameter_step',
  degradation: 'scale',
  // 衰减（attenuation）：映射值为 'attenuation'。
  attenuation: 'attenuation',
  // 断开（disconnect）：映射值为 'data_cutoff'。
  disconnect: 'data_cutoff',
  cutoff: 'data_cutoff',
  // 随机（random）：映射值为 'noise'。
  random: 'noise',
  // 延迟（delay）：映射值为 'fixed_delay'。
  delay: 'fixed_delay',
  dropout: 'packet_loss',
  stale: 'interrupt'
});

/**
 * Python类别按行为（PYTHON_KIND_BY_BEHAVIOR）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
const PYTHON_KIND_BY_BEHAVIOR = Object.freeze({
  // 参数偏置（parameter_bias）：映射值为 'bias'。
  parameter_bias: 'bias',
  // 加性偏置（additive_bias）：映射值为 'bias'。
  additive_bias: 'bias',
  // 参数漂移（parameter_drift）：映射值为 'drift'。
  parameter_drift: 'drift',
  // 参数阶跃（parameter_step）：映射值为 'step'。
  parameter_step: 'step',
  // 锁定（lock）：映射值为 'lock'。
  lock: 'lock',
  // 饱和（saturation）：映射值为 'saturation'。
  saturation: 'saturation',
  // 缩放（scale）：映射值为 'scale'。
  scale: 'scale',
  // 衰减（attenuation）：映射值为 'attenuation'。
  attenuation: 'attenuation',
  // 噪声（noise）：映射值为 'gaussian_noise'。
  noise: 'gaussian_noise',
  // 有色噪声（colored_noise）：映射值为 'colored_noise'。
  colored_noise: 'colored_noise',
  // 冻结（freeze）：映射值为 'freeze'。
  freeze: 'freeze',
  jump_or_invert: 'sign_flip',
  // 间歇（intermittent）：映射值为 'intermittent'。
  intermittent: 'intermittent',
  // 固定延迟（fixed_delay）：映射值为 'delay'。
  fixed_delay: 'delay',
  // 抖动延迟（jitter_delay）：映射值为 'jitter_delay'。
  jitter_delay: 'jitter_delay',
  // 报文丢失（packet_loss）：映射值为 'packet_loss'。
  packet_loss: 'packet_loss',
  // 突发丢失（burst_loss）：映射值为 'burst_loss'。
  burst_loss: 'burst_loss',
  // 篡改（tamper）：映射值为 'tamper'。
  tamper: 'tamper',
  interrupt: 'interrupt',
  bitflip: 'bitflip',
  replay: 'replay'
});

/**
 * 复制（clone）。
 * @param value 值。
 * 返回路径：JSON.parse(JSON.stringify(value ?? null))。
 * 仅复制 JSON 可序列化的数据；对象方法、undefined 字段等不会随序列化保留。
 * 此处用于隔离配置引用，避免修改副本时直接写回原对象。
 */
function clone(value) {
  /**
   * Copy .
   * Return case: the result of JSON.parse.
   */
  return JSON.parse(JSON.stringify(value ?? null));
}

/**
 * 检查文本（hasText）。
 * @param value 值。
 * 返回路径：typeof value === 'string' && value.trim().length > 0。
 */
function hasText(value) {
  /**
   * Check for text.
   * Return case: typeof value === 'string' && value.trim().length > 0.
   * Delegates to value.trim.
   */
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * 规范化键（normalizeKey）。
 * @param value 值。
 * 返回路径：String(value ?? '').trim().toLowerCase()。
 */
function normalizeKey(value) {
  /**
   * Normalize key.
   * Return case: String(value ?? '').trim().toLowerCase().
   */
  return String(value ?? '').trim().toLowerCase();
}

/**
 * 规范化运行态行为（normalizeRuntimeBehavior）。
 * @param value 值。
 * 返回路径：RUNTIME_BEHAVIOR_ALIASES[key] ?? key。
 */
function normalizeRuntimeBehavior(value) {
  /**
   * Normalize runtime behavior.
   * Return case: RUNTIME_BEHAVIOR_ALIASES[key] ?? key.
   * Delegates to normalizeKey.
   */
  const key = normalizeKey(value);
  return RUNTIME_BEHAVIOR_ALIASES[key] ?? key;
}

/**
 * 转换为数值（asNumber）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 0。
 * 返回路径：value。
 * 返回路径：value ? 1 : 0。
 * 分支条件：typeof value === 'number' && Number.isFinite(value)；满足时进入对应处理路径。
 * 分支条件：typeof value === 'boolean'；满足时进入对应处理路径。
 * 数值输入必须是有限值；布尔值明确映射为 0 或 1。
 * 字符串先去除非数值字符再交给 parseFloat，因此允许携带单位的配置输入。
 * 解析结果仍需通过有限值检查，失败后使用调用方提供的回退值。
 */
function asNumber(value, fallback = 0) {
  /**
   * Coordinate as number.
   * Return case: the value value.
   * Return case: 1 or 0.
   * Return case: the parsed value or the fallback value.
   * Early exit when typeof value === 'number' && Number.isFinite(value): the value value.
   * Early exit when typeof value === 'boolean': 1 or 0.
   */
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  const parsed = Number.parseFloat(String(value ?? '').replace(/[^\d+\-.eE]/g, ''));
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * 转换为布尔值（asBoolean）。
 * @param value 值。
 * @param fallback 回退值；省略时使用 false。
 * 返回路径：value。
 * 返回路径：fallback。
 * 分支条件：typeof value === 'boolean'；满足时进入对应处理路径。
 * 分支条件：value === null || value === undefined || value === ''；满足时进入对应处理路径。
 */
function asBoolean(value, fallback = false) {
  /**
   * Coordinate as boolean.
   * Return case: the value value.
   * Return case: the fallback value.
   * Return case: ['true', '1', 'yes', 'on', '启用'].includes(String(value).trim().toLowerCase()).
   * Early exit when typeof value === 'boolean': the value value.
   * Early exit when value === null || value === undefined || value === '': the fallback value.
   */
  if (typeof value === 'boolean') {
    return value;
  }
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return ['true', '1', 'yes', 'on', '启用'].includes(String(value).trim().toLowerCase());
}

/**
 * 限制（clamp）。
 * @param value 值。
 * @param lower 下界。
 * @param upper 上界。
 * 返回路径：result。
 * 分支条件：Number.isFinite(lower)；满足时进入对应处理路径。
 * 分支条件：Number.isFinite(upper)；满足时进入对应处理路径。
 */
function clamp(value, lower, upper) {
  /**
   * Restrict a numeric value to the inclusive lower and upper bounds.
   * Return case: the result value.
   */
  let result = value;
  if (Number.isFinite(lower)) {
    result = Math.max(lower, result);
  }
  if (Number.isFinite(upper)) {
    result = Math.min(upper, result);
  }
  return result;
}

/**
 * 单位噪声（unitNoise）。
 * @param seed 种子；省略时使用 1。
 * @param stepIndex 阶跃索引；省略时使用 0。
 * @param time 时间；省略时使用 0。
 * 返回路径：raw - Math.floor(raw)。
 * 同一组 seed、stepIndex 和 time 会产生同一结果，便于复现实训故障。
 * 取小数部分使结果落在 [0, 1)；该序列用于仿真扰动，不提供密码学随机性。
 */
function unitNoise(seed = 1, stepIndex = 0, time = 0) {
  /**
   * Coordinate unit noise.
   * Return case: raw - Math.floor(raw).
   */
  const raw = Math.sin(seed * 12.9898 + stepIndex * 78.233 + time * 5.173) * 43758.5453;
  return raw - Math.floor(raw);
}

/**
 * signed噪声（signedNoise）。
 * @param seed 种子；省略时使用 1。
 * @param stepIndex 阶跃索引；省略时使用 0。
 * @param time 时间；省略时使用 0。
 * 返回路径：unitNoise(seed, stepIndex, time) * 2 - 1。
 */
function signedNoise(seed = 1, stepIndex = 0, time = 0) {
  /**
   * Coordinate signed noise.
   * Return case: unitNoise(seed, stepIndex, time) * 2 - 1.
   * Delegates to unitNoise.
   */
  return unitNoise(seed, stepIndex, time) * 2 - 1;
}

/**
 * 确保数组（ensureArray）。
 * @param value 值。
 * 返回路径：Array.isArray(value) ? value : []。
 */
function ensureArray(value) {
  /**
   * Ensure array.
   * Return case: the value value or an empty array.
   */
  return Array.isArray(value) ? value : [];
}

/**
 * 判断普通对象（isPlainObject）。
 * @param value 值。
 * 返回路径：value !== null && typeof value === 'object' && !Array.isArray(value)。
 */
function isPlainObject(value) {
  /**
   * Determine plain object.
   * Return case: value !== null && typeof value === 'object' && !Array.isArray(value).
   */
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 读取Param（readParam）。
 * @param params 参数。
 * @param keys 键集合。
 * @param fallback 回退值；省略时使用 null。
 * 返回路径：raw。
 * 返回路径：fallback。
 * 分支条件：Object.prototype.hasOwnProperty.call(params, key)；满足时进入对应处理路径。
 * 分支条件：raw !== null && raw !== undefined && raw !== ''；满足时进入对应处理路径。
 */
function readParam(params, keys, fallback = null) {
  /**
   * Read param.
   * Return case: the raw value.
   * Return case: the fallback value.
   * Early exit when raw !== null && raw !== undefined && raw !== '': the raw value.
   */
  const names = Array.isArray(keys) ? keys : [keys];
  for (const key of names) {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      const raw = params[key];
      if (raw !== null && raw !== undefined && raw !== '') {
        return raw;
      }
    }
  }
  return fallback;
}

/**
 * 获取故障运行态行为（getFaultRuntimeBehavior）。
 * @param faultModel 故障模型；省略时使用 {}。
 * 返回路径：normalizeRuntimeBehavior(faultModel.runtimeBehavior)。
 * 返回路径：normalizeRuntimeBehavior(FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.id])。
 * 分支条件：hasText(faultModel.runtimeBehavior) && faultModel.runtimeBehavior !== 'catalog_only'；满足时进入对应处理路径。
 * 分支条件：hasText(faultModel.id) && FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.id]；满足时进入对应处理路径。
 * 显式 runtimeBehavior 优先于目录标识；catalog_only 不作为可执行行为。
 * 随后按 id、faultTypeId、faultCode 查询兼容映射，以兼容不同来源的故障配置。
 * 后续分支条件：hasText(faultModel.faultTypeId) && FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.faultTypeId]；按函数中的先后顺序参与处理。
 * 后续分支条件：hasText(faultModel.faultCode) && PROTOCOL_FAULT_CODE_BEHAVIOR[faultModel.faultCode]；按函数中的先后顺序参与处理。
 * 后续分支条件：/延迟|delay/i.test(text)；按函数中的先后顺序参与处理。
 */
export function getFaultRuntimeBehavior(faultModel = {}) {
  /**
   * Resolve fault runtime behavior.
   * Return case: the result of normalizeRuntimeBehavior.
   * Return case: "fixed_delay".
   * Return case: "packet_loss".
   * Return case: "bitflip".
   * Early exit when hasText(faultModel.runtimeBehavior) && faultModel.runtimeBehavior !== 'catalog_only': the result of normalizeRuntimeBehavior.
   * Early exit when hasText(faultModel.id) && FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.id]: the result of normalizeRuntimeBehavior.
   * Early exit when hasText(faultModel.faultTypeId) && FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.faultTypeId]: the result of normalizeRuntimeBehavior.
   * Delegates to hasText, normalizeRuntimeBehavior, ensureArray.
   */
  if (hasText(faultModel.runtimeBehavior) && faultModel.runtimeBehavior !== 'catalog_only') {
    return normalizeRuntimeBehavior(faultModel.runtimeBehavior);
  }

  if (hasText(faultModel.id) && FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.id]) {
    return normalizeRuntimeBehavior(FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.id]);
  }

  if (hasText(faultModel.faultTypeId) && FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.faultTypeId]) {
    return normalizeRuntimeBehavior(FAULT_RUNTIME_BEHAVIOR_BY_ID[faultModel.faultTypeId]);
  }

  if (hasText(faultModel.faultCode) && PROTOCOL_FAULT_CODE_BEHAVIOR[faultModel.faultCode]) {
    return normalizeRuntimeBehavior(PROTOCOL_FAULT_CODE_BEHAVIOR[faultModel.faultCode]);
  }

  const text = [
    faultModel.name,
    faultModel.modelClass,
    faultModel.faultKind,
    ...ensureArray(faultModel.tags)
  ].join(' ');

  if (/延迟|delay/i.test(text)) {
    return 'fixed_delay';
  }
  if (/丢包|packet\s*loss|drop[_\s-]?rate|loss[_\s-]?rate/i.test(text) || (faultModel.layer === 'protocol' && /loss/i.test(text))) {
    return 'packet_loss';
  }
  if (/翻转|bitflip/i.test(text)) {
    return 'bitflip';
  }
  if (/重放|replay/i.test(text)) {
    return 'replay';
  }
  if (/噪声|noise/i.test(text)) {
    return 'noise';
  }
  if (/冻结|阻塞|freeze|interrupt/i.test(text)) {
    return faultModel.layer === 'protocol' ? 'interrupt' : 'freeze';
  }
  if (/比例|scale|效率/i.test(text)) {
    return 'scale';
  }
  if (/偏置|偏差|bias/i.test(text)) {
    return 'additive_bias';
  }

  return '';
}

/**
 * 规范化传播模式（normalizePropagationMode）。
 * @param value 值。
 * 返回路径：FAULT_PROPAGATION_MODE_VALUES.has(value) ? value : ''。
 */
function normalizePropagationMode(value) {
  /**
   * Normalize propagation mode.
   * Return case: the value value or "".
   * Delegates to FAULT_PROPAGATION_MODE_VALUES.has.
   */
  return FAULT_PROPAGATION_MODE_VALUES.has(value) ? value : '';
}

/**
 * infer故障传播模式（inferFaultPropagationMode）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param injectedFault 已注入故障；省略时使用 {}。
 * 返回路径：explicit。
 * 返回路径：FAULT_PROPAGATION_MODES.protocolEdge。
 * 分支条件：explicit；满足时进入对应处理路径。
 * 分支条件：isProtocolFaultLayer(layer) || targetKind === 'protocol_edge_fault'；满足时进入对应处理路径。
 * 后续分支条件：targetKind === 'parameter_patch' || /^parameter_/.test(behavior)；按函数中的先后顺序参与处理。
 * 后续分支条件：/motor|actuator|efficiency|lock|saturation|thrust/i.test(descriptor)；按函数中的先后顺序参与处理。
 * 后续分支条件：behavior；按函数中的先后顺序参与处理。
 */
export function inferFaultPropagationMode(faultModel = {}, injectedFault = {}) {
  /**
   * Coordinate infer fault propagation mode.
   * Return case: the explicit value.
   * Return case: FAULT_PROPAGATION_MODES.protocolEdge.
   * Return case: FAULT_PROPAGATION_MODES.parameterInfluence.
   * Return case: FAULT_PROPAGATION_MODES.signalTransform.
   * Early exit when explicit: the explicit value.
   * Early exit when isProtocolFaultLayer(layer) || targetKind === 'protocol_edge_fault': FAULT_PROPAGATION_MODES.protocolEdge.
   * Early exit when targetKind === 'parameter_patch' || /^parameter_/.test(behavior): FAULT_PROPAGATION_MODES.parameterInfluence.
   * Delegates to normalizePropagationMode, getFaultRuntimeBehavior, isProtocolFaultLayer.
   */
  const explicit = normalizePropagationMode(
    injectedFault.propagationMode
      ?? faultModel.propagationMode
      ?? faultModel.injectionDesign?.propagationMode
      ?? faultModel.injectionDesign?.propagation?.mode
  );
  if (explicit) {
    return explicit;
  }

  const layer = injectedFault.layer ?? faultModel.layer ?? '';
  const targetKind = faultModel.injectionDesign?.targetKind ?? '';
  const behavior = getFaultRuntimeBehavior(faultModel) || getFaultRuntimeBehavior(injectedFault);

  if (isProtocolFaultLayer(layer) || targetKind === 'protocol_edge_fault') {
    return FAULT_PROPAGATION_MODES.protocolEdge;
  }

  if (targetKind === 'parameter_patch' || /^parameter_/.test(behavior)) {
    return FAULT_PROPAGATION_MODES.parameterInfluence;
  }

  const descriptor = [
    faultModel.id,
    faultModel.faultTypeId,
    faultModel.name,
    faultModel.parameter,
    faultModel.faultKind,
    injectedFault.modelId,
    injectedFault.parameter
  ].join(' ');
  if (/motor|actuator|efficiency|lock|saturation|thrust/i.test(descriptor)) {
    return FAULT_PROPAGATION_MODES.signalTransform;
  }

  if (behavior) {
    return FAULT_PROPAGATION_MODES.signalTransform;
  }

  return FAULT_PROPAGATION_MODES.localOnly;
}

/**
 * 解析故障参数（resolveFaultParameters）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param injectedFault 已注入故障；省略时使用 {}。
 */
export function resolveFaultParameters(faultModel = {}, injectedFault = {}) {
  /**
   * Resolve fault parameters.
   * Return case: an object with ; spread fields preserve the supplied base record.
   */
  return {
    ...(faultModel.defaultParameters ?? {}),
    ...(faultModel.parameters ?? {}),
    ...(injectedFault.parameters ?? {})
  };
}

/**
 * 判断故障激活状态（isFaultActive）。
 * @param params 参数；省略时使用 {}。
 * @param time 时间；省略时使用 0。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：time < start；满足时进入对应处理路径。
 * 分支条件：duration === null || duration === undefined || duration === ''；满足时进入对应处理路径。
 */
export function isFaultActive(params = {}, time = 0) {
  /**
   * Determine fault active.
   * Return case: false.
   * Return case: true.
   * Return case: the comparison result.
   * Early exit when time < start: false.
   * Early exit when duration === null || duration === undefined || duration === '': true.
   * Delegates to asNumber.
   */
  const start = asNumber(params.start, 0);
  const duration = params.duration;

  if (time < start) {
    return false;
  }

  if (duration === null || duration === undefined || duration === '') {
    return true;
  }

  return time <= start + asNumber(duration, Number.POSITIVE_INFINITY);
}

// A complex-envelope sample is transported as one signal frame.  Keep its
// metadata intact whenever a signal fault changes I/Q.
/**
 * 判断复数包络采样（isComplexEnvelopeSample）。
 * @param value 值。
 * 返回路径：Boolean(value) && typeof value === 'object' && !Array.isArray(value) && Number.isFinite(Number(value.i)) && Number.isFin。
 */
export function isComplexEnvelopeSample(value) {
  /**
   * Determine complex envelope sample.
   * Return case: Boolean(value) && typeof value === 'object' && !Array.isArray(value) && Number.isFinite(Number(value.
   */
  return Boolean(value)
    && typeof value === 'object'
    && !Array.isArray(value)
    && Number.isFinite(Number(value.i))
    && Number.isFinite(Number(value.q))
    && Number.isFinite(Number(value.referenceFrequencyHz));
}

/**
 * 判断复数包络向量（isComplexEnvelopeVector）。
 * @param value 值。
 * 返回路径：Array.isArray(value) && value.length > 0 && value.every(isComplexEnvelopeSample)。
 */
export function isComplexEnvelopeVector(value) {
  /**
   * Determine complex envelope vector.
   * Return case: Array.isArray(value) && value.length > 0 && value.every(isComplexEnvelopeSample).
   * Delegates to value.every.
   */
  return Array.isArray(value) && value.length > 0 && value.every(isComplexEnvelopeSample);
}

/**
 * 判断复数包络值（isComplexEnvelopeValue）。
 * @param value 值。
 * 返回路径：isComplexEnvelopeSample(value) || isComplexEnvelopeVector(value)。
 */
export function isComplexEnvelopeValue(value) {
  /**
   * Determine complex envelope value.
   * Return case: isComplexEnvelopeSample(value) || isComplexEnvelopeVector(value).
   * Delegates to isComplexEnvelopeSample, isComplexEnvelopeVector.
   */
  return isComplexEnvelopeSample(value) || isComplexEnvelopeVector(value);
}

/**
 * 复制复数包络采样（cloneComplexEnvelopeSample）。
 * @param value 值。
 * 返回字段：i（i）、q（q）、referenceFrequencyHz（reference频率Hz）。
 */
function cloneComplexEnvelopeSample(value) {
  /**
   * Copy complex envelope sample.
   * Return case: an object with i, q, referenceFrequencyHz; spread fields preserve the supplied base record.
   */
  return {
    ...value,
    i: Number(value.i),
    q: Number(value.q),
    referenceFrequencyHz: Number(value.referenceFrequencyHz)
  };
}

/**
 * 复数包络衰减缩放（complexEnvelopeAttenuationScale）。
 * @param params 参数；省略时使用 {}。
 * 返回路径：asNumber(params.scale, 1)。
 * 返回路径：Math.pow(10, -decibels / 20)。
 * 分支条件：Object.prototype.hasOwnProperty.call(params, 'scale')；满足时进入对应处理路径。
 */
function complexEnvelopeAttenuationScale(params = {}) {
  /**
   * Coordinate complex envelope attenuation scale.
   * Return case: the result of asNumber.
   * Return case: the result of Math.pow.
   * Early exit when Object.prototype.hasOwnProperty.call(params, 'scale'): the result of asNumber.
   * Delegates to asNumber, readParam.
   */
  if (Object.prototype.hasOwnProperty.call(params, 'scale')) {
    return asNumber(params.scale, 1);
  }
  const decibels = Math.max(0, asNumber(
    readParam(params, ['attenuation_db', 'attenuationDb', 'loss_db'], 0),
    0
  ));
  return Math.pow(10, -decibels / 20);
}

/**
 * Applies the frontend layered-fault subset to a complete I/Q frame.
 * Supported behaviours intentionally match the layered injectors:
 * attenuation, data_cutoff and freeze.  Other scalar-only behaviours are
 * left untouched so a future fault cannot silently corrupt an I/Q frame.
 */
export function applyComplexEnvelopeFault(value, options = {}) {
  /**
   * Apply complex envelope fault.
   * Return case: the mapped collection.
   * Return case: the value value.
   * Return case: the input value.
   * Return case: an object with i, q; spread fields preserve the supplied base record.
   * Early exit when !isComplexEnvelopeSample(value): the value value.
   * Updates member state: state.lanes, state.lastDropout, state.lastFaultGap.
   * Updates member state: state.previousComplexEnvelope, state.holdComplexEnvelope, state.hasComplexHoldValue.
   * Delegates to isComplexEnvelopeVector, value.map, isComplexEnvelopeSample.
   * Delegates to resolveFaultParameters, normalizeRuntimeBehavior, getFaultRuntimeBehavior.
   * Delegates to cloneComplexEnvelopeSample, asNumber, isFaultActive.
   */
  if (isComplexEnvelopeVector(value)) {
    const state = options.state ?? {};
    state.lanes = Array.isArray(state.lanes) ? state.lanes : [];
    return value.map((envelope, index) => {
      state.lanes[index] = isPlainObject(state.lanes[index]) ? state.lanes[index] : {};
      return applyComplexEnvelopeFault(envelope, { ...options, state: state.lanes[index] });
    });
  }
  if (!isComplexEnvelopeSample(value)) {
    return value;
  }

  const faultModel = options.faultModel ?? {};
  const injectedFault = options.injectedFault ?? {};
  const params = options.params ?? resolveFaultParameters(faultModel, injectedFault);
  const behavior = normalizeRuntimeBehavior(
    options.behavior || getFaultRuntimeBehavior(faultModel) || getFaultRuntimeBehavior(injectedFault)
  );
  const state = options.state ?? {};
  const input = cloneComplexEnvelopeSample(value);
  const time = asNumber(options.time, 0);

  state.lastDropout = false;
  state.lastFaultGap = false;

  if (!behavior || !isFaultActive(params, time)) {
    state.previousComplexEnvelope = cloneComplexEnvelopeSample(input);
    state.holdComplexEnvelope = cloneComplexEnvelopeSample(input);
    state.hasComplexHoldValue = false;
    return input;
  }

  if (behavior === 'attenuation') {
    const scale = complexEnvelopeAttenuationScale(params);
    return { ...input, i: input.i * scale, q: input.q * scale };
  }

  if (behavior === 'data_cutoff') {
    state.lastDropout = true;
    state.lastFaultGap = true;
    return { ...input, i: 0, q: 0 };
  }

  if (behavior === 'freeze') {
    const freezeMode = normalizeKey(readParam(params, 'mode', 'hold'));
    if (freezeMode === 'zero') {
      state.lastDropout = true;
      state.lastFaultGap = true;
      return { ...input, i: 0, q: 0 };
    }
    if (!state.hasComplexHoldValue) {
      state.holdComplexEnvelope = cloneComplexEnvelopeSample(state.previousComplexEnvelope ?? input);
      state.hasComplexHoldValue = true;
    }
    return cloneComplexEnvelopeSample(state.holdComplexEnvelope);
  }

  return input;
}

/**
 * 应用标量故障（applyScalarFault）。
 * @param value 值。
 * @param options 选项；省略时使用 {}。
 * 返回路径：input。
 * 返回路径：input + offset。
 * 分支条件：!behavior || !isFaultActive(params, time)；满足时进入对应处理路径。
 * 分支条件：behavior === 'parameter_bias' || behavior === 'additive_bias'；满足时进入对应处理路径。
 * 后续分支条件：behavior === 'scale'；按函数中的先后顺序参与处理。
 * 后续分支条件：behavior === 'attenuation'；按函数中的先后顺序参与处理。
 * 后续分支条件：Object.prototype.hasOwnProperty.call(params, 'scale')；按函数中的先后顺序参与处理。
 * 成员写入：state.lastDropout、state.lastFaultGap、state.previousValue、state.holdValue、state.previousNoise、state.hasHoldValue、state.delayQueue、state.burstRemaining、state.history；调用时需考虑这些状态变更。
 */
export function applyScalarFault(value, options = {}) {
  /**
   * Apply scalar fault.
   * Return case: the input value.
   * Return case: input + offset.
   * Return case: input * asNumber(params.scale, 1).
   * Return case: input * Math.pow(10, -decibels / 20).
   * Early exit when behavior === 'scale': input * asNumber(params.scale, 1).
   * Early exit when Object.prototype.hasOwnProperty.call(params, 'scale'): input * asNumber(params.scale, 1).
   * Early exit when behavior === 'data_cutoff': 0.
   * Updates member state: state.lastDropout, state.lastFaultGap, state.previousValue.
   * Updates member state: state.holdValue, state.previousNoise, state.hasHoldValue.
   * Updates member state: state.delayQueue, state.burstRemaining, state.history.
   * Delegates to resolveFaultParameters, normalizeRuntimeBehavior, getFaultRuntimeBehavior.
   * Delegates to asNumber, isFaultActive, readParam.
   * Delegates to clamp, normalizeKey, noiseType.includes.
   */
  const faultModel = options.faultModel ?? {};
  const injectedFault = options.injectedFault ?? {};
  const params = options.params ?? resolveFaultParameters(faultModel, injectedFault);
  const behavior = normalizeRuntimeBehavior(
    options.behavior || getFaultRuntimeBehavior(faultModel) || getFaultRuntimeBehavior(injectedFault)
  );
  const state = options.state ?? {};
  const time = asNumber(options.time, 0);
  const dt = Math.max(asNumber(options.dt, 0.1), 0.0001);
  const seed = asNumber(options.seed, 1);
  const stepIndex = asNumber(options.stepIndex, 0);
  const input = asNumber(value, 0);

  state.lastDropout = false;
  state.lastFaultGap = false;

  if (!behavior || !isFaultActive(params, time)) {
    state.previousValue = input;
    state.holdValue = input;
    return input;
  }

  if (behavior === 'parameter_bias' || behavior === 'additive_bias') {
    const offset = asNumber(readParam(params, ['offset', 'delta_p', 'bias'], 0), 0);
    return input + offset;
  }

  if (behavior === 'scale') {
    return input * asNumber(params.scale, 1);
  }

  if (behavior === 'attenuation') {
    if (Object.prototype.hasOwnProperty.call(params, 'scale')) {
      return input * asNumber(params.scale, 1);
    }
    const decibels = Math.max(0, asNumber(readParam(params, ['attenuation_db', 'attenuationDb', 'loss_db'], 0), 0));
    return input * Math.pow(10, -decibels / 20);
  }

  if (behavior === 'data_cutoff') {
    return 0;
  }

  if (behavior === 'parameter_drift') {
    const rate = asNumber(params.rate, 0);
    const maxDelta = params.max_delta === undefined ? null : Math.abs(asNumber(params.max_delta, 0));
    let delta = Math.max(time - asNumber(params.start, 0), 0) * rate;
    if (maxDelta !== null) {
      delta = clamp(delta, -maxDelta, maxDelta);
    }
    return input + delta;
  }

  if (behavior === 'parameter_step') {
    return asNumber(readParam(params, ['targetValue', 'target_value', 'value', 'stepValue', 'step_value', 'step', 'jump'], input), input);
  }

  if (behavior === 'lock') {
    return asNumber(readParam(params, ['lock_value', 'value', 'fault_value'], 0), 0);
  }

  if (behavior === 'saturation') {
    const lower = params.lower === null || params.lower === undefined || params.lower === ''
      ? Number.NEGATIVE_INFINITY
      : asNumber(params.lower, Number.NEGATIVE_INFINITY);
    const upper = params.upper === null || params.upper === undefined || params.upper === ''
      ? Number.POSITIVE_INFINITY
      : asNumber(params.upper, Number.POSITIVE_INFINITY);
    return clamp(input, lower, upper);
  }

  if (behavior === 'noise') {
    const noiseType = normalizeKey(params.noise_type || params.kind || 'gaussian');
    if (noiseType.includes('pulse') && unitNoise(seed, stepIndex, time) > 1 - asNumber(params.probability, 0.03)) {
      return input + Math.sign(signedNoise(seed + 17, stepIndex, time) || 1) * asNumber(params.amplitude, 0.2);
    }
    const amplitude = noiseType.includes('white')
      ? asNumber(params.amplitude, 0.2)
      : asNumber(params.std, 0.08);
    return input + signedNoise(seed, stepIndex, time) * amplitude;
  }

  if (behavior === 'colored_noise') {
    const alpha = clamp(asNumber(params.alpha, 0.92), 0, 0.999);
    const std = asNumber(params.std, 0.03);
    state.previousNoise = alpha * asNumber(state.previousNoise, 0) + signedNoise(seed, stepIndex, time) * std;
    return input + state.previousNoise;
  }

  if (behavior === 'freeze') {
    const freezeMode = normalizeKey(readParam(params, 'mode', 'hold'));
    const configuredValue = readParam(params, ['value', 'hold_value', 'fault_value', 'lock_value'], null);
    if (freezeMode === 'zero') {
      return 0;
    }
    if (configuredValue !== null && freezeMode !== 'hold') {
      return asNumber(configuredValue, input);
    }
    if (!state.hasHoldValue) {
      state.holdValue = Number.isFinite(state.previousValue) ? state.previousValue : input;
      state.hasHoldValue = true;
    }
    return asNumber(state.holdValue, input);
  }

  if (behavior === 'jump_or_invert') {
    const inverted = asBoolean(params.invert, true);
    const base = inverted ? -input : input;
    return base + asNumber(params.jump, 0);
  }

  if (behavior === 'intermittent') {
    const period = Math.max(asNumber(params.period, 4), dt);
    const duty = clamp(asNumber(params.duty, 0.25), 0, 1);
    const phase = ((time - asNumber(params.start, 0)) % period) / period;
    if (phase > duty) {
      state.previousValue = input;
      return input;
    }
    const inner = params.inner_fault_type || params.inner_kind || 'noise';
    return applyScalarFault(input, {
      ...options,
      behavior: inner === 'bias' ? 'additive_bias' : inner,
      params: { ...params, start: 0 },
      state
    });
  }

  if (behavior === 'fixed_delay') {
    const delaySteps = Math.max(Math.round(asNumber(
      readParam(params, 'delay_steps', asNumber(params.delay_seconds, 0.3) / dt),
      1
    )), 0);
    state.delayQueue = Array.isArray(state.delayQueue) ? state.delayQueue : [];
    state.delayQueue.push(input);
    if (state.delayQueue.length <= delaySteps) {
      return asNumber(state.previousValue, 0);
    }
    const delayed = state.delayQueue.shift();
    state.previousValue = delayed;
    return asNumber(delayed, input);
  }

  if (behavior === 'jitter_delay') {
    const baseSteps = Math.max(Math.round(asNumber(params.base_steps, 1)), 0);
    const jitterSteps = Math.max(Math.round(Math.abs(asNumber(params.jitter_steps, 1))), 0);
    const jitter = Math.round(unitNoise(seed, stepIndex, time) * jitterSteps);
    return applyScalarFault(input, {
      ...options,
      behavior: 'fixed_delay',
      params: { ...params, delay_steps: baseSteps + jitter },
      state
    });
  }

  if (behavior === 'packet_loss') {
    const dropRate = clamp(asNumber(readParam(params, ['drop_rate', 'loss_rate'], 0.08), 0.08), 0, 1);
    if (unitNoise(seed, stepIndex, time) <= dropRate) {
      state.lastDropout = true;
      state.lastFaultGap = true;
      return params.strategy === 'zero' ? 0 : asNumber(state.previousValue, 0);
    }
    state.previousValue = input;
    return input;
  }

  if (behavior === 'burst_loss') {
    state.burstRemaining = Math.max(Math.round(asNumber(state.burstRemaining, 0)), 0);
    if (state.burstRemaining > 0) {
      state.burstRemaining -= 1;
      state.lastDropout = true;
      state.lastFaultGap = true;
      return params.strategy === 'zero' ? 0 : asNumber(state.previousValue, 0);
    }
    const probability = clamp(asNumber(params.start_probability, 0.02), 0, 1);
    if (unitNoise(seed, stepIndex, time) <= probability) {
      state.burstRemaining = Math.max(Math.round(asNumber(params.burst_length, 5)) - 1, 0);
      state.lastDropout = true;
      state.lastFaultGap = true;
      return params.strategy === 'zero' ? 0 : asNumber(state.previousValue, 0);
    }
    state.previousValue = input;
    return input;
  }

  if (behavior === 'tamper') {
    const tampered = input * asNumber(params.scale, 1) + asNumber(params.bias, 0);
    return asBoolean(params.invert, false) ? -tampered : tampered;
  }

  if (behavior === 'interrupt') {
    if (asBoolean(params.enable, true)) {
      state.lastDropout = true;
      state.lastFaultGap = true;
      return params.strategy === 'zero' ? 0 : asNumber(state.previousValue, 0);
    }
    state.previousValue = input;
    return input;
  }

  if (behavior === 'bitflip') {
    return (Math.round(input * 256) ^ 0b1000) / 256;
  }

  if (behavior === 'replay') {
    state.history = Array.isArray(state.history) ? state.history : [];
    const replayDepth = Math.max(Math.round(asNumber(params.replay_depth, 6)), 1);
    const replayPeriod = Math.max(Math.round(asNumber(params.replay_period, 10)), 1);
    const replaying = state.history.length > replayDepth && stepIndex > replayDepth && stepIndex % replayPeriod === 0;
    const replayed = replaying ? state.history[Math.max(0, state.history.length - replayDepth)] : input;
    state.history.push(input);
    if (state.history.length > 40) {
      state.history.shift();
    }
    state.previousValue = replayed;
    return asNumber(replayed, input);
  }

  return input;
}

/**
 * 创建已注入故障载荷（createInjectedFaultPayload）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param parameterOverrides 参数Overrides；省略时使用 {}。
 * 返回字段：modelId（模型标识）、name（名称）、layer（layer）、tags（tags）、desc（desc）、faultKind（故障类别）、faultCode（故障代码）、runtimeBehavior（运行态行为）、parameters（参数）。
 */
export function createInjectedFaultPayload(faultModel = {}, parameterOverrides = {}) {
  /**
   * Create injected fault payload.
   * Return case: an object with modelId, name, layer, tags, desc, faultKind, faultCode, runtimeBehavior, parameters.
   * Delegates to resolveFaultParameters, clone, getFaultRuntimeBehavior.
   */
  const params = resolveFaultParameters(faultModel, { parameters: parameterOverrides });
  return {
    modelId: faultModel.id ?? faultModel.faultTypeId ?? '',
    name: faultModel.name ?? faultModel.id ?? 'Fault Model',
    layer: faultModel.layer ?? 'electrical',
    tags: clone(faultModel.tags ?? []),
    desc: faultModel.desc ?? '',
    faultKind: faultModel.faultKind ?? faultModel.modelClass ?? '',
    faultCode: faultModel.faultCode ?? '',
    runtimeBehavior: getFaultRuntimeBehavior(faultModel),
    parameters: params
  };
}

/**
 * looks同形已注入故障（looksLikeInjectedFault）。
 * @param value 值。
 * 返回路径：isPlainObject(value) && ( hasText(value.modelId) || hasText(value.faultModelId) || hasText(value.runtimeBehavior) || isP。
 */
function looksLikeInjectedFault(value) {
  /**
   * Coordinate looks like injected fault.
   * Return case: isPlainObject(value) && ( hasText(value.modelId) || hasText(value.faultModelId) || hasText(value.run.
   * Delegates to isPlainObject, hasText.
   */
  return isPlainObject(value) && (
    hasText(value.modelId)
    || hasText(value.faultModelId)
    || hasText(value.runtimeBehavior)
    || isPlainObject(value.parameters)
  );
}

/**
 * 规范化已注入载荷（normalizeInjectedPayload）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param injectedFaultOrParameters 已注入故障或参数；省略时使用 {}。
 * 返回字段：parameters（参数）。
 * 返回路径：createInjectedFaultPayload(faultModel, injectedFaultOrParameters)。
 * 分支条件：looksLikeInjectedFault(injectedFaultOrParameters)；满足时进入对应处理路径。
 */
function normalizeInjectedPayload(faultModel = {}, injectedFaultOrParameters = {}) {
  /**
   * Normalize injected payload.
   * Return case: an object with parameters; spread fields preserve the supplied base record.
   * Return case: the result of createInjectedFaultPayload.
   * Early exit when looksLikeInjectedFault(injectedFaultOrParameters): an object with parameters; spread fields preserve the supplied base record.
   * Delegates to looksLikeInjectedFault, createInjectedFaultPayload, resolveFaultParameters.
   */
  if (looksLikeInjectedFault(injectedFaultOrParameters)) {
    return {
      ...createInjectedFaultPayload(faultModel, injectedFaultOrParameters.parameters ?? {}),
      ...injectedFaultOrParameters,
      parameters: resolveFaultParameters(faultModel, injectedFaultOrParameters)
    };
  }
  return createInjectedFaultPayload(faultModel, injectedFaultOrParameters);
}

/**
 * 创建绑定标识（createBindingId）。
 * @param faultModelId 故障模型标识。
 * @param context 上下文；省略时使用 {}。
 * @param payload 载荷；省略时使用 {}。
 * 返回路径：[ faultModelId || payload.name || 'fault', context.targetId || payload.targetId || '', context.slotId || payload.slotId 。
 */
function createBindingId(faultModelId, context = {}, payload = {}) {
  /**
   * Create binding id.
   * Return case: [ faultModelId || payload.name || 'fault', context.targetId || payload.targetId || '', context.slotI.
   */
  return [
    faultModelId || payload.name || 'fault',
    context.targetId || payload.targetId || '',
    context.slotId || payload.slotId || payload.targetSlotId || '',
    context.targetKind || payload.targetKind || payload.layer || 'target'
  ].filter(Boolean).join('::');
}

/**
 * 创建故障绑定（createFaultBinding）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param injectedFaultOrParameters 已注入故障或参数；省略时使用 {}。
 * @param context 上下文；省略时使用 {}。
 * 返回字段：bindingId（绑定标识）、faultModelId（故障模型标识）、name（名称）、layer（layer）、runtimeBehavior（运行态行为）、parameters（参数）、targetKind（目标类别）、targetId（目标标识）、slotId（slot标识）、slotName（slot名称）、bindingObject（绑定对象）、targetVariable（目标Variable）、targetField（目标字段）、visualRole（visualRole）。
 */
export function createFaultBinding(faultModel = {}, injectedFaultOrParameters = {}, context = {}) {
  /**
   * Create fault binding.
   * Return case: an object with bindingId, faultModelId, name, layer, runtimeBehavior, parameters, targetKind, targetId, slotId, slotName, bindingObject, targetVariable and additional fields.
   * Delegates to normalizeInjectedPayload, isProtocolFaultLayer, normalizePropagationMode.
   * Delegates to inferFaultPropagationMode, createBindingId, getFaultRuntimeBehavior.
   * Delegates to clone.
   */
  const payload = normalizeInjectedPayload(faultModel, injectedFaultOrParameters);
  const faultModelId = payload.modelId || payload.faultModelId || faultModel.id || faultModel.faultTypeId || '';
  const targetKind = context.targetKind
    ?? faultModel.injectionDesign?.targetKind
    ?? (isProtocolFaultLayer(payload.layer) ? 'edge' : 'node');
  const propagationMode = normalizePropagationMode(context.propagationMode)
    || inferFaultPropagationMode(faultModel, payload);

  return {
    bindingId: context.bindingId || createBindingId(faultModelId, context, payload),
    faultModelId,
    name: payload.name || faultModel.name || faultModelId || 'Fault Model',
    layer: payload.layer || faultModel.layer || 'electrical',
    runtimeBehavior: payload.runtimeBehavior || getFaultRuntimeBehavior(faultModel),
    parameters: clone(payload.parameters ?? {}),
    targetKind,
    targetId: context.targetId || payload.targetId || '',
    slotId: context.slotId || payload.slotId || payload.targetSlotId || '',
    slotName: context.slotName || payload.slotName || '',
    bindingObject: context.bindingObject || payload.bindingObject || '',
    targetVariable: context.targetVariable || payload.targetVariable || payload.bindingObject || '',
    targetField: context.targetField || payload.targetField || '',
    visualRole: context.visualRole || 'fault-source',
    propagationMode,
    canPropagate: propagationMode !== FAULT_PROPAGATION_MODES.localOnly,
    active: context.active ?? true,
    injectedFault: payload
  };
}

/**
 * 获取绑定键（getBindingKey）。
 * @param binding 绑定；省略时使用 {}。
 * 返回路径：binding.bindingId || [ binding.faultModelId || binding.modelId || binding.name || 'fault', binding.targetId || '', bindi。
 */
function getBindingKey(binding = {}) {
  /**
   * Resolve binding key.
   * Return case: binding.bindingId || [ binding.faultModelId || binding.modelId || binding.name || 'fault', binding.t.
   */
  return binding.bindingId || [
    binding.faultModelId || binding.modelId || binding.name || 'fault',
    binding.targetId || '',
    binding.targetKind || binding.layer || 'target'
  ].join('::');
}

/**
 * 绑定Matches（bindingMatches）。
 * @param left 左侧；省略时使用 {}。
 * @param right 右侧；省略时使用 {}。
 * 返回路径：true。
 * 返回路径：Boolean(left.faultModelId && right.faultModelId && left.faultModelId === right.faultModelId) && (left.targetKind || '') 。
 * 分支条件：leftKey && rightKey && leftKey === rightKey；满足时进入对应处理路径。
 * 分支条件：leftSlot || rightSlot；满足时进入对应处理路径。
 */
function bindingMatches(left = {}, right = {}) {
  /**
   * Coordinate binding matches.
   * Return case: true.
   * Return case: Boolean(left.faultModelId && right.faultModelId && left.faultModelId === right.faultModelId) && (lef.
   * Early exit when leftKey && rightKey && leftKey === rightKey: true.
   * Early exit when leftSlot || rightSlot: Boolean(left.faultModelId && right.faultModelId && left.faultModelId === right.faultModelId) && (lef.
   * Delegates to getBindingKey.
   */
  const leftKey = getBindingKey(left);
  const rightKey = getBindingKey(right);
  if (leftKey && rightKey && leftKey === rightKey) {
    return true;
  }
  const leftSlot = left.slotId || left.targetSlotId || left.injectedFault?.slotId || '';
  const rightSlot = right.slotId || right.targetSlotId || right.injectedFault?.slotId || '';
  if (leftSlot || rightSlot) {
    return Boolean(left.faultModelId && right.faultModelId && left.faultModelId === right.faultModelId)
      && (left.targetKind || '') === (right.targetKind || '')
      && (left.targetId || '') === (right.targetId || '')
      && leftSlot === rightSlot;
  }
  return Boolean(left.faultModelId && right.faultModelId && left.faultModelId === right.faultModelId)
    && (left.targetKind || '') === (right.targetKind || '')
    && (left.targetId || '') === (right.targetId || '');
}

/**
 * 规范化故障绑定（normalizeFaultBinding）。
 * @param binding 绑定；省略时使用 {}。
 * @param target 目标；省略时使用 {}。
 * 返回路径：normalized。
 * 成员写入：normalized.injectedFault；调用时需考虑这些状态变更。
 */
function normalizeFaultBinding(binding = {}, target = {}) {
  /**
   * Normalize fault binding.
   * Return case: the normalized value.
   * Updates member state: normalized.injectedFault.
   * Delegates to clone, normalizePropagationMode, inferFaultPropagationMode.
   * Delegates to createBindingId.
   */
  const targetKind = binding.targetKind || (target.sourceNodeId && target.targetNodeId ? 'edge' : 'node');
  const payload = binding.injectedFault ?? {
    modelId: binding.faultModelId || binding.modelId || '',
    name: binding.name || binding.faultModelId || 'Fault Model',
    layer: binding.layer || 'electrical',
    runtimeBehavior: binding.runtimeBehavior || '',
    parameters: clone(binding.parameters ?? {})
  };
  const propagationMode = normalizePropagationMode(binding.propagationMode)
    || inferFaultPropagationMode(binding, payload);
  const normalized = {
    ...binding,
    bindingId: binding.bindingId || createBindingId(binding.faultModelId || payload.modelId, {
      targetId: binding.targetId || target.id,
      targetKind,
      slotId: binding.slotId || binding.targetSlotId || payload.slotId || ''
    }, payload),
    faultModelId: binding.faultModelId || payload.modelId || payload.faultModelId || '',
    name: binding.name || payload.name || 'Fault Model',
    layer: binding.layer || payload.layer || 'electrical',
    runtimeBehavior: binding.runtimeBehavior || payload.runtimeBehavior || '',
    parameters: clone(binding.parameters ?? payload.parameters ?? {}),
    targetKind,
    targetId: binding.targetId || target.id || '',
    slotId: binding.slotId || binding.targetSlotId || payload.slotId || '',
    slotName: binding.slotName || payload.slotName || '',
    bindingObject: binding.bindingObject || payload.bindingObject || '',
    targetVariable: binding.targetVariable || payload.targetVariable || payload.bindingObject || '',
    targetField: binding.targetField || payload.targetField || '',
    visualRole: binding.visualRole || 'fault-source',
    propagationMode,
    canPropagate: binding.canPropagate ?? propagationMode !== FAULT_PROPAGATION_MODES.localOnly,
    active: binding.active ?? payload.active ?? payload.enabled ?? true,
    injectedFault: payload
  };
  normalized.injectedFault = {
    ...payload,
    modelId: normalized.faultModelId || payload.modelId || '',
    name: normalized.name,
    layer: normalized.layer,
    runtimeBehavior: normalized.runtimeBehavior,
    slotId: normalized.slotId,
    slotName: normalized.slotName,
    bindingObject: normalized.bindingObject,
    targetVariable: normalized.targetVariable,
    targetField: normalized.targetField,
    parameters: clone(normalized.parameters),
    active: normalized.active,
    enabled: normalized.active
  };
  return normalized;
}

/**
 * 追加故障绑定（appendFaultBinding）。
 * @param target 目标；省略时使用 {}。
 * @param binding 绑定；省略时使用 {}。
 * 返回路径：[]。
 * 返回路径：target.faultBindings。
 * 分支条件：!target || !isPlainObject(target)；满足时进入对应处理路径。
 * 分支条件：existingIndex >= 0；满足时进入对应处理路径。
 * 成员写入：bindings[existingIndex]、target.faultBindings、target.injectedFault；调用时需考虑这些状态变更。
 */
export function appendFaultBinding(target = {}, binding = {}) {
  /**
   * Append fault binding.
   * Return case: an empty array.
   * Return case: target.faultBindings.
   * Early exit when !target || !isPlainObject(target): an empty array.
   * Updates member state: bindings[], bindings, target.faultBindings.
   * Updates member state: target.injectedFault.
   * Delegates to isPlainObject, normalizeFaultBinding, ensureArray.
   * Delegates to bindings.findIndex, bindings.push.
   */
  if (!target || !isPlainObject(target)) {
    return [];
  }

  const normalized = normalizeFaultBinding(binding, target);
  const bindings = ensureArray(target.faultBindings).map((item) => normalizeFaultBinding(item, target));
  const existingIndex = bindings.findIndex((item) => bindingMatches(item, normalized));
  if (existingIndex >= 0) {
    bindings[existingIndex] = { ...bindings[existingIndex], ...normalized };
  } else {
    bindings.push(normalized);
  }

  target.faultBindings = bindings;
  target.injectedFault = normalized.injectedFault;
  return target.faultBindings;
}

/**
 * 获取故障绑定集合（getFaultBindings）。
 * @param target 目标；省略时使用 {}。
 * @param options 选项；省略时使用 {}。
 * 返回路径：options.activeOnly ? bindings.filter((binding) => binding.active !== false) : bindings。
 * 分支条件：bindings.length === 0 && target.injectedFault；满足时进入对应处理路径。
 */
export function getFaultBindings(target = {}, options = {}) {
  /**
   * Resolve fault bindings.
   * Return case: the entries that satisfy the filter or the bindings value.
   * Updates member state: bindings.
   * Delegates to ensureArray, bindings.push, normalizeFaultBinding.
   * Delegates to bindings.filter.
   */
  const bindings = ensureArray(target.faultBindings).map((item) => normalizeFaultBinding(item, target));
  if (bindings.length === 0 && target.injectedFault) {
    bindings.push(normalizeFaultBinding({
      faultModelId: target.injectedFault.modelId || target.injectedFault.faultModelId || '',
      name: target.injectedFault.name,
      layer: target.injectedFault.layer,
      runtimeBehavior: target.injectedFault.runtimeBehavior,
      parameters: target.injectedFault.parameters,
      injectedFault: target.injectedFault
    }, target));
  }

  return options.activeOnly
    ? bindings.filter((binding) => binding.active !== false)
    : bindings;
}

/**
 * 检查激活状态故障绑定（hasActiveFaultBinding）。
 * @param target 目标；省略时使用 {}。
 * 返回路径：getFaultBindings(target, { activeOnly: true }).length > 0。
 */
export function hasActiveFaultBinding(target = {}) {
  /**
   * Check for active fault binding.
   * Return case: the comparison result.
   * Delegates to getFaultBindings.
   */
  return getFaultBindings(target, { activeOnly: true }).length > 0;
}

/**
 * 绑定目标集合向量项（bindingTargetsVectorItem）。
 * @param binding 绑定；省略时使用 {}。
 * @param vectorIndex 向量索引。
 * 返回路径：true。
 * 返回路径：Math.trunc(asNumber(binding.vectorIndex ?? payload.vectorIndex, 0)) === vectorIndex。
 * 分支条件：!Number.isInteger(vectorIndex)；满足时进入对应处理路径。
 * 分支条件：layer === 'protocol' || injectionForm === 'protocol-bus'；满足时进入对应处理路径。
 * 后续分支条件：scope === 'item'；按函数中的先后顺序参与处理。
 * 后续分支条件：scope === 'items' || scope === 'selected' || scope === 'partial'；按函数中的先后顺序参与处理。
 */
function bindingTargetsVectorItem(binding = {}, vectorIndex) {
  /**
   * Coordinate binding targets vector item.
   * Return case: true.
   * Return case: the comparison result.
   * Return case: Array.isArray(indices) && indices.some((item) => Math.trunc(asNumber(item, -1)) === vectorIndex).
   * Early exit when !Number.isInteger(vectorIndex): true.
   * Early exit when layer === 'protocol' || injectionForm === 'protocol-bus': true.
   * Early exit when scope === 'item': the comparison result.
   * Delegates to asNumber, indices.some.
   */
  if (!Number.isInteger(vectorIndex)) {
    return true;
  }

  const payload = binding.injectedFault ?? {};
  const layer = String(binding.layer ?? payload.layer ?? '').trim().toLowerCase();
  const injectionForm = String(binding.injectionForm ?? payload.injectionForm ?? '').trim().toLowerCase();
  // Protocol faults operate on a complete message.  A vector transported by
  // the message is therefore faulted as a whole rather than channel by
  // channel, even when loading a legacy record with vector selection fields.
  if (layer === 'protocol' || injectionForm === 'protocol-bus') {
    return true;
  }
  const scope = String(binding.vectorInjectionScope ?? payload.vectorInjectionScope ?? '').trim().toLowerCase();
  if (scope === 'item') {
    return Math.trunc(asNumber(binding.vectorIndex ?? payload.vectorIndex, 0)) === vectorIndex;
  }
  if (scope === 'items' || scope === 'selected' || scope === 'partial') {
    const indices = binding.vectorIndices ?? payload.vectorIndices ?? [];
    return Array.isArray(indices) && indices.some((item) => Math.trunc(asNumber(item, -1)) === vectorIndex);
  }
  return true;
}

/**
 * 应用标量故障绑定集合（applyScalarFaultBindings）。
 * @param value 值。
 * @param options 选项；省略时使用 {}。
 * 返回路径：value。
 * 返回路径：bindings.reduce((currentValue, binding, index) => { if (!bindingTargetsVectorItem(binding, options.vectorIndex)) { retur。
 * 分支条件：bindings.length === 0；满足时进入对应处理路径。
 * 成员写入：bucket.bindingStates、bucket.lastDropout、bucket.lastFaultGap；调用时需考虑这些状态变更。
 */
export function applyScalarFaultBindings(value, options = {}) {
  /**
   * Apply scalar fault bindings.
   * Return case: the value value.
   * Return case: the result of bindings.reduce.
   * Early exit when bindings.length === 0: the value value.
   * Updates member state: bucket.bindingStates, bucket.lastDropout, bucket.lastFaultGap.
   * Delegates to getFaultBindings, isPlainObject, bindings.reduce.
   */
  const target = options.target ?? {};
  const bindings = getFaultBindings(target, { activeOnly: true });
  if (bindings.length === 0) {
    return value;
  }

  const bucket = options.stateBucket ?? options.state ?? {};
  bucket.bindingStates = isPlainObject(bucket.bindingStates) ? bucket.bindingStates : {};
  bucket.lastDropout = false;
  bucket.lastFaultGap = false;
  const resolveFaultModel = typeof options.resolveFaultModel === 'function'
    ? options.resolveFaultModel
    : null;

  return bindings.reduce((currentValue, binding, index) => {
    /**
     * Callback for bindings.reduce within applyScalarFaultBindings.
     * @param currentValue Current value supplied by the caller.
     * @param binding Binding supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns the current value value.
     * @returns the next value value.
     * Early exit when !bindingTargetsVectorItem(binding, options.vectorIndex): the current value value.
     * Updates member state: bucket.bindingStates[], bucket.lastDropout, bucket.lastFaultGap.
     * Delegates to bindingTargetsVectorItem, resolveFaultModel, getFaultRuntimeBehavior.
     */
    if (!bindingTargetsVectorItem(binding, options.vectorIndex)) {
      return currentValue;
    }
    const resolvedModel = resolveFaultModel?.(binding) ?? binding.injectedFault ?? binding;
    const behavior = binding.runtimeBehavior
      || getFaultRuntimeBehavior(resolvedModel)
      || getFaultRuntimeBehavior(binding.injectedFault);
    if (!behavior) {
      return currentValue;
    }

    const stateKey = binding.bindingId || binding.faultModelId || `fault-${index}`;
    bucket.bindingStates[stateKey] = isPlainObject(bucket.bindingStates[stateKey])
      ? bucket.bindingStates[stateKey]
      : {};

    const nextValue = applyScalarFault(currentValue, {
      faultModel: resolvedModel,
      injectedFault: binding.injectedFault ?? binding,
      params: binding.parameters,
      behavior,
      state: bucket.bindingStates[stateKey],
      time: options.time,
      dt: options.dt,
      stepIndex: options.stepIndex,
      seed: asNumber(options.seed, 1) + index
    });

    if (bucket.bindingStates[stateKey].lastDropout) {
      bucket.lastDropout = true;
      bucket.lastFaultGap = true;
    }

    return nextValue;
  }, value);
}

// Protocol faults operate on the entire message, and an I/Q frame is one
// message.  Consequently this deliberately does not expose vector-index
// selection: each active binding receives the complete envelope object.
/**
 * 应用复数包络故障绑定集合（applyComplexEnvelopeFaultBindings）。
 * @param value 值。
 * @param options 选项；省略时使用 {}。
 * 返回路径：value。
 * 返回路径：isComplexEnvelopeVector(value) ? value.map(cloneComplexEnvelopeSample) : cloneComplexEnvelopeSample(value)。
 * 分支条件：!isComplexEnvelopeValue(value)；满足时进入对应处理路径。
 * 分支条件：bindings.length === 0；满足时进入对应处理路径。
 * 成员写入：bucket.bindingStates、bucket.lastDropout、bucket.lastFaultGap；调用时需考虑这些状态变更。
 */
export function applyComplexEnvelopeFaultBindings(value, options = {}) {
  /**
   * Apply complex envelope fault bindings.
   * Return case: the value value.
   * Return case: the mapped collection or the result of cloneComplexEnvelopeSample.
   * Return case: the result of bindings.reduce.
   * Early exit when !isComplexEnvelopeValue(value): the value value.
   * Early exit when bindings.length === 0: the mapped collection or the result of cloneComplexEnvelopeSample.
   * Updates member state: bucket.bindingStates, bucket.lastDropout, bucket.lastFaultGap.
   * Delegates to isComplexEnvelopeValue, getFaultBindings, isComplexEnvelopeVector.
   * Delegates to value.map, cloneComplexEnvelopeSample, isPlainObject.
   * Delegates to bindings.reduce.
   */
  if (!isComplexEnvelopeValue(value)) {
    return value;
  }

  const target = options.target ?? {};
  const bindings = getFaultBindings(target, { activeOnly: true });
  if (bindings.length === 0) {
    return isComplexEnvelopeVector(value)
      ? value.map(cloneComplexEnvelopeSample)
      : cloneComplexEnvelopeSample(value);
  }

  const bucket = options.stateBucket ?? options.state ?? {};
  bucket.bindingStates = isPlainObject(bucket.bindingStates) ? bucket.bindingStates : {};
  bucket.lastDropout = false;
  bucket.lastFaultGap = false;
  const resolveFaultModel = typeof options.resolveFaultModel === 'function'
    ? options.resolveFaultModel
    : null;

  return bindings.reduce((currentValue, binding, index) => {
    /**
     * Callback for bindings.reduce within applyComplexEnvelopeFaultBindings.
     * @param currentValue Current value supplied by the caller.
     * @param binding Binding supplied by the caller.
     * @param index Zero-based position in the current sequence.
     * @returns the current value value.
     * @returns the next value value.
     * Early exit when !behavior: the current value value.
     * Updates member state: bucket.bindingStates[], bucket.lastDropout, bucket.lastFaultGap.
     * Delegates to resolveFaultModel, getFaultRuntimeBehavior, isPlainObject.
     */
    const resolvedModel = resolveFaultModel?.(binding) ?? binding.injectedFault ?? binding;
    const behavior = binding.runtimeBehavior
      || getFaultRuntimeBehavior(resolvedModel)
      || getFaultRuntimeBehavior(binding.injectedFault);
    if (!behavior) {
      return currentValue;
    }

    const stateKey = binding.bindingId || binding.faultModelId || `fault-${index}`;
    bucket.bindingStates[stateKey] = isPlainObject(bucket.bindingStates[stateKey])
      ? bucket.bindingStates[stateKey]
      : {};
    const nextValue = applyComplexEnvelopeFault(currentValue, {
      faultModel: resolvedModel,
      injectedFault: binding.injectedFault ?? binding,
      params: binding.parameters,
      behavior,
      state: bucket.bindingStates[stateKey],
      time: options.time
    });

    if (bucket.bindingStates[stateKey].lastDropout) {
      bucket.lastDropout = true;
      bucket.lastFaultGap = true;
    }
    return nextValue;
  }, isComplexEnvelopeVector(value)
    ? value.map(cloneComplexEnvelopeSample)
    : cloneComplexEnvelopeSample(value));
}

/**
 * 获取节点模块键集合（getNodeModuleKeys）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：[ node.id, node.type, node.props?.name, node.props?.moduleType, binding.moduleId, binding.moduleName, binding.fileName, 。
 */
function getNodeModuleKeys(node = {}) {
  /**
   * Resolve node module keys.
   * Return case: [ node.id, node.type, node.props?.name, node.props?.moduleType, binding.moduleId, binding.moduleName.
   */
  const binding = node.pythonBinding ?? {};
  return [
    node.id,
    node.type,
    node.props?.name,
    node.props?.moduleType,
    binding.moduleId,
    binding.moduleName,
    binding.fileName,
    binding.sourcePackageName
  ]
    .filter(hasText)
    .map(normalizeKey);
}

/**
 * 判断Configurable信号节点（isConfigurableSignalNode）。
 * @param node 节点；省略时使用 {}。
 * 返回路径：node.type === 'simulation_block' || node.type === 'flow_block'。
 */
function isConfigurableSignalNode(node = {}) {
  /**
   * Determine configurable signal node.
   * Return case: node.type === 'simulation_block' || node.type === 'flow_block'.
   */
  return node.type === 'simulation_block' || node.type === 'flow_block';
}

/**
 * 目标模块集合面向故障（targetModulesForFault）。
 * @param faultModel 故障模型；省略时使用 {}。
 * 返回路径：[...new Set([...explicit, ...mapped].map(normalizeKey).filter(Boolean))]。
 */
function targetModulesForFault(faultModel = {}) {
  /**
   * Coordinate target modules for fault.
   * Return case: an array of 1 entries.
   * Delegates to ensureArray.
   */
  const id = faultModel.id ?? faultModel.faultTypeId;
  const explicit = ensureArray(faultModel.moduleTargets);
  const mapped = id ? FAULT_TARGET_MODULES_BY_ID[id] ?? [] : [];
  return [...new Set([...explicit, ...mapped].map(normalizeKey).filter(Boolean))];
}

/**
 * 判断协议故障层（isProtocolFaultLayer）。
 * @param layer 层。
 * 返回路径：layer === 'protocol' || layer === 'communication'。
 */
function isProtocolFaultLayer(layer) {
  /**
   * Determine protocol fault layer.
   * Return case: layer === 'protocol' || layer === 'communication'.
   */
  return layer === 'protocol' || layer === 'communication';
}

/**
 * 节点Matches故障目标集合（nodeMatchesFaultTargets）。
 * @param node 节点。
 * @param faultModel 故障模型。
 * 返回路径：false。
 * 返回路径：true。
 * 分支条件：!isConfigurableSignalNode(node)；满足时进入对应处理路径。
 * 分支条件：targets.length === 0；满足时进入对应处理路径。
 */
function nodeMatchesFaultTargets(node, faultModel) {
  /**
   * Coordinate node matches fault targets.
   * Return case: false.
   * Return case: true.
   * Return case: the boolean match result.
   * Early exit when !isConfigurableSignalNode(node): false.
   * Early exit when targets.length === 0: true.
   * Delegates to isConfigurableSignalNode, targetModulesForFault, getNodeModuleKeys.
   * Delegates to targets.some.
   */
  if (!isConfigurableSignalNode(node)) {
    return false;
  }

  const targets = targetModulesForFault(faultModel);
  if (targets.length === 0) {
    return true;
  }

  const nodeKeys = getNodeModuleKeys(node);
  return targets.some((target) => nodeKeys.some((key) => (
    target.startsWith('node-')
      ? key === target
      : key.includes(target) || target.includes(key)
  )));
}

/**
 * 获取检查是否允许连线模块键集合（getCanEdgeModuleKeys）。
 * @param edge 连线；省略时使用 {}。
 * 返回路径：[ edge.id, edge.signalId, edge.channelId, edge.messageId, edge.sourceNodeId, edge.targetNodeId, edge.sourceNodeId && edg。
 */
function getCanEdgeModuleKeys(edge = {}) {
  /**
   * Resolve can edge module keys.
   * Return case: [ edge.id, edge.signalId, edge.channelId, edge.messageId, edge.sourceNodeId, edge.targetNodeId, edge.
   * Delegates to ensureArray.
   */
  return [
    edge.id,
    edge.signalId,
    edge.channelId,
    edge.messageId,
    edge.sourceNodeId,
    edge.targetNodeId,
    edge.sourceNodeId && edge.targetNodeId ? `${edge.sourceNodeId}-${edge.targetNodeId}` : '',
    edge.sourceNodeId && edge.targetNodeId ? `${edge.targetNodeId}-${edge.sourceNodeId}` : '',
    ...ensureArray(edge.signalChannels).flatMap((channel) => [
      channel?.signalId,
      channel?.channelId,
      channel?.messageId
    ])
  ]
    .filter(hasText)
    .map(normalizeKey);
}

/**
 * 检查是否允许连线Matches故障目标集合（canEdgeMatchesFaultTargets）。
 * @param edge 连线。
 * @param faultModel 故障模型。
 * 返回路径：false。
 * 返回路径：targets.some((target) => edgeKeys.some((key) => key.includes(target) || target.includes(key)))。
 * 分支条件：!edge?.id；满足时进入对应处理路径。
 * 分支条件：targets.length === 0；满足时进入对应处理路径。
 */
function canEdgeMatchesFaultTargets(edge, faultModel) {
  /**
   * Check permission to edge matches fault targets.
   * Return case: false.
   * Return case: the boolean match result.
   * Early exit when !edge?.id: false.
   * Early exit when targets.length === 0: false.
   * Delegates to targetModulesForFault, getCanEdgeModuleKeys, targets.some.
   */
  if (!edge?.id) {
    return false;
  }

  const targets = targetModulesForFault(faultModel);
  if (targets.length === 0) {
    return false;
  }

  const edgeKeys = getCanEdgeModuleKeys(edge);
  return targets.some((target) => edgeKeys.some((key) => key.includes(target) || target.includes(key)));
}

/**
 * 故障IdentityCandidates（faultIdentityCandidates）。
 * @param faultModel 故障模型；省略时使用 {}。
 * 返回路径：[ faultModel.id, faultModel.faultTypeId, faultModel.modelId, faultModel.faultModelId, faultModel.catalogTypeId ].filter(。
 */
function faultIdentityCandidates(faultModel = {}) {
  /**
   * Coordinate fault identity candidates.
   * Return case: [ faultModel.id, faultModel.faultTypeId, faultModel.modelId, faultModel.faultModelId, faultModel.cat.
   */
  return [
    faultModel.id,
    faultModel.faultTypeId,
    faultModel.modelId,
    faultModel.faultModelId,
    faultModel.catalogTypeId
  ].filter(hasText);
}

/**
 * 获取槽位允许的故障标识集合（getSlotAllowedFaultIds）。
 * @param slot 槽位；省略时使用 {}。
 * 返回路径：[ ...ensureArray(slot.allowedFaultIds), ...ensureArray(slot.allowedFaultTypeIds), ...ensureArray(slot.compatibleFaultIds。
 */
function getSlotAllowedFaultIds(slot = {}) {
  /**
   * Resolve slot allowed fault ids.
   * Return case: [ ...ensureArray(slot.allowedFaultIds), ...ensureArray(slot.allowedFaultTypeIds), ...ensureArray(slo.
   * Delegates to ensureArray.
   */
  return [
    ...ensureArray(slot.allowedFaultIds),
    ...ensureArray(slot.allowedFaultTypeIds),
    ...ensureArray(slot.compatibleFaultIds),
    ...ensureArray(slot.compatibleFaultTypeIds)
  ].filter(hasText);
}

/**
 * 槽位层Matches（slotLayerMatches）。
 * @param slot 槽位；省略时使用 {}。
 * @param layer 层；省略时使用 'electrical'。
 * 返回路径：!slotLayer || slotLayer === layer || (isProtocolFaultLayer(layer) && isProtocolFaultLayer(slotLayer))。
 */
function slotLayerMatches(slot = {}, layer = 'electrical') {
  /**
   * Coordinate slot layer matches.
   * Return case: !slotLayer || slotLayer === layer || (isProtocolFaultLayer(layer) && isProtocolFaultLayer(slotLayer).
   * Delegates to isProtocolFaultLayer.
   */
  const slotLayer = slot.layer ?? slot.layerKey ?? '';
  return !slotLayer || slotLayer === layer || (isProtocolFaultLayer(layer) && isProtocolFaultLayer(slotLayer));
}

/**
 * 槽位Allows故障（slotAllowsFault）。
 * @param slot 槽位；省略时使用 {}。
 * @param faultModel 故障模型；省略时使用 {}。
 * 返回路径：true。
 * 返回路径：false。
 * 分支条件：allowed.length > 0；满足时进入对应处理路径。
 * 分支条件：allowed.some((id) => identities.has(id))；满足时进入对应处理路径。
 * 后续分支条件：allowedModels.length === 0；按函数中的先后顺序参与处理。
 */
function slotAllowsFault(slot = {}, faultModel = {}) {
  /**
   * Coordinate slot allows fault.
   * Return case: true.
   * Return case: false.
   * Return case: the boolean match result.
   * Early exit when allowed.some((id) => identities.has(id)): true.
   * Early exit when allowedModels.length === 0: false.
   * Delegates to getSlotAllowedFaultIds, faultIdentityCandidates, allowed.some.
   * Delegates to ensureArray, getFaultRuntimeBehavior, behavior.replace.
   * Delegates to allowedModels.some.
   */
  const allowed = getSlotAllowedFaultIds(slot);
  if (allowed.length > 0) {
    const identities = new Set(faultIdentityCandidates(faultModel));
    if (allowed.some((id) => identities.has(id))) {
      return true;
    }
  }

  const allowedModels = ensureArray(slot.allowedModels).map(normalizeKey).filter(Boolean);
  if (allowedModels.length === 0) {
    return false;
  }

  const behavior = getFaultRuntimeBehavior(faultModel);
  const candidates = [
    faultModel.id,
    faultModel.faultTypeId,
    faultModel.modelId,
    faultModel.faultModelId,
    behavior,
    behavior.replace(/^parameter_/, ''),
    behavior.replace(/^additive_/, ''),
    String(faultModel.id ?? '').replace(/^physical_parameter_/, ''),
    String(faultModel.faultTypeId ?? '').replace(/^physical_parameter_/, '')
  ].map(normalizeKey).filter(Boolean);

  return allowedModels.some((model) => candidates.includes(model));
}

/**
 * 目标类别面向（targetKindFor）。
 * @param target 目标；省略时使用 {}。
 * 返回路径：target.sourceNodeId && target.targetNodeId ? 'edge' : 'node'。
 */
function targetKindFor(target = {}) {
  /**
   * Coordinate target kind for.
   * Return case: "edge" or "node".
   */
  return target.sourceNodeId && target.targetNodeId ? 'edge' : 'node';
}

/**
 * 获取目标能力槽位集合（getTargetCapabilitySlots）。
 * @param target 目标；省略时使用 {}。
 * @param targetKind 目标类别；省略时使用 'node'。
 * @param capabilityMap 能力映射；省略时使用 []。
 * 返回路径：[ ...slots, ...ensureArray(capability?.faultSlots) ]。
 */
function getTargetCapabilitySlots(target = {}, targetKind = 'node', capabilityMap = []) {
  /**
   * Resolve target capability slots.
   * Return case: an array of 2 entries.
   * Delegates to ensureArray.
   */
  const slots = ensureArray(target.faultSlots);
  const capability = ensureArray(capabilityMap).find((entry) => (
    entry?.targetId === target.id && (entry.targetKind || targetKind) === targetKind
  ));
  return [
    ...slots,
    ...ensureArray(capability?.faultSlots)
  ];
}

/**
 * 目标Allows故障按槽位（targetAllowsFaultBySlot）。
 * @param target 目标；省略时使用 {}。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param context 上下文；省略时使用 {}。
 * 返回路径：match || null。
 */
function targetAllowsFaultBySlot(target = {}, faultModel = {}, context = {}) {
  /**
   * Coordinate target allows fault by slot.
   * Return case: match || null.
   * Delegates to targetKindFor, getTargetCapabilitySlots.
   */
  const targetKind = targetKindFor(target);
  const layer = faultModel.layer ?? 'electrical';
  const match = getTargetCapabilitySlots(target, targetKind, context.faultCapabilityMap)
    .find((slot) => slotLayerMatches(slot, layer) && slotAllowsFault(slot, faultModel));
  return match || null;
}

/**
 * 查找目标按允许的槽位（findTargetByAllowedSlot）。
 * @param targets 目标集合；省略时使用 []。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param context 上下文；省略时使用 {}。
 * 返回字段：kind（类别）、id（标识）、reason（reason）、slotId（slot标识）。
 * 返回路径：null。
 * 分支条件：slot；满足时进入对应处理路径。
 */
function findTargetByAllowedSlot(targets = [], faultModel = {}, context = {}) {
  /**
   * Find target by allowed slot.
   * Return case: an object with kind, id, reason, slotId.
   * Return case: null.
   * Early exit when slot: an object with kind, id, reason, slotId.
   * Delegates to targetAllowsFaultBySlot, targetKindFor.
   */
  for (const target of targets) {
    const slot = targetAllowsFaultBySlot(target, faultModel, context);
    if (slot) {
      return {
        kind: targetKindFor(target),
        id: target.id,
        reason: 'fault-slot',
        slotId: slot.slotId || slot.id || ''
      };
    }
  }
  return null;
}

/**
 * 显式目标标识集合面向故障（explicitTargetIdsForFault）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param kind 类别；省略时使用 'node'。
 * 返回路径：[...new Set(ids.filter(hasText))]。
 */
function explicitTargetIdsForFault(faultModel = {}, kind = 'node') {
  /**
   * Coordinate explicit target ids for fault.
   * Return case: an array of 1 entries.
   * Delegates to ensureArray, typicalTargets.filter, ids.filter.
   */
  const visual = faultModel.visualInjection ?? {};
  const design = faultModel.injectionDesign ?? {};
  const target = faultModel.injectionTarget ?? {};
  const typicalTargets = ensureArray(faultModel.typicalTargets);
  const moduleTargets = ensureArray(faultModel.moduleTargets);
  const ids = kind === 'edge'
    ? [
      faultModel.targetEdgeId,
      faultModel.targetEdgeID,
      design.targetEdgeId,
      design.edgeId,
      visual.targetKind === 'edge' ? visual.targetId : '',
      target.edgeId,
      ...typicalTargets.filter((item) => String(item).startsWith('edge-'))
    ]
    : [
      faultModel.targetNodeId,
      faultModel.targetNodeID,
      faultModel.recommendedModuleId,
      design.targetNodeId,
      design.targetKind === 'node' ? design.targetId : '',
      visual.targetKind === 'node' ? visual.targetId : '',
      target.nodeId,
      ...typicalTargets.filter((item) => String(item).startsWith('node-'))
    ];
  return [...new Set(ids.filter(hasText))];
}

/**
 * 查找显式目标（findExplicitTarget）。
 * @param targets 目标集合；省略时使用 []。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param kind 类别；省略时使用 'node'。
 * 返回路径：null。
 * 返回路径：target ? { kind, id: target.id, reason: 'explicit-target' } : null。
 * 分支条件：ids.length === 0；满足时进入对应处理路径。
 */
function findExplicitTarget(targets = [], faultModel = {}, kind = 'node') {
  /**
   * Find explicit target.
   * Return case: null.
   * Return case: an object with kind, id, reason or null.
   * Early exit when ids.length === 0: null.
   * Delegates to explicitTargetIdsForFault, targets.find.
   */
  const ids = explicitTargetIdsForFault(faultModel, kind);
  if (ids.length === 0) {
    return null;
  }
  const target = targets.find((item) => ids.includes(item.id));
  return target ? { kind, id: target.id, reason: 'explicit-target' } : null;
}

/**
 * 查找兼容性故障目标（findCompatibleFaultTarget）。
 * @param faultModel 故障模型；省略时使用 {}。
 * @param context 上下文；省略时使用 {}。
 * 返回字段：kind（类别）、id（标识）、reason（reason）、slotId（slot标识）。
 * 返回路径：matchingSlotEdge。
 * 返回路径：explicitEdge。
 * 分支条件：isProtocolFaultLayer(layer)；满足时进入对应处理路径。
 * 分支条件：selectedEdge && targetAllowsFaultBySlot(selectedEdge, faultModel, context)；满足时进入对应处理路径。
 * 后续分支条件：matchingSlotEdge；按函数中的先后顺序参与处理。
 * 后续分支条件：explicitEdge；按函数中的先后顺序参与处理。
 * 后续分支条件：selectedEdge && explicitTargetIdsForFault(faultModel, 'edge').length === 0；按函数中的先后顺序参与处理。
 */
export function findCompatibleFaultTarget(faultModel = {}, context = {}) {
  /**
   * Find compatible fault target.
   * Return case: an object with kind, id, reason.
   * Return case: the matching slot edge value.
   * Return case: the explicit edge value.
   * Return case: an object with kind, id, reason or null.
   * Early exit when selectedEdge && targetAllowsFaultBySlot(selectedEdge, faultModel, context): an object with kind, id, reason.
   * Early exit when matchingSlotEdge: the matching slot edge value.
   * Early exit when explicitEdge: the explicit edge value.
   * Delegates to ensureArray, isProtocolFaultLayer, edges.find.
   * Delegates to targetAllowsFaultBySlot, findTargetByAllowedSlot, findExplicitTarget.
   * Delegates to explicitTargetIdsForFault, nodes.find, nodeMatchesFaultTargets.
   */
  const nodes = ensureArray(context.nodes);
  const edges = ensureArray(context.edges);
  const layer = faultModel.layer ?? 'electrical';

  if (isProtocolFaultLayer(layer)) {
    const selectedEdge = edges.find((edge) => edge.id === context.selectedEdgeId);
    if (selectedEdge && targetAllowsFaultBySlot(selectedEdge, faultModel, context)) {
      return { kind: 'edge', id: selectedEdge.id, reason: 'selected-edge' };
    }

    const matchingSlotEdge = findTargetByAllowedSlot(edges, faultModel, context);
    if (matchingSlotEdge) {
      return matchingSlotEdge;
    }

    const explicitEdge = findExplicitTarget(edges, faultModel, 'edge');
    if (explicitEdge) {
      return explicitEdge;
    }

    if (selectedEdge && explicitTargetIdsForFault(faultModel, 'edge').length === 0) {
      return { kind: 'edge', id: selectedEdge.id, reason: 'selected-edge' };
    }

    const matchingEdge = edges.find((edge) => canEdgeMatchesFaultTargets(edge, faultModel));
    if (matchingEdge) {
      return { kind: 'edge', id: matchingEdge.id, reason: 'module-target-edge' };
    }

    const firstEdge = edges[0];
    return firstEdge ? { kind: 'edge', id: firstEdge.id, reason: 'first-edge' } : null;
  }

  const selectedNode = nodes.find((node) => node.id === context.selectedNodeId);
  if (selectedNode && targetAllowsFaultBySlot(selectedNode, faultModel, context)) {
    const slot = targetAllowsFaultBySlot(selectedNode, faultModel, context);
    return { kind: 'node', id: selectedNode.id, reason: 'selected-node', slotId: slot.slotId || slot.id || '' };
  }

  const matchingSlotNode = findTargetByAllowedSlot(nodes, faultModel, context);
  if (matchingSlotNode) {
    return matchingSlotNode;
  }

  const explicitNode = findExplicitTarget(nodes, faultModel, 'node');
  if (explicitNode) {
    return explicitNode;
  }

  if (selectedNode && nodeMatchesFaultTargets(selectedNode, faultModel)) {
    return { kind: 'node', id: selectedNode.id, reason: 'selected-node' };
  }

  const matchingNode = nodes.find((node) => nodeMatchesFaultTargets(node, faultModel));
  return matchingNode ? { kind: 'node', id: matchingNode.id, reason: 'module-target' } : null;
}

/**
 * 构建故障Python模块Spec（buildFaultPythonModuleSpec）。
 * @param faultModel 故障模型；省略时使用 {}。
 * 返回字段：moduleId（module标识）、fileName（文件名称）、moduleName（module名称）、entryFunction（条目Function）、source（源）、parsedInterface（parsedInterface）。
 */
export function buildFaultPythonModuleSpec(faultModel = {}) {
  /**
   * Build fault python module spec.
   * Return case: an object with moduleId, fileName, moduleName, entryFunction, source, parsedInterface.
   * Delegates to getFaultRuntimeBehavior, resolveFaultParameters.
   */
  const behavior = getFaultRuntimeBehavior(faultModel) || 'additive_bias';
  const kind = PYTHON_KIND_BY_BEHAVIOR[behavior] ?? behavior;
  const moduleId = `fault_${faultModel.id ?? behavior}`.replace(/[^\w]+/g, '_');
  const params = resolveFaultParameters(faultModel);
  const source = [
    'import json',
    '',
    `PARAMS = json.loads(${JSON.stringify(JSON.stringify(params))})`,
    `KIND = ${JSON.stringify(kind)}`,
    '',
    'def _num(value, fallback=0.0):',
    '    try:',
    '        return float(value)',
    '    except (TypeError, ValueError):',
    '        return fallback',
    '',
    'def process(input_signal, time=0.0, dt=0.1):',
    '    value = _num(input_signal)',
    '    start = _num(PARAMS.get("start", 0.0))',
    '    duration = PARAMS.get("duration", None)',
    '    if time < start:',
    '        return value',
    '    if duration not in (None, "") and time > start + _num(duration):',
    '        return value',
    '    if KIND in ("bias", "parameter_bias", "additive_bias"):',
    '        return value + _num(PARAMS.get("offset", PARAMS.get("delta_p", PARAMS.get("bias", 0.0))))',
    '    if KIND == "scale":',
    '        return value * _num(PARAMS.get("scale", 1.0), 1.0)',
    '    if KIND == "attenuation":',
    '        if "scale" in PARAMS:',
    '            return value * _num(PARAMS.get("scale", 1.0), 1.0)',
    '        import math',
    '        attenuation_db = max(0.0, _num(PARAMS.get("attenuation_db", PARAMS.get("attenuationDb", 0.0))))',
    '        return value * math.pow(10.0, -attenuation_db / 20.0)',
    '    if KIND == "data_cutoff":',
    '        return 0.0',
    '    if KIND == "drift":',
    '        return value + max(time - start, 0.0) * _num(PARAMS.get("rate", 0.0))',
    '    if KIND == "step":',
    '        return _num(PARAMS.get("targetValue", PARAMS.get("target_value", PARAMS.get("value", PARAMS.get("stepValue", PARAMS.get("step_value", PARAMS.get("step", value)))))), value)',
    '    if KIND == "lock":',
    '        return _num(PARAMS.get("lock_value", 0.0))',
    '    if KIND == "saturation":',
    '        lower = PARAMS.get("lower", None)',
    '        upper = PARAMS.get("upper", None)',
    '        if lower not in (None, ""):',
    '            value = max(value, _num(lower))',
    '        if upper not in (None, ""):',
    '            value = min(value, _num(upper))',
    '        return value',
    '    if KIND == "tamper":',
    '        value = value * _num(PARAMS.get("scale", 1.0), 1.0) + _num(PARAMS.get("bias", 0.0))',
    '        return -value if bool(PARAMS.get("invert", False)) else value',
    '    if KIND in ("sign_flip", "jump_or_invert"):',
    '        base = -value if bool(PARAMS.get("invert", True)) else value',
    '        return base + _num(PARAMS.get("jump", 0.0))',
    '    if KIND in ("gaussian_noise", "white_noise", "colored_noise"):',
    '        return value + _num(PARAMS.get("std", PARAMS.get("amplitude", 0.0)))',
    '    return value',
    ''
  ].join('\n');

  return {
    moduleId,
    fileName: `${moduleId}.py`,
    moduleName: moduleId,
    entryFunction: 'process',
    source,
    parsedInterface: {
      fileName: `${moduleId}.py`,
      moduleName: moduleId,
      entryFunction: 'process',
      description: `${faultModel.name ?? faultModel.id ?? 'Fault'} wrapper`,
      rawSource: source,
      inputs: [
        { name: 'input_signal', type: 'float', default: 0, comment: 'upstream signal' },
        { name: 'time', type: 'float', default: 0, comment: 'simulation time' },
        { name: 'dt', type: 'float', default: 0.1, comment: 'simulation step' }
      ],
      outputs: [
        { name: 'output_signal', type: 'float', comment: 'faulted signal' }
      ],
      middleVars: []
    }
  };
}

/**
 * 打开电气故障导入（openElectricalFaultImport）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
export function openElectricalFaultImport() {
  /**
   * Open electrical fault import.
   * Delegates to window.openOv.
   */
  window.openOv?.('ov-elec');
}

/**
 * 打开协议故障导入（openProtocolFaultImport）。
 * 此函数没有显式返回值；调用效果由函数体中的状态更新或调用体现。
 */
export function openProtocolFaultImport() {
  /**
   * Open protocol fault import.
   * Delegates to window.openOv.
   */
  window.openOv?.('ov-proto');
}
