# Python 模块：backend/builtin_modules/rf_four_channel_source.py。
# 公开定义：process。
# 依赖模块：math。
"""四通道同步脉冲射频数据源仿真组件。"""

import math


# 按仿真时间输出四路同步脉冲射频采样值。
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
# 返回字段：outputs（输出集合）。
# 分支条件：period <= 0.0 or width <= 0.0；满足时执行对应分支。
# 分支条件：not in_pulse；满足时执行对应分支。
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
    """按仿真时间输出四路同步脉冲射频采样值。

    四个 ``sample_*`` 参数分别是四路载波的幅度。各路共用中心频率、
    脉宽、重周和初始相位；脉冲窗口外的输出为 0。
    """
    period = max(0.0, float(pulse_period_seconds))
    width = min(period, max(0.0, float(pulse_width_seconds)))
    if period <= 0.0 or width <= 0.0:
        return {"outputs": {"rf_samples": [0.0, 0.0, 0.0, 0.0]}}

    current_time = float(time)
    in_pulse = math.fmod(current_time, period) < width
    if not in_pulse:
        return {"outputs": {"rf_samples": [0.0, 0.0, 0.0, 0.0]}}

    phase = 2.0 * math.pi * max(0.0, float(center_frequency_hz)) * current_time
    phase += math.radians(float(phase_deg))
    carrier = math.cos(phase)
    return {
        "outputs": {
            "rf_samples": [
                float(sample_1) * carrier,
                float(sample_2) * carrier,
                float(sample_3) * carrier,
                float(sample_4) * carrier,
            ],
        },
    }
