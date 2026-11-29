# Python 模块：backend/builtin_modules/sensor_fault_injection.py。
# 公开定义：process。
# 处理（process）。
# 参数 attitude：姿态；默认 0.0。
# 参数 body_rate：body速率；默认 0.0。
# 参数 altitude：altitude；默认 0.0。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(attitude=0.0, body_rate=0.0, altitude=0.0):
    residual = abs(float(attitude)) * 0.04 + abs(float(body_rate)) * 0.08
    return {
        "outputs": {
            "attitude_feedback": float(attitude),
            "rate_feedback": float(body_rate),
            "altitude_feedback": float(altitude),
        },
        "state": {},
        "middleVars": {"sensor_residual": residual},
    }
