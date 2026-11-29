# Python 模块：backend/builtin_modules/barometer_sensor.py。
# 公开定义：process。
"""
Module: barometer_sensor
Description: Barometric altitude sensor with bias and scale parameters.
"""


# 处理（process）。
# 参数 true_altitude：truealtitude；默认 0.0。
# 参数 bias：偏置；默认 0.0。
# 参数 scale：缩放；默认 1.0。
# 返回字段：outputs（输出集合）。
def process(true_altitude=0.0, bias=0.0, scale=1.0):
    measured_altitude = (float(true_altitude) + float(bias)) * float(scale)
    return {
        "outputs": {
            "measured_altitude": measured_altitude,
        },
    }
