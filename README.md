# 故障注入平台 GZ_0524 部署说明

这是无人机飞控故障注入平台的 `GZ_0524` 独立版本。当前版本面向 eVTOL 闭环飞控演示模型，包含系统建模、故障注入、示波器观测、多信号流图、D 矩阵与测点诊断流程。

线上演示地址：

```text
https://blank1cheng.github.io/uav-fault-platform/
```

## 环境要求

- Node.js 20 或更高版本
- npm 10 或更高版本
- 一个静态文件服务器或 GitHub Pages，用于部署 `dist/` 构建产物

压缩包不包含 `node_modules/`。首次部署需要安装依赖。

## 本地运行

使用容器部署时，参见 [Docker 部署说明](docs/Docker部署说明.md)。项目提供 `Dockerfile`、`compose.yaml` 和 Nginx 配置，可通过 `docker compose up -d --build` 构建并启动前后端，默认访问 `http://127.0.0.1:8080/`。

故障定位的诊断耗时日志在访问平台的浏览器中查看：按 `F12` 打开开发者工具，进入 Console（控制台），启用 Info 级别并筛选 `fault-localization`，然后点击“开始诊断”。每次诊断使用同一个 `diagnosisId` 输出 `diagnosis-start`（开始）、`diagnosis-result`（计算结果就绪）、`diagnosis-rendered`（结果已更新到页面 DOM）。`timestamp` 是 UTC ISO 时间戳，`timestampMs` 是 Unix 毫秒时间戳；`calculationDurationMs` 是算法计算耗时，`totalDurationMs` 是从诊断处理开始到对应阶段的总耗时，使用浏览器单调时钟计算。比较前两条可定位结果就绪时间，最后一条的总耗时还包含页面 DOM 更新，但不保证屏幕像素已绘制。页面中“诊断用时”仍显示算法计算耗时。需要跨刷新查看时先开启控制台的 Preserve log（保留日志），需要留存时从控制台保存日志。

算法本身的起止时间在 `diagnosis-result` 记录中查看：`calculationStartedAt` / `calculationEndedAt` 是开始、结束的 UTC ISO 时间戳，`calculationStartedAtMs` / `calculationEndedAtMs` 是对应的 Unix 毫秒时间戳，可包含小数。算法调用前后立即采集 `performance.now()`，两次采样相减得到 `calculationDurationMs`，通过 `performance.timeOrigin` 转换为上述起止时间戳；日期格式化及日志输出均在计时区间之外。ISO 字符串精确到毫秒，算法小于 1 ms 时显示的起止时间可能相同，应以 `calculationDurationMs` 为准。`diagnosis-rendered` 复用同一组算法起止时间；算法抛出异常时，`diagnosis-error` 也记录其起止时间。

Docker 部署后，上述诊断仍在浏览器执行，日志仍在浏览器 Console 中，未自动发送到后端或持久化。容器日志可在 Compose 配置所在目录运行 `docker compose logs -f --timestamps backend frontend` 查看，其中是后端服务及前端 Nginx 的输出，不包含浏览器诊断记录。要在容器日志中统一查看这些诊断时间戳，需要额外增加前端日志上报和后端记录接口。

Docker 交付包使用 `deploy/compose.delivery.yaml` 和 `deploy/docker.delivery.env.example`，交付时分别改名为 `compose.yaml`、`.env`；交付目录中的 `backend/` 直接放外部组件，`public/` 直接放显控 JSON。源码构建使用项目根目录的 Compose 配置，打包复制关系见 [离线交付说明](docs/Docker部署说明.md#6-导出到离线电脑)。

仓库已直接提供 [Docker 运行交付目录](output/docker-delivery/README.md)，包含可运行的 `compose.yaml`、仅含公开默认值的 `.env`、空的外部组件包及显控配置。构建镜像并将 `docker-images.tar` 放入该目录后，即可整体复制到目标机器。

Compose 默认把宿主机 `backend/auto_components/` 挂载为自动组件目录，支持仿真组件和电气组件（`group: "electrical"`）。新增或修改 Python 文件后，重启后端并刷新页面。显控台完整配置位于 `public/config/display-console.json`，覆盖 `DISPLAY_CONSOLE_INPUTS`、`DISPLAY_CONSOLE_VECTOR_PORT_ID`、`DISPLAY_CONSOLE_COLUMNS`、`DISPLAY_CONSOLE_PRESETS` 四个数据导出，包含公共输入维度、列定义、输入端口、受控组件和共享参数，保存后刷新浏览器生效，无需重新构建镜像。可通过 `.env` 的 `GZ_AUTO_COMPONENTS_DIR` / `GZ_DISPLAY_CONFIG_DIR` 更换目录。首次部署本次功能需要重新构建镜像，离线交付时须同时携带这两个外部目录。

其他版本的 JS 显控台配置可用 `node tools/convert_display_console_config.mjs --input <源文件>` 转换，默认生成 `output/display-console.json`；使用方式见 [显控台配置转换](docs/显控台配置转换.md)。

源码版的左侧二级菜单可在 `public/config/palette-menus.json` 修改。Docker 交付版使用 [交付目录中的菜单配置](output/docker-delivery/public/palette-menus.json)，编辑后刷新页面。

当前左侧“电气组件”和“仿真组件”只显示外部自动发现组件，内置组件隐藏。前后端内置定义和计算代码仍保留；同 ID 外部组件优先替换内置定义与计算实现，移除外部文件后回退到隐藏的内置版本。转换默认保留原 `moduleId` 和前端 `templateId`，原显控台绑定可继续按原标识匹配。显示规则位于 `src/services/componentRegistry.js` 的 `COMPONENT_GROUPS`：`componentsVisible` 控制整个分组内容，`externalOnly` 控制是否只显示外部组件。

组件实现与平台源码分开交付：GitHub 最新版本不跟踪 `backend/auto_components/` 和 `backend/builtin_modules/` 下的组件实现文件，只保留 `__init__.py` 与内置加载清单 `manifest.json`。本地组件文件不删除，`.gitignore` 会阻止再次提交。首次部署或在新机器运行模型前，需要从独立组件包恢复对应实现；未恢复时平台可以启动，但依赖这些组件的模型不能计算。

本机已有内置组件源码时，可在项目根目录运行 `python tools/convert_builtin_components.py --output-dir backend/auto_components`，根据 `backend/builtin_modules/manifest.json` 生成自动发现组件。重新生成时可以添加 `--overwrite` 替换已有文件；该命令不负责下载组件源码。

Windows 可双击项目根目录的 `启动故障注入平台.cmd`，脚本会启动前端与后端，待两者就绪后自动打开浏览器。关闭分别标有 Frontend 和 Backend 的命令窗口即可停止服务。若前端依赖尚未安装，脚本会先执行 `npm ci`。

进入项目目录后执行：

```bash
npm ci
npm run dev
```

开发服务器启动后，打开终端输出的地址，通常为：

```text
http://127.0.0.1:5173/
```

如果端口被占用，Vite 会自动使用新的端口。

## 构建与本地预览

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 5190
```

构建产物位于：

```text
dist/
```

`dist/` 可以直接部署到 GitHub Pages、Nginx、Apache、OSS 静态站点或其他静态文件服务。

## GitHub Pages 部署

推荐做法：

1. 执行 `npm ci`。
2. 执行 `npm run build`。
3. 将 `dist/` 目录内的所有文件复制到 GitHub Pages 发布分支或发布目录。
4. 确保发布目录根部存在 `.nojekyll` 文件。
5. 访问 GitHub Pages 地址验证页面是否正常加载。

当前工程的 Vite `base` 为 `./`，因此可以部署在仓库子路径，例如：

```text
https://<user>.github.io/uav-fault-platform/
```

## 演示流程

1. 打开平台后，默认加载 `public/model-packages/evtol-small-flight-control-fault-display.json`。
2. 在画布上查看飞控闭环模型、故障标签和测量仪器。
3. 使用故障模型加载或故障注入流程，分别演示陀螺仪零偏、单电机卡死和控制指令篡改。
4. 双击示波器打开故障前后对比示波器。
5. 示波器支持拖动、关闭、清空、CH1/CH2 切换和时间窗口切换。
6. 切换到多信号流图和 D 矩阵视图，查看信号关系与诊断结构。
7. 人工添加测点后，可进入测点诊断流程。

## 主要目录

新增 Python 计算组件可使用[组件自动发现流程](docs/Python组件自动发现.md)：在 `backend/auto_components/` 添加一个带 `COMPONENT` 声明的 `.py` 文件，重启后端并刷新页面即可出现在组件库，无需手改白名单或前端注册表。

- `src/`：Vue 入口、运行时桥接、界面片段和样式。
- `public/model-packages/`：演示模型包。
- `public/samples/`：示例 Python 组件文件。
- `fault-types/`：故障类型目录。
- `docs/`：组件、Python 绑定和平台文件说明。
- `tests/`：平台关键交互和运行时回归测试。
- `tools/`：UI 审计脚本。
- `dist/`：已经构建好的静态演示产物。

## 验证命令

```bash
npm test -- --run
npm run build
npm run audit:ui
```

当前发布前验证结果：

- Vitest：24 个测试文件、283 个用例通过。
- Vite build：通过。
- UI audit：通过。

## 常见问题

如果页面空白，优先检查：

- 是否已经执行 `npm run build`。
- 静态服务根目录是否指向 `dist/` 内容。
- `assets/*.js` 和 `assets/*.css` 是否能返回 HTTP 200。
- GitHub Pages 是否已经完成最新分支部署。

如果默认模型没有加载，检查：

- `public/model-packages/evtol-small-flight-control-fault-display.json` 是否存在。
- 部署后对应 URL 是否能直接访问。

如果示波器不能拖动或关闭，确认部署的是当前版本，并检查浏览器缓存。可在 URL 后增加时间戳参数强制刷新：

```text
https://blank1cheng.github.io/uav-fault-platform/?v=latest
```
## Backend Simulation API

The first backend simulation service runs a restricted executable model package exported from the frontend canvas. Python execution is limited to modules registered in `backend/builtin_modules/manifest.json`; Python source embedded in a frontend model package is not executed.

Run backend tests:

```powershell
uv run python -m unittest discover backend.tests -v
```

Start the local backend:

```powershell
uv run python -m backend.server
```

### 排故实训并发配置

后端按需启动常驻计算进程。每名学员使用独立的 `practiceSessionId`，同一会话内的操作依次执行。模型状态相同的完整重算会合并，测点定义、时间单位和显控台配置一致时也可复用对应数据。学员的操作记录、观测证据、提交和评分分别处理。普通画布步进与仿真结果 JSON 格式保持原样。

| 环境变量 | 默认值 | 用途 |
| --- | --- | --- |
| `GZ_PRACTICE_WORKERS` | 逻辑处理器数与 24 的较小值 | 后端进程池上限，可设为 1 至 61 |
| `GZ_PRACTICE_CACHE_MB` | 512 | 共享缓存容量（MiB），按最近使用顺序淘汰。设为 0 可关闭复用，保留多进程 |

这两个变量在后端启动时读取，使用 Docker Compose 时也可在环境文件中设置。缓存限额不含正在执行的任务及各会话保留的数据。内置组件及其随平台提供的自动发现替代实现参与复用，其他自定义组件默认独立计算。通过接口更新组件目录后，后端会清空缓存并更换工作进程。直接替换磁盘上的组件代码后需重启后端。

Endpoint:

```text
POST http://127.0.0.1:8766/api/simulations/run
```

The D-matrix troubleshooting plan is also generated by the backend:

```text
POST http://127.0.0.1:8766/api/troubleshooting/plan
```

The request can contain `dMatrix` plus either `targetFaultId` (legacy single-fault mode) or `targetFaultIds` (knowledge-graph single/multi-fault mode). The multi-fault response includes the compiled `knowledgeGraph`, ranked candidate fault sets, and a path whose actions are limited to `measure`, `replaceWire`, and `replaceComponent`.

Choose **查看知识图谱** in the D-matrix page header at any time to open the full-screen graph explorer. The graph is rebuilt from the current canvas components, wires, injected faults, measurement points, and manual D-matrix relations whenever those records change. It supports node and relation filters, manual D-matrix `0/1` detectability display, search, zoom/pan, and adjacent-relation details.

Each D-matrix row exposes the same fault enabled state as the canvas fault parameter inspector. Changing either control updates the other. **生成排故路径** uses every enabled row as the target fault set, while every D-matrix row remains in the diagnostic candidate universe. The resulting request may contain one fault or multiple faults without a separate row-selection column. Replacement actions are emitted only after the available measurement points uniquely isolate the target set; otherwise the path stops after measurement and lists the unresolved candidates.

Enabling or disabling a fault does not reorder existing D-matrix fault rows or measurement-point columns; newly added faults and points are appended. **保存仿真结果** stores the combined troubleshooting path for all enabled faults together with the de-duplicated key measurement points used by that path. The backend knowledge-graph plan is preferred, with a local manual-D-matrix fallback when the planning service is unavailable.

Example multi-fault request:

```json
{
  "dMatrix": { "points": [], "rows": [] },
  "targetFaultIds": ["concrete-fault-row-1", "concrete-fault-row-2"],
  "maxFaults": 2,
  "maxSteps": 4,
  "modelGraph": { "modelNodes": [], "modelEdges": [] }
}
```


## 代码注释率检查

运行 `npm run audit:comments` 检查平台源码的整体注释率是否达到 40%。也可运行 `node tools/comment_coverage.mjs --minimum=40 --json=tmp/comment-coverage.json` 导出逐文件统计。统计脚本需要 Python 3；非标准安装可通过 `--python=完整路径` 指定解释器。

统计口径为独立注释行数 ÷（代码行数＋独立注释行数），不计空行；同一行同时存在代码和注释时计为代码行。JavaScript、Vue 和 CSS 通过语法解析器识别注释，Python 通过 `tokenize` 识别 `#` 注释，三引号字符串按代码统计。

纳入 `src/` 中的平台前端（含作为 JavaScript 加载的 `legacy-runtime.txt`）、`backend/` 顶层服务模块、平台维护脚本与启动脚本。排除测试、依赖、构建产物、数据与配置文件，以及 `model-authoring/`、`fault-types/`、`public/samples/`、`tools/flight_model_package/`、`backend/auto_components/`、`backend/builtin_modules/` 中的自有模型和组件实现。平台中的模型导入、解析和执行服务仍属于平台业务源码。
