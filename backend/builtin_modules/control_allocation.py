# Python 模块：backend/builtin_modules/control_allocation.py。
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
# 参数 moment_command：moment命令；默认 0.0。
# 参数 speed_command：speed命令；默认 0.0。
# 参数 altitude_command：altitude命令；默认 0.0。
# 参数 allocationGain：分配增益；默认 1.0。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(moment_command=0.0, speed_command=0.0, altitude_command=0.0, allocationGain=1.0):
    raw = float(allocationGain) * (
        0.72 * float(moment_command) + 0.18 * float(speed_command) + 0.10 * float(altitude_command)
    )
    actuator_command = _clamp(raw, -1.0, 1.0)
    return {
        "outputs": {"actuator_command": actuator_command},
        "state": {},
        "middleVars": {"allocation_margin": 1.0 - abs(actuator_command)},
    }
