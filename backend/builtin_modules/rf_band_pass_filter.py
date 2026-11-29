# Python 模块：backend/builtin_modules/rf_band_pass_filter.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""Stateful, high-stopband-rejection RF band-pass FIR filter."""

from backend.simulation_functions import band_pass_fir_filter


# Filter one RF sample through the configured centre-frequency passband.
# 参数 rf_input：射频输入；默认 0.0。
# 参数 center_frequency_hz：center频率Hz；默认 1000000.0。
# 参数 bandwidth_hz：bandwidthHz；默认 100000.0。
# 参数 dt：dt；默认 0.0。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(
    rf_input=0.0,
    center_frequency_hz=1_000_000.0,
    bandwidth_hz=100_000.0,
    dt=0.0,
    state=None,
):
    """Filter one RF sample through the configured centre-frequency passband.

    A 129-tap Blackman-windowed FIR is used.  It has a 64-sample group delay
    and needs roughly 129 samples to settle after start/reset or reconfiguration.
    Frequencies above the simulation Nyquist frequency cannot be represented.
    """
    filtered_signal, next_state, middle_vars = band_pass_fir_filter(
        rf_input,
        center_frequency_hz,
        bandwidth_hz,
        dt,
        state=state,
    )

    return {
        "outputs": {"filtered_signal": filtered_signal},
        "state": next_state,
        "middleVars": middle_vars,
    }
