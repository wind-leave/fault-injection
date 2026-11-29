# Python 模块：backend/builtin_modules/attitude_controller.py。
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
# 参数 attitude_error：姿态错误；默认 0.0。
# 参数 dt：dt；默认 0.1。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(attitude_error=0.0, dt=0.1, state=None):
    state = state or {}
    error = _clamp(attitude_error, -0.3, 0.3)
    integrator = _clamp(float(state.get("integrator", 0.0)) + error * float(dt), -0.22, 0.22)
    torque = _clamp(1.18 * error + 0.16 * integrator, -0.26, 0.26)
    controller_output = _first_order(state.get("controller_output", 0.0), torque, 0.12, dt)
    return {
        "outputs": {"torque_command": controller_output},
        "state": {"integrator": integrator, "controller_output": controller_output},
        "middleVars": {"integrator_state": integrator},
    }
