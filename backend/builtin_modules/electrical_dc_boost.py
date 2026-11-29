# Python 模块：backend/builtin_modules/electrical_dc_boost.py。
# 公开定义：process。
"""Regulated scalar DC boost converter."""


# Accept a DC voltage and return its non-negative boosted DC output.
# 参数 dc_input：直流输入；默认 0.0。
# 参数 boost_ratio：boost比例；默认 2.0。
# 参数 efficiency：efficiency；默认 0.95。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）。
def process(dc_input=0.0, boost_ratio=2.0, efficiency=0.95, state=None):
    """Accept a DC voltage and return its non-negative boosted DC output."""
    input_voltage = max(0.0, float(dc_input))
    ratio = max(0.0, float(boost_ratio))
    conversion_efficiency = min(1.0, max(0.0, float(efficiency)))
    value = input_voltage * ratio * conversion_efficiency
    return {"outputs": {"dc_output": value}, "state": dict(state or {})}
