# Python 模块：backend/builtin_modules/rf_complex_envelope_to_vector4.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""单路射频复数包络复制为四路向量的仿真组件。"""

from backend.simulation_functions import coerce_envelope


# 将单路 I/Q 复数包络规范化并复制为四个独立的输出分量。
# 参数 input_envelope：输入包络；默认 None。
# 返回字段：outputs（输出集合）。
def process(input_envelope=None):
    """将单路 I/Q 复数包络规范化并复制为四个独立的输出分量。"""
    envelope = coerce_envelope(input_envelope)
    return {"outputs": {"envelope_vector": [dict(envelope) for _ in range(4)]}}
