# Python 模块：backend/builtin_modules/electrical_dc_power_source.py。
# 公开定义：process。
"""Regulated scalar DC voltage source."""


# Return the configured non-negative DC output voltage.
# 参数 output_voltage：输出电压；默认 28.0。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）。
def process(output_voltage=28.0, state=None):
    """Return the configured non-negative DC output voltage."""
    voltage = max(0.0, float(output_voltage))
    return {"outputs": {"dc_output": voltage}, "state": dict(state or {})}
