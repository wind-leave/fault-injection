# Python 模块：backend/builtin_modules/rf_four_output_source.py。
# 公开定义：process。
# 依赖模块：math。
"""Four-port synchronous pulsed RF signal source."""

import math


# Return four independent scalar RF output-port samples for one simulation step.
# 参数 sample_1：采样1；默认 1.0。
# 参数 sample_2：采样2；默认 0.8。
# 参数 sample_3：采样3；默认 0.6。
# 参数 sample_4：采样4；默认 0.4。
# 参数 center_frequency_hz：center频率Hz；默认 100.0。
# 参数 pulse_width_seconds：脉冲宽度seconds；默认 0.001。
# 参数 pulse_period_seconds：脉冲periodseconds；默认 0.001。
# 参数 phase_deg：相位deg；默认 0.0。
# 参数 time：时间；默认 0.0。
# 返回字段：outputs（输出集合）。
# 分支条件：period <= 0.0 or width <= 0.0；满足时执行对应分支。
# 分支条件：math.fmod(float(time), period) >= width；满足时执行对应分支。
def process(
    sample_1=1.0,
    sample_2=0.8,
    sample_3=0.6,
    sample_4=0.4,
    center_frequency_hz=100.0,
    pulse_width_seconds=1e-3,
    pulse_period_seconds=1e-3,
    phase_deg=0.0,
    time=0.0,
):
    """Return four independent scalar RF output-port samples for one simulation step."""
    amplitudes = (sample_1, sample_2, sample_3, sample_4)
    period = max(0.0, float(pulse_period_seconds))
    width = min(period, max(0.0, float(pulse_width_seconds)))

    if period <= 0.0 or width <= 0.0:
        carrier = 0.0
    elif math.fmod(float(time), period) >= width:
        carrier = 0.0
    else:
        phase = 2.0 * math.pi * max(0.0, float(center_frequency_hz)) * float(time)
        phase += math.radians(float(phase_deg))
        carrier = math.cos(phase)

    return {
        "outputs": {
            f"rf_output_{index}": float(amplitude) * carrier
            for index, amplitude in enumerate(amplitudes, start=1)
        }
    }
