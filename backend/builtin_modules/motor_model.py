# Python 模块：backend/builtin_modules/motor_model.py。
# 公开定义：process。
# 限制（_clamp）。
# 参数 value：值。
# 参数 minimum：minimum。
# 参数 maximum：maximum。
# 返回路径：max(minimum, min(maximum, numeric))。
def _clamp(value, minimum, maximum):
    numeric = float(value)
    return max(minimum, min(maximum, numeric))


# 首个order（_first_order）。
# 参数 previous：前一。
# 参数 target：目标。
# 参数 tau：tau。
# 参数 dt：dt。
# 返回路径：float(previous) + alpha * (float(target) - float(previous))。
def _first_order(previous, target, tau, dt):
    alpha = _clamp(float(dt) / (max(float(tau), 0.001) + float(dt)), 0.0, 1.0)
    return float(previous) + alpha * (float(target) - float(previous))


# 处理（process）。
# 参数 motor_command：电机命令；默认 0.0。
# 参数 dt：dt；默认 0.1。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(motor_command=0.0, dt=0.1, state=None):
    state = state or {}
    command = _clamp(motor_command, -0.22, 0.22)
    motor_response = _first_order(state.get("motor_response", 0.0), command, 0.28, dt)
    return {
        "outputs": {"thrust": motor_response},
        "state": {"motor_response": motor_response},
        "middleVars": {"motor_state": motor_response},
    }
