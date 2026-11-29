# Python 模块：backend/builtin_modules/rf_complex_envelope_vector4_dual_output_receiver.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""四路复数包络输入、双四路复数包络输出的接收组件。"""

from backend.simulation_functions import coerce_envelope_vector


# 校验并接收四路复数包络，向两个端口输出相互独立的副本。
# 参数 input_envelope_vector：输入包络向量。
# 返回字段：output_envelope_vector_1（输出包络向量1）、output_envelope_vector_2（输出包络向量2）。
def process(input_envelope_vector):
    """校验并接收四路复数包络，向两个端口输出相互独立的副本。"""
    received = coerce_envelope_vector(input_envelope_vector, 4)
    return {
        "output_envelope_vector_1": [dict(envelope) for envelope in received],
        "output_envelope_vector_2": [dict(envelope) for envelope in received],
    }
