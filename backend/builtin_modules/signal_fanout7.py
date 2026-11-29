# Python 模块：backend/builtin_modules/signal_fanout7.py。
# 公开定义：process。
"""Repeat one scalar input in a seven-element vector on one output port."""


# 处理（process）。
# 参数 input：输入；默认 0.0。
# 返回字段：output_vector（输出向量）。
def process(input=0.0):
    return {"output_vector": [float(input)] * 7}
