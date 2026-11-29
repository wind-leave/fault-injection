# Python 模块：backend/builtin_modules/electrical_ground.py。
# 公开定义：process。
"""Single-input electrical ground terminator."""


# Consume the connected electrical input without producing an output.
# 参数 ground_input：ground输入；默认 0.0。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）。
def process(ground_input=0.0, state=None):
    """Consume the connected electrical input without producing an output."""
    return {"outputs": {}, "state": {**dict(state or {}), "ground_input": float(ground_input)}}
