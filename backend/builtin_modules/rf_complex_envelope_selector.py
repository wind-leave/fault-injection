# Python 模块：backend/builtin_modules/rf_complex_envelope_selector.py。
# 公开定义：process。
# 依赖模块：backend.simulation_functions。
"""Two-input RF complex-envelope selector."""

from backend.simulation_functions import coerce_envelope_vector


# 从两组四路复数包络向量中选择一组并原样输出。
# 参数 input_1：输入1。
# 参数 input_2：输入2。
# 参数 selected_input：所选输入；默认 1。
# 返回字段：selected_envelope（所选包络）。
def process(input_1, input_2, selected_input=1):
    """从两组四路复数包络向量中选择一组并原样输出。"""
    selected = int(float(selected_input))
    return {"selected_envelope": input_2 if selected == 2 else input_1}

