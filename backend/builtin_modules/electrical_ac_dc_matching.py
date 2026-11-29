# Python 模块：backend/builtin_modules/electrical_ac_dc_matching.py。
# 公开定义：process。
"""AC-to-DC matching converter with a regulated DC output."""


# Convert the connected AC source's RMS rating into stable DC voltage.
# 参数 ac_input：交流输入；默认 0.0。
# 参数 conversion_gain：conversion增益；默认 1.0。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）。
# 分支条件：input_rms is None；满足时执行对应分支。
def process(ac_input=0.0, conversion_gain=1.0, state=None):
    """Convert the connected AC source's RMS rating into stable DC voltage.

    ``ac_input`` is still accepted for compatibility with standalone callers.
    During graph simulation the engine stores the upstream source's RMS voltage
    in state, so a sampled AC zero crossing can never make the DC bus collapse.
    """
    next_state = dict(state or {})
    input_rms = next_state.get("ac_input_rms")
    if input_rms is None:
        input_rms = abs(float(ac_input))
    value = max(0.0, float(input_rms)) * max(0.0, float(conversion_gain))
    return {"outputs": {"dc_output": value}, "state": next_state}
