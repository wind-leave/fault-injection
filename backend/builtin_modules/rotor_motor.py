# Python 模块：backend/builtin_modules/rotor_motor.py。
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
# 参数 rotor_command：rotor命令；默认 0.0。
# 参数 dt：dt；默认 0.02。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(rotor_command=0.0, dt=0.02, state=None):
    state = state or {}
    previous = float(state.get("rotor_speed", 0.0))
    target = _clamp(rotor_command, -1.0, 1.0)
    alpha = _clamp(float(dt) / (0.18 + float(dt)), 0.0, 1.0)
    rotor_speed = previous + alpha * (target - previous)
    thrust = _clamp(rotor_speed * 0.82, -0.9, 0.9)
    return {
        "outputs": {"rotor_thrust": thrust},
        "state": {"rotor_speed": rotor_speed},
        "middleVars": {"rotor_speed_state": rotor_speed},
    }
