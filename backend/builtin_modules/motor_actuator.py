# Python 模块：backend/builtin_modules/motor_actuator.py。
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
# 参数 voltage_limited_command：电压limited命令；默认 0.0。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(voltage_limited_command=0.0):
    command = _clamp(voltage_limited_command, -1.0, 1.0)
    return {
        "outputs": {f"rotor_{index}_command": command for index in range(1, 9)},
        "state": {},
        "middleVars": {"actuator_state": command},
    }
