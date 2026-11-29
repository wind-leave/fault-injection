# Python 模块：backend/builtin_modules/command_shaper.py。
# 公开定义：process。
# 处理（process）。
# 参数 pitch_command：pitch命令；默认 0.0。
# 返回字段：shaped_command（shaped命令）。
def process(pitch_command=0.0):
    value = float(pitch_command)
    shaped_command = max(min(value, 1.0), -1.0)
    return {"shaped_command": shaped_command}
