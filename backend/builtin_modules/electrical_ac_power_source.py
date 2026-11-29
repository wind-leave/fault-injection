# Python 模块：backend/builtin_modules/electrical_ac_power_source.py。
# 公开定义：process。
# 依赖模块：math。
"""Configurable three-phase AC voltage source."""

import math


# Output balanced A/B/C phase voltages from RMS voltage and frequency.
# 参数 voltage_rms：电压rms；默认 220.0。
# 参数 frequency_hz：频率Hz；默认 50.0。
# 参数 phase_deg：相位deg；默认 0.0。
# 参数 time：时间；默认 0.0。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）。
def process(voltage_rms=220.0, frequency_hz=50.0, phase_deg=0.0, time=0.0, state=None):
    """Output balanced A/B/C phase voltages from RMS voltage and frequency."""
    rms = max(0.0, float(voltage_rms))
    phase_rad = math.radians(float(phase_deg))
    angle = 2.0 * math.pi * float(frequency_hz) * float(time) + phase_rad
    peak = math.sqrt(2.0) * rms
    return {
        "outputs": {
            "ac_phase_a": peak * math.sin(angle),
            "ac_phase_b": peak * math.sin(angle - (2.0 * math.pi / 3.0)),
            "ac_phase_c": peak * math.sin(angle + (2.0 * math.pi / 3.0)),
        },
        "state": dict(state or {}),
    }
