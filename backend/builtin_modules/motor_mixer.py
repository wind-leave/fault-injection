# Python 模块：backend/builtin_modules/motor_mixer.py。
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
# 参数 motor_total_command：电机total命令；默认 0.0。
# 参数 dt：dt；默认 0.1。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(motor_total_command=0.0, dt=0.1, state=None):
    state = state or {}
    command = _clamp(motor_total_command, -0.22, 0.22)
    mix_output = _first_order(state.get("mix_output", 0.0), command, 0.1, dt)
    return {
        "outputs": {
            "motor_1_command": mix_output,
            "motor_2_command": mix_output,
            "motor_3_command": mix_output,
            "motor_4_command": mix_output,
        },
        "state": {"mix_output": mix_output},
        "middleVars": {"mixer_state": mix_output},
    }
