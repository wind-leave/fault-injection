# Python 模块：backend/builtin_modules/rf_complex_envelope_amplitude_phase_modulator.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""Amplitude and phase modulation for a single RF complex-envelope port."""

from backend.simulation_functions import (
    apply_envelope_amplitude_phase_modulation,
)


# 以同一设置逐路缩放和旋转单路或任意路数的复数包络。
# 参数 input_envelope：输入包络。
# 参数 amplitude_scale：幅度缩放；默认 1.0。
# 参数 phase_shift_deg：相位shiftdeg；默认 0.0。
# 返回字段：output_envelope（输出包络）。
def process(input_envelope, amplitude_scale=1.0, phase_shift_deg=0.0):
    """以同一设置逐路缩放和旋转单路或任意路数的复数包络。"""
    return {
        "output_envelope": apply_envelope_amplitude_phase_modulation(
            input_envelope,
            amplitude_scale=amplitude_scale,
            phase_shift_deg=phase_shift_deg,
        )
    }
