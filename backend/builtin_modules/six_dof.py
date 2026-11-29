# Python 模块：backend/builtin_modules/six_dof.py。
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
# 参数 total_force：totalforce；默认 0.0。
# 参数 total_moment：totalmoment；默认 0.0。
# 参数 dt：dt；默认 0.02。
# 参数 state：状态；默认 None。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(total_force=0.0, total_moment=0.0, dt=0.02, state=None):
    state = state or {}
    previous_rate = float(state.get("body_rate", 0.0))
    rate = _clamp(previous_rate + float(dt) * (0.55 * float(total_moment) - 0.22 * previous_rate), -1.2, 1.2)
    attitude = _clamp(float(state.get("attitude", 0.0)) + rate * float(dt), -1.0, 1.0)
    altitude = _clamp(float(state.get("altitude", 0.0)) + 0.04 * float(total_force) * float(dt), -50.0, 50.0)
    return {
        "outputs": {
            "attitude": attitude,
            "body_rate": rate,
            "altitude": altitude,
        },
        "state": {
            "attitude": attitude,
            "body_rate": rate,
            "altitude": altitude,
        },
        "middleVars": {"vehicle_energy": abs(rate) + abs(altitude) * 0.01},
    }
