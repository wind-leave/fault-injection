# Python 模块：backend/builtin_modules/cabinet02.py。
# 公开定义：process。
# 机柜2：按 60%/40% 融合两路输入。
# 参数 socket02：socket02；默认 0.0。
# 参数 socket03：socket03；默认 0.0。
# 返回字段：outputs（输出集合）。
def process(socket02=0.0, socket03=0.0):
    """机柜2：按 60%/40% 融合两路输入。"""
    return {
        "outputs": {
            "socket04": 0.6 * float(socket02) + 0.4 * float(socket03),
        },
    }
