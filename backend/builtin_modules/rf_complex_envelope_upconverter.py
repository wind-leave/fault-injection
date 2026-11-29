# Python 模块：backend/builtin_modules/rf_complex_envelope_upconverter.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""Upconverter for a single RF complex envelope."""

from backend.simulation_functions import apply_envelope_upconversion


# 对单路或任意路数的复数包络逐路上变频并旋转 I/Q。
# 参数 input_envelope：输入包络。
# 参数 lo_frequency_hz：lo频率Hz；默认 0.0。
# 参数 lo_phase_deg：lo相位deg；默认 0.0。
# 参数 conversion_gain：conversion增益；默认 1.0。
# 返回字段：output_envelope（输出包络）。
def process(input_envelope, lo_frequency_hz=0.0, lo_phase_deg=0.0, conversion_gain=1.0):
    """对单路或任意路数的复数包络逐路上变频并旋转 I/Q。"""
    return {
        "output_envelope": apply_envelope_upconversion(
            input_envelope,
            lo_frequency_hz=lo_frequency_hz,
            lo_phase_deg=lo_phase_deg,
            conversion_gain=conversion_gain,
        )
    }
