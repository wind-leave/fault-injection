// 模块定位：src/services/noiseFaultRuntime.js。
// 公开接口：NOISE_FAULT_DEFINITIONS、NOISE_FAULT_TYPES、sampleNoise。
/**
 * 噪声故障定义集合（NOISE_FAULT_DEFINITIONS）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const NOISE_FAULT_DEFINITIONS = Object.freeze([
  { id: 'gaussian_noise', name: '独立高斯噪声', formula: 'y_fault = y + N(mean, std²)', defaultParameters: { mean: 0, std: 0.1, seed: 1, start: 0, duration: '' } },
  { id: 'uniform_white_noise', name: '均匀分布白噪声', formula: 'y_fault = y + mean + U(-amplitude, amplitude)', defaultParameters: { mean: 0, amplitude: 0.1, seed: 1, start: 0, duration: '' } },
  { id: 'gaussian_colored_noise', name: '高斯有色噪声', formula: 'y_fault = y + mean + n; n = alpha*n_prev + std*sqrt(1-alpha²)*N(0,1)', defaultParameters: { mean: 0, std: 0.1, alpha: 0.9, seed: 1, start: 0, duration: '' } }
]);

/**
 * 噪声故障类型集合（NOISE_FAULT_TYPES）。
 * 初始化来源：Object.freeze；调用结果作为该变量的初始值。
 */
export const NOISE_FAULT_TYPES = Object.freeze(NOISE_FAULT_DEFINITIONS.map(({ id }) => id));

/**
 * 有限（finite）。
 * @param value 值。
 * @param fallback 回退值。
 * 返回路径：Number.isFinite(parsed) ? parsed : fallback。
 */
function finite(value, fallback) {
  /**
   * Coordinate finite.
   * Return case: the parsed value or the fallback value.
   */
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * floatHex（floatHex）。
 * @param value 值。
 * 返回路径：[...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')。
 */
function floatHex(value) {
  /**
   * Coordinate float hex.
   * Return case: [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('').
   */
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value, true);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Counter-based sampling: repeat evaluations of one timestamp are identical,
// including simulations with sub-picosecond steps. Channels use separate streams.
/**
 * uniform（uniform）。
 * @param seed 种子。
 * @param stream stream。
 * @param time 时间。
 * @param salt salt。
 * 返回路径：(hash + 0.5) / 4294967296。
 */
function uniform(seed, stream, time, salt) {
  /**
   * Coordinate uniform.
   * Return case: (hash + 0.5) / 4294967296.
   * Delegates to floatHex.
   */
  const bytes = new TextEncoder().encode(`${floatHex(seed)}|${stream}|${floatHex(time)}|${salt}`);
  let hash = 2166136261;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  hash = (hash ^ (hash >>> 16)) >>> 0;
  return (hash + 0.5) / 4294967296;
}

/**
 * 采样噪声（sampleNoise）。
 * @param type 类型。
 * @param parameters 参数；省略时使用 {}。
 * @param time 时间；省略时使用 0。
 * @param stream stream；省略时使用 ''。
 * @param state 状态；省略时使用 {}。
 * 返回路径：mean + (2 * uniform(seed, stream, time, 'u') - 1) * Math.max(0, finite(parameters.amplitude, 0.1))。
 * 返回路径：mean + std * gaussian。
 * 分支条件：type === 'uniform_white_noise'；满足时进入对应处理路径。
 * 分支条件：type !== 'gaussian_colored_noise'；满足时进入对应处理路径。
 * 后续分支条件：previous?.time === time && previous.signature === signature；按函数中的先后顺序参与处理。
 * 成员写入：state.noiseStreams、state.noiseStreams[stream]；调用时需考虑这些状态变更。
 */
export function sampleNoise(type, parameters = {}, time = 0, stream = '', state = {}) {
  /**
   * Coordinate sample noise.
   * Return case: mean + (2 * uniform(seed, stream, time, 'u') - 1) * Math.max(0, finite(parameters.amplitude, 0.1)).
   * Return case: mean + std * gaussian.
   * Return case: mean + previous.value.
   * Return case: mean + value.
   * Early exit when type === 'uniform_white_noise': mean + (2 * uniform(seed, stream, time, 'u') - 1) * Math.max(0, finite(parameters.amplitude, 0.1)).
   * Early exit when type !== 'gaussian_colored_noise': mean + std * gaussian.
   * Early exit when previous?.time === time && previous.signature === signature: mean + previous.value.
   * Updates member state: state.noiseStreams, state.noiseStreams[].
   * Delegates to finite, uniform.
   */
  const seed = finite(parameters.seed, 1);
  const mean = finite(parameters.mean, 0);
  const std = Math.max(0, finite(parameters.std, 0.1));
  if (type === 'uniform_white_noise') {
    return mean + (2 * uniform(seed, stream, time, 'u') - 1) * Math.max(0, finite(parameters.amplitude, 0.1));
  }
  const gaussian = Math.sqrt(-2 * Math.log(uniform(seed, stream, time, 'a')))
    * Math.cos(2 * Math.PI * uniform(seed, stream, time, 'b'));
  if (type !== 'gaussian_colored_noise') return mean + std * gaussian;
  const alpha = Math.max(-0.999, Math.min(0.999, finite(parameters.alpha, 0.9)));
  const signature = JSON.stringify([seed, mean, std, alpha, parameters.start, parameters.duration]);
  state.noiseStreams ??= {};
  const previous = state.noiseStreams[stream];
  if (previous?.time === time && previous.signature === signature) return mean + previous.value;
  const value = previous && previous.signature === signature && previous.time < time
    ? alpha * previous.value + std * Math.sqrt(1 - alpha * alpha) * gaussian
    : std * gaussian;
  state.noiseStreams[stream] = { time, value, signature };
  return mean + value;
}
