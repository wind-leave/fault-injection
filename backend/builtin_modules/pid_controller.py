# Python 模块：backend/builtin_modules/pid_controller.py。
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
# 参数 attitude_command：姿态命令；默认 0.0。
# 参数 attitude_feedback：姿态feedback；默认 0.0。
# 参数 dt：dt；默认 0.02。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(attitude_command=0.0, attitude_feedback=0.0, dt=0.02, state=None):
    state = state or {}
    error = _clamp(float(attitude_command) - float(attitude_feedback), -0.6, 0.6)
    integrator = _clamp(float(state.get("integrator", 0.0)) + error * float(dt), -0.35, 0.35)
    moment_command = _clamp(1.35 * error + 0.18 * integrator, -0.45, 0.45)
    return {
        "outputs": {"moment_command": moment_command},
        "state": {"integrator": integrator},
        "middleVars": {
            "attitude_error": error,
            "integrator_state": integrator,
        },
    }
