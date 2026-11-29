# Python 模块：backend/builtin_modules/imu_gyro.py。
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
# 参数 body_rate：body速率；默认 0.0。
# 参数 dt：dt；默认 0.1。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(body_rate=0.0, dt=0.1, state=None):
    state = state or {}
    input_rate = _clamp(body_rate, -0.2, 0.2)
    measured_rate = _first_order(state.get("measured_rate", 0.0), input_rate, 0.08, dt)
    return {
        "outputs": {"measured_rate": measured_rate},
        "state": {"measured_rate": measured_rate},
        "middleVars": {"gyro_bias_state": measured_rate - input_rate},
    }
