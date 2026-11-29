# Python 模块：backend/builtin_modules/rf_complex_envelope_vector4_power_divider.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""单路复数包络到固定四路向量的等功率功分仿真组件。"""

from backend.simulation_functions import power_divide


# 复制单路输入，并对四个输出的 I/Q 分量施加 1/2 幅度系数。
# 参数 input_envelope：输入包络；默认 None。
# 返回字段：outputs（输出集合）。
def process(input_envelope=None):
    """复制单路输入，并对四个输出的 I/Q 分量施加 1/2 幅度系数。"""
    return {"outputs": {"output_envelope_vector": power_divide(input_envelope, 4)}}
