# Python 模块：backend/builtin_modules/cabinet01.py。
# 公开定义：process。
# 机柜1：单通道透明转发。
# 参数 socket02：socket02；默认 0.0。
# 返回字段：outputs（输出集合）。
def process(socket02=0.0):
    """机柜1：单通道透明转发。"""
    return {
        "outputs": {
            "socket03": float(socket02),
        },
    }
