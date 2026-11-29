# Python 模块：backend/builtin_modules/aero_moment.py。
# 公开定义：process。
# 处理（process）。
# 参数 rotor_1_thrust：rotor1thrust；默认 0.0。
# 参数 rotor_2_thrust：rotor2thrust；默认 0.0。
# 参数 rotor_3_thrust：rotor3thrust；默认 0.0。
# 参数 rotor_4_thrust：rotor4thrust；默认 0.0。
# 参数 rotor_5_thrust：rotor5thrust；默认 0.0。
# 参数 rotor_6_thrust：rotor6thrust；默认 0.0。
# 参数 rotor_7_thrust：rotor7thrust；默认 0.0。
# 参数 rotor_8_thrust：rotor8thrust；默认 0.0。
# 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
def process(
    rotor_1_thrust=0.0,
    rotor_2_thrust=0.0,
    rotor_3_thrust=0.0,
    rotor_4_thrust=0.0,
    rotor_5_thrust=0.0,
    rotor_6_thrust=0.0,
    rotor_7_thrust=0.0,
    rotor_8_thrust=0.0,
):
    values = [
        float(rotor_1_thrust),
        float(rotor_2_thrust),
        float(rotor_3_thrust),
        float(rotor_4_thrust),
        float(rotor_5_thrust),
        float(rotor_6_thrust),
        float(rotor_7_thrust),
        float(rotor_8_thrust),
    ]
    total_force = sum(values)
    total_moment = sum((index - 3.5) * value for index, value in enumerate(values)) / 8.0
    return {
        "outputs": {
            "total_force": total_force,
            "total_moment": total_moment,
        },
        "state": {},
        "middleVars": {"aero_balance": total_moment},
    }
