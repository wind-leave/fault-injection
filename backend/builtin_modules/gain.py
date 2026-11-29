# Python 模块：backend/builtin_modules/gain.py。
# 公开定义：process。
# 处理（process）。
# 参数 input：输入；默认 0.0。
# 参数 gain：增益；默认 1.0。
# 返回字段：output（输出）。
def process(input=0.0, gain=1.0):
    return {"output": float(input) * float(gain)}
