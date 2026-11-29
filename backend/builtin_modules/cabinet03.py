# Python 模块：backend/builtin_modules/cabinet03.py。
# 公开定义：process。
# 机柜3：对单路输入施加 2% 的线路损耗。
# 参数 socket03：socket03；默认 0.0。
# 返回字段：outputs（输出集合）。
def process(socket03=0.0):
    """机柜3：对单路输入施加 2% 的线路损耗。"""
    return {
        "outputs": {
            "socket05": 0.98 * float(socket03),
        },
    }
