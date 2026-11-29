# Python 模块：backend/builtin_modules/vector2_passthrough.py。
# 公开定义：process。
"""二维向量传递仿真组件。"""


# 将二维输入向量逐元素传递到二维输出向量。
# 参数 input_vector：输入向量；默认 0.0。
# 返回字段：outputs（输出集合）。
def process(input_vector=0.0):
    """将二维输入向量逐元素传递到二维输出向量。"""
    values = input_vector if isinstance(input_vector, (list, tuple)) else ()
    output_vector = [
        float(values[index]) if index < len(values) else 0.0
        for index in range(2)
    ]
    return {"outputs": {"output_vector": output_vector}}
