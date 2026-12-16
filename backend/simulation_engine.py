# Python 模块：backend/simulation_engine.py。
# 公开定义：SimulationSession、run_simulation。
# 依赖模块：copy、math、re、threading、time、backend.fault_runtime、backend.schemas、backend.simulation_functions。
import copy
import math
import re
import threading
import time

from backend.fault_runtime import FaultRuntime
from backend.schemas import (
    SimulationBackendError,
    ensure_number,
    ensure_rf_complex_envelope,
    ensure_rf_complex_envelope_batch,
)
from backend.simulation_functions import deterministic_gaussian_noise, deterministic_noise, first_numeric as _first_numeric, periodic_gate


# The one-shot endpoint is primarily used for offline runs.  It may process a
# long envelope timeline, while interactive session calls remain capped by the
# separate per-response limit below.
# 模块配置 MAX_FULL_RUN_SAMPLES：最大值FULL运行采样点集合。
# 初始化值：20000000。
MAX_FULL_RUN_SAMPLES = 20_000_000
# 模块配置 DEFAULT_SIMULATION_SESSION_IDLE_TIMEOUT_SECONDS：默认仿真会话空闲TIMEOUTSECONDS。
# 初始化值：900.0。
DEFAULT_SIMULATION_SESSION_IDLE_TIMEOUT_SECONDS = 900.0


# 校验full运行采样数量（_validate_full_run_sample_count）。
# 参数 sample_count：采样数量。
# 无显式返回数据；主要通过状态更新或下游调用完成处理。
# 分支条件：sample_count > MAX_FULL_RUN_SAMPLES；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Validate full run sample count.
# Input sample_count: Sample count supplied by the caller.
# Delegates to SimulationBackendError.
# Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'simulationConfig.samples', f'full simulation sample count exceeds t.
def _validate_full_run_sample_count(sample_count):
    if sample_count > MAX_FULL_RUN_SAMPLES:
        raise SimulationBackendError(
            "SIMULATION_LIMIT_EXCEEDED",
            "simulationConfig.samples",
            f"full simulation sample count exceeds the limit of {MAX_FULL_RUN_SAMPLES}",
        )


# round时间（_round_time）。
# 参数 value：值。
# 返回路径：round(float(value) + 0.0, 18)。
# Coordinate round time.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of round.
def _round_time(value):
    # Preserve a 0.01 ps (1e-14 s) simulation step in emitted timelines.
    return round(float(value) + 0.0, 18)


# 文本（_text）。
# 参数 value：值。
# 返回路径：str(value or '').strip().lower()。
# Normalize a text field and fall back when no nonempty value remains.
# Input value: Input value to normalize, inspect or transform.
# Return case: str(value or '').strip().lower().
def _text(value):
    return str(value or "").strip().lower()


# 射频噪声（_rf_noise）。
# 参数 node_id：节点标识。
# 参数 step_index：阶跃索引。
# 参数 time：时间。
# 返回路径：deterministic_noise(seed, step_index, time)。
# Coordinate rf noise.
# Input node_id: Stable identifier for node.
# Input step_index: Step index supplied by the caller.
# Input time: Current simulation time in seconds.
# Return case: the result of deterministic_noise.
# Delegates to ord, deterministic_noise.
def _rf_noise(node_id, step_index, time):
    seed = sum(ord(char) for char in str(node_id or "rf"))
    return deterministic_noise(seed, step_index, time)


# Generate one independent wideband RF-noise sample per simulation time.
# 参数 node_id：节点标识。
# 参数 time：时间。
# 返回路径：deterministic_gaussian_noise(seed, sample_index, 0.0)。
# Coordinate rf gaussian noise.
# Input node_id: Stable identifier for node.
# Input time: Current simulation time in seconds.
# Return case: the result of deterministic_gaussian_noise.
# Delegates to ord, deterministic_gaussian_noise.
def _rf_gaussian_noise(node_id, time):
    """Generate one independent wideband RF-noise sample per simulation time."""
    seed = sum(ord(char) for char in str(node_id or "rf"))
    # Timelines preserve 10 fs precision.  This makes adjacent RF simulation
    # samples distinct without relying on mutable source-node state.
    sample_index = int(round(float(time) * 1e15))
    return deterministic_gaussian_noise(seed, sample_index, 0.0)


# Apply configurable broadband Gaussian noise after RF modulation.
# 参数 node：节点。
# 参数 value：值。
# 参数 time：时间。
# 返回路径：value。
# 返回路径：value + noise_rms * _rf_gaussian_noise(node.id, time)。
# 分支条件：not enabled；满足时执行对应分支。
# Coordinate add configured rf noise.
# Input node: Node supplied by the caller.
# Input value: Input value to normalize, inspect or transform.
# Input time: Current simulation time in seconds.
# Return case: the value value.
# Return case: value + noise_rms * _rf_gaussian_noise(node.id, time).
# Early exit when not enabled: the value value.
# Delegates to params.get, _first_numeric, abs.
# Delegates to math.pow, math.sqrt, _rf_gaussian_noise.
def _add_configured_rf_noise(node, value, time):
    """Apply configurable broadband Gaussian noise after RF modulation.

    The noise is deliberately sampled at every RF simulation point rather
    than being held for the configured noise-bandwidth interval.  The old
    hold behavior produced a near-DC offset over an FFT window, leaving the
    spectrum baseline empty instead of creating a broadband noise floor.
    """
    params = node.parameters
    enabled = str(params.get("additiveNoiseEnabled", "")).strip().lower() in {"1", "true", "yes", "on"}
    if not enabled:
        return value
    snr = _first_numeric(params, ("additiveNoiseSnrDb",), 20.0)
    bandwidth = max(1.0, _first_numeric(params, ("additiveNoiseBandwidthHz",), 1e6))
    reference_amplitude = abs(_first_numeric(params, ("amplitude", "power", "value"), 0.0))
    noise_scale = math.pow(10.0, -snr / 20.0) * math.sqrt(bandwidth / 1e6)
    # The carrier is represented by peak voltage, whereas Gaussian noise is
    # specified by RMS magnitude.  Retain the existing bandwidth normalization
    # so the source's noise-bandwidth control continues to set noise density.
    noise_rms = reference_amplitude / math.sqrt(2.0) * noise_scale
    return value + noise_rms * _rf_gaussian_noise(node.id, time)


# 添加configured射频复数噪声（_add_configured_rf_complex_noise）。
# 参数 node：节点。
# 参数 envelope：包络。
# 参数 time：时间。
# 返回路径：envelope。
# 返回字段：i（i）、q（q）。
# 分支条件：not enabled；满足时执行对应分支。
# Coordinate add configured rf complex noise.
# Input node: Node supplied by the caller.
# Input envelope: Envelope supplied by the caller.
# Input time: Current simulation time in seconds.
# Return case: the envelope value.
# Return case: a dictionary with i, q; unpacked keys retain the base record.
# Early exit when not enabled: the envelope value.
# Delegates to params.get, _first_numeric, abs.
# Delegates to math.pow, math.sqrt, _rf_gaussian_noise.
def _add_configured_rf_complex_noise(node, envelope, time):
    params = node.parameters
    enabled = str(params.get("additiveNoiseEnabled", "")).strip().lower() in {"1", "true", "yes", "on"}
    if not enabled:
        return envelope
    snr = _first_numeric(params, ("additiveNoiseSnrDb",), 20.0)
    bandwidth = max(1.0, _first_numeric(params, ("additiveNoiseBandwidthHz",), 1e6))
    reference_amplitude = abs(_first_numeric(params, ("amplitude", "power"), 0.0))
    noise_scale = math.pow(10.0, -snr / 20.0) * math.sqrt(bandwidth / 1e6)
    component_rms = reference_amplitude * noise_scale / math.sqrt(2.0)
    return {
        **envelope,
        "i": envelope["i"] + component_rms * _rf_gaussian_noise(f"{node.id}:i", time),
        "q": envelope["q"] + component_rms * _rf_gaussian_noise(f"{node.id}:q", time),
    }


# trapezoid脉冲gate（_trapezoid_pulse_gate）。
# 参数 time：时间。
# 参数 period：period。
# 参数 width：宽度。
# 参数 rise_time：rise时间。
# 参数 fall_time：fall时间。
# 返回路径：0.0。
# 返回路径：phase / rise。
# 返回路径：max(0.0, (width - phase) / fall)。
# 分支条件：period <= 0.0 or width <= 0.0；满足时执行对应分支。
# 分支条件：phase >= width；满足时执行对应分支。
# Coordinate trapezoid pulse gate.
# Input time: Current simulation time in seconds.
# Input period: Period supplied by the caller.
# Input width: Width supplied by the caller.
# Input rise_time: Rise time supplied by the caller.
# Input fall_time: Fall time supplied by the caller.
# Return case: 0.0.
# Return case: phase / rise.
# Return case: the result of max.
# Return case: 1.0.
# Early exit when period <= 0.0 or width <= 0.0: 0.0.
# Early exit when phase >= width: 0.0.
# Early exit when rise > 0.0 and phase < rise: phase / rise.
def _trapezoid_pulse_gate(time, period, width, rise_time, fall_time):
    if period <= 0.0 or width <= 0.0:
        return 0.0
    phase = time % period
    if phase >= width:
        return 0.0
    rise = min(max(0.0, rise_time), width)
    fall = min(max(0.0, fall_time), width)
    if rise + fall > width and rise + fall > 0.0:
        scale = width / (rise + fall)
        rise *= scale
        fall *= scale
    if rise > 0.0 and phase < rise:
        return phase / rise
    if fall > 0.0 and phase >= width - fall:
        return max(0.0, (width - phase) / fall)
    return 1.0


# Generate I/Q directly; the RF carrier is represented by its reference frequency.
# 参数 node：节点。
# 参数 time：时间。
# 返回路径：_add_configured_rf_complex_noise(node, envelope, time)。
# 分支条件：modulation == 'am'；满足时执行对应分支。
# 分支条件：modulation == 'fm'；满足时执行对应分支。
# Coordinate rf complex envelope source value.
# Input node: Node supplied by the caller.
# Input time: Current simulation time in seconds.
# Return case: the result of _add_configured_rf_complex_noise.
# Updates member state: envelope[].
# Delegates to _first_numeric, _text, params.get.
# Delegates to math.sin, _trapezoid_pulse_gate, math.floor.
# Delegates to _rf_noise, math.cos, abs.
def _rf_complex_envelope_source_value(node, time):
    """Generate I/Q directly; the RF carrier is represented by its reference frequency."""
    params = node.parameters
    amplitude = _first_numeric(params, ("amplitude", "power"), 0.0)
    modulation = "pulse" if _first_numeric(params, ("rfComplexEnvelopeOutput",), 0.0) > 0.0 else (_text(params.get("rfModulation")) or "cw")
    reference_frequency = max(0.0, _first_numeric(params, ("centerFrequencyHz", "frequency"), 0.0))
    impedance = 50.0
    modulation_rate = max(1e-6, _first_numeric(params, ("modulationRateHz",), 1.0))
    modulation_phase = 2.0 * math.pi * modulation_rate * time
    magnitude = amplitude
    phase = _first_numeric(params, ("initialPhaseRad", "phase"), 0.0)

    if modulation == "am":
        depth = min(1.0, max(0.0, _first_numeric(params, ("modulationDepthRatio",), 0.0)))
        magnitude *= 1.0 + depth * math.sin(modulation_phase)
    elif modulation == "fm":
        deviation = max(0.0, _first_numeric(params, ("frequencyDeviationHz",), 0.0))
        phase += min(deviation / modulation_rate, 1000.0) * math.sin(modulation_phase)
    elif modulation == "pm":
        phase += _first_numeric(params, ("phaseDeviationRad",), 0.0) * math.sin(modulation_phase)
    elif modulation == "pulse":
        period = _first_numeric(params, ("pulsePeriodSeconds",), 0.0)
        if period <= 0.0:
            period = 1.0 / max(1e-6, _first_numeric(params, ("prfHz",), 1.0))
        width = min(period, max(0.0, _first_numeric(params, ("pulseWidthSeconds",), 0.0)))
        # RF complex envelopes have an ideal rectangular pulse contract;
        # rise/fall controls are intentionally not exported or applied.
        magnitude *= _trapezoid_pulse_gate(
            time,
            period,
            width,
            0.0,
            0.0,
        )
    elif modulation == "digital":
        bandwidth = max(1e-6, _first_numeric(params, ("bandwidthHz",), 1.0))
        symbol_rate = max(1e-6, _first_numeric(params, ("symbolRateHz",), bandwidth))
        sample_rate = _first_numeric(params, ("sampleRateHz",), symbol_rate * 2.0)
        effective_rate = min(symbol_rate, max(sample_rate / 2.0, 1e-6))
        symbol_index = math.floor(time * effective_rate)
        magnitude *= 1.0 if _rf_noise(node.id, symbol_index, time) >= 0.0 else -1.0

    envelope = {
        "i": magnitude * math.cos(phase),
        "q": magnitude * math.sin(phase),
        "referenceFrequencyHz": reference_frequency,
        "impedanceOhm": impedance,
        "unit": "V",
    }
    if modulation == "noise":
        snr = _first_numeric(params, ("snrDb",), 0.0)
        bandwidth = max(1.0, _first_numeric(params, ("bandwidthHz",), 1e6))
        component_rms = abs(amplitude) * math.pow(10.0, -snr / 20.0) * math.sqrt(bandwidth / 1e6) / math.sqrt(2.0)
        envelope["i"] += component_rms * _rf_gaussian_noise(f"{node.id}:mod-i", time)
        envelope["q"] += component_rms * _rf_gaussian_noise(f"{node.id}:mod-q", time)
    return _add_configured_rf_complex_noise(node, envelope, time)


# 射频源值（_rf_source_value）。
# 参数 node：节点。
# 参数 time：时间。
# 返回路径：_add_configured_rf_noise(node, power * (1.0 + depth * math.sin(modulation_phase)) * carrier, time)。
# 返回路径：_add_configured_rf_noise(node, power * math.sin(carrier_phase + index * math.sin(modulation_phase)), time)。
# 返回路径：_add_configured_rf_noise(node, power * math.sin(carrier_phase + deviation * math.sin(modulation_phase)), time)。
# 分支条件：modulation == 'am'；满足时执行对应分支。
# 分支条件：modulation == 'fm'；满足时执行对应分支。
# Coordinate rf source value.
# Input node: Node supplied by the caller.
# Input time: Current simulation time in seconds.
# Return case: the result of _add_configured_rf_noise.
# Delegates to _first_numeric, _text, params.get.
# Delegates to math.sin, _add_configured_rf_noise, periodic_gate.
# Delegates to math.floor, _rf_noise, math.pow.
def _rf_source_value(node, time):
    params = node.parameters
    power = _first_numeric(params, ("amplitude", "power", "value"), 0.0)
    modulation = _text(params.get("rfModulation")) or "cw"
    center_frequency = max(0.0, _first_numeric(params, ("centerFrequencyHz", "frequency"), 0.0))
    carrier_phase = 2.0 * math.pi * center_frequency * time
    carrier = math.sin(carrier_phase)
    modulation_rate = max(1e-6, _first_numeric(params, ("modulationRateHz",), 1.0))
    modulation_phase = 2.0 * math.pi * modulation_rate * time

    if modulation == "am":
        depth = min(1.0, max(0.0, _first_numeric(params, ("modulationDepthRatio",), 0.0)))
        return _add_configured_rf_noise(node, power * (1.0 + depth * math.sin(modulation_phase)) * carrier, time)
    if modulation == "fm":
        deviation = max(0.0, _first_numeric(params, ("frequencyDeviationHz",), 0.0))
        index = min(deviation / modulation_rate, 1000.0)
        return _add_configured_rf_noise(node, power * math.sin(carrier_phase + index * math.sin(modulation_phase)), time)
    if modulation == "pm":
        deviation = _first_numeric(params, ("phaseDeviationRad",), 0.0)
        return _add_configured_rf_noise(node, power * math.sin(carrier_phase + deviation * math.sin(modulation_phase)), time)
    if modulation == "pulse":
        period = _first_numeric(params, ("pulsePeriodSeconds",), 0.0)
        if period <= 0.0:
            # Compatibility with executable packages created before 重周
            # replaced PRF in the signal-source configuration.
            prf = max(1e-6, _first_numeric(params, ("prfHz",), 1.0))
            period = 1.0 / prf
        width = min(period, max(0.0, _first_numeric(params, ("pulseWidthSeconds",), 0.0)))
        return _add_configured_rf_noise(node, power * carrier if periodic_gate(time, period, width) else 0.0, time)
    if modulation == "digital":
        bandwidth = max(1e-6, _first_numeric(params, ("bandwidthHz",), 1.0))
        symbol_rate = max(1e-6, _first_numeric(params, ("symbolRateHz",), bandwidth))
        sample_rate = _first_numeric(params, ("sampleRateHz",), symbol_rate * 2.0)
        effective_rate = min(symbol_rate, max(sample_rate / 2.0, 1e-6))
        symbol_index = math.floor(time * effective_rate)
        symbol = 1.0 if _rf_noise(node.id, symbol_index, time) >= 0.0 else -1.0
        return _add_configured_rf_noise(node, power * symbol * carrier, time)
    if modulation == "noise":
        snr = _first_numeric(params, ("snrDb",), 0.0)
        bandwidth = max(1.0, _first_numeric(params, ("bandwidthHz",), 1e6))
        noise_scale = math.pow(10.0, -snr / 20.0) * math.sqrt(bandwidth / 1e6)
        signal = power * carrier + abs(power) / math.sqrt(2.0) * noise_scale * _rf_gaussian_noise(node.id, time)
        return _add_configured_rf_noise(node, signal, time)
    return _add_configured_rf_noise(node, power * carrier, time)


# 源值（_source_value）。
# 参数 node：节点。
# 参数 time：时间。
# 返回路径：[dict(envelope) for _ in range(vector_length)]。
# 返回路径：ensure_rf_complex_envelope_batch(params['value'], 'parameters.value')。
# 返回路径：_rf_complex_envelope_source_value(node, time)。
# 分支条件：output_ports and output_ports[0]['dataType'] == 'rf_complex_envelope'；满足时执行对应分支。
# 分支条件：vector_length > 0；满足时执行对应分支。
# Coordinate source value.
# Input node: Node supplied by the caller.
# Input time: Current simulation time in seconds.
# Return case: the collection built from the matching entries.
# Return case: the result of ensure_rf_complex_envelope_batch.
# Return case: the result of _rf_complex_envelope_source_value.
# Return case: the result of ensure_rf_complex_envelope.
# Early exit when isinstance(params.get('value'), list): the result of ensure_rf_complex_envelope_batch.
# Early exit when _text(params.get('signalDomain')) == 'rf' or _first_numeric(params, ('rfComplexEnvelopeOutput',), 0.: the result of _rf_complex_envelope_source_value.
# Early exit when isinstance(value, dict): the result of ensure_rf_complex_envelope.
# Delegates to _first_numeric, _rf_complex_envelope_source_value, params.get.
# Delegates to ensure_rf_complex_envelope_batch, _text, ensure_rf_complex_envelope.
# Delegates to _default_output_value, ensure_number, _rf_source_value.
def _source_value(node, time):
    params = node.parameters
    output_ports = getattr(node, "output_ports", ())
    if output_ports and output_ports[0]["dataType"] == "rf_complex_envelope":
        vector_length = int(_first_numeric(params, ("rfComplexEnvelopeVectorLength",), 0.0))
        if vector_length > 0:
            envelope = _rf_complex_envelope_source_value(node, time)
            return [dict(envelope) for _ in range(vector_length)]
        if isinstance(params.get("value"), list):
            return ensure_rf_complex_envelope_batch(params["value"], "parameters.value")
        if _text(params.get("signalDomain")) == "rf" or _first_numeric(params, ("rfComplexEnvelopeOutput",), 0.0) > 0.0:
            return _rf_complex_envelope_source_value(node, time)
        value = params.get("value")
        if isinstance(value, dict):
            return ensure_rf_complex_envelope(value, "parameters.value")
        return _default_output_value(node, 0)
    if isinstance(params.get("value"), list):
        return [ensure_number(item, f"parameters.value[{index}]") for index, item in enumerate(params["value"])]
    if _text(params.get("signalDomain")) == "rf":
        return _rf_source_value(node, time)
    wave_type = _text(params.get("waveType"))
    if wave_type:
        amplitude = _first_numeric(params, ("amplitude", "value"), 0.0)
        frequency = _first_numeric(params, ("frequency",), 1.0)
        phase = _first_numeric(params, ("phase",), 0.0)
        offset = _first_numeric(params, ("offset",), 0.0)
        if wave_type in {"constant", "常值"}:
            return amplitude
        if wave_type in {"step", "阶跃"}:
            initial_value = _first_numeric(params, ("initialValue",), 0.0)
            final_value = _first_numeric(params, ("finalValue", "amplitude"), amplitude)
            step_time = max(0.0, _first_numeric(params, ("stepTime", "frequency"), 1.0))
            return final_value if time >= step_time else initial_value
        if wave_type in {"ramp", "slope"}:
            initial_value = _first_numeric(params, ("initialValue", "offset"), offset)
            slope = _first_numeric(params, ("slope", "amplitude"), amplitude)
            start_time = max(0.0, _first_numeric(params, ("startTime",), 0.0))
            return initial_value + (slope * (time - start_time) if time >= start_time else 0.0)
        if wave_type in {"pulse", "脉冲"}:
            low_value = _first_numeric(params, ("lowValue",), 0.0)
            if frequency <= 0.0:
                return low_value
            raw_duty = _first_numeric(params, ("dutyCycle",), 50.0)
            duty_cycle = raw_duty / 100.0 if raw_duty > 1.0 else raw_duty
            duty_cycle = min(1.0, max(0.0, duty_cycle))
            cycle = ((2.0 * math.pi * frequency * time + phase) % (2.0 * math.pi)) / (2.0 * math.pi)
            return amplitude if cycle < duty_cycle else low_value
        if wave_type in {"noise", "random"}:
            pseudo_random = math.sin((time + phase) * 12.9898) * 43758.5453
            return offset + amplitude * ((pseudo_random - math.floor(pseudo_random)) * 2.0 - 1.0)
        if wave_type in {"sine", "sin", "正弦"}:
            return offset + amplitude * math.sin(2.0 * math.pi * frequency * time + phase)

    return _first_numeric(
        params,
        ("value", "amplitude", "initialState", "payloadValue", "commandValue", "power"),
        0.0,
    )


# Describe a directly connected RF source without sampling its carrier.
# 参数 graph：图。
# 参数 node：节点。
# 参数 input_index：输入索引。
# 参数 mode：模式。
# 参数 fault_runtime：故障运行态。
# 参数 time：时间。
# 返回路径：None。
# 返回字段：frequency_hz（频率Hz）、amplitude（幅度）、phase_rad（相位rad）。
# 分支条件：edge is None；满足时执行对应分支。
# 分支条件：source.type != 'signal_source' or _text(source.parameters.get('signalDomain')) != 'rf'；满足时执行对应分支。
# Coordinate rf input descriptor.
# Input graph: Compiled simulation graph with nodes and connections.
# Input node: Node supplied by the caller.
# Input input_index: Input index supplied by the caller.
# Input mode: Mode supplied by the caller.
# Input fault_runtime: Fault runtime supplied by the caller.
# Input time: Current simulation time in seconds.
# Return case: None.
# Return case: a dictionary with frequency_hz, amplitude, phase_rad.
# Early exit when edge is None: None.
# Early exit when source.type != 'signal_source' or _text(source.parameters.get('signalDomain')) != 'rf': None.
# Early exit when modulation == 'noise': None.
# Delegates to graph.incoming.get, _text, source.parameters.get.
# Delegates to _first_numeric, params.get, math.sin.
# Delegates to periodic_gate, _rf_noise, math.floor.
def _rf_input_descriptor(graph, node, input_index, mode, fault_runtime, time):
    """Describe a directly connected RF source without sampling its carrier."""
    edge = next(
        (
            candidate for candidate in graph.incoming.get(node.id, [])
            if candidate.target_port_index == input_index
        ),
        None,
    )
    if edge is None:
        return None
    source = graph.nodes[edge.source_node_id]
    if source.type != "signal_source" or _text(source.parameters.get("signalDomain")) != "rf":
        return None

    params = source.parameters
    amplitude = _first_numeric(params, ("amplitude", "power", "value"), 0.0)
    modulation = _text(params.get("rfModulation")) or "cw"
    phase_rad = _first_numeric(params, ("phase",), 0.0)
    modulation_rate = max(1e-6, _first_numeric(params, ("modulationRateHz",), 1.0))
    modulation_phase = 2.0 * math.pi * modulation_rate * time
    if modulation == "am":
        depth = min(1.0, max(0.0, _first_numeric(params, ("modulationDepthRatio",), 0.0)))
        amplitude *= 1.0 + depth * math.sin(modulation_phase)
    elif modulation == "fm":
        deviation = max(0.0, _first_numeric(params, ("frequencyDeviationHz",), 0.0))
        phase_rad += min(deviation / modulation_rate, 1000.0) * math.sin(modulation_phase)
    elif modulation == "pm":
        phase_rad += _first_numeric(params, ("phaseDeviationRad",), 0.0) * math.sin(modulation_phase)
    elif modulation == "pulse":
        period = _first_numeric(params, ("pulsePeriodSeconds",), 0.0)
        width = min(period, max(0.0, _first_numeric(params, ("pulseWidthSeconds",), 0.0)))
        if period <= 0.0 or not periodic_gate(time, period, width):
            amplitude = 0.0
    elif modulation == "digital":
        symbol_rate = max(1e-6, _first_numeric(params, ("symbolRateHz", "bandwidthHz"), 1.0))
        symbol = 1.0 if _rf_noise(source.id, math.floor(time * symbol_rate), time) >= 0.0 else -1.0
        amplitude *= symbol
    elif modulation == "noise":
        # Preserve the sampled implementation for noise-like waveforms.
        return None
    if mode == "actual":
        amplitude = fault_runtime.apply_edge_value(edge.id, amplitude, time)
        input_name = node.module.inputs[input_index] if input_index < len(node.module.inputs) else "rf_input"
        amplitude = fault_runtime.apply_node_input(node.id, input_name, amplitude, time)
    return {
        "frequency_hz": max(0.0, _first_numeric(params, ("centerFrequencyHz", "frequency"), 0.0)),
        "amplitude": amplitude,
        "phase_rad": phase_rad,
    }


# 默认输入值（_default_input_value）。
# 参数 node：节点。
# 参数 index：索引。
# 返回路径：[0.0] * int(port['vectorLength'])。
# 返回路径：_default_rf_complex_envelope(port)。
# 返回路径：0.0。
# 分支条件：index < len(node.input_ports)；满足时执行对应分支。
# 分支条件：port['dataType'] == 'vector'；满足时执行对应分支。
# Coordinate default input value.
# Input node: Node supplied by the caller.
# Input index: Index supplied by the caller.
# Return case: [0.0] * int(port['vectorLength']).
# Return case: the result of _default_rf_complex_envelope.
# Return case: 0.0.
# Early exit when port['dataType'] == 'vector': [0.0] * int(port['vectorLength']).
# Early exit when port['dataType'] == 'rf_complex_envelope': the result of _default_rf_complex_envelope.
# Delegates to _default_rf_complex_envelope.
def _default_input_value(node, index):
    if index < len(node.input_ports):
        port = node.input_ports[index]
        if port["dataType"] == "vector":
            return [0.0] * int(port["vectorLength"])
        if port["dataType"] == "rf_complex_envelope":
            return _default_rf_complex_envelope(port)
    return 0.0


# 默认输出集合（_default_outputs）。
# 参数 node：节点。
# 返回路径：{output_name: _default_output_value(node, index) for index, output_name in enumerate(node.output_names)}。
# Coordinate default outputs.
# Input node: Node supplied by the caller.
# Return case: the collection built from the matching entries.
# Delegates to _default_output_value.
def _default_outputs(node):
    return {
        output_name: _default_output_value(node, index)
        for index, output_name in enumerate(node.output_names)
    }


# 默认输出值（_default_output_value）。
# 参数 node：节点。
# 参数 index：索引。
# 返回路径：[0.0] * int(port['vectorLength'])。
# 返回路径：_default_rf_complex_envelope(port)。
# 返回路径：0.0。
# 分支条件：index < len(node.output_ports)；满足时执行对应分支。
# 分支条件：port['dataType'] == 'vector'；满足时执行对应分支。
# Coordinate default output value.
# Input node: Node supplied by the caller.
# Input index: Index supplied by the caller.
# Return case: [0.0] * int(port['vectorLength']).
# Return case: the result of _default_rf_complex_envelope.
# Return case: 0.0.
# Early exit when port['dataType'] == 'vector': [0.0] * int(port['vectorLength']).
# Early exit when port['dataType'] == 'rf_complex_envelope': the result of _default_rf_complex_envelope.
# Delegates to _default_rf_complex_envelope.
def _default_output_value(node, index):
    if index < len(node.output_ports):
        port = node.output_ports[index]
        if port["dataType"] == "vector":
            return [0.0] * int(port["vectorLength"])
        if port["dataType"] == "rf_complex_envelope":
            return _default_rf_complex_envelope(port)
    return 0.0


# 默认射频复数包络（_default_rf_complex_envelope）。
# 参数 port：端口。
# 返回路径：[dict(value) for _ in range(vector_length)]。
# 返回路径：value。
# 分支条件：isinstance(impedance, (int, float)) and (not isinstance(impedance, bool)) and (impedance > 0.0)；满足时执行对应分支。
# 分支条件：str(port.get('unit', '')).strip()；满足时执行对应分支。
# Coordinate default rf complex envelope.
# Input port: Port supplied by the caller.
# Return case: the collection built from the matching entries.
# Return case: the value value.
# Updates member state: value[].
# Early exit when isinstance(vector_length, int) and (not isinstance(vector_length, bool)) and (vector_length > 0): the collection built from the matching entries.
# Delegates to port.get.
def _default_rf_complex_envelope(port):
    value = {
        "i": 0.0,
        "q": 0.0,
        "referenceFrequencyHz": float(port.get("referenceFrequencyHz") or 0.0),
    }
    impedance = port.get("impedanceOhm")
    if isinstance(impedance, (int, float)) and not isinstance(impedance, bool) and impedance > 0.0:
        value["impedanceOhm"] = float(impedance)
    if str(port.get("unit", "")).strip():
        value["unit"] = str(port["unit"]).strip()
    vector_length = port.get("vectorLength")
    if isinstance(vector_length, int) and not isinstance(vector_length, bool) and vector_length > 0:
        return [dict(value) for _ in range(vector_length)]
    return value


# 确保端口值（_ensure_port_value）。
# 参数 node：节点。
# 参数 direction：方向。
# 参数 index：索引。
# 参数 value：值。
# 返回路径：value。
# 返回路径：[ensure_number(item, f'nodes.{node.id}.{direction}s[{index}][{item_index}]') for item_index, item in enumerate(value)]。
# 返回路径：ensure_rf_complex_envelope_batch(value, f'nodes.{node.id}.{direction}s[{index}]')。
# 分支条件：index >= len(ports)；满足时执行对应分支。
# 分支条件：port['dataType'] == 'vector'；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure port value.
# Input node: Node supplied by the caller.
# Input direction: Direction supplied by the caller.
# Input index: Index supplied by the caller.
# Input value: Input value to normalize, inspect or transform.
# Return case: the value value.
# Return case: the collection built from the matching entries.
# Return case: the result of ensure_rf_complex_envelope_batch.
# Return case: the result of ensure_rf_complex_envelope.
# Early exit when index >= len(ports): the value value.
# Early exit when isinstance(value, list): the result of ensure_rf_complex_envelope_batch.
# Early exit when port.get('allowsVector') and isinstance(value, list): the collection built from the matching entries.
# Delegates to SimulationBackendError, ensure_number, port.get.
# Delegates to ensure_rf_complex_envelope_batch, ensure_rf_complex_envelope.
# Raises SimulationBackendError('PORT_SHAPE_MISMATCH', f'nodes.{node.id}.{direction}s[{index}]', f"{port['name']} must be a vecto.
# Raises SimulationBackendError('PORT_SHAPE_MISMATCH', f'nodes.{node.id}.{direction}s[{index}]', f"{port['name']} must be a compl.
def _ensure_port_value(node, direction, index, value):
    ports = node.output_ports if direction == "output" else node.input_ports
    if index >= len(ports):
        return value
    port = ports[index]
    if port["dataType"] == "vector":
        if not isinstance(value, list) or len(value) != port["vectorLength"]:
            raise SimulationBackendError(
                "PORT_SHAPE_MISMATCH",
                f"nodes.{node.id}.{direction}s[{index}]",
                f"{port['name']} must be a vector of length {port['vectorLength']}",
            )
        return [ensure_number(item, f"nodes.{node.id}.{direction}s[{index}][{item_index}]") for item_index, item in enumerate(value)]
    if port["dataType"] == "rf_complex_envelope":
        vector_length = port.get("vectorLength")
        if isinstance(vector_length, int) and (not isinstance(value, list) or len(value) != vector_length):
            raise SimulationBackendError(
                "PORT_SHAPE_MISMATCH",
                f"nodes.{node.id}.{direction}s[{index}]",
                f"{port['name']} must be a complex-envelope vector of length {vector_length}",
            )
        if isinstance(value, list):
            return ensure_rf_complex_envelope_batch(value, f"nodes.{node.id}.{direction}s[{index}]")
        return ensure_rf_complex_envelope(value, f"nodes.{node.id}.{direction}s[{index}]")
    if port.get("allowsVector") and isinstance(value, list):
        return [ensure_number(item, f"nodes.{node.id}.{direction}s[{index}][{item_index}]") for item_index, item in enumerate(value)]
    return ensure_number(value, f"nodes.{node.id}.{direction}s[{index}]")


# Check a module output's port shape after generic value normalization.
# 参数 node：节点。
# 参数 index：索引。
# 参数 value：值。
# 返回路径：value。
# 返回路径：_ensure_port_value(node, 'output', index, value)。
# 分支条件：index >= len(node.output_ports)；满足时执行对应分支。
# 分支条件：data_type == 'vector'；满足时执行对应分支。
# Ensure normalized output port value.
# Input node: Node supplied by the caller.
# Input index: Index supplied by the caller.
# Input value: Input value to normalize, inspect or transform.
# Return case: the value value.
# Return case: the result of _ensure_port_value.
# Early exit when index >= len(node.output_ports): the value value.
# Early exit when isinstance(value, list) and len(value) == port['vectorLength'] and isinstance(value[0], float): the value value.
# Early exit when isinstance(value, dict) and (not isinstance(length, int)): the value value.
# Delegates to port.get, _ensure_port_value.
def _ensure_normalized_output_port_value(node, index, value):
    """Check a module output's port shape after generic value normalization.

    PreparedModuleCall has already checked every numeric value and made an
    independent list/dict. Only the declared port shape can still differ.
    Fall back to the full validator for invalid values so errors stay precise.
    """
    if index >= len(node.output_ports):
        return value
    port = node.output_ports[index]
    data_type = port["dataType"]
    if data_type == "vector":
        if isinstance(value, list) and len(value) == port["vectorLength"] and isinstance(value[0], float):
            return value
    elif data_type == "rf_complex_envelope":
        length = port.get("vectorLength")
        if isinstance(value, dict) and not isinstance(length, int):
            return value
        if isinstance(value, list) and value and isinstance(value[0], dict) and (
            not isinstance(length, int) or len(value) == length
        ):
            return value
    elif isinstance(value, float) or (port.get("allowsVector") and isinstance(value, list) and isinstance(value[0], float)):
        return value
    return _ensure_port_value(node, "output", index, value)


# 缩放信号（_scale_signal）。
# 参数 value：值。
# 参数 scale：缩放。
# 返回路径：[_scale_signal(item, scale) for item in value]。
# 返回字段：i（i）、q（q）。
# 返回路径：float(value) * float(scale)。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# 分支条件：isinstance(value, dict)；满足时执行对应分支。
# Coordinate scale signal.
# Input value: Input value to normalize, inspect or transform.
# Input scale: Scale supplied by the caller.
# Return case: the collection built from the matching entries.
# Return case: a dictionary with i, q; unpacked keys retain the base record.
# Return case: float(value) * float(scale).
# Early exit when isinstance(value, list): the collection built from the matching entries.
# Delegates to _scale_signal, ensure_rf_complex_envelope.
def _scale_signal(value, scale):
    if isinstance(value, list):
        return [_scale_signal(item, scale) for item in value]
    if isinstance(value, dict):
        envelope = ensure_rf_complex_envelope(value, "signal")
        return {
            **envelope,
            "i": envelope["i"] * float(scale),
            "q": envelope["q"] * float(scale),
        }
    return float(value) * float(scale)


# 添加信号（_add_signal）。
# 参数 left：左侧。
# 参数 right：右侧。
# 返回路径：[_add_signal(left_item, right_item) for left_item, right_item in zip(left, right)]。
# 返回字段：i（i）、q（q）。
# 返回路径：float(left) + float(right)。
# 分支条件：isinstance(left, list) or isinstance(right, list)；满足时执行对应分支。
# 分支条件：not isinstance(left, list) or not isinstance(right, list) or len(left) != len(right)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Coordinate add signal.
# Input left: Left supplied by the caller.
# Input right: Right supplied by the caller.
# Return case: the collection built from the matching entries.
# Return case: a dictionary with i, q; unpacked keys retain the base record.
# Return case: float(left) + float(right).
# Delegates to SimulationBackendError, _add_signal, ensure_rf_complex_envelope.
# Raises SimulationBackendError('PORT_SHAPE_MISMATCH', 'sum_block', 'sum inputs must have identical vector lengths').
# Raises SimulationBackendError('PORT_TYPE_MISMATCH', 'sum_block', 'sum inputs must use the same signal type').
def _add_signal(left, right):
    if isinstance(left, list) or isinstance(right, list):
        if not isinstance(left, list) or not isinstance(right, list) or len(left) != len(right):
            raise SimulationBackendError("PORT_SHAPE_MISMATCH", "sum_block", "sum inputs must have identical vector lengths")
        return [_add_signal(left_item, right_item) for left_item, right_item in zip(left, right)]
    if isinstance(left, dict) or isinstance(right, dict):
        if not isinstance(left, dict) or not isinstance(right, dict):
            raise SimulationBackendError("PORT_TYPE_MISMATCH", "sum_block", "sum inputs must use the same signal type")
        left_envelope = ensure_rf_complex_envelope(left, "sum_block.left")
        right_envelope = ensure_rf_complex_envelope(right, "sum_block.right")
        if left_envelope["referenceFrequencyHz"] != right_envelope["referenceFrequencyHz"]:
            raise SimulationBackendError(
                "PORT_FREQUENCY_MISMATCH",
                "sum_block",
                "RF complex-envelope inputs must share a reference frequency",
            )
        return {
            **left_envelope,
            "i": left_envelope["i"] + right_envelope["i"],
            "q": left_envelope["q"] + right_envelope["q"],
        }
    return float(left) + float(right)


# normalsigns（_normal_signs）。
# 参数 value：值。
# 返回路径：tuple(('-' if str(item).strip() == '-' else '+' for item in source))。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# Coordinate normal signs.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of tuple.
def _normal_signs(value):
    if isinstance(value, list):
        source = value
    else:
        source = str(value or "").replace(",", " ").split()
    return tuple("-" if str(item).strip() == "-" else "+" for item in source)


# sum块值（_sum_block_value）。
# 参数 inputs：输入集合。
# 参数 parameters：参数。
# 返回路径：0.0 if total is None else total。
# Coordinate sum block value.
# Input inputs: Named component inputs for the current sample.
# Input parameters: Component parameter values used during this operation.
# Return case: 0.0 or the total value.
# Delegates to _normal_signs, parameters.get, _first_numeric.
# Delegates to _scale_signal, _add_signal.
def _sum_block_value(inputs, parameters):
    signs = _normal_signs(parameters.get("signs"))
    input_count = int(_first_numeric(parameters, ("inputCount",), max(len(inputs), len(signs))))
    total_count = max(len(inputs), len(signs), input_count)
    total = None
    for index in range(total_count):
        value = inputs[index] if index < len(inputs) else 0.0
        sign = -1.0 if index < len(signs) and signs[index] == "-" else 1.0
        signed_value = _scale_signal(value, sign)
        total = signed_value if total is None else _add_signal(total, signed_value)
    return 0.0 if total is None else total


# Copy a validated port value without traversing immutable metadata.
# 参数 value：值。
# 返回路径：value.copy()。
# 返回路径：[envelope.copy() for envelope in value]。
# 返回路径：value。
# 分支条件：isinstance(value, dict)；满足时执行对应分支。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# Coordinate copy normalized signal.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of value.copy.
# Return case: the collection built from the matching entries.
# Return case: the value value.
# Early exit when isinstance(value, dict): the result of value.copy.
# Early exit when value and isinstance(value[0], dict): the collection built from the matching entries.
# Delegates to value.copy, envelope.copy.
def _copy_normalized_signal(value):
    """Copy a validated port value without traversing immutable metadata.

    Port validation restricts values to numbers, numeric lists, flat RF
    envelopes, and lists of flat RF envelopes. Each consumer still owns its
    list and envelope dictionaries, including when a component mutates input.
    """
    if isinstance(value, dict):
        return value.copy()
    if isinstance(value, list):
        if value and isinstance(value[0], dict):
            return [envelope.copy() for envelope in value]
        return value.copy()
    return value


# 连线值（_edge_value）。
# 参数 graph：图。
# 参数 edge：连线。
# 参数 mode：模式。
# 参数 time：时间。
# 参数 cache：缓存。
# 参数 fault_runtime：故障运行态。
# 参数 module_states：模块状态集合。
# 参数 dt：dt。
# 参数 visiting：visiting。
# 参数 previous_values：前一值集合。
# 参数 next_values：下一值集合。
# 参数 component_outputs：组件输出集合。
# 返回路径：_copy_normalized_signal(value)。
# 返回路径：copy.deepcopy(value)。
# 返回路径：fault_runtime.apply_edge_value(edge.id, value, time)。
# 分支条件：mode != 'actual' or (not fault_runtime.fault_instances and edge.id not in fault_runtime.disconnected_edge_ids)；满足时执行对应分支。
# 分支条件：edge.source_output_validated；满足时执行对应分支。
# Evaluate one edge and apply its actual-path fault while preserving the captured source value.
# Input graph: Compiled simulation graph with nodes and connections.
# Input edge: Compiled connection joining a source port to a target port.
# Input mode: Mode supplied by the caller.
# Input time: Current simulation time in seconds.
# Input cache: Cache supplied by the caller.
# Input fault_runtime: Fault runtime supplied by the caller.
# Input module_states: Module states supplied by the caller.
# Input dt: Simulation interval in seconds for this sample.
# Input visiting: Visiting supplied by the caller.
# Input previous_values: Previous values supplied by the caller.
# Input next_values: Next values supplied by the caller.
# Input component_outputs: Component outputs supplied by the caller.
# Return case: the result of copy.deepcopy.
# Return case: the result of _copy_normalized_signal.
# Return case: the result value.
# Updates member state: edge_values[].
# Early exit when record_edge and edge.id in edge_values: the result of copy.deepcopy.
# Early exit when edge.source_output_validated: the result of _copy_normalized_signal.
# Delegates to component_outputs.get, copy.deepcopy, _evaluate_node.
# Delegates to source_outputs.get, _copy_normalized_signal, fault_runtime.apply_edge_value.
def _edge_value(graph, edge, mode, time, cache, fault_runtime, module_states, dt, visiting, previous_values, next_values, component_outputs):
    record_edge = mode == "actual" and edge.id in component_outputs.get("faultEdgeIds", ())
    if record_edge and edge.id in component_outputs["edgeValues"]:
        # Multiple consumers must not advance a delay/hold fault twice in one step.
        return copy.deepcopy(component_outputs["edgeValues"][edge.id]["target"])
    source_outputs = cache.get((mode, edge.source_node_id))
    if source_outputs is None:
        source_outputs = _evaluate_node(
            graph, edge.source_node_id, mode, time, cache, fault_runtime, module_states,
            dt, visiting, previous_values, next_values, component_outputs,
        )
    value = source_outputs.get(edge.source_output_name, 0.0)
    if mode != "actual" or (not record_edge and edge.id not in fault_runtime.disconnected_edge_ids):
        # A declared output port validates and normalizes its signal before
        # caching it. Legacy outputs without metadata retain the general copy.
        clone = _copy_normalized_signal if edge.source_output_validated else copy.deepcopy
        if mode == "actual" and fault_runtime.fault_instances:
            # Keep history for a later loss/delay or reconnect, even on an
            # unaffected edge. Neither the consumer nor the next step owns it.
            fault_runtime.edge_state.setdefault(edge.id, {})["last"] = clone(value)
        return clone(value)
    # The fault runtime owns copies used by delayed, held, or disconnected edges.
    result = fault_runtime.apply_edge_value(edge.id, value, time)
    if record_edge:
        component_outputs["edgeValues"][edge.id] = {"source": copy.deepcopy(value), "target": copy.deepcopy(result)}
    return result


# 功率类型（_power_type）。
# 参数 port：端口。
# 返回路径：declared。
# 返回路径：'AC'。
# 返回路径：'DC'。
# 分支条件：declared in {'AC', 'DC'}；满足时执行对应分支。
# 分支条件：'AC' in unit；满足时执行对应分支。
# Coordinate power type.
# Input port: Port supplied by the caller.
# Return case: the declared value.
# Return case: 'AC'.
# Return case: 'DC'.
# Return case: ''.
# Early exit when declared in {'AC', 'DC'}: the declared value.
# Early exit when 'AC' in unit: 'AC'.
# Early exit when 'DC' in unit: 'DC'.
# Delegates to port.get.
def _power_type(port):
    declared = str(port.get("supplyType", "")).upper()
    if declared in {"AC", "DC"}:
        return declared
    unit = str(port.get("unit", "")).upper()
    if "AC" in unit:
        return "AC"
    if "DC" in unit:
        return "DC"
    return ""


# Resolve an electrical source's supply type even if port units are absent.
# 参数 node：节点。
# 参数 port：端口。
# 返回路径：declared。
# 返回路径：'DC'。
# 返回路径：'AC'。
# 分支条件：declared；满足时执行对应分支。
# 分支条件：module_id in {'electrical_dc_power_source', 'electrical_ac_dc_matching', 'electrical_dc_boost'}；满足时执行对应分支。
# Coordinate source supply type.
# Input node: Node supplied by the caller.
# Input port: Port supplied by the caller.
# Return case: the declared value.
# Return case: 'DC'.
# Return case: 'AC'.
# Return case: ''.
# Early exit when declared: the declared value.
# Early exit when module_id in {'electrical_dc_power_source', 'electrical_ac_dc_matching', 'electrical_dc_boost'}: 'DC'.
# Early exit when module_id == 'electrical_ac_power_source': 'AC'.
# Delegates to _power_type.
def _source_supply_type(node, port):
    """Resolve an electrical source's supply type even if port units are absent."""
    declared = _power_type(port)
    if declared:
        return declared
    module_id = getattr(node.module, "module_id", "")
    if module_id in {"electrical_dc_power_source", "electrical_ac_dc_matching", "electrical_dc_boost"}:
      return "DC"
    if module_id == "electrical_ac_power_source":
        return "AC"
    return ""


# 功率电压（_power_voltage）。
# 参数 value：值。
# 返回路径：None。
# 返回路径：float(value)。
# 返回路径：float(match.group(0))。
# 分支条件：isinstance(value, bool)；满足时执行对应分支。
# 分支条件：isinstance(value, (int, float))；满足时执行对应分支。
# Coordinate power voltage.
# Input value: Input value to normalize, inspect or transform.
# Return case: None.
# Return case: the result of float.
# Early exit when isinstance(value, bool): None.
# Early exit when isinstance(value, (int, float)): the result of float.
# Early exit when not match: None.
# Delegates to re.search, match.group.
def _power_voltage(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value or "").strip().upper()
    match = re.search(r"[-+]?(?:\d+(?:\.\d*)?|\.\d+)", text)
    if not match:
        return None
    try:
        return float(match.group(0))
    except ValueError:
        return None


# Resolve a source's rated output voltage, including electrical converters.
# 参数 graph：图。
# 参数 node：节点。
# 参数 visited：visited；默认 None。
# 返回路径：None。
# 返回路径：value。
# 返回路径：source_voltage * max(0.0, float(node.parameters.get('conversion_gain', 1.0)))。
# 分支条件：node.id in visited；满足时执行对应分支。
# 分支条件：value is not None；满足时执行对应分支。
# Coordinate source power voltage.
# Input graph: Compiled simulation graph with nodes and connections.
# Input node: Node supplied by the caller.
# Input visited: Visited supplied by the caller. Defaults to None.
# Return case: None.
# Return case: the value value.
# Return case: source_voltage * max(0.0, float(node.parameters.get('conversion_gain', 1.0))).
# Return case: source_voltage * max(0.0, float(node.parameters.get('boost_ratio', 1.0))) * max(0.0, float(node.para.
# Updates member state: visited.
# Early exit when node.id in visited: None.
# Early exit when value is not None: the value value.
# Early exit when module_id not in {'electrical_ac_dc_matching', 'electrical_dc_boost'}: None.
# Delegates to visited.add, _power_voltage, node.parameters.get.
# Delegates to _source_power_voltage.
def _source_power_voltage(graph, node, visited=None):
    """Resolve a source's rated output voltage, including electrical converters."""
    visited = set(visited or ())
    if node.id in visited:
        return None
    visited.add(node.id)

    for key in ("voltage_rms", "output_voltage", "voltage", "value"):
        value = _power_voltage(node.parameters.get(key))
        if value is not None:
            return value

    module_id = getattr(node.module, "module_id", "")
    if module_id not in {"electrical_ac_dc_matching", "electrical_dc_boost"}:
        return None

    source_voltage = None
    for edge in graph.edges:
        if edge.target_node_id != node.id or edge.target_port_index >= len(node.input_ports):
            continue
        source_node = graph.nodes[edge.source_node_id]
        source_voltage = _source_power_voltage(graph, source_node, visited)
        if source_voltage is not None:
            break
    if source_voltage is None:
        return None

    if module_id == "electrical_ac_dc_matching":
        return source_voltage * max(0.0, float(node.parameters.get("conversion_gain", 1.0)))
    return source_voltage * max(0.0, float(node.parameters.get("boost_ratio", 1.0))) * max(
        0.0, float(node.parameters.get("efficiency", 1.0))
    )


# Return the rated voltage of the first connected signal input source.
# 参数 graph：图。
# 参数 node：节点。
# 返回路径：voltage。
# 返回路径：None。
# 分支条件：edge.target_node_id != node.id or edge.target_port_index >= len(node.input_ports)；满足时执行对应分支。
# 分支条件：voltage is not None；满足时执行对应分支。
# Coordinate input rated voltage.
# Input graph: Compiled simulation graph with nodes and connections.
# Input node: Node supplied by the caller.
# Return case: the voltage value.
# Return case: None.
# Early exit when voltage is not None: the voltage value.
# Delegates to _source_power_voltage.
def _input_rated_voltage(graph, node):
    """Return the rated voltage of the first connected signal input source."""
    for edge in graph.edges:
        if edge.target_node_id != node.id or edge.target_port_index >= len(node.input_ports):
            continue
        voltage = _source_power_voltage(graph, graph.nodes[edge.source_node_id])
        if voltage is not None:
            return voltage
    return None


# A supply must be connected with the configured type and rated voltage.
# 参数 graph：图。
# 参数 node：节点。
# 返回路径：True。
# 返回路径：False。
# 分支条件：not node.requires_power；满足时执行对应分支。
# 分支条件：edge.target_node_id != node.id or edge.target_port_index != supply_start + power_index；满足时执行对应分支。
# Determine powered.
# Input graph: Compiled simulation graph with nodes and connections.
# Input node: Node supplied by the caller.
# Return case: True.
# Return case: False.
# Early exit when not node.requires_power: True.
# Early exit when not matched: False.
# Delegates to _source_supply_type, _power_type, _source_power_voltage.
# Delegates to _power_voltage, required_port.get, abs.
def _is_powered(graph, node):
    """A supply must be connected with the configured type and rated voltage."""
    if not node.requires_power:
        return True
    supply_start = len(node.input_ports)
    for power_index, required_port in enumerate(node.power_input_ports):
        matched = False
        for edge in graph.edges:
            if edge.target_node_id != node.id or edge.target_port_index != supply_start + power_index:
                continue
            source_node = graph.nodes[edge.source_node_id]
            if edge.source_port_index >= len(source_node.output_ports):
                continue
            source_port = source_node.output_ports[edge.source_port_index]
            if _source_supply_type(source_node, source_port) != _power_type(required_port):
                continue
            source_voltage = _source_power_voltage(graph, source_node)
            required_voltage = _power_voltage(required_port.get("voltage"))
            if source_voltage is None or required_voltage is None:
                continue
            if abs(source_voltage - required_voltage) <= max(0.01, abs(required_voltage) * 0.01):
                matched = True
                break
        if not matched:
            return False
    return True


# 求值节点（_evaluate_node）。
# 参数 graph：图。
# 参数 node_id：节点标识。
# 参数 mode：模式。
# 参数 time：时间。
# 参数 cache：缓存。
# 参数 fault_runtime：故障运行态。
# 参数 module_states：模块状态集合。
# 参数 dt：dt。
# 参数 visiting：visiting。
# 参数 previous_values：前一值集合。
# 参数 next_values：下一值集合。
# 参数 component_outputs：组件输出集合。
# 返回路径：cache[key]。
# 返回路径：copy.deepcopy(previous_values[key])。
# 返回路径：_default_outputs(graph.nodes[node_id])。
# 分支条件：key in cache；满足时执行对应分支。
# 分支条件：key in visiting；满足时执行对应分支。
# Evaluate node.
# Input graph: Compiled simulation graph with nodes and connections.
# Input node_id: Stable identifier for node.
# Input mode: Mode supplied by the caller.
# Input time: Current simulation time in seconds.
# Input cache: Cache supplied by the caller.
# Input fault_runtime: Fault runtime supplied by the caller.
# Input module_states: Module states supplied by the caller.
# Input dt: Simulation interval in seconds for this sample.
# Input visiting: Visiting supplied by the caller.
# Input previous_values: Previous values supplied by the caller.
# Input next_values: Next values supplied by the caller.
# Input component_outputs: Component outputs supplied by the caller.
# Return case: cache[key].
# Return case: the result of copy.deepcopy.
# Return case: the result of _default_outputs.
# Updates member state: visiting, inputs[], module_inputs[].
# Updates member state: module_parameters, module_states, module_state[].
# Updates member state: module_state, mode_states[], outputs[].
# Early exit when key in cache: cache[key].
# Early exit when key in previous_values: the result of copy.deepcopy.
# Delegates to copy.deepcopy, _default_outputs, visiting.add.
# Delegates to _default_input_value, _edge_value, _source_value.
# Delegates to _ensure_port_value, _is_powered, fault_runtime.apply_node_input.
def _evaluate_node(graph, node_id, mode, time, cache, fault_runtime, module_states, dt, visiting, previous_values, next_values, component_outputs):
    key = (mode, node_id)
    if key in cache:
        return cache[key]
    if key in visiting:
        if key in previous_values:
            return copy.deepcopy(previous_values[key])
        return _default_outputs(graph.nodes[node_id])

    visiting.add(key)
    node = graph.nodes[node_id]
    incoming_edges, input_count, missing_input_indices = graph.input_plans[node_id]
    inputs = [0.0] * input_count
    for index in missing_input_indices:
        inputs[index] = _default_input_value(node, index)
    # Keep the original edge order: feedback paths depend on traversal order.
    for edge in incoming_edges:
        upstream = _edge_value(graph, edge, mode, time, cache, fault_runtime, module_states, dt, visiting, previous_values, next_values, component_outputs)
        inputs[edge.target_port_index] = upstream

    output_names = node.output_names
    target_fault = mode == "actual" and node_id in component_outputs["faultTargets"]
    if node.type == "signal_source":
        value = _source_value(node, time)
        outputs = {output_names[0]: _ensure_port_value(node, "output", 0, value)}
    elif node.type == "simulation_block" and node_id in component_outputs["unpowered"]:
        outputs = _default_outputs(node)
    elif node.type == "simulation_block":
        module_inputs = {}
        has_faults = bool(fault_runtime.fault_instances)
        for index, input_name in node.module_input_bindings:
            input_value = inputs[index] if index < len(inputs) else 0.0
            module_inputs[input_name] = (
                fault_runtime.apply_node_input(node_id, input_name, input_value, time)
                if mode == "actual" and has_faults
                else input_value
            )
        if target_fault:
            module_parameters = fault_runtime.apply_node_parameters(
                node_id, component_outputs["faultParameters"][node_id], time
            )
        else:
            # RegisteredModule resolves missing defaults. Reuse the node's
            # parameter mapping so the prepared call can detect changes.
            module_parameters = node.parameters
        mode_states = module_states[mode]
        module_state = mode_states.get(node_id, {})
        if node.module.module_id == "electrical_ac_dc_matching":
            module_state = module_state.copy()
            input_rms = component_outputs["ratedInputs"][node_id]
            if input_rms is not None:
                module_state["ac_input_rms"] = input_rms
        if node.module.module_id == "rf_downconverter":
            module_state = module_state.copy()
            selected_index = 1 if int(float(module_parameters.get("input_mode", 1))) == 2 else 0
            descriptor = _rf_input_descriptor(graph, node, selected_index, mode, fault_runtime, time)
            if descriptor is None:
                module_state.pop("rf_input_descriptor", None)
            else:
                module_state["rf_input_descriptor"] = descriptor
        if node.prepared_call is not None:
            module_result = node.prepared_call.call(
                module_inputs,
                module_parameters,
                time=time,
                dt=dt,
                state=module_state,
                validated_inputs=node.prepared_call.trusted_inputs and (
                    mode == "reference" or (not has_faults and not fault_runtime.disconnected_edge_ids)
                ),
            )
        else:
            module_result = node.module.call(
                module_inputs,
                module_parameters,
                time=time,
                dt=dt,
                state=module_state,
            )
        mode_states[node_id] = dict(module_result.get("state") or {})
        output_map = module_result["outputs"]
        outputs = {}
        for index, output_name, module_output_name in node.module_output_bindings:
            output_value = (
                output_map[module_output_name]
                if module_output_name in output_map
                else _default_output_value(node, index)
            )
            outputs[output_name] = (
                _ensure_normalized_output_port_value(node, index, output_value)
                if node.prepared_call is not None
                else _ensure_port_value(node, "output", index, output_value)
            )
    elif node.type == "gain_block":
        value = _scale_signal(inputs[0] if inputs else _default_input_value(node, 0), node.parameters.get("gain", 1.0))
        outputs = {output_names[0]: _ensure_port_value(node, "output", 0, value)}
    elif node.type == "sum_block":
        value = _sum_block_value(inputs, node.parameters)
        outputs = {output_names[0]: _ensure_port_value(node, "output", 0, value)}
    elif node.type == "mux_block":
        value = list(inputs)
        outputs = {output_names[0]: _ensure_port_value(node, "output", 0, value)}
    elif node.type == "instrument_scope":
        value = inputs[0] if inputs else _default_input_value(node, 0)
        outputs = {output_names[0]: _ensure_port_value(node, "output", 0, value)}
    elif node.type == "display_console":
        outputs = {
            output_name: _ensure_port_value(node, "output", index, inputs[index] if index < len(inputs) else 0.0)
            for index, output_name in enumerate(output_names)
        }
    else:
        value = inputs[0] if inputs else _default_input_value(node, 0)
        outputs = {output_names[0]: _ensure_port_value(node, "output", 0, value)}

    # In a fault-bearing run legacy blocks may declare additional ports
    # without producing them. Preserve their actual-path defaults and checks.
    if target_fault or (
        mode == "actual" and fault_runtime.fault_instances and len(outputs) != len(output_names)
    ):
        for index, output_name in enumerate(output_names):
            outputs[output_name] = fault_runtime.apply_node_output(
                node_id,
                outputs.get(output_name, 0.0),
                time,
                output_name=output_name,
                is_primary=index == 0,
            )
        for index, output_name in enumerate(output_names):
            outputs[output_name] = _ensure_port_value(node, "output", index, outputs[output_name])

    # Downstream edges receive their own values. The step-local cache and
    # previous-step state can share these outputs; reported values are copied
    # when they are added to the public trace.
    cache[key] = outputs
    if next_values is not cache:
        next_values[key] = outputs
    if node_id in graph.recorded_node_ids:
        component_outputs[mode][node_id] = outputs
    visiting.remove(key)
    return outputs


# 时间值集合（_time_values）。
# 参数 duration：持续时间。
# 参数 step_size：阶跃尺寸。
# 返回路径：values。
# Coordinate time values.
# Input duration: Duration supplied by the caller.
# Input step_size: Step size supplied by the caller.
# Return case: the values value.
# Updates member state: values.
# Delegates to math.ulp, abs, values.append.
# Delegates to _round_time.
def _time_values(duration, step_size):
    values = []
    current = 0.0
    tolerance = math.ulp(max(abs(float(duration)), abs(float(step_size)))) * 8
    while current < duration - tolerance:
        values.append(_round_time(current))
        current += step_size
    return values


# 阶跃数量（_step_count）。
# 参数 duration：持续时间。
# 参数 step_size：阶跃尺寸。
# 返回路径：max(0, int(math.ceil(float(duration) / float(step_size) - 1e-12)))。
# Coordinate step count.
# Input duration: Duration supplied by the caller.
# Input step_size: Step size supplied by the caller.
# Return case: the result of max.
# Delegates to math.ceil.
def _step_count(duration, step_size):
    return max(0, int(math.ceil(float(duration) / float(step_size) - 1e-12)))


# 求值测量（_evaluate_measurement）。
# 参数 graph：图。
# 参数 measurement：测量。
# 参数 mode：模式。
# 参数 time：时间。
# 参数 cache：缓存。
# 参数 fault_runtime：故障运行态。
# 参数 module_states：模块状态集合。
# 参数 dt：dt。
# 参数 previous_values：前一值集合。
# 参数 next_values：下一值集合。
# 参数 component_outputs：组件输出集合。
# 返回路径：copy.deepcopy(_evaluate_node(graph, measurement.scope_node_id, mode, time, cache, fault_runtime, module_states, dt, set(), previous_values, next_value。
# 返回路径：0.0。
# 返回路径：value[min(max(measurement.vector_index, 0), len(value) - 1)] if value else 0.0。
# 分支条件：node.type != 'instrument_scope'；满足时执行对应分支。
# 分支条件：edge is None；满足时执行对应分支。
# Evaluate measurement.
# Input graph: Compiled simulation graph with nodes and connections.
# Input measurement: Measurement supplied by the caller.
# Input mode: Mode supplied by the caller.
# Input time: Current simulation time in seconds.
# Input cache: Cache supplied by the caller.
# Input fault_runtime: Fault runtime supplied by the caller.
# Input module_states: Module states supplied by the caller.
# Input dt: Simulation interval in seconds for this sample.
# Input previous_values: Previous values supplied by the caller.
# Input next_values: Next values supplied by the caller.
# Input component_outputs: Component outputs supplied by the caller.
# Return case: the result of copy.deepcopy.
# Return case: 0.0.
# Return case: value[min(max(measurement.vector_index, 0), len(value) - 1)] or 0.0.
# Return case: the value value.
# Early exit when node.type != 'instrument_scope': the result of copy.deepcopy.
# Early exit when edge is None: 0.0.
# Early exit when isinstance(value, list): value[min(max(measurement.vector_index, 0), len(value) - 1)] or 0.0.
# Delegates to copy.deepcopy, _evaluate_node, _edge_value.
def _evaluate_measurement(graph, measurement, mode, time, cache, fault_runtime, module_states, dt, previous_values, next_values, component_outputs):
    node = graph.nodes[measurement.scope_node_id]
    if node.type != "instrument_scope":
        return copy.deepcopy(_evaluate_node(
            graph,
            measurement.scope_node_id,
            mode,
            time,
            cache,
            fault_runtime,
            module_states,
            dt,
            set(),
            previous_values,
            next_values,
            component_outputs,
        ))

    edge = measurement.source_edge
    if edge is None:
        return 0.0

    value = _edge_value(graph, edge, mode, time, cache, fault_runtime, module_states, dt, set(), previous_values, next_values, component_outputs)
    if isinstance(value, list):
        return value[min(max(measurement.vector_index, 0), len(value) - 1)] if value else 0.0
    return value


# 空通道集合（_empty_channels）。
# 参数 graph：图。
# 返回路径：channels。
# Coordinate empty channels.
# Input graph: Compiled simulation graph with nodes and connections.
# Return case: the channels value.
# Updates member state: channels[].
def _empty_channels(graph):
    channels = {}
    for measurement in graph.measurements:
        channels[f"{measurement.id}.actual"] = []
        channels[f"{measurement.id}.reference"] = []
    return channels


# reported组件输出集合（_reported_component_outputs）。
# 参数 graph：图。
# 参数 component_outputs：组件输出集合。
# 返回路径：{mode: {node_id: copy.deepcopy(outputs) for node_id, outputs in values.items() if node_id in selected} for mode, values in component_outputs.items()}。
# Expose only requested component outputs from the actual and reference paths.
# Input graph: Compiled simulation graph with nodes and connections.
# Input component_outputs: Component outputs supplied by the caller.
# Return case: the collection built from the matching entries.
# Delegates to copy.deepcopy, component_outputs[].items.
def _reported_component_outputs(graph, component_outputs):
    reported = {}
    for mode in ("actual", "reference"):
        records = reported[mode] = {}
        for node_id, outputs in component_outputs[mode].items():
            node = graph.nodes[node_id]
            if len(node.output_ports) >= len(node.output_names):
                records[node_id] = {name: _copy_normalized_signal(value) for name, value in outputs.items()}
            else:
                records[node_id] = copy.deepcopy(outputs)
    return reported


# 求值全部组件输出集合（_evaluate_all_component_outputs）。
# 参数 graph：图。
# 参数 mode：模式。
# 参数 time：时间。
# 参数 cache：缓存。
# 参数 fault_runtime：故障运行态。
# 参数 module_states：模块状态集合。
# 参数 dt：dt。
# 参数 previous_values：前一值集合。
# 参数 next_values：下一值集合。
# 参数 component_outputs：组件输出集合。
# 无显式返回数据；主要通过状态更新或下游调用完成处理。
# Evaluate all component outputs.
# Input graph: Compiled simulation graph with nodes and connections.
# Input mode: Mode supplied by the caller.
# Input time: Current simulation time in seconds.
# Input cache: Cache supplied by the caller.
# Input fault_runtime: Fault runtime supplied by the caller.
# Input module_states: Module states supplied by the caller.
# Input dt: Simulation interval in seconds for this sample.
# Input previous_values: Previous values supplied by the caller.
# Input next_values: Next values supplied by the caller.
# Input component_outputs: Component outputs supplied by the caller.
# Delegates to _evaluate_node.
def _evaluate_all_component_outputs(graph, mode, time, cache, fault_runtime, module_states, dt, previous_values, next_values, component_outputs):
    visiting = set()
    for node_id in getattr(graph, "remaining_roots", graph.nodes):
        _evaluate_node(
            graph,
            node_id,
            mode,
            time,
            cache,
            fault_runtime,
            module_states,
            dt,
            visiting,
            previous_values,
            next_values,
            component_outputs,
        )


def _batch_plan(graph, runtime):
    """Resolve static inputs once per step request, after any interactive edits."""
    targets = {fault.get("targetId") for fault in runtime.fault_instances if fault.get("enabled", True)}
    parameters = {}
    unpowered = set()
    rated_inputs = {}
    for node in graph.nodes.values():
        if node.type != "simulation_block":
            continue
        if node.requires_power and not _is_powered(graph, node):
            unpowered.add(node.id)
            continue
        if node.id in targets:
            defaults = {name: spec.get("default", 0.0) for name, spec in node.module.parameters.items()}
            parameters[node.id] = {**defaults, **node.parameters}
        if node.module.module_id == "electrical_ac_dc_matching":
            rated_inputs[node.id] = _input_rated_voltage(graph, node)
    return {
        "faultTargets": targets, "faultParameters": parameters,
        "unpowered": unpowered, "ratedInputs": rated_inputs,
        "faultEdgeIds": targets.intersection(edge.id for edge in graph.edges),
    }


# 仿真会话（SimulationSession）。
# 类接口：__init__, done, current_time, touch, is_expired, restart, create_state_snapshot, restore_state_snapshot, _materialize_actual_path_from_reference, run_from_zero, run_actual_from_zero, step。
class SimulationSession:
    # 初始化（__init__）。
    # 参数 graph：图。
    # 参数 run_id：运行标识；默认 ''。
    # 参数 idle_timeout_seconds：空闲timeoutseconds；默认 DEFAULT_SIMULATION_SESSION_IDLE_TIMEOUT_SECONDS。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input graph: Compiled simulation graph with nodes and connections.
    # Input run_id: Stable identifier for run. Defaults to ''.
    # Input idle_timeout_seconds: Idle timeout seconds expressed in seconds. Defaults to DEFAULT_SIMULATION_SESSION_IDLE_TIMEOUT_SECONDS.
    # Updates member state: self.lock, self.graph, self.run_id.
    # Updates member state: self.created_at, self.last_activity_at, self.idle_timeout_seconds.
    # Updates member state: self.total_steps, self.step_index, self.fault_runtime.
    # Delegates to threading.RLock, time.time, _step_count.
    # Delegates to FaultRuntime.
    def __init__(
        self,
        graph,
        run_id="",
        idle_timeout_seconds=DEFAULT_SIMULATION_SESSION_IDLE_TIMEOUT_SECONDS,
    ):
        # 实例状态 self.lock：锁定。
        # 初始化值：threading.RLock()。
        self.lock = threading.RLock()
        # 实例状态 self.graph：图。
        # 初始化值：graph。
        self.graph = graph
        # 实例状态 self.run_id：运行标识。
        # 初始化值：run_id。
        self.run_id = run_id
        # 实例状态 self.created_at：createdat。
        # 初始化值：time.time()。
        self.created_at = time.time()
        # 实例状态 self.last_activity_at：末尾activityat。
        # 初始化值：self.created_at。
        self.last_activity_at = self.created_at
        # 实例状态 self.idle_timeout_seconds：空闲timeoutseconds。
        # 初始化值：idle_timeout_seconds。
        self.idle_timeout_seconds = idle_timeout_seconds
        # Keep the timeline implicit. High-frequency simulations can have a
        # very large number of possible samples, while interactive sessions
        # request only a small batch at a time.
        # 实例状态 self.total_steps：total步数。
        # 初始化值：_step_count(graph.duration, graph.step_size)。
        self.total_steps = _step_count(graph.duration, graph.step_size)
        # 实例状态 self.step_index：阶跃索引。
        # 初始化值：0。
        self.step_index = 0
        # 实例状态 self.fault_runtime：故障运行态。
        # 初始化值：FaultRuntime(graph.fault_instances)。
        self.fault_runtime = FaultRuntime(graph.fault_instances)
        # 实例状态 self.module_states：模块状态集合。
        # 初始化值：{'actual': {}, 'reference': {}}。
        self.module_states = {"actual": {}, "reference": {}}
        # 实例状态 self.previous_values：前一值集合。
        # 初始化值：{}。
        self.previous_values = {}
        # 实例状态 self._single_path_was_used：单个路径wasused。
        # 初始化值：False。
        self._single_path_was_used = False
        # 实例状态 self._paths_diverged：pathsdiverged。
        # 初始化值：False。
        self._paths_diverged = False
        # 实例状态 self._actual_only_run_requested：实际only运行requested。
        # 初始化值：False。
        self._actual_only_run_requested = False

    # done（done）。
    # 返回路径：self.step_index >= self.total_steps。
    # Coordinate done.
    # Return case: the boolean comparison result.
    @property
    def done(self):
        return self.step_index >= self.total_steps

    # 当前时间（current_time）。
    # 返回路径：_round_time(self.graph.duration)。
    # 返回路径：_round_time(self.step_index * self.graph.step_size)。
    # 分支条件：self.done；满足时执行对应分支。
    # Coordinate current time.
    # Return case: the result of _round_time.
    # Early exit when self.done: the result of _round_time.
    # Delegates to _round_time.
    @property
    def current_time(self):
        if self.done:
            return _round_time(self.graph.duration)
        return _round_time(self.step_index * self.graph.step_size)

    # touch（touch）。
    # 参数 now：now；默认 None。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate touch.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Updates member state: self.last_activity_at.
    # Delegates to time.time.
    def touch(self, now=None):
        self.last_activity_at = time.time() if now is None else float(now)

    # 判断expired（is_expired）。
    # 参数 now：now；默认 None。
    # 返回路径：False。
    # 返回路径：checked_at - self.last_activity_at >= self.idle_timeout_seconds。
    # 分支条件：self.idle_timeout_seconds is None；满足时执行对应分支。
    # Determine expired.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: False.
    # Return case: the boolean comparison result.
    # Early exit when self.idle_timeout_seconds is None: False.
    # Delegates to time.time.
    def is_expired(self, now=None):
        if self.idle_timeout_seconds is None:
            return False
        checked_at = time.time() if now is None else float(now)
        return checked_at - self.last_activity_at >= self.idle_timeout_seconds

    # restart（restart）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate restart.
    # Updates member state: self.step_index, self.fault_runtime, self.module_states.
    # Updates member state: self.previous_values, self._single_path_was_used, self._paths_diverged.
    # Delegates to FaultRuntime.
    def restart(self):
        current_faults = self.fault_runtime.fault_instances
        self.step_index = 0
        self.fault_runtime = FaultRuntime(current_faults)
        self.module_states = {"actual": {}, "reference": {}}
        self.previous_values = {}
        self._single_path_was_used = False
        self._paths_diverged = False

    # Capture all mutable simulation state touched by a practice action.
    # 返回字段：stepIndex（阶跃索引）、graphFaultInstances（图故障实例集合）、faultRuntime（故障运行态）、nodeParameters（节点参数）、moduleStates（模块状态集合）、previousValues（前一值集合）、singlePathWasUsed（单个路径WasUsed）、pathsDiverged（pathsDiverged）。
    # Capture an independent session-state snapshot for transactional restoration.
    # Return case: a dictionary with stepIndex, graphFaultInstances, faultRuntime, nodeParameters, moduleStates, previousValues, singlePathWasUsed, pathsDiverged.
    # Delegates to copy.deepcopy, self.graph.nodes.items.
    def create_state_snapshot(self):
        """Capture all mutable simulation state touched by a practice action."""
        return {
            "stepIndex": self.step_index,
            "graphFaultInstances": copy.deepcopy(self.graph.fault_instances),
            "faultRuntime": copy.deepcopy(self.fault_runtime),
            "nodeParameters": {
                node_id: copy.deepcopy(node.parameters)
                for node_id, node in self.graph.nodes.items()
            },
            "moduleStates": copy.deepcopy(self.module_states),
            "previousValues": copy.deepcopy(self.previous_values),
            "singlePathWasUsed": self._single_path_was_used,
            "pathsDiverged": self._paths_diverged,
        }

    # Restore a snapshot while preserving graph container identities.
    # 参数 snapshot：快照。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Restore a saved session snapshot without restarting the entire workflow.
    # Input snapshot: Previously captured state to restore or inspect.
    # Updates member state: self.step_index, node.parameters, self.graph.fault_instances[].
    # Updates member state: restored_fault_runtime.fault_instances, self.fault_runtime, self.module_states.
    # Updates member state: self.previous_values, self._single_path_was_used, self._paths_diverged.
    # Delegates to snapshot[].items, node.parameters.clear, node.parameters.update.
    # Delegates to copy.deepcopy, self.module_states.clear, self.module_states.update.
    # Delegates to self.previous_values.clear, self.previous_values.update, snapshot.get.
    def restore_state_snapshot(self, snapshot):
        """Restore a snapshot while preserving graph container identities."""
        self.step_index = snapshot["stepIndex"]

        for node_id, parameters in snapshot["nodeParameters"].items():
            node = self.graph.nodes[node_id]
            node.parameters.clear()
            node.parameters.update(copy.deepcopy(parameters))

        self.graph.fault_instances[:] = copy.deepcopy(snapshot["graphFaultInstances"])
        restored_fault_runtime = copy.deepcopy(snapshot["faultRuntime"])
        # FaultRuntime and the executable graph intentionally share fault
        # dictionaries so that repairs are visible to subsequent reruns.
        restored_fault_runtime.fault_instances = self.graph.fault_instances
        self.fault_runtime = restored_fault_runtime

        self.module_states.clear()
        self.module_states.update(copy.deepcopy(snapshot["moduleStates"]))
        self.previous_values.clear()
        self.previous_values.update(copy.deepcopy(snapshot["previousValues"]))
        self._single_path_was_used = bool(snapshot.get("singlePathWasUsed", False))
        self._paths_diverged = bool(snapshot.get("pathsDiverged", False))

    # Fork state from a previously shared reference path.
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：mode == 'reference'；满足时执行对应分支。
    # Coordinate materialize actual path from reference.
    # Updates member state: self.module_states[], self.previous_values[].
    # Delegates to copy.deepcopy, self.previous_values.items.
    def _materialize_actual_path_from_reference(self):
        """Fork state from a previously shared reference path.

        This is needed if an interactive line-disconnect action turns a
        previously fault-free session into a dual-path session.
        """
        self.module_states["actual"] = copy.deepcopy(self.module_states["reference"])
        for key in [key for key in self.previous_values if key[0] == "actual"]:
            del self.previous_values[key]
        for (mode, node_id), value in list(self.previous_values.items()):
            if mode == "reference":
                self.previous_values[("actual", node_id)] = copy.deepcopy(value)

    # 运行从zero（run_from_zero）。
    # 返回路径：self.step(self.total_steps, paths=paths)。
    # Coordinate run from zero.
    # Return case: the result of self.step.
    # Delegates to _validate_full_run_sample_count, self.restart, self.step.
    def run_from_zero(self):
        _validate_full_run_sample_count(self.total_steps)
        self.restart()
        paths = ("actual",) if self._actual_only_run_requested else ("actual", "reference")
        return self.step(self.total_steps, paths=paths)

    # Restart and run only the fault-bearing actual simulation path.
    # 返回路径：self.run_from_zero()。
    # Coordinate run actual from zero.
    # Return case: the result of self.run_from_zero.
    # Updates member state: self._actual_only_run_requested.
    # Delegates to self.run_from_zero.
    def run_actual_from_zero(self):
        """Restart and run only the fault-bearing actual simulation path."""
        self._actual_only_run_requested = True
        try:
            # Route through run_from_zero so existing instrumentation and
            # transactional failure hooks continue to observe full reruns.
            return self.run_from_zero()
        finally:
            self._actual_only_run_requested = False

    # 阶跃（step）。
    # 参数 steps：步数；默认 1。
    # 参数 paths：paths；默认 ('actual', 'reference')。
    # 返回字段：runId（运行标识）、status（状态）、curves（curves）、componentOutputs（组件输出集合）、events（events）、metrics（metrics）、warnings（warnings）。
    # 分支条件：not single_path and self._single_path_was_used；满足时执行对应分支。
    # 分支条件：not single_path and (not actual_only)；满足时执行对应分支。
    # Coordinate step.
    # Input steps: Steps supplied by the caller. Defaults to 1.
    # Input paths: Paths supplied by the caller. Defaults to ('actual', 'reference').
    # Return case: a dictionary with runId, status, curves, componentOutputs, events, metrics, warnings.
    # Updates member state: times, events, self._single_path_was_used.
    # Updates member state: self._paths_diverged, channels[], component_outputs[].
    # Updates member state: component_output_steps, self.previous_values, self.step_index.
    # Delegates to self.touch, _empty_channels, fault.get.
    # Delegates to _round_time, times.append, events.extend.
    # Delegates to self.fault_runtime.collect_events, self.fault_runtime.can_use_single_path, self._materialize_actual_path_from_reference.
    def step(self, steps=1, *, paths=("actual", "reference")):
        self.touch()
        requested_steps = max(0, int(steps))
        remaining_steps = max(0, self.total_steps - self.step_index)
        sample_count = min(requested_steps, remaining_steps)
        actual_only = tuple(paths) == ("actual",)
        times = []
        channels = _empty_channels(self.graph)
        component_output_steps = []
        events = []
        runtime = self.fault_runtime.for_batch()
        plan = _batch_plan(self.graph, runtime)
        fault_edges = tuple(edge for edge in self.graph.edges if edge.id in plan["faultEdgeIds"])
        measurements = [
            (point, channels[f"{point.id}.actual"], channels[f"{point.id}.reference"])
            for point in self.graph.measurements
        ]

        for _ in range(sample_count):
            time = _round_time(self.step_index * self.graph.step_size)
            times.append(time)
            # Each evaluated node was already recorded in the step cache.
            # The same mapping becomes the next feedback state after this step.
            cache = next_values = {}
            component_outputs = {**plan, "actual": {}, "reference": {}, "edgeValues": {}}
            if runtime.fault_instances:
                events.extend(runtime.collect_events(time))
            single_path = (
                not actual_only
                and runtime.can_use_single_path()
                and not self._paths_diverged
            )
            if not single_path and self._single_path_was_used:
                self._materialize_actual_path_from_reference()
                self._single_path_was_used = False
            if not single_path and not actual_only:
                self._paths_diverged = True

            if actual_only:
                for measurement, actual_samples, _ in measurements:
                    actual = _evaluate_measurement(
                        self.graph, measurement, "actual", time, cache,
                        runtime, self.module_states, self.graph.step_size,
                        self.previous_values, next_values, component_outputs,
                    )
                    actual_samples.append(actual)
                _evaluate_all_component_outputs(
                    self.graph, "actual", time, cache, runtime,
                    self.module_states, self.graph.step_size, self.previous_values,
                    next_values, component_outputs,
                )
            elif single_path:
                for measurement, actual_samples, reference_samples in measurements:
                    reference = _evaluate_measurement(
                        self.graph, measurement, "reference", time, cache,
                        runtime, self.module_states, self.graph.step_size,
                        self.previous_values, next_values, component_outputs,
                    )
                    reference_samples.append(reference)
                    actual_samples.append(copy.deepcopy(reference))
                _evaluate_all_component_outputs(
                    self.graph, "reference", time, cache, runtime,
                    self.module_states, self.graph.step_size, self.previous_values,
                    next_values, component_outputs,
                )
                # The public trace copies each mode independently below.
                component_outputs["actual"] = component_outputs["reference"]
                self._single_path_was_used = True
            else:
                for measurement, actual_samples, reference_samples in measurements:
                    actual = _evaluate_measurement(
                        self.graph, measurement, "actual", time, cache,
                        runtime, self.module_states, self.graph.step_size,
                        self.previous_values, next_values, component_outputs,
                    )
                    reference = _evaluate_measurement(
                        self.graph, measurement, "reference", time, cache,
                        runtime, self.module_states, self.graph.step_size,
                        self.previous_values, next_values, component_outputs,
                    )
                    actual_samples.append(actual)
                    reference_samples.append(reference)
                _evaluate_all_component_outputs(
                    self.graph, "actual", time, cache, runtime,
                    self.module_states, self.graph.step_size, self.previous_values,
                    next_values, component_outputs,
                )
                _evaluate_all_component_outputs(
                    self.graph, "reference", time, cache, runtime,
                    self.module_states, self.graph.step_size, self.previous_values,
                    next_values, component_outputs,
                )
            # Power edges and disconnected model branches may not be traversed as inputs.
            # Sample any remaining faulty edge once so every configured wire can be exported.
            for edge in fault_edges:
                if edge.id not in component_outputs["edgeValues"]:
                    _edge_value(
                        self.graph, edge, "actual", time, cache, runtime,
                        self.module_states, self.graph.step_size, set(), self.previous_values,
                        next_values, component_outputs,
                    )
            reported_outputs = _reported_component_outputs(self.graph, component_outputs)
            component_output_steps.append({
                "time": time,
                "actual": reported_outputs["actual"],
                "reference": reported_outputs["reference"],
                **({"edgeValues": component_outputs["edgeValues"]} if component_outputs["edgeValues"] else {}),
            })
            self.previous_values.update(next_values)
            self.step_index += 1

        return {
            "runId": self.run_id,
            "status": "success",
            "curves": {
                "time": times,
                "channels": channels,
            },
            "componentOutputs": {
                "time": times.copy(),
                "steps": component_output_steps,
            },
            "events": events,
            "metrics": {
                "sampleCount": sample_count,
                "stepIndex": self.step_index,
                "time": self.current_time,
                "done": self.done,
            },
            "warnings": [],
        }


# 运行仿真（run_simulation）。
# 参数 graph：图。
# 参数 run_id：运行标识；默认 ''。
# 返回路径：session.run_from_zero()。
# Coordinate run simulation.
# Input graph: Compiled simulation graph with nodes and connections.
# Input run_id: Stable identifier for run. Defaults to ''.
# Return case: the result of session.run_from_zero.
# Delegates to SimulationSession, session.run_from_zero.
def run_simulation(graph, run_id=""):
    session = SimulationSession(graph, run_id=run_id)
    return session.run_from_zero()
