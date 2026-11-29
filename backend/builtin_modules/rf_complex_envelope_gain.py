# Python 模块：backend/builtin_modules/rf_complex_envelope_gain.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""Gain/attenuation block for an RF complex envelope."""

from backend.simulation_functions import apply_envelope_gain


# Scale every I/Q frame on this port by one voltage gain.
# 参数 input_envelope：输入包络。
# 参数 gain_db：增益db；默认 0.0。
# 返回字段：output_envelope（输出包络）。
def process(input_envelope, gain_db=0.0):
    """Scale every I/Q frame on this port by one voltage gain."""
    return {"output_envelope": apply_envelope_gain(input_envelope, gain_db)}
