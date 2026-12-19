# 仿真组件单文件模板 V2

[打开 V2 模板](创建仿真组件模板说明/simulation_component_template_v2.py) · [内置仿真函数说明](创建仿真组件模板说明/内置仿真函数库说明.py)

用一个 Python 文件声明端口、参数及单步计算函数。示例有四组一一对应的数据输入与输出，另有一个外部使能输入。默认不接电源和控制线也能运行。[简版模板](创建仿真组件模板说明/_组件模板.py)默认启用供电，复制时须去掉文件名开头的下划线。以下步骤使用 V2。

## 1. 先自检，再接入

在源码版项目根目录下运行以下 PowerShell 命令。第一条命令只运行自检，不安装组件。看到“自检通过”后再复制。目标文件已存在时先核对内容，避免覆盖已有改动。

```powershell
$source = 'docs/创建仿真组件模板说明/simulation_component_template_v2.py'
python $source
```

```powershell
$folder = 'backend/auto_components'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$target = Join-Path $folder (Split-Path -Leaf $source)
if (Test-Path -LiteralPath $target) { throw "目标已存在，请先核对 $target" }
Copy-Item -LiteralPath $source -Destination $target
```

1. 只复制 V2 文件。Docker 交付版默认放入交付目录的 `backend/`。自定义挂载时按配置的 `GZ_AUTO_COMPONENTS_DIR` 选择宿主机目录。
2. 重启后端并刷新页面。Docker 部署可在对应的部署目录执行 `docker compose restart backend`。在 **仿真组件 → 信号处理模型** 下查找 **多类型端口示例 V2**。
3. 新建实例，连接 **常量信号源 → 标量输入** 和 **标量输出 → 示波器**。给定 `1.0`，默认输出应为 `2.0`。其他输入可暂不连接。
4. 如组件未出现，检查平台同源的 `/api/components/discovered`，在 `components` 中查找 `simulation_component_template_v2`，并核对 `errors`。文件名以 `_` 开头会被跳过。不要在扫描目录内保留同一组件 ID 的多份副本。

## 2. 定义端口、名称及位置

| 数据形式 | `type` | 补充字段 | 默认模式下的例子 |
|---|---|---|---|
| 普通标量 | `number` | `elementNames` | 1 → 2 |
| 普通向量 | `vector` | `vectorLength: 4`，`vectorElementNames` | [1, 2, 3, 4] → [2, 4, 6, 8] |
| 单路复数包络 | `number` | `dataType: "rf_complex_envelope"`，`elementNames` | i、q 从 (0.5, −0.25) 变为 (1, −0.5) |
| 复数包络向量 | `vector` | 同一包络类型，长度为 4，逐项命名 | 逐项处理，保留原顺序与参考频率 |

- **换显示名**　修改 `name`。单元素用 `elementNames: ["输入幅值"]`，向量用 `vectorElementNames: ["甲", "乙", "丙", "丁"]`，名称数量与 `vectorLength` 相同。包络中的 i、q 共同构成一个元素。
- **移动端口**　将 `side` 设为 `left` 或 `right`，再设 `sidePosition`。两侧各自从上到下由 1 起排，同侧的输入、输出共用编号。例如把外部使能移到右侧第 5 位，保留 `sidePosition: 5`，只改为 `side: "right"`。要互换两个位置则同时交换它们的位置编号。
- **保留绑定**　`portId` 是连线标识，`varName` 对应输入形参或 `outputs` 返回键。只改显示名或位置时保留两者和列表顺序。新增端口应使用新标识，追加至相应列表末尾，再同步更改 `process` 和自检用例。
- **调整维度**　对应输入和输出一起修改 `vectorLength` 与元素名列表。更换同维度的上下游端口，重新检查原连线。每个包络元素应包含 `i`、`q` 和 `referenceFrequencyHz`，可选 `impedanceOhm` 与 `unit`。

## 3. 修改参数与初始化

| 要调整的内容 | 修改方法 | 如何检查 |
|---|---|---|
| 新实例的数值参数 | 在 `parameters.gain` 将 `default` 从 2.0 改为 3.0，保持在 `min` 和 `max` 之间 | 重载后新建实例，输入 1 得到 3 |
| 已有实例的属性 | 选中画布上的组件，在属性面板中修改增益 | 只检查该实例，其他实例保留原值 |
| 整数初值 | `initial_count` 类型为 `integer`，改为 10 后从头运行 | 使能有效时，前两步的 `middleVars.enabled_steps` 为 11、12 |
| 工作模式 | `mode` 用 `control: "stepper"` 切换 0 直通、1 增益 | 输入 1、增益 2，两种输出分别为 1、2 |
| 使能来源 | `external_enable` 省略 `control`，用下拉框选择 | 默认 0 始终使能，1 读取外部端口 |

`parameters` 的键与函数形参同名。新增枚举项时，`default` 必须对应某个 `options` 中的 `value`。组件在首步从 `initial_count` 初始化计数，以后从上一步返回的 `state` 读取。修改计数初值后重新开始仿真。时间 `time`、步长 `dt` 和状态 `state` 由引擎提供，无需定义为输入端口。

## 4. 验证控制和供电

**外部控制**　先保持默认增益 2，标量输入 1。把“使能来源”切换为“外部端口”，在“外部使能”口分别输入 0 和 1。低于 0.5 时，四类输出的数值清零，计数暂停。达到 0.5 时恢复输出，计数继续。选择外部控制但未连线时，平台按 0 处理该端口。

**供电输入**　在 `COMPONENT` 顶层设置以下两项，电源端口由平台生成，无需修改 `inputs` 或 `process`。

```python
"requiresPower": True,
"powerInput": {
    "supplyType": "DC",
    "Voltage": 28,
},
```

- `requiresPower` 为 `False` 或省略时，忽略整个 `powerInput`，不生成供电端口。V2 示例默认关闭供电。
- `requiresPower` 为 `True` 且省略 `powerInput` 时，沿用 28 V 直流。提供 `powerInput` 时仅填写 `supplyType` 和大写 V 开头的 `Voltage`，两项都要填。不要在这里填写端口名、类型或列表。
- `supplyType` 可填 `"DC"` 或 `"AC"`。`Voltage` 使用非负数值（伏），也可写成 `"28V"`。例如交流 115 V 写为 `{"supplyType": "AC", "Voltage": 115}`。
- 重启后端、刷新并重新拖入组件。在 **电源接口** 查看电源类型和额定电压。修改模板只改变新实例的初值，已保存实例可以在属性面板单独调整。
- 在上面的直流 28 V 配置下，给 V2 示例设置始终使能、增益 2、标量输入 1。不接电源或使用不匹配的 12 V 直流仿真源时输出为 0，接入匹配的 28 V 直流仿真源时输出为 2。单独运行 Python 文件不会触发平台供电判定。

## 5. 另建自己的组件

复制 V2 后改文件名、`moduleId`、`templateId` 和中文 `name`。建议前三项使用同一唯一的英文标识符。分类 `paletteMenu` 对应 `public/config/palette-menus.json` 中的菜单 ID。保留 `COMPONENT` 为字面量字典，计算逻辑写在 `process` 中，显式返回每一个输出。更新文件末尾的自检数据，再按第 1 节接入。

源码版可在项目根目录运行 `python -m unittest backend.tests.test_simulation_component_template_v2 -v`。测试使用隔离目录加载模板，不向组件库写入实例。

## 6. 验证参数故障（可选）

平台会为 `gain` 自动生成参数故障槽位。给该槽位绑定参数偏置故障；如果通过模型包运行，可在 `faultInstances` 中加入下例，并将 `targetId` 替换为画布上的**节点 ID**：

```json
{
  "faultId": "gain-bias-demo",
  "faultType": "parameter_bias",
  "targetId": "sim-1",
  "targetField": "params.gain",
  "injectionForm": "module-variable",
  "parameterKey": "gain",
  "enabled": true,
  "startTime": 0.1,
  "duration": 0.2,
  "parameters": { "bias": 0.5 }
}
```

保持输入为 `1.0`、初始增益为 `2.0`，仿真时长设为 `0.5 s`，步长设为 `0.1 s`。在 `0.0`、`0.1`、`0.2`、`0.3`、`0.4 s` 五个采样点上，实际输出依次为 `2.0、2.5、2.5、2.5、2.0`；参考输出始终为 `2.0`。平台将故障结束时刻 `0.3 s` 纳入生效窗口。
