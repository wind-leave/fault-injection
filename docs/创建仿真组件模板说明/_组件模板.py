"""复制到自动组件目录后改名，例如 simulation_component_template.py。以 _ 开头的文件会被跳过。"""

# 创建新组件时，修改模块标识、显示名称、端口和参数，再替换 process 的计算。
# COMPONENT 必须是字面量字典，自动发现会在不导入模块的情况下读取它。
COMPONENT = {
    # 后端执行时使用的模块 ID。用于和三维端对应，应唯一。
    "moduleId": "simulation_component_template",
    # 组件库和新建画布节点的显示名称。
    "name": "示例增益组件",
    # 组件用途及计算行为的简要说明。
    "description": "标量信号直通或乘以增益，单路包络复制到四路输出。",
    # 左侧组件库的一级分组。simulation 表示仿真组件，electrical 表示电气组件。
    "group": "simulation",
    # 左侧组件库的二级菜单 ID，对应 output/public/palette-menus.json 中的 id。
    "paletteMenu": "signal-processing",
    # 组件库图标上显示的短文字，默认使用「仿」。
    "icon": "增",
    # 后端每个仿真步调用的顶层 Python 函数名，默认是 process。
    "entryFunction": "process",
    # False 不生成供电口，True 增加一个独立的供电输入,默认是False
    "requiresPower": False,
    # 仅在 requiresPower 为 True 时生效。省略 powerInput 时默认直流 28 V。
    "powerInput": {
        "supplyType": "DC",  # "DC" 直流或 "AC" 交流
        "Voltage": 28,       # 额定电压，单位 V，也可写成 "28V"
    },
    # 输入端口列表，顺序对应模型连线的输入端口索引。第二个输入是长度为 1 的复数包络向量。
    # 左右两侧分别从上到下编号，同侧的输入和输出共用位置编号。
    "inputs": [
        {
            "portId": "signal-in",  # 稳定的端口 ID，用于和三维端对应。
            "varName": "signal_in",  # 输入变量名，对应入口函数的同名形参。
            "name": "输入信号",  # 界面显示的端口名称。
            "side": "left",  # 画布侧边，可填 left（左侧）或 right（右侧）。输入默认在左侧。
            "sidePosition": 1,  # 同侧位置，1 表示最上方，依次向下编号。
            "type": "number",  # 标量用 number，向量用 vector 并填写 vectorLength。
            "elementNames": ["输入幅值"],  # 可选，单元素端口在属性面板中的元素名。单路用 elementNames，向量用 vectorElementNames。
        },
        {
            "portId": "signal-in_2",
            "varName": "signal_in_2",
            "name": "射频输入",
            "side": "left",
            "sidePosition": 2,
            "type": "vector",  # 向量端口。
            "dataType": "rf_complex_envelope",  # 复数包络形式信号，普通类型信号不需要写这个字段。
            "vectorLength": 1,  # 向量长度，对于单路信号为 1，标量不需要写这个字段
            "vectorElementNames": ["接收通道"],  # 向量端口的元素名称列表。
        },
    ],
    # 输出端口列表，顺序对应模型连线的输出端口索引。
    "outputs": [
        {
            "portId": "signal-out",  # 稳定的端口 ID，用于和三维端对应。
            "varName": "signal_out",  # 输出变量名，对应函数返回值中 outputs 的同名键。
            "name": "输出信号",  # 界面显示的端口名称。
            "side": "right",  # 输出默认在右侧，也可填 left 放到左侧。
            "sidePosition": 1,  # 右侧第 1 位。
            "type": "number",  # 标量用 number，向量用 vector 并填写 vectorLength。
            "elementNames": ["输出幅值"],  # 可选，单元素端口在属性面板中的元素名。
        },
        {
            "portId": "signal-out_2",
            "varName": "signal_out_2",
            "name": "四路射频输出",
            "side": "right",
            "sidePosition": 2,
            "type": "vector",  # 向量端口，返回一个包络字典列表。
            "dataType": "rf_complex_envelope",  # 列表中的每项都是一路复数包络。
            "vectorLength": 4,  # 通道路数，须为正整数。
            "vectorElementNames": ["接收通道 1", "接收通道 2", "接收通道 3", "接收通道 4"],# 可选，向量端口在属性面板中的元素名列表，长度须与 vectorLength 相同。
        },
    ],
    # 属性面板中的可调参数。字典键对应入口函数的同名形参，也是参数故障的目标键。
    "parameters": {
        "gain": {
            "name": "增益",  # 属性面板中的参数名称。
            "type": "number",  # number 接受实数，integer 只接受整数。
            "default": 2.0,  # 模型未指定该参数时使用的值，必须在取值范围内。
            "min": -10.0,  # 可选，允许值的下限，包含端点。
            "max": 10.0,  # 可选，允许值的上限，包含端点。
        },
        # mode 控制标量通道，1 为直通，2 为增益。
        "mode": {
            "name": "工作模式",# 属性面板中的参数名称。
            "type": "integer",
            "default": 1,  # 默认值必须是下方某个选项的 value。
            "control": "stepper",  # 显示为可点击的按钮。省略时显示下拉框。
            "options": [
                {"value": 1, "label": "直通"},  # value 传给 process，label 显示在界面上。
                {"value": 2, "label": "增益"},
            ],
        },
    },
}


def process(signal_in, signal_in_2, gain, mode):
    """供电条件由平台判断，不需要把电源作为函数形参。"""
    factor = float(gain) if mode == 2 else 1.0
    return {
        "outputs": {
            "signal_out": float(signal_in) * factor,
            "signal_out_2": [dict(signal_in_2[0]) for _ in range(4)],
        },
        "middleVars": {"applied_gain": factor},
    }

# 如果想要使用内置仿真函数库可以看内置仿真函数库说明，使用相关函数，方法类似下面
# from backend.simulation_functions import map_envelopes, with_iq

# 如果想要使用自己构建的函数库，在backend文件夹下创建相应的函数py文件，命名以 _ 开头，后续命名没有要求，引用时方式类似下面
# from ._my_helpers import scale_signal 其中_my_helpers是自己创建的函数库文件名，scale_signal是自己创建的函数名

#复数包络形式信号采用Python字典表示，例子为
# signal = {
#     "i": 0.6,
#     "q": 0.8,
#     "referenceFrequencyHz": 1000000.0,
#     "impedanceOhm": 50.0,
#     "unit": "V"
# }