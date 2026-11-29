# Python 模块：backend/builtin_modules/voltage_drop.py。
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
# 参数 actuator_command：执行器命令；默认 0.0。
# 参数 bus_voltage：bus电压；默认 1.0。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(actuator_command=0.0, bus_voltage=1.0):
    voltage = _clamp(bus_voltage, 0.45, 1.05)
    command = _clamp(float(actuator_command) * voltage, -1.0, 1.0)
    return {
        "outputs": {"voltage_limited_command": command},
        "state": {},
        "middleVars": {"voltage_margin": voltage},
    }
