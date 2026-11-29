# Python 模块：backend/builtin_modules/vehicle_dynamics.py。
# 公开定义：process。
# 限制（_clamp）。
# 参数 value：值。
# 参数 minimum：minimum。
# 参数 maximum：maximum。
# 返回路径：max(minimum, min(maximum, numeric))。
def _clamp(value, minimum, maximum):
    numeric = float(value)
    return max(minimum, min(maximum, numeric))


# 处理（process）。
# 参数 thrust_1：thrust1；默认 0.0。
# 参数 thrust_2：thrust2；默认 0.0。
# 参数 thrust_3：thrust3；默认 0.0。
# 参数 thrust_4：thrust4；默认 0.0。
# 参数 dt：dt；默认 0.1。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(thrust_1=0.0, thrust_2=0.0, thrust_3=0.0, thrust_4=0.0, dt=0.1, state=None):
    state = state or {}
    torque = _clamp((float(thrust_1) + float(thrust_2) + float(thrust_3) + float(thrust_4)) / 4.0, -0.22, 0.22)
    previous = float(state.get("pitch_rate", 0.0))
    pitch_rate = _clamp(previous + float(dt) * (1.04 * torque - 1.65 * previous), -0.18, 0.18)
    return {
        "outputs": {"pitch_rate": pitch_rate},
        "state": {"pitch_rate": pitch_rate},
        "middleVars": {"pitch_state": pitch_rate},
    }
