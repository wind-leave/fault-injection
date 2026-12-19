# 三维实践联调接口文档

本文档定义故障注入平台、三维端与实践后端之间的数据契约，覆盖以下完整流程：

1. 故障注入平台导出三维实践任务包。
2. 三维端读取公开数据构建场景，并将私有任务数据提交给后端创建实践任务。
3. 三维端提交学员测量、更换线缆和更换组件动作。
4. 三维端提交学员最终故障结论，后端结束任务并返回完整实践评估报告。

## 1. 基础约定

后端默认地址：

```text
https://simulation-aienglearn.phm-ate.com/
```

HTTP 请求和响应均使用 UTF-8 JSON：

```http
Content-Type: application/json; charset=utf-8
```

统一成功字段：

```json
{
  "runId": "run-xxxxxxxxxxxx",
  "status": "success"
}
```

统一错误结构：

```json
{
  "runId": "run-xxxxxxxxxxxx",
  "status": "error",
  "errorCode": "INVALID_SCHEMA",
  "field": "fieldName",
  "message": "error description"
}
```

| 状态码 | 含义 |
| ---: | --- |
| `200` | 请求成功 |
| `400` | 请求结构、动作、目标或仿真数据不合法 |
| `404` | 接口或实践任务不存在 |
| `410` | 实践任务已达到最长任务时间 |
| `500` | 后端内部错误 |

## 2. 完整业务流程

```text
故障注入平台导出任务包
        ↓
三维端读取 publicData 构建场景
        ↓
三维端将 privateData 映射为创建实践任务请求
        ↓
POST /api/practice/session
        ↓
保存 practiceSessionId
        ↓
反复 POST /api/practice/session/{practiceSessionId}/action
        ↓
POST /api/practice/session/{practiceSessionId}/submit
        ↓
后端评分、返回 evaluationReport 并自动结束任务
```

导出前，平台会针对 D 矩阵中已选为“实践排查”的故障请求后端排故方案，并将返回的路径写入 `privateData.initialRecommendedPath`。未选择实践故障时，`targetFaultId` 和 `initialRecommendedPath` 均为 `null`。

## 3. 仿真结果导出包格式

故障注入平台“保存仿真结果”导出 UTF-8 JSON 文件，文件类型固定为三维实践任务包。

### 3.1 顶层结构

```json
{
  "schemaVersion": 1,
  "kind": "3d-practice-task-package",
  "exportedAt": "2026-07-16T08:00:00.000Z",
  "taskId": "practice-1780000000000",
  "meta": {},
  "publicData": {},
  "privateData": {}
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `schemaVersion` | number | 任务包格式版本，当前为 `1` |
| `kind` | string | 固定为 `3d-practice-task-package` |
| `exportedAt` | string | ISO 8601 导出时间 |
| `taskId` | string | 导出任务标识，不等同于后端返回的 `practiceSessionId` |
| `meta` | object | 数据集、模型和初始仿真的元信息 |
| `publicData` | object | 三维端可见数据 |
| `privateData` | object | 创建实践任务时提交给后端的私有数据 |

### 3.2 `meta`

```json
{
  "resultId": "sim-1780000000000",
  "datasetName": "test",
  "duration": 10,
  "stepSize": 0.1,
  "status": "completed",
  "modelId": "evtol-small",
  "modelName": "eVTOL Small Nonlinear"
}
```

### 3.3 `publicData`

```json
{
  "modelRevision": 0,
  "renderData": {
    "timeUnit": "s",
    "devices": [
      {
        "id": "attitude-command",
        "displayName": "姿态指令",
        "type": "simulation_block",
        "operationRequirements": ["检查输入", "记录参数"],
        "allowedInstruments": ["数字万用表", "示波器"],
        "channels": {},
        "measurementPorts": {
          "inputs": [],
          "outputs": [
            {
              "portId": "command",
              "elementNames": ["横滚", "俯仰"]
            }
          ]
        }
      },
      {
        "id": "attitude-pid",
        "displayName": "姿态 PID",
        "type": "simulation_block",
        "channels": {}
      }
    ],
    "connections": [
      {
        "id": "edge-attitude-command-pid",
        "sourceDeviceId": "attitude-command",
        "targetDeviceId": "attitude-pid",
        "sourcePort": "command",
        "targetPort": "setpoint",
        "label": "姿态指令"
      }
    ]
  },
  "initialSimulationResult": {
    "status": "completed",
    "simulationConfig": {
      "duration": 10,
      "stepSize": 0.1,
      "timeUnit": "s"
    },
    "physicalMeasurements": [
      {
        "pointCode": "M1",
        "pointId": "tp-edge-attitude-command-pid-1",
        "pointName": "姿态指令",
        "channel": "edge-attitude-command-pid",
        "sourceDeviceId": "attitude-command",
        "sourcePort": "command",
        "samples": [
          { "time": 0.0, "actual": 0.06 },
          { "time": 0.1, "actual": 0.07 }
        ]
      }
    ],
    "virtualMeasurements": [
      {
        "pointCode": "V1",
        "pointId": "tp-edge-attitude-command-pid-2",
        "pointName": "姿态指令虚拟测点",
        "channel": "edge-attitude-command-pid",
        "sourceDeviceId": "attitude-command",
        "sourcePort": "command",
        "samples": [
          { "time": 0.0, "actual": 0.06 },
          { "time": 0.1, "actual": 0.07 }
        ]
      }
    ],
    "summary": {}
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `modelRevision` | 模型版本，初始值为 `0` |
| `renderData.devices` | 三维端用于构建设备的公开数据，不含示波器等测量仪器 |
| `renderData.devices[].id` | 组件的公开 ID，用于排故路径、更换组件和最终提交。模块 ID 重复或缺失时，使用该实例在任务包中的设备 ID |
| `renderData.devices[].operationRequirements` | 规范细则图谱中该设备已保存的操作要求，每条为一个字符串，未填写时为 `[]` |
| `renderData.devices[].allowedInstruments` | 该设备允许使用的测量仪器名称，按图谱保存顺序排列，未填写时为 `[]` |
| `renderData.devices[].measurementPorts` | 当前组件上被设置测点的端口声明，按 `inputs` 和 `outputs` 分开保存；未设置测点的组件不含该字段 |
| `measurementPorts.*[].portId` | 被设置测点的输入或输出端口 ID |
| `measurementPorts.*[].elementNames` | 该端口被设置测点的元素名称；向量端口保存选中的向量元素名，标量端口保存组件“参数配置”中设置的端口元素名；同一端口存在多个测点时合并、去重并保持首次出现顺序 |
| `renderData.timeUnit` | 显控台 `channels.*.series[].t` 的时间单位，与仿真时长所选单位一致 |
| `initialSimulationResult.simulationConfig.timeUnit` | 测点 `samples[].time` 的时间单位；`s`、`ms`、`us`、`ns`、`ps`，其中 `us` 显示为 µs |
| `renderData.connections` | 三维端用于构建连接关系的公开数据；不会保留连接到测量仪器的关系 |
| `initialSimulationResult` | 当前含故障模型的静态初始仿真结果 |
| `initialSimulationResult.physicalMeasurements` | 初始物理测点的时序数据，每个测点一条记录；公共字段为 `pointCode`、`pointId`、`pointName`、`channel`、`hasWireFault`。无连线故障时沿用原端口字段和 `samples`；有连线故障时两端分别嵌套在 `source`、`target` 中 |
| `initialSimulationResult.virtualMeasurements` | 初始虚拟测点的时序数据；字段与物理测点相同 |
| `hasWireFault` | 所在公开连线是否仍有启用的故障实例；决定使用原结构还是单条记录内的 `source/target` 嵌套结构 |
| `source` | 有连线故障时的源端信息：`sourceDeviceId`、`sourcePort`、`sourceElementName`、`samples` |
| `target` | 有连线故障时的目标端信息：`targetDeviceId`、`targetPort`、`targetElementName`、`samples` |
| `vectorIndex` | 故障连线上的向量测点所绑定的元素索引，保存在测点外层；两端的元素名称保存在各自的 `sourceElementName/targetElementName` 中 |
| `sourceVectorElementName` | 同一元素在源组件输出端口中的语义名称 |
| `targetVectorElementName` | 同一元素在目标组件输入端口中的语义名称；若输入端未单独命名，则与源端名称相同 |
| `sourceElementName` | 源组件在参数配置中为该标量输出端口设置的元素名称 |
| `targetElementName` | 目标组件在参数配置中为该标量输入端口设置的元素名称；未单独配置时可沿用源端名称 |
| `*.samples[]` | 公开的 `time` 和故障模型 `actual`；`actual` 可为标量或复数包络 `{ i, q, referenceFrequencyHz }`。连续不变区间只保留首尾样本，分别标记 `constantRangeBoundary: "start"` 和 `"end"`；单个样本区间标记 `"single"`。无效值写为 null；不含参考值、阈值或状态判定 |


测点新增布尔字段 `hasWireFault`，初始化的 `publicData.initialSimulationResult` 与更换组件、更换连线、调整参数后返回的 `simulationResult` 使用同一规则：

- `false`：所在连线没有启用的故障实例，保留原来的一条测点记录及其字段、采样格式。上游组件故障导致信号异常，不会把该连线标为故障。
- `true`：每个测点仍只输出一条记录。公共信息保留在外层，两端信息分别放在 `source` 和 `target` 中；每端仅保存对应的组件 ID、端口、元素名称和 `samples`，外层不再重复保存这些端口字段或 `samples`。
- 向量测点按绑定的 `vectorIndex` 读取一个元素，两端信息放在同一测点内；未指定索引时沿用原来的第一个元素，不因两端或向量长度增加同一测点的记录数量。
- `source.samples` 来自连线故障处理前的实际输出，`target.samples` 来自连线故障处理后的实际输入，包含上游故障影响，不使用无故障参考线路替代源端。
- 同一公开连线映射多个内部边时，任一内部边有启用故障，该公开连线上的测点均按嵌套格式输出，各测点的数值仍来自各自对应的内部边。
- 此标志描述当前启用的故障配置，不是某个采样时刻的异常判定。故障尚未到开始时间或已过持续时间，仍可能为 `true`；更换清除连线上的全部故障后变为 `false`，恢复原结构。更换组件不会自动清除相邻连线的故障。

例如，同一标量测点位于衰减连线上时，返回一条包含两端数据的记录：

```json
{
  "pointCode": "V1",
  "pointId": "tp-1",
  "pointName": "连线测点",
  "channel": "edge-1",
  "hasWireFault": true,
  "source": {
    "sourceDeviceId": "sim-1",
    "sourcePort": "socket03",
    "sourceElementName": "输出",
    "samples": [
      {
        "time": 0,
        "actual": 10
      },
      {
        "time": 0.1,
        "actual": 12
      }
    ]
  },
  "target": {
    "targetDeviceId": "sim-2",
    "targetPort": "socket01",
    "targetElementName": "输入",
    "samples": [
      {
        "time": 0,
        "actual": 5
      },
      {
        "time": 0.1,
        "actual": 6
      }
    ]
  }
}
```

客户端按测点标识定位记录；`hasWireFault=true` 时，再按被测组件、端口和元素选择 `source` 或 `target`，分别读取 `source.samples` 或 `target.samples`，不再按两个测点处理。两端 `samples[].time` 都已换算为 `simulationConfig.timeUnit` 指定的单位，恒值区间压缩规则相同。更换后应使用本次返回的测点记录替换旧记录，以正确处理嵌套格式与原格式之间的切换。旧包缺少该字段时可按 `false` 处理。旧仿真缓存缺少故障连线的两端采样时，需要重新仿真再导出，不能直接把源端值复制给目标端。测量请求格式及测点的诊断编码不变；本字段不替代 D 矩阵的正常/异常结果。

子系统边界测点按公开拓扑归属：当测点位于子系统内部组件与外部组件之间的连线上时，边界侧端口声明保存在 `subsystem_block` 组件上，而不是内部实际采样组件上。内部组件仍用于计算和读取仿真值。

标量端口的元素名称在组件“参数配置”的输入端口或输出端口卡片中设置，配置方式与向量端口元素名称一致，不在测点设置中填写。保存仿真结果时，设置了测点的标量端口会从组件端口定义读取名称，并分别合并到公开组件的 `measurementPorts.outputs[].elementNames` 和 `measurementPorts.inputs[].elementNames`。

保存仿真结果时，仿真时长选择的单位写入 `meta.timeUnit`、`publicData.initialSimulationResult.simulationConfig.timeUnit`、`publicData.renderData.timeUnit` 和 `privateData.executableModel.simulationConfig.timeUnit`。测点的 `samples[].time` 以及显控台的 `channels.*.series[].t` 均已从秒换算到该单位，客户端直接按对应单位显示，不要再次换算。恒值区间的起止时间同样换算，信号值及其物理单位不变。

`simulationConfig.duration`、`simulationConfig.stepSize` 和 `meta` 中的时长、步长数值仍以秒存储，供后端计算使用；`timeUnit` 仅指定结果时间轴的显示单位。例如仿真时长选择 `250 ms`、步长为 `100 us` 时，保存的 `duration=0.25`、`stepSize=0.0001`、`timeUnit="ms"`，测点的秒值 `0.0001` 导出为 `time: 0.1`，显控台相应导出为 `t: 0.1`。

### 3.4 `privateData`

```json
{
  "executableModel": {
    "schemaVersion": 1,
    "packageId": "evtol-small",
    "simulationConfig": {
      "duration": 10,
      "stepSize": 0.1,
      "timeUnit": "s"
    },
    "nodes": [],
    "edges": [],
    "faultInstances": [],
    "measurementPoints": []
  },
  "connectionBindings": [
    {
      "sourceDeviceId": "attitude-command",
      "sourcePort": "command",
      "targetDeviceId": "attitude-subsystem",
      "targetPort": "command-input",
      "backingEdgeIds": ["edge-command-control", "edge-command-monitor"]
    }
  ],
  "targetFaultId": "fault-001",
  "dMatrix": {
    "points": [],
    "rows": []
  },
  "displayConsoleControls": [
    {
      "displayConsoleId": "display-console-1",
      "displayConsoleName": "显控台 1",
      "targetComponentId": "rf-source-1",
      "componentType": "rf_four_output_source",
      "parameterKeys": ["center_frequency_hz", "pulse_width_seconds"]
    }
  ],
  "diagnosticConditions": [
    {
      "key": "component:rf-source-1:input_mode",
      "componentId": "rf-source-1",
      "parameterKey": "input_mode",
      "label": "射频源 · 输入模式",
      "options": [{ "value": "mode_1", "label": "模式 1" }],
      "currentValue": "mode_1"
    }
  ],
  "initialRecommendedPath": {
    "steps": [
      {
        "index": 1,
        "action": "measure",
        "actionType": "measurePoint",
        "pointId": "tp-edge-attitude-command-pid-2",
        "pointCode": "V1",
        "target": { "type": "testPoint", "id": "tp-edge-attitude-command-pid-2" }
      }
    ],
    "keySteps": [],
    "summary": "优先检查 V1。"
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `executableModel` | 后端可直接编译和运行的完整仿真模型；有公开连线映射时也包含 `connectionBindings`，供创建请求未单独传映射时使用 |
| `executableModel.nodes` | 模型组件与仿真节点 |
| `executableModel.edges` | 模型连接和线缆 |
| `executableModel.faultInstances` | 初始故障实例 |
| `executableModel.measurementPoints` | 后端仿真曲线测量通道定义 |
| `executableModel.displayConsoleDevices` | 显控台设备与通道定义，与初始化的 `renderData.devices` 对应，供后端在更换后生成新的 `series` |
| `connectionBindings` | 公开连线到私有可执行连线的映射；以四个端点字段作为唯一键，`backingEdgeIds` 保存该公开连线对应的全部私有边，不使用 `publicConnectionId` |
| `targetFaultId` | 本次实践的真实目标故障，实践过程中属于后端私有答案；没有选择实践故障时为 `null` |
| `targetFaultIds` | 本次实践的真实目标故障集合；单故障时为单元素数组，多故障时保存全部目标故障 |
| `dMatrix` | 故障—测点检测矩阵 |
| `displayConsoleControls` | 显控台到受控组件及允许修改参数的后端白名单 |
| `diagnosticConditions` | 工况参数的组件绑定、枚举选项和初始值；用于显控台动作后按新工况实时重建 D 矩阵和排故路径 |
| `initialRecommendedPath` | 导出前由后端方案接口生成并标准化的初始最优排故路径；没有选择实践故障时为 `null` |

私有数据与创建请求的映射：

| 导出包字段 | 创建请求字段 |
| --- | --- |
| `privateData.executableModel` | `simulationPackage` |
| `privateData.connectionBindings` | `connectionBindings` |
| `privateData.dMatrix` | `dMatrix` |
| `privateData.targetFaultId` | `targetFaultId` |
| `privateData.targetFaultIds` | `targetFaultIds` |
| `privateData.initialRecommendedPath` | `initialRecommendedPath` |
| `privateData.initialPointStates` | `initialPointStates` |
| `privateData.displayConsoleControls` | `displayConsoleControls` |
| `privateData.diagnosticConditions` | `diagnosticConditions` |

排故任务在 `targetFaultIds` 为非空数组或 `targetFaultId` 为非空字符串时创建实践会话；未选择实践故障的导出包仍可用于展示仿真结果，但不能直接创建排故实践会话。内外舱检查和通电自检任务无需故障任务包，按下节指定类型与学员、任务标识即可创建。

## 4. 创建实践任务

实践任务分为七种类型，由创建请求中的 `practiceType` 指定：

| `practiceType` | 说明 | 执行协议 |
| --- | --- | --- |
| `troubleshooting` | 排故操作，默认类型 | 完全沿用原有仿真、D 矩阵、动作及综合评分流程 |
| `inspection1` | 外舱检查训练（17 步） | 不提交步骤，最终提交后固定返回 100 分 |
| `inspection2` | 外舱检查考试（17 步） | 仅按后端内部预置的动作序号路径评分 |
| `inspection3` | 内舱检查训练（33 步） | 不提交步骤，最终提交后固定返回 100 分 |
| `inspection4` | 内舱检查考试（33 步） | 仅按后端内部预置的动作序号路径评分 |
| `powerOnSelfTestTraining` | 通电自检训练（12 步） | 与内外舱检查训练一致，不提交步骤，最终提交后固定返回 100 分 |
| `powerOnSelfTestExam` | 通电自检考试（12 步） | 每步提交 `actionNumber` 和布尔值 `isCorrect`；先核对顺序，再计算操作正确性得分 |

未提供 `practiceType` 时按 `troubleshooting` 处理，旧三维客户端不受影响。第二、第四类检查任务的最优动作序号路径由后端内部维护，创建请求不提交、会话响应也不返回该路径。第一、第三类检查任务不记录实践步骤，最终提交时固定返回 100 分。

通电自检训练同样不记录步骤动作。通电自检考试的标准顺序由后端固定为 `1、2、…、12`，创建请求不提交、会话响应也不返回该路径。满分 100 分，12 步等分，每步满分为 `100/12` 分；具体规则见第 5.0.1 节。

### 4.1 接口

```http
POST /api/practice/session
```

### 4.2 请求体

```json
{
  "simulationPackage": {
    "schemaVersion": 1,
    "packageId": "evtol-small",
    "simulationConfig": {
      "duration": 10,
      "stepSize": 0.1,
      "timeUnit": "s"
    },
    "nodes": [],
    "edges": [],
    "faultInstances": [],
    "measurementPoints": []
  },
  "initialPointStates": [],
  "dMatrix": {
    "points": [],
    "rows": []
  },
  "studentid": "student-20260001",
  "jobid": "job-fault-training-001",
  "targetFaultId": "fault-001",
  "targetFaultIds": ["fault-001"],
  "displayConsoleControls": [],
  "diagnosticConditions": [],
  "initialRecommendedPath": {
    "steps": [],
    "keySteps": [],
    "summary": ""
  }
}
```

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `practiceType` | string | 否 | `troubleshooting`、`inspection1`、`inspection2`、`inspection3`、`inspection4`、`powerOnSelfTestTraining` 或 `powerOnSelfTestExam`；缺省为 `troubleshooting` |
| `simulationPackage` | object | 是 | `privateData.executableModel` |
| `simulationPackage.simulationConfig.timeUnit` | string | 否 | 直接随可执行模型提交；后端初始化时读取并固定为该实践会话的结果时间单位，缺省或无效值按 `s`；兼容 `µs`、`μs` 并规范为 `us` |
| `renderData` | object | 否 | 旧导出包缺少 `simulationPackage.displayConsoleDevices` 时，可传入 `publicData.renderData`，后端从 `devices` 中读取显控台定义 |
| `connectionBindings` | array | 否 | `privateData.connectionBindings`；后端据此将一次公开连线更换应用到全部私有可执行边。省略或传空数组时从 `simulationPackage.connectionBindings` 读取；旧导出包若两处都没有映射，需要重新导出或显式传入映射 |
| `dMatrix` | object | 是 | `privateData.dMatrix` |
| `studentid` | string/number | 检查及通电自检任务必填 | 学员标识；排故任务在最终 `evaluationReport` 中以 `studentId` 返回，检查及通电自检任务在最终响应顶层以 `studentId` 返回 |
| `jobid` | string/number | 检查及通电自检任务必填 | 外部实践任务标识；排故任务在最终 `evaluationReport` 中以 `jobId` 返回，检查及通电自检任务在最终响应顶层以 `jobId` 返回 |
| `targetFaultId` | string | 单故障兼容字段 | `privateData.targetFaultId`；未提供时后端使用 `targetFaultIds[0]` |
| `targetFaultIds` | array | 是 | 来自 `privateData.targetFaultIds`。诊断阶段从整个 D 矩阵中搜索包含 1 至 4 个故障的候选组合。 |
| `initialRecommendedPath` | object | 否 | `privateData.initialRecommendedPath`；其 `keySteps` 是关键评分步骤，后端会自动据此生成测点与维修动作的关键节点；缺省时后端根据 D 矩阵生成 |
| `initialPointStates` | array | 是 | `privateData.initialPointStates`；后端直接读取各测点的 `observed` 作为初始诊断状态 |
| `displayConsoleControls` | array | 有显控台控制时必填 | `privateData.displayConsoleControls`；用于约束实践动作可修改的组件及参数 |
| `diagnosticConditions` | array | 有工况规则时必填 | `privateData.diagnosticConditions`；工况切换是可选动作，若学员执行，后端据此刷新实时 D 矩阵与后续排故路径 |
| `scoringRules` | object | 否 | 可选评分参数，例如 `fullEfficiencySeconds` |
| `lifecycle` | object | 否 | `maxLifetimeSeconds` 指定从创建会话起计算的最长任务时间，默认 86400 秒（24 小时）。实践任务停用空闲超时，后端忽略旧请求中的 `idleTimeoutSeconds`。 |
| `resourceLimits` | object | 否 | 最大动作数量等资源限制 |
| `actionRules` | object | 否 | 更换动作安全规则，例如是否要求断电 |

上表中除 `practiceType`、`studentid`、`jobid`、`lifecycle` 和 `resourceLimits` 外的任务数据仅适用于 `troubleshooting`。创建任一检查或通电自检任务时必须提交类型、学员标识和外部任务标识，例如：

```json
{
  "practiceType": "inspection1",
  "studentid": "student-20260001",
  "jobid": "job-inspection-001"
}
```

通电自检考试创建示例：

```json
{
  "practiceType": "powerOnSelfTestExam",
  "studentid": "student-20260001",
  "jobid": "job-power-on-self-test-001"
}
```

通电自检训练使用相同结构，将 `practiceType` 改为 `powerOnSelfTestTraining`。

检查及通电自检任务创建成功后返回相同结构，`practiceType` 与请求一致，不创建仿真会话。例如：

```json
{
  "status": "success",
  "sessionId": "practice-xxxxxxxxxxxx",
  "practiceSessionId": "practice-xxxxxxxxxxxx",
  "practiceType": "inspection1"
}
```

创建排故实践会话时，后端使用 `simulationPackage` 中的组件、连线和测点拓扑，以及 `dMatrix`
中的故障位置、可检测关系和维修目标，重新构建该会话独立持有的知识图谱。客户端不需要提交
预先生成的 `knowledgeGraph`。会话图谱包含 `OUTPUTS_TO`、`INPUTS_TO`、`OBSERVES`、
`DETECTABILITY`、`OCCURS_ON` 和 `RESOLVED_BY_REPLACING` 等关系。

### 4.3 成功响应

```json
{
  "status": "success",
  "sessionId": "practice-xxxxxxxxxxxx",
  "practiceSessionId": "practice-xxxxxxxxxxxx",
  "simulationSessionId": "session-xxxxxxxxxxxx",
  "timeUnit": "s",
  "lifecycle": {
    "state": "active",
    "actionCount": 0,
    "maxActions": 200
  },
  "metrics": {
    "elapsedMs": 1.23
  }
}
```

创建响应中的 `timeUnit` 是后端读取并规范化后的显示单位。旧任务没有保存单位时返回 `s`。初始化不重新返回静态曲线，三维端继续展示导出包的初始测点与显控台数据。

三维端必须保存 `practiceSessionId`。后续动作和最终提交均使用该 ID。`simulationSessionId` 为后端内部关联的仿真会话 ID。
后端每 30 秒主动扫描过期会话；实践会话过期时会同步删除其关联的仿真会话。新建会话前也会立即执行一次回收，避免过期记录占用容量。

`dMatrix`、`targetFaultId` 和 `initialRecommendedPath` 不在创建响应中返回。

## 5. 提交学生实践动作

### 5.0 检查及通电自检任务动作

`inspection2` 和 `inspection4` 不使用后续的排故动作结构。三维端每完成一步，只提交该动作的整数序号：

```json
{
  "actionNumber": 1
}
```

`actionNumber` 必须为正整数。成功响应固定为：

```json
{
  "status": "success"
}
```

第二、第四类检查任务的动作总数固定：外舱检查考试（`inspection2`）为 17 步，标准顺序为 `1、2、…、17`；内舱检查考试（`inspection4`）为 33 步，标准顺序为 `1、2、…、33`。后端按提交位置与该类型内部预置的最优序号路径逐项比较，仅对错序位置扣分；每个位置分别占 `100/17`、`100/33` 分。最终提交时，已接收动作数必须与内部路径长度一致，少交或多交均拒绝提交；总分计算完成后四舍五入保留两位小数。

`inspection1`、`inspection3` 和 `powerOnSelfTestTraining` 不需要、也不接受动作提交。三维端负责训练引导，在训练完成后直接调用最终提交接口。

#### 5.0.1 通电自检考试动作与评分

`powerOnSelfTestExam` 的每步请求在动作序号之外必须增加操作正确性字段：

```json
{
  "actionNumber": 1,
  "isCorrect": true
}
```

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `actionNumber` | positive integer | 是 | 本次实际完成的操作序号；不能传布尔值、字符串或小数 |
| `isCorrect` | boolean | 是 | 由三维端判断该次操作是否正确；只能传 JSON `true` 或 `false`，不接受 `0`、`1`、字符串或 `null` |

后端按消息接收位置与标准顺序 `1、2、…、12` 比较，不对收到的序号排序。每步先判断顺序，再计算操作正确性：

| 该位置序号是否正确 | `isCorrect` | 该步得分 |
| --- | --- | ---: |
| 是 | `true` | `100/12` 分（约 8.333 分） |
| 是 | `false` | `50/12` 分（约 4.167 分） |
| 否 | `true` | 0 分 |
| 否 | `false` | 0 分 |

最终总分为 12 步得分之和，汇总后四舍五入保留两位小数，不对每步提前取整。全部顺序正确但操作均不正确时为 50 分；全部错序时，无论操作是否正确均为 0 分。例如依次收到 `(1,true)、(3,true)、(2,false)、(4,false)`，再按顺序收到第 5 至 12 步且 `isCorrect` 均为 `true`，总分为 `9×(100/12)+50/12≈79.17` 分。

成功动作响应仍只有 `{"status":"success"}`。缺少或错误类型的 `isCorrect` 返回 `400 INVALID_SCHEMA`，`field` 为 `isCorrect`，该消息不计入已接收步骤。最终提交前必须恰好接收 12 步，不足或超出 12 步时拒绝提交。通电自检考试新增字段只适用于该类型，原内外舱检查考试继续仅提交 `actionNumber`，评分规则保持原样。

### 5.1 接口

```http
POST /api/practice/session/{practiceSessionId}/action
```

### 5.2 公共字段

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `protocolVersion` | string | 否 | 当前为 `1.0` |
| `operationId` | string | 建议必填 | 三维端生成的动作唯一 ID |
| `actionType` | string | 是 | `measurePoint`、`replaceWire`、`replaceComponent` 或 `adjustDisplayConsoleParameter` |
| `target` | object | 按端口测量或按两端接口更换连线时可省略 | 学员操作目标 |
| `target.type` | string | 随 `target` 提交时必填 | 分别为 `testPoint`、`wire`、`component` 或 `displayConsole` |
| `target.id` | string | 更换组件或显控台参数时必填 | 后端模型中的线缆或组件 ID；测量操作和新版更换连线请求不提交该字段 |
| `pointCode` | string | 否 | 测量成功后由后端解析并写入 `normalizedAction`，客户端测量请求不提交该字段 |
| `componentId`、`portId` | string | 测量时必填 | 取自 `publicData.renderData.devices[].id` 和该组件 `measurementPorts` 中的 `portId` |
| `sourceDeviceId`、`sourcePort` | string | 更换连线时必填 | 直接取自公开连线的源设备 ID 和输出接口 ID |
| `targetDeviceId`、`targetPort` | string | 更换连线时必填 | 直接取自公开连线的目标设备 ID 和输入接口 ID |
| `elementName` | string | 测量时必填 | 取自对应端口 `measurementPorts.inputs/outputs[].elementNames`；标量和向量端口使用相同字段 |
| `faultId` | string | 否 | 旧客户端兼容字段；更换动作不依赖该字段 |
| `safetyState` | object | 否 | 安全状态，例如 `powerOff` |
| `clientTime` | string | 否 | ISO 8601 客户端动作时间 |
| `rawAction` | object | 否 | 三维端原始交互信息 |

同一实践会话内，后端按 `operationId` 提供幂等保护。相同 `operationId` 和相同动作内容重试时，后端返回首次成功结果且不会重复执行；相同 `operationId` 携带不同动作内容时返回 `409 OPERATION_ID_CONFLICT`。执行失败的动作不会占用该 ID，可以使用原请求重试。

### 5.3 修改显控台受控组件参数并重跑

请求中的参数值使用后端基础单位，与 `executableModel.nodes[].parameters` 保持一致。

```json
{
  "protocolVersion": "1.0",
  "operationId": "op-console-parameter-001",
  "actionType": "adjustDisplayConsoleParameter",
  "target": {
    "type": "displayConsole",
    "id": "display-console-1"
  },
  "componentId": "rf-source-1",
  "parameter": "center_frequency_hz",
  "value": 250000000,
  "clientTime": "2026-07-16T10:00:00+08:00"
}
```

一次显控台动作只能调整一个参数。需要调整多个参数时，三维端应拆成多个动作并等待每次返回结果。后端校验 `target.id`、`componentId` 和参数键是否存在于创建实践会话时提交的 `displayConsoleControls` 白名单。校验通过后更新会话内可执行模型参数，清空时间、模块状态及运行时状态，从 `t=0` 仅对实际线路完整重跑，不仿真参考线路，并返回：

- `normalizedAction`：标准化后的动作；
- `appliedParameters`：本次参数的旧值、新值、显控台 ID 和受控组件 ID；
- `simulationResult`：重跑后的完整公开测点结果，结构与更换动作响应相同。

`parameters` 对象仅兼容单个键值；包含多个键值的请求会被拒绝。

### 5.4 测量虚拟测点

物理测点由导出包中的 `initialSimulationResult.physicalMeasurements` 提供。`measurePoint` 仅用于 D 矩阵中 `pointType=virtual` 的虚拟测点。

请求：

```json
{
  "protocolVersion": "1.0",
  "operationId": "op-measure-001",
  "actionType": "measurePoint",
  "componentId": "imu-gyro",
  "portId": "gyro_rate",
  "elementName": "俯仰",
  "clientTime": "2026-07-16T10:00:00+08:00"
}
```

所有测量操作都必须提交 `componentId`、`portId` 和 `elementName`。三维端直接从公开仿真结果的组件 `id`、测点端口 `portId` 及其 `elementNames` 取值。后端会把同一连线两端解析为对应的虚拟测点，并在 `normalizedAction` 中补充规范化后的 `pointCode` 和 `target`：

```json
{
  "operationId": "op-measure-by-endpoint",
  "actionType": "measurePoint",
  "componentId": "imu-gyro",
  "portId": "gyro_rate",
  "elementName": "俯仰"
}
```

从同一条连线的目标输入端测量时，同样提交 `elementName`，例如 `{ "componentId": "attitude-controller", "portId": "gyro-input", "elementName": "俯仰输入" }`。
标量端口和向量端口不再使用不同的测量协议，均统一提交 `elementName`。后端使用这三个字段联合匹配测点；名称不匹配时拒绝测量。旧的 `sourceVectorElementName`、`targetVectorElementName` 请求字段不再接收或保留。

成功响应：

```json
{
  "status": "success",
  "practiceSessionId": "practice-xxxxxxxxxxxx",
  "simulationSessionId": "session-xxxxxxxxxxxx",
    "normalizedAction": {},
  "metrics": {
    "elapsedMs": 1.23
  }
}
```

  测量动作读取当前最新仿真结果，不修改模型，也不会触发从零重跑；响应仅确认已接受的动作，不返回完整 `simulationResult`、测点观测详情或 `troubleshootingState`。

### 5.5 更换线缆

请求：

```json
{
  "protocolVersion": "1.0",
  "operationId": "op-replace-wire-001",
  "actionType": "replaceWire",
  "sourceDeviceId": "attitude-command",
  "sourcePort": "command",
  "targetDeviceId": "attitude-pid",
  "targetPort": "command-input",
  "safetyState": {
    "powerOff": true
  },
  "clientTime": "2026-07-16T10:01:00+08:00"
}
```

### 5.6 更换组件

`target.id` 直接上传 `publicData.renderData.devices[].id`。例如两台设备使用同一模块时，
分别提交各自的公开设备 ID。后端通过私有模型的 `nodes[].publicDeviceId` 找到具体实例，
执行故障清除和仿真重跑。旧任务包缺少该字段时，后端根据唯一模块 ID 或组件 ID 进行匹配。

请求：

```json
{
  "protocolVersion": "1.0",
  "operationId": "op-replace-component-001",
  "actionType": "replaceComponent",
  "target": {
    "type": "component",
    "id": "DZDK_A"
  },
  "safetyState": {
    "powerOff": true
  },
  "clientTime": "2026-07-16T10:02:00+08:00"
}
```

### 5.7 更换动作处理规则

- 更换线缆时，后端以 `sourceDeviceId`、`sourcePort`、`targetDeviceId` 和 `targetPort` 四个字段作为连线唯一键；四个字段必须同时提交，不使用公开连线 ID 判断是否为同一条连线。
- 四个字段直接取自 `publicData.renderData.connections[]`。后端也兼容旧字段名 `sourceComponentId`、`sourcePortId`、`targetComponentId` 和 `targetPortId`。
- 若私有映射中同一四字段组合包含多个 `backingEdgeIds`，后端会清除这些边上的全部启用故障、逐条恢复连接，然后只执行一次完整重仿真。
- 为兼容旧客户端，更换线缆暂时仍接受 `target: { "type": "wire", "id": "连线ID" }`；新客户端应提交两端组件和接口 ID。
- 更换组件时，`target.id` 必须对应当前最新模型中存在的组件。
- 更换动作不要求目标存在故障，也不要求提交 `faultId`。
- 如果目标上存在启用故障，后端自动清除该目标上的全部启用故障。
- 目标没有故障或被重复更换时，动作仍会执行和记录，最终可作为无效或重复操作评分。
- 更换线缆会恢复该连接的连通状态。
- 每次更换后，后端保留最新模型修改，清空时间、模块状态和仿真运行时状态，从时间 `0` 仅对实际线路跑完 `simulationConfig` 指定的完整仿真时长；维修重跑不再仿真参考线路。

### 5.8 更换动作成功响应

后续返回的 `simulationResult.simulationConfig.timeUnit` 和 `renderData.timeUnit` 与会话初始化单位一致。测点 `samples[].time` 和显控台 `channels.*.series[].t` 已按该单位换算，包括恒值区间边界。更换组件、更换连线以及调整参数后返回的测点结果均遵守此约定；重复请求返回缓存结果时不再二次换算。计算参数的 `duration` 和 `stepSize` 仍以秒表示，业务时间戳与接口耗时保持原有单位。

```json
{
  "runId": "run-xxxxxxxxxxxx",
  "status": "success",
  "practiceSessionId": "practice-xxxxxxxxxxxx",
  "simulationSessionId": "session-xxxxxxxxxxxx",
  "normalizedAction": {},
  "renderData": {
    "timeUnit": "s",
    "devices": [
      {
        "id": "display-console-1",
        "displayName": "显控台 1",
        "type": "display_console",
        "channels": {
          "amplitude": {
            "label": "幅度",
            "unit": "",
            "dataType": "float",
            "displayScale": 1,
            "portId": "console-input",
            "portIndex": 0,
            "inputIndex": 3,
            "connected": true,
            "sourceDeviceId": "attitude-command",
            "sourcePort": "command",
            "series": [{ "t": 0.0, "value": 0.06 }, { "t": 0.1, "value": 0.07 }]
          }
        }
      }
    ]
  },
  "simulationResult": {
    "status": "completed",
    "simulationConfig": {
      "duration": 10,
      "stepSize": 0.1,
      "timeUnit": "s"
    },
    "physicalMeasurements": [
      {
        "pointCode": "M1",
        "pointId": "tp-edge-attitude-command-pid-1",
        "pointName": "姿态指令",
        "channel": "edge-attitude-command-pid",
        "sourceDeviceId": "attitude-command",
        "sourcePort": "command",
        "samples": [
          { "time": 0.0, "actual": 0.06 },
          { "time": 0.1, "actual": 0.07 }
        ]
      }
    ],
    "virtualMeasurements": [],
    "summary": {
      "sampleCount": 2,
      "done": true
    },
    "diagnosticContext": {
      "values": {
        "component:rf-source-1:input_mode": "mode_1"
      }
    }
  },
  "metrics": {
    "elapsedMs": 1.23
  }
}
```

`replaceComponent` 和 `replaceWire` 成功时，顶层 `renderData.devices` 返回显控台设备。设备 ID、通道键、通道字段和 `series` 的 `{ t, value }` 结构与任务包 `publicData.renderData.devices` 一致，`series` 使用本次重跑数据。已配置的 `measurementPorts` 和 `controlState` 随设备返回。三维端可按设备 `id` 更新对应显控台。会话没有显控台定义时，`devices` 为空数组。

`simulationResult` 按物理、虚拟测点分别返回来源信息和 `{ time, actual }` 样本。复数包络保留 I/Q 与参考频率，连续不变区间使用 `constantRangeBoundary` 的起点和终点表示。`diagnosticContext.values` 记录本次重跑所用工况。

## 6. 提交最终实践结果

对于 `inspection2`、`inspection4` 和 `powerOnSelfTestExam`，请求体使用空对象 `{}`。后端完成相应评分后返回创建任务时提交的学员标识、外部任务标识和总分，不返回综合评估报告或每步得分，例如：

```json
{
  "studentId": "student-20260001",
  "jobId": "job-inspection-001",
  "totalScore": 60.0,
  "resultDelivery": {
    "status": "delivered",
    "url": "http://127.0.0.1:9000/student/practice/result",
    "httpStatus": 201
  }
}
```

对于 `inspection1`、`inspection3` 和 `powerOnSelfTestTraining`，同样提交空对象 `{}`，无需预先提交任何动作，后端返回创建任务时提交的两个标识及固定分数：

```json
{
  "studentId": "student-20260001",
  "jobId": "job-inspection-001",
  "totalScore": 100.0,
  "resultDelivery": {
    "status": "delivered",
    "url": "http://127.0.0.1:9000/student/practice/result",
    "httpStatus": 201
  }
}
```

### 6.1 接口

```http
POST /api/practice/session/{practiceSessionId}/submit
```

### 6.2 请求体

```json
{
  "finalTargetIds": ["imu-gyro-001", "edge-imu-controller"],
  "submittedAt": "2026-07-16T10:05:00+08:00"
}
```

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `finalTargetIds` | array | 是 | 学员最终判定的故障目标 ID 集合；每项为非空字符串，自动去重且不考虑顺序 |
| `submittedAt` | string/number | 否 | 客户端提交时间 |

组件目标取自 `publicData.renderData.devices[].id`，连线目标取自 `publicData.renderData.connections[].id`。后端将标准答案和学员提交统一为公开 ID，去重后按集合比对。`targetConclusion` 中的正确、提交、命中、漏报和多报目标均采用相同规则。

例如画布节点 `node-57` 的公开 ID 为 `IMU-A` 时，提交 `["IMU-A"]` 即可命中该组件。兼容旧客户端提交的 `node-57`，两种 ID 同时提交也只计一个目标。若同一模块有多个实例，提交共享模块 ID 无法指定具体设备。无法识别的非空字符串计为多报。真实 `targetFaultIds` 仅供后端生成正确目标集合和评分。

最终目标评分与排故路径使用相同的连线合并规则。若多个连线 ID 对应相同的 `sourceDeviceId`、`sourcePort`、`targetDeviceId`、`targetPort`，正确目标和学员提交目标都会先归一化为最早出现连线的 ID，再计算精确匹配、漏报、多报、准确率、精确率和召回率；`targetConclusion` 中的连线 ID 也返回归一化后的 ID。

### 6.3 成功响应

```json
{
  "status": "success",
  "practiceSessionId": "practice-xxxxxxxxxxxx",
  "simulationSessionId": "session-xxxxxxxxxxxx",
  "evaluationReport": {
    "studentId": "student-20260001",
    "jobId": "job-fault-training-001",
    "submittedAt": "2026-08-29T11:35:00.123456Z",
    "totalDurationSeconds": 305
  },
  "resultDelivery": {
    "status": "delivered",
    "url": "http://127.0.0.1:9000/student/practice/result",
    "httpStatus": 201
  }
}
```

提交成功后，后端自动将实践任务标记为已提交，计算评分并移除实践会话及其关联仿真会话。该 `practiceSessionId` 不能再用于动作、查询或重复提交。最终提交响应不包含 `runId` 和 `metrics`；`resultDelivery` 仅用于确认向学生服务投递结果的状态。

七类任务最终提交后均向学生服务回调。最终总分四舍五入保留两位小数，提交响应和回调使用同一数值，字段类型为 JSON number。发送到学生服务的 body 仅包含外层 `studentId`、`jobId` 和 `evaluationReport`；不发送 `practiceSessionId` 或 `simulationSessionId`，且报告内不重复包含身份字段。四类检查及两类通电自检任务的 `evaluationReport` 沿用 `totalScore`、`submittedAt` 和 `totalDurationSeconds`，不新增分项评分或操作正确性字段，例如：

```json
{
  "studentId": "student-20260001",
  "jobId": "job-inspection-001",
  "evaluationReport": {
    "totalScore": 60.0,
    "submittedAt": "2026-08-29T11:35:00.123456Z",
    "totalDurationSeconds": 305
  }
}
```

其中 `inspection1`、`inspection3`、`powerOnSelfTestTraining` 的 `totalScore` 固定为 `100.0`；`inspection2`、`inspection4` 按动作顺序评分；`powerOnSelfTestExam` 按第 5.0.1 节先核对顺序，再计算操作正确性得分。`submittedAt` 为后端最终提交时间（UTC ISO 8601），`totalDurationSeconds` 为服务端从创建任务到最终提交的总用时，单位为秒，四舍五入至整数。回调地址默认为 `http://127.0.0.1:9000/student/practice/result`，可通过 `PRACTICE_RESULT_CALLBACK_URL` 配置；未配置时 `resultDelivery.status` 为 `skipped`，投递失败时为 `failed`。

## 7. `evaluationReport` 完整评估报告

`submittedAt` 为后端实际接收最终提交并完成评分时记录的 UTC 时间（ISO 8601）；不使用客户端请求体中的同名字段。`totalDurationSeconds` 为服务端从创建实践任务到最终提交的总用时，单位为秒，四舍五入至整数。

在 `stepEvaluations[].studentAction` 中，学生的 `replaceComponent` 和 `replaceWire` 操作的 `target` 使用 `{ "type", "name" }` 返回组件或连线名称，不返回内部 ID；评分和接口校验仍在服务端使用 ID。

排故路径的每一步均包含 `text`，用于直接展示操作说明，例如“检测测点：M1 ……”、“更换连线：edge-1。”或“更换设备：滤波组件。”。

生成排故路径时，连线身份按 `sourceDeviceId`、`sourcePort`、`targetDeviceId`、`targetPort` 四个端点字段确定。四个字段完全相同但 `id` 不同的连线视为同一条连线，只生成一个 `replaceWire` 步骤；该步骤使用最早出现连线的 `id` 和显示名称，并合并这些连线关联的故障 ID。

```json
{
  "totalScore": 85,
  "grade": "良好",
  "targetConclusion": {
    "correct": false,
    "exactMatch": false,
    "expectedTargetIds": ["imu-gyro-001", "edge-imu-controller"],
    "studentTargetIds": ["imu-gyro-001"],
    "setAccuracy": 0.5,
    "precision": 1.0,
    "recall": 0.5,
    "matchedTargetIds": ["imu-gyro-001"],
    "missedTargetIds": ["edge-imu-controller"],
    "extraTargetIds": []
  },
  "scoreDetails": [
    {
      "item": "faultLocalization",
      "label": "故障定位",
      "score": 30,
      "maxScore": 30,
      "deductedPoints": 0
    },
    {
      "item": "diagnosticTreePath",
      "label": "诊断树路径",
      "score": 15,
      "maxScore": 20,
      "deductedPoints": 5
    }
  ],
  "initialOptimalPath": {
    "steps": [],
    "keySteps": [],
    "summary": ""
  },
  "stepEvaluations": [
    {
      "stepIndex": 1,
      "operationId": "op-measure-001",
      "studentAction": {
        "actionType": "measurePoint",
        "target": {
          "type": "testPoint",
          "id": "tp-001"
        },
        "pointCode": "M7"
      },
      "studentRating": {
        "level": "optimal",
        "label": "最优",
        "score": 1.0,
        "reason": "学生动作命中当时的系统推荐动作"
      },
      "systemRecommendedAction": {
        "actionType": "measurePoint",
        "target": {
          "type": "testPoint",
          "id": "tp-001"
        },
        "pointCode": "M7",
        "rank": 1,
        "recommendationTier": "optimal",
        "priority": 90,
        "confidence": 0.9,
        "reason": "virtual point can reduce remaining uncertainty"
      },
      "decisionScore": 1.0,
      "bestAvailableDecisionScore": 1.0,
      "maxDecisionPoints": 15,
      "earnedDecisionPoints": 15,
      "deductedDecisionPoints": 0,
      "deductionReasons": []
    }
  ],
  "keyNodeCoverage": {
    "score": 6,
    "maxScore": 12,
    "coveredNodeIds": ["measure-M7"],
    "missedNodeIds": ["repair-fault-001"],
    "nodes": [
      {
        "nodeId": "measure-M7",
        "type": "measurePoint",
        "pointCode": "M7",
        "score": 6,
        "covered": true,
        "coverageStatus": "covered"
      },
      {
        "nodeId": "repair-fault-001",
        "type": "repairTarget",
        "target": {
          "type": "component",
          "id": "imu-gyro-001"
        },
        "score": 6,
        "covered": false,
        "coverageStatus": "missed"
      }
    ]
  },
  "deductionAnalysis": [
    {
      "item": "diagnosticTreePath",
      "label": "诊断树路径",
      "deductedPoints": 5,
      "reason": "未覆盖关键节点：repair-fault-001",
      "improvementSuggestion": "优先覆盖关键测点和维修目标，减少无效或重复更换。"
    }
  ],
  "improvementSuggestions": [
    "优先覆盖关键测点和维修目标，减少无效或重复更换。"
  ]
}
```

### 7.1 得分明细

| `item` | 中文含义 | 满分 |
| --- | --- | ---: |
| `faultLocalization` | 故障定位 | 30 |
| `diagnosticTreePath` | 诊断树路径 | 20 |
| `informationGain` | 单步决策合理性 | 30 |
| `efficiency` | 排故效率 | 5 |
| `safetyCompliance` | 安全合规 | 15 |

多故障任务的 `faultLocalization` 按集合正确率计分：

```text
setAccuracy = |expectedTargetIds ∩ finalTargetIds| / |expectedTargetIds ∪ finalTargetIds|
faultLocalization = 30 × setAccuracy
```

`exactMatch` 仅在两个定位目标集合完全相同时为 `true`。`precision` 表示学员所选组件、连线中的正确比例，
`recall` 表示真实故障目标被识别出的比例。

### 7.2 学生步骤评级

| `level` | 含义 |
| --- | --- |
| `optimal` | 最优动作 |
| `acceptable` | 合理动作 |
| `lowValue` | 价值较低的动作 |
| `unsafe` | 未满足安全前置条件 |
| `unmatched` | 未匹配当时系统推荐动作集合 |

每个 `stepEvaluations` 元素记录：

- 学员实际执行的动作。
- 学员动作相对当时推荐集合的评级和得分。
- 动作发生前，后端实时计算并排名第一的最佳推荐动作。
- 最佳推荐动作的评级、优先级、置信度和原因。
- 操作前后的候选故障组合、候选数量以及被移除或新增的组合。
- 检测动作的预期信息增益、当前最佳信息增益和实际候选缩减比例。
- 维修动作的候选组合支持率。
- 当前步骤获得与扣除的单步决策分，以及结构化扣分原因和改进建议。

`rank` 只表示推荐集合内部的排序，不直接决定步骤得分。步骤得分由
`recommendationTier` 决定：`optimal`、`acceptable`、`lowValue` 分别对应
1.0、0.7、0.4；不安全或未匹配动作得 0 分。

当剩余测点都无法进一步区分候选故障组合时，支持该更换操作的候选组合数最多的组件或连线均评为
“最优”。并列时，即使风险或耗时使显示顺序不同，满足安全前置条件的更换操作都可获得该步满分。
仍有测点能区分候选组合时，只有获得全部候选组合支持的更换操作才评为“最优”。

每次学员操作前，后端都会根据当前证据重新查询会话知识图谱：检测动作依据测点节点、
`OBSERVES` 和 `DETECTABILITY` 关系计算信息增益；更换设备和更换连线依据候选故障组合及
`RESOLVED_BY_REPLACING` 关系生成。单步决策评分只使用操作前的证据。基于真实注入故障生成的
标准路径用于复盘，不参与单步决策评分。最终排故结论仍按公开组件 ID 或连线 ID 比对。

例如，现有证据无法区分组件故障和连线故障时，若两个维修对象的候选组合支持率相同，
且均满足安全要求，则两种更换操作获得相同的评价等级。能够有效区分候选故障的测点会优先推荐。
若所有候选组合都指向同一维修对象，直接更换该对象也可获得最优评价。
更换后，后端按实际更换的对象更新候选故障和相关虚拟测点，并用新观测评估下一步。
已知测点均正常时，暂停推荐继续更换。若仍有潜在故障，优先推荐能区分正常状态与潜在故障的复测点。

最大并发故障数固定为 4。该上限只影响组合搜索深度，不限制故障库行数，也无需三维端增加请求字段。
同一会话内，观测、已更换对象和工况不变时复用候选计算结果。工况变化会使相关虚拟测点的旧读数失效。

| `troubleshootingState.status` | 当前推荐规则 |
|---|---|
| `inProgress` | 根据当前证据评估检测和维修动作 |
| `pendingVerification` | 更换后暂无异常证据，仅推荐能验证剩余候选故障的复测 |
| `resolved` | 更换后暂无异常证据，也没有有效的复测动作，停止推荐 |

同一轮的测量建议按测点编码合并。维修建议按动作类型与公开目标 ID 合并。
同一候选组合中的多个故障即使指向同一条公开连线的不同内部连线，也只贡献一次支持。
更换或切换工况后，已失效的测点仍可再次推荐。

`deductionReasons[].code` 使用稳定的机器可读标识，当前包括：

- `LOWER_INFORMATION_GAIN`：所选测点的信息增益低于当前最佳测点。
- `NO_CANDIDATE_REDUCTION`：检测后没有缩小候选故障组合。
- `REPEATED_MEASUREMENT`：重复检测已知测点。
- `UNRECOMMENDED_MEASUREMENT`：测点不在当前知识图谱推荐集合中。
- `LOW_TARGET_SUPPORT`：维修目标只得到部分候选组合支持。
- `PREMATURE_REPAIR`：仍有高价值检测动作时提前维修。
- `WRONG_REPAIR_TARGET`：维修目标不在当前知识图谱维修关系中。
- `SAFETY_PREREQUISITE_MISSING`：未满足安全前置条件。
- `LOW_VALUE_ACTION`、`SUBOPTIMAL_ACTION`、`UNMATCHED_ACTION`：其他低价值、次优或未匹配操作。

### 7.3 关键节点覆盖

`keyNodeCoverage.nodes` 返回全部关键节点，并为每个节点增加：

- `covered`：是否覆盖。
- `coverageStatus`：`covered` 或 `missed`。

多故障任务会为全部启用故障生成维修关键节点；指向同一设备或同一连线的故障合并为一个
维修节点。关键节点分值在 12 分总额内按检测节点与去重后的维修目标动态分配。

### 7.4 扣分分析与改进建议

每个扣分项包含：

- `item`：评分项标识。
- `label`：评分项中文名称。
- `deductedPoints`：扣分值，使用正数表示。
- `reason`：扣分原因。
- `improvementSuggestion`：针对该扣分项的改进建议。

分项扣分保留原精度。按最终总分计算的扣分为 `100 - totalScore`，与分项扣分之和可能相差一次总分舍入的量。

`improvementSuggestions` 为全部扣分项建议去重后的汇总。无扣分时，返回保持当前排故策略的建议。

## 8. 数据可见性边界

实践进行期间，三维端只需要展示模型、测量结果、维修结果和公开状态。以下数据属于后端评分私有数据，不应在创建响应或动作响应中返回：

- `targetFaultId`
- `dMatrix`
- `initialRecommendedPath`
- 每一步后端动态推荐动作集合

实践提交完成后，后端可通过 `evaluationReport` 返回目标故障、初始最优路径、逐步推荐与关键节点覆盖结果，用于复盘。

## 9. 常见错误

| `errorCode` | 典型场景 |
| --- | --- |
| `INVALID_SCHEMA` | 创建请求或提交请求字段结构错误 |
| `INVALID_ACTION_SCHEMA` | 动作缺少目标、测点编码或目标类型错误 |
| `UNSUPPORTED_ACTION_TYPE` | 动作不是 `measurePoint`、`replaceWire`、`replaceComponent` 或 `adjustDisplayConsoleParameter` |
| `PARAMETER_NOT_ALLOWED` | 指定参数不在该显控台的控制白名单中 |
| `TARGET_NOT_FOUND` | 组件、线缆或故障目标不存在 |
| `OPERATION_ID_CONFLICT` | 同一实践会话中重复使用 `operationId`，但动作内容与首次请求不同 |
| `SESSION_NOT_FOUND` | 实践任务不存在、已提交或后端已重启 |
| `SESSION_EXPIRED` | 实践任务已达到最长任务时间 |
| `SIMULATION_LIMIT_EXCEEDED` | 动作数、样本数或仿真规模超过限制 |
