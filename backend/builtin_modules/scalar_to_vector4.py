# Python 模块：backend/builtin_modules/scalar_to_vector4.py。
# 公开定义：process。
"""标量复制为四维向量的仿真组件。"""


# 将输入标量复制为长度固定为 4 的向量。
# 参数 scalar_input：标量输入；默认 0.0。
# 返回字段：outputs（输出集合）。
def process(scalar_input=0.0):
    """将输入标量复制为长度固定为 4 的向量。"""
    value = float(scalar_input)
    return {"outputs": {"vector_output": [value, value, value, value]}}
