# Python 模块：backend/builtin_modules/rf_complex_envelope_limiter.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""Magnitude limiter for an RF complex envelope."""

from backend.simulation_functions import coerce_envelope_vector, limit_envelope_amplitude


# 逐路限制固定四路复数包络向量，同时保留各路 I/Q 相位。
# 参数 input_envelope：输入包络。
# 参数 limit_amplitude：限制幅度；默认 1.0。
# 返回字段：output_envelope（输出包络）。
def process(input_envelope, limit_amplitude=1.0):
    """逐路限制固定四路复数包络向量，同时保留各路 I/Q 相位。"""
    input_vector = coerce_envelope_vector(input_envelope)
    return {"output_envelope": limit_envelope_amplitude(input_vector, limit_amplitude)}
