# Python 模块：backend/troubleshooting.py。
# 公开定义：get_matrix_cell_for_point、compact_diagnostic_point_name、get_point_priority_bonus、is_directly_diagnosable_from_physical_points、rank_troubleshooting_cells、build_troubleshooting_path、build_troubleshooting_plan、TroubleshootingSession。
# 依赖模块：copy、re、backend.schemas。
import copy
import re

from backend.schemas import SimulationBackendError


# arr（_arr）。
# 参数 value：值。
# 返回路径：value if isinstance(value, list) else []。
# Accept list-shaped data and treat other input shapes as an empty collection.
# Input value: Input value to normalize, inspect or transform.
# Return case: the value value or an empty list.
def _arr(value):
    return value if isinstance(value, list) else []


# 文本（_text）。
# 参数 value：值。
# 参数 fallback：回退值；默认 ''。
# 返回路径：fallback。
# 返回路径：result or fallback。
# 分支条件：value is None；满足时执行对应分支。
# Normalize a text field and fall back when no nonempty value remains.
# Input value: Input value to normalize, inspect or transform.
# Input fallback: Value returned when the preferred input is unavailable. Defaults to ''.
# Return case: the fallback value.
# Return case: result or fallback.
# Early exit when value is None: the fallback value.
def _text(value, fallback=""):
    if value is None:
        return fallback
    result = str(value).strip()
    return result or fallback


# 复制（_clone）。
# 参数 value：值。
# 返回路径：copy.deepcopy(value)。
# Copy nested dictionaries and lists without sharing their mutable containers.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of copy.deepcopy.
# Delegates to copy.deepcopy.
def _clone(value):
    return copy.deepcopy(value)


# 故障标识（_fault_id）。
# 参数 row：行。
# 返回路径：_text(row.get('faultId') or row.get('faultTypeId') or row.get('caseId') or row.get('id'))。
# Coordinate fault id.
# Input row: Row supplied by the caller.
# Return case: the result of _text.
# Delegates to _text, row.get.
def _fault_id(row):
    return _text(row.get("faultId") or row.get("faultTypeId") or row.get("caseId") or row.get("id"))


# 目标类别（_target_kind）。
# 参数 row：行。
# 返回路径：'edge'。
# 返回路径：'node'。
# 分支条件：value in {'edge', 'wire', 'line', 'connection'}；满足时执行对应分支。
# 分支条件：_text(row.get('targetEdgeId'))；满足时执行对应分支。
# Coordinate target kind.
# Input row: Row supplied by the caller.
# Return case: 'edge'.
# Return case: 'node'.
# Early exit when value in {'edge', 'wire', 'line', 'connection'}: 'edge'.
# Early exit when _text(row.get('targetEdgeId')): 'edge'.
# Delegates to _text, row.get.
def _target_kind(row):
    value = _text(row.get("targetKind")).lower()
    if value in {"edge", "wire", "line", "connection"}:
        return "edge"
    if _text(row.get("targetEdgeId")):
        return "edge"
    return "node"


# repair目标集合（_repair_targets）。
# 参数 row：行。
# 返回路径：targets。
# 分支条件：isinstance(target, dict)；满足时执行对应分支。
# 分支条件：not targets；满足时执行对应分支。
# Coordinate repair targets.
# Input row: Row supplied by the caller.
# Return case: the targets value.
# Delegates to _arr, row.get, add_target.
# Delegates to target.get, _target_kind.
def _repair_targets(row):
    targets = []
    seen = set()

    # 添加目标（add_target）。
    # 参数 kind：类别。
    # 参数 target_id：目标标识。
    # 参数 label：标签。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：not normalized_id or (normalized_kind, normalized_id) in seen；满足时执行对应分支。
    # Coordinate add target.
    # Input kind: Kind supplied by the caller.
    # Input target_id: Stable identifier for target.
    # Input label: Label supplied by the caller.
    # Return case: None.
    # Updates member state: seen, targets.
    # Early exit when not normalized_id or (normalized_kind, normalized_id) in seen: None.
    # Delegates to _text, seen.add, targets.append.
    def add_target(kind, target_id, label):
        normalized_kind = "edge" if _text(kind).lower() in {"edge", "wire", "line", "connection"} else "node"
        normalized_id = _text(target_id)
        if not normalized_id or (normalized_kind, normalized_id) in seen:
            return
        seen.add((normalized_kind, normalized_id))
        targets.append({"kind": normalized_kind, "id": normalized_id, "label": _text(label, normalized_id)})

    for target in _arr(row.get("repairTargets")):
        if isinstance(target, dict):
            add_target(target.get("kind") or target.get("targetKind"), target.get("id") or target.get("targetId"), target.get("label") or target.get("targetLabel") or target.get("name"))

    if not targets:
        target_kind = _target_kind(row)
        target_id = row.get("targetEdgeId") if target_kind == "edge" else row.get("targetNodeId")
        target_id = target_id or row.get("targetId")
        target_label = row.get("targetLabel")
        add_target(target_kind, target_id or target_label, target_label)
    return targets


# 点代码从操作（_point_code_from_operation）。
# 参数 operation：操作。
# 返回路径：_text(operation.get('pointCode') or operation.get('shortName') or operation.get('pointId'))。
# Coordinate point code from operation.
# Input operation: Operation supplied by the caller.
# Return case: the result of _text.
# Delegates to _text, operation.get.
def _point_code_from_operation(operation):
    return _text(operation.get("pointCode") or operation.get("shortName") or operation.get("pointId"))


# 规范化observed（_normalize_observed）。
# 参数 value：值。
# 返回路径：'abnormal'。
# 返回路径：'normal'。
# 返回路径：'unknown'。
# 分支条件：normalized in {'abnormal', 'fault', 'faulty', '1', 'true', 'yes', 'y', '异常'}；满足时执行对应分支。
# 分支条件：normalized in {'normal', 'healthy', '0', 'false', 'no', 'n', '正常'}；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Normalize observed.
# Input value: Input value to normalize, inspect or transform.
# Return case: 'abnormal'.
# Return case: 'normal'.
# Return case: 'unknown'.
# Early exit when normalized in {'abnormal', 'fault', 'faulty', '1', 'true', 'yes', 'y', '异常'}: 'abnormal'.
# Early exit when normalized in {'normal', 'healthy', '0', 'false', 'no', 'n', '正常'}: 'normal'.
# Early exit when normalized in {'unknown', 'uncertain', '', '未知'}: 'unknown'.
# Delegates to _text, SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', 'observed', 'observed must be normal, abnormal, or unknown').
def _normalize_observed(value):
    normalized = _text(value).lower()
    if normalized in {"abnormal", "fault", "faulty", "1", "true", "yes", "y", "异常"}:
        return "abnormal"
    if normalized in {"normal", "healthy", "0", "false", "no", "n", "正常"}:
        return "normal"
    if normalized in {"unknown", "uncertain", "", "未知"}:
        return "unknown"
    raise SimulationBackendError("INVALID_SCHEMA", "observed", "observed must be normal, abnormal, or unknown")


# observed转换为detectable（_observed_to_detectable）。
# 参数 observed：observed。
# 返回路径：True。
# 返回路径：False。
# 返回路径：None。
# 分支条件：observed == 'abnormal'；满足时执行对应分支。
# 分支条件：observed == 'normal'；满足时执行对应分支。
# Coordinate observed to detectable.
# Input observed: Observed supplied by the caller.
# Return case: True.
# Return case: False.
# Return case: None.
# Early exit when observed == 'abnormal': True.
# Early exit when observed == 'normal': False.
def _observed_to_detectable(observed):
    if observed == "abnormal":
        return True
    if observed == "normal":
        return False
    return None


# 校验d矩阵（_validate_d_matrix）。
# 参数 d_matrix：d矩阵。
# 返回路径：d_matrix。
# 分支条件：not isinstance(d_matrix, dict)；满足时执行对应分支。
# 分支条件：not isinstance(d_matrix.get('points'), list)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Validate d matrix.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Return case: the d matrix value.
# Delegates to SimulationBackendError, d_matrix.get.
# Raises SimulationBackendError('INVALID_SCHEMA', 'dMatrix', 'dMatrix must be an object').
# Raises SimulationBackendError('INVALID_SCHEMA', 'dMatrix.points', 'dMatrix.points must be an array').
def _validate_d_matrix(d_matrix):
    if not isinstance(d_matrix, dict):
        raise SimulationBackendError("INVALID_SCHEMA", "dMatrix", "dMatrix must be an object")
    if not isinstance(d_matrix.get("points"), list):
        raise SimulationBackendError("INVALID_SCHEMA", "dMatrix.points", "dMatrix.points must be an array")
    if not isinstance(d_matrix.get("rows"), list):
        raise SimulationBackendError("INVALID_SCHEMA", "dMatrix.rows", "dMatrix.rows must be an array")
    return d_matrix


# 获取矩阵cell面向点（get_matrix_cell_for_point）。
# 参数 row：行。
# 参数 point_code：点代码。
# 返回路径：next((cell for cell in _arr(row.get('cells')) if _text(cell.get('pointCode')) == point_code or _text(cell.get('pointId')) == point_code), None)。
# Resolve matrix cell for point.
# Input row: Row supplied by the caller.
# Input point_code: Stable diagnostic measurement-point code.
# Return case: the result of next.
# Delegates to _arr, row.get, _text.
# Delegates to cell.get.
def get_matrix_cell_for_point(row, point_code):
    return next(
        (
            cell
            for cell in _arr(row.get("cells"))
            if _text(cell.get("pointCode")) == point_code or _text(cell.get("pointId")) == point_code
        ),
        None,
    )


# compact诊断点名称（compact_diagnostic_point_name）。
# 参数 name：名称。
# 返回路径：point_name[:-2] if point_name.endswith('测点') else point_name。
# Coordinate compact diagnostic point name.
# Input name: Name supplied by the caller.
# Return case: point_name[:-2] or the point name value.
# Delegates to _text, point_name.endswith.
def compact_diagnostic_point_name(name):
    point_name = _text(name, "测点")
    return point_name[:-2] if point_name.endswith("测点") else point_name


# 获取点prioritybonus（get_point_priority_bonus）。
# 参数 point：点。
# 参数 cell：cell。
# 返回路径：bonus。
# 分支条件：re.search('残差|诊断|residual|diagnostic', name, re.IGNORECASE)；满足时执行对应分支。
# 分支条件：re.search('频谱|spectrum', name, re.IGNORECASE)；满足时执行对应分支。
# Resolve point priority bonus.
# Input point: Measurement-point metadata and endpoint bindings.
# Input cell: Cell supplied by the caller.
# Return case: the bonus value.
# Delegates to point.get, cell.get, re.search.
# Delegates to re.sub, _text.
def get_point_priority_bonus(point, cell):
    name = f"{point.get('name', '') if point else ''} {cell.get('pointName', '') if cell else ''} {point.get('role', '') if point else ''}"
    bonus = 0
    if re.search(r"残差|诊断|residual|diagnostic", name, re.IGNORECASE):
        bonus += 120
    if re.search(r"频谱|spectrum", name, re.IGNORECASE):
        bonus += 80
    if re.search(r"误差|反馈|IMU|控制", name, re.IGNORECASE):
        bonus += 24
    point_index_match = re.sub(r"^\D+", "", _text(cell.get("pointCode") or (point or {}).get("shortName")))
    try:
        point_index = int(point_index_match)
    except (TypeError, ValueError):
        point_index = 99
    bonus += max(0, 18 - point_index)
    return bonus


# 判断virtual点（_is_virtual_point）。
# 参数 point：点。
# 返回路径：point_type in {'', 'virtual'}。
# Determine virtual point.
# Input point: Measurement-point metadata and endpoint bindings.
# Return case: the boolean comparison result.
# Delegates to _text.
def _is_virtual_point(point):
    point_type = _text((point or {}).get("pointType")).lower()
    # Existing task packages predating point types used active measurements as
    # path steps. Treat the omitted legacy value as virtual; current exports
    # always send an explicit physical or virtual type.
    return point_type in {"", "virtual"}


# Whether the target fault has a unique abnormal physical-point signature.
# 参数 d_matrix：d矩阵。
# 参数 target_row：目标行。
# 参数 candidate_rows：candidate行集合；默认 None。
# 返回路径：False。
# 返回路径：True。
# 分支条件：not abnormal_physical_codes；满足时执行对应分支。
# 分支条件：_fault_id(row) == target_fault_id；满足时执行对应分支。
# Determine directly diagnosable from physical points.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input target_row: Target row supplied by the caller.
# Input candidate_rows: Candidate rows supplied by the caller. Defaults to None.
# Return case: False.
# Return case: True.
# Early exit when not abnormal_physical_codes: False.
# Early exit when all((bool((get_matrix_cell_for_point(row, point_code) or {}).get('detectable')) for point_code in ab: False.
# Delegates to _text, point.get, _arr.
# Delegates to d_matrix.get, target_row.get, cell.get.
# Delegates to _is_virtual_point, points_by_code.get, _fault_id.
def is_directly_diagnosable_from_physical_points(d_matrix, target_row, candidate_rows=None):
    """Whether the target fault has a unique abnormal physical-point signature.

    Physical points are available before the student takes any virtual
    measurement.  When every physical point that is abnormal for the target is
    not jointly abnormal for any other candidate fault, the fault can already
    be localized and virtual measurements add no diagnostic value.
    """
    points_by_code = {
        _text(point.get("shortName") or point.get("pointId")): point
        for point in _arr(d_matrix.get("points"))
    }
    abnormal_physical_codes = {
        point_code
        for cell in _arr(target_row.get("cells"))
        for point_code in [_text(cell.get("pointCode") or cell.get("pointId"))]
        if point_code
        and bool(cell.get("detectable"))
        and not _is_virtual_point(points_by_code.get(point_code))
    }
    if not abnormal_physical_codes:
        return False

    candidates = _arr(candidate_rows) if candidate_rows is not None else _arr(d_matrix.get("rows"))
    target_fault_id = _fault_id(target_row)
    for row in candidates:
        if _fault_id(row) == target_fault_id:
            continue
        if all(bool((get_matrix_cell_for_point(row, point_code) or {}).get("detectable")) for point_code in abnormal_physical_codes):
            return False
    return True


# ranktroubleshootingcells（rank_troubleshooting_cells）。
# 参数 d_matrix：d矩阵。
# 参数 target_row：目标行。
# 参数 remaining_rows：remaining行集合。
# 参数 used_point_codes：used点codes；默认 None。
# 返回路径：sorted(ranked, key=lambda item: (-item['score'], _text(item['cell'].get('pointCode'))))。
# 分支条件：not cell.get('detectable') or not point_code or point_code in used；满足时执行对应分支。
# 分支条件：not _is_virtual_point(point)；满足时执行对应分支。
# Rank troubleshooting cells.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input target_row: Target row supplied by the caller.
# Input remaining_rows: Remaining rows supplied by the caller.
# Input used_point_codes: Used point codes supplied by the caller. Defaults to None.
# Return case: the result of sorted.
# Updates member state: ranked.
# Delegates to _text, point.get, _arr.
# Delegates to d_matrix.get, target_row.get, cell.get.
# Delegates to points_by_code.get, _is_virtual_point, _fault_id.
def rank_troubleshooting_cells(d_matrix, target_row, remaining_rows, used_point_codes=None):
    used = set(used_point_codes or [])
    points_by_code = {_text(point.get("shortName")): point for point in _arr(d_matrix.get("points"))}
    ranked = []
    for cell in _arr(target_row.get("cells")):
        point_code = _text(cell.get("pointCode"))
        if not cell.get("detectable") or not point_code or point_code in used:
            continue
        point = points_by_code.get(point_code)
        # Physical measurements are already available on the console. They
        # inform diagnosis but are not operations in the troubleshooting path.
        if not _is_virtual_point(point):
            continue
        other_detecting_rows = [
            row
            for row in _arr(d_matrix.get("rows"))
            if _fault_id(row) != _fault_id(target_row) and bool((get_matrix_cell_for_point(row, point_code) or {}).get("detectable"))
        ]
        separates_remaining = [
            row
            for row in _arr(remaining_rows)
            if bool((get_matrix_cell_for_point(row, point_code) or {}).get("detectable")) != bool(cell.get("detectable"))
        ]
        ranked.append(
            {
                "cell": cell,
                "score": get_point_priority_bonus(point, cell) + (len(separates_remaining) * 10) - len(other_detecting_rows),
            }
        )
    return sorted(ranked, key=lambda item: (-item["score"], _text(item["cell"].get("pointCode"))))


# 构建troubleshooting路径（build_troubleshooting_path）。
# 参数 d_matrix：d矩阵。
# 参数 target_fault_id：目标故障标识。
# 参数 remaining_rows：remaining行集合；默认 None。
# 参数 used_point_codes：used点codes；默认 None。
# 参数 max_steps：最大值步数；默认 4。
# 返回字段：ok（成功）、error（错误）、faultId（故障标识）、steps（步数）、summary（summary）。
# 返回路径：path。
# 分支条件：target_row is None；满足时执行对应分支。
# 分支条件：not ranked；满足时执行对应分支。
# Build troubleshooting path.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input target_fault_id: Stable identifier for target fault.
# Input remaining_rows: Remaining rows supplied by the caller. Defaults to None.
# Input used_point_codes: Used point codes supplied by the caller. Defaults to None.
# Input max_steps: Max steps supplied by the caller. Defaults to 4.
# Return case: a dictionary with ok, error, faultId, steps, summary.
# Return case: the path value.
# Updates member state: used, steps, repair_steps.
# Updates member state: path[].
# Early exit when target_row is None: a dictionary with ok, error, faultId, steps, summary.
# Delegates to _validate_d_matrix, _arr, d_matrix.get.
# Delegates to _fault_id, is_directly_diagnosable_from_physical_points, rank_troubleshooting_cells.
# Delegates to _text, cell.get, used.add.
def build_troubleshooting_path(d_matrix, target_fault_id, remaining_rows=None, used_point_codes=None, max_steps=4):
    d_matrix = _validate_d_matrix(d_matrix)
    rows = _arr(d_matrix.get("rows"))
    target_row = next((row for row in rows if _fault_id(row) == target_fault_id), None)
    if target_row is None:
        return {"ok": False, "error": "unknown-fault", "faultId": target_fault_id, "steps": [], "summary": "未找到该故障的 D 矩阵行。"}

    remaining = list(remaining_rows) if remaining_rows is not None else list(rows)
    used = set(used_point_codes or [])
    steps = []
    directly_diagnosable = is_directly_diagnosable_from_physical_points(d_matrix, target_row, remaining)
    while not directly_diagnosable and len(steps) < max_steps:
        ranked = rank_troubleshooting_cells(d_matrix, target_row, remaining, used)
        if not ranked:
            break
        cell = ranked[0]["cell"]
        point_code = _text(cell.get("pointCode"))
        used.add(point_code)
        remaining = [
            row
            for row in remaining
            if bool((get_matrix_cell_for_point(row, point_code) or {}).get("detectable")) == bool(cell.get("detectable"))
        ]
        steps.append(
            {
                "index": len(steps) + 1,
                "pointId": cell.get("pointId"),
                "pointCode": point_code,
                "pointName": compact_diagnostic_point_name(cell.get("pointName")),
                "expected": cell.get("reason") or "该测点应显示可检测异常",
                "remainingFaultIds": [_fault_id(row) for row in remaining],
                "remainingFaultNames": [row.get("faultName") or _fault_id(row) for row in remaining],
                "reason": f"该测点对 {target_row.get('faultName') or target_fault_id} 为可检测，可排除不匹配故障。",
            }
        )
        if len(remaining) <= 1:
            break

    repair_targets = _repair_targets(target_row)
    repair_steps = [
        {
            "index": len(steps) + index,
            "action": "replaceWire",
            "targetId": target["id"],
            "targetLabel": target["label"],
            "text": f"更换连线：{target['label']}。",
        }
        for index, target in enumerate(
            (target for target in repair_targets if target["kind"] == "edge"),
            start=1,
        )
    ]
    repair_steps.extend(
        {
            "index": len(steps) + len(repair_steps) + 1,
            "action": "replaceComponent",
            "targetId": target["id"],
            "targetLabel": target["label"],
            "text": f"更换设备：{target['label']}。",
        }
        for target in repair_targets
        if target["kind"] == "node"
    )

    path = {
        "ok": True,
        "faultId": _fault_id(target_row),
        "faultName": target_row.get("faultName") or _fault_id(target_row),
        "targetLabel": target_row.get("targetLabel") or "",
        "layer": target_row.get("layer") or "",
        "steps": [*steps, *repair_steps],
        "summary": (
            "现有物理测点已可唯一定位该故障，可直接执行修复。"
            if directly_diagnosable
            else f"优先检查 {steps[0]['pointCode']} {steps[0]['pointName']}，再按剩余候选继续确认。" if steps else "该故障暂无可检测测点。"
        ),
    }
    path["keySteps"] = [
        *[
            {
                "id": f"measure-{step['index']}-{step.get('pointId') or step['pointCode']}",
                "action": "measure",
                "pointId": step.get("pointId"),
                "pointCode": step["pointCode"],
                "text": f"测量关键测点：{step['pointCode']} {step['pointName']}。",
            }
            for step in steps
        ],
        *[
            {
                "id": f"replace-wire-{target['id']}",
                "action": "replaceWire",
                "targetId": target["id"],
                "targetLabel": target["label"],
                "text": f"更换连线：{target['label']}。",
            }
            for target in repair_targets
            if target["kind"] == "edge"
        ],
        *[
            {
                "id": f"replace-device-{target['id']}",
                "action": "replaceComponent",
                "targetId": target["id"],
                "targetLabel": target["label"],
                "text": f"更换设备：{target['label']}。",
            }
            for target in repair_targets
            if target["kind"] == "node"
        ],
    ]
    return path


# 构建troubleshootingplan（build_troubleshooting_plan）。
# 参数 d_matrix：d矩阵。
# 参数 target_fault_id：目标故障标识。
# 参数 max_steps：最大值步数；默认 4。
# 返回路径：build_troubleshooting_path(d_matrix, target_fault_id, max_steps=max_steps)。
# Build troubleshooting plan.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input target_fault_id: Stable identifier for target fault.
# Input max_steps: Max steps supplied by the caller. Defaults to 4.
# Return case: the result of build_troubleshooting_path.
# Delegates to build_troubleshooting_path.
def build_troubleshooting_plan(d_matrix, target_fault_id, max_steps=4):
    return build_troubleshooting_path(d_matrix, target_fault_id, max_steps=max_steps)


# Troubleshooting会话（TroubleshootingSession）。
# 类接口：__init__, remaining_fault_ids, _next_path, initial_response, _current_path, record_operation。
class TroubleshootingSession:
    # 初始化（__init__）。
    # 参数 d_matrix：d矩阵。
    # 参数 target_fault_id：目标故障标识。
    # 参数 max_steps：最大值步数；默认 4。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：not self.target_fault_id；满足时执行对应分支。
    # 分支条件：self.target_row is None；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate init.
    # Input d_matrix: Fault-to-measurement detectability matrix.
    # Input target_fault_id: Stable identifier for target fault.
    # Input max_steps: Max steps supplied by the caller. Defaults to 4.
    # Updates member state: self.d_matrix, self.target_fault_id, self.max_steps.
    # Updates member state: self.target_row, self.remaining_rows, self.used_point_codes.
    # Updates member state: self.operations, self.path_steps.
    # Delegates to _clone, _validate_d_matrix, _text.
    # Delegates to SimulationBackendError, _arr, self.d_matrix.get.
    # Delegates to _fault_id.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'targetFaultId', 'targetFaultId is required').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'targetFaultId', 'targetFaultId is not present in dMatrix.rows').
    def __init__(self, d_matrix, target_fault_id, max_steps=4):
        # 实例状态 self.d_matrix：d矩阵。
        # 初始化值：_clone(_validate_d_matrix(d_matrix))。
        self.d_matrix = _clone(_validate_d_matrix(d_matrix))
        # 实例状态 self.target_fault_id：目标故障标识。
        # 初始化值：_text(target_fault_id)。
        self.target_fault_id = _text(target_fault_id)
        if not self.target_fault_id:
            raise SimulationBackendError("INVALID_SCHEMA", "targetFaultId", "targetFaultId is required")
        # 实例状态 self.max_steps：最大值步数。
        # 初始化值：max_steps。
        self.max_steps = max_steps
        # 实例状态 self.target_row：目标行。
        # 初始化值：next((row for row in _arr(self.d_matrix.get('rows')) if _fault_id(row) == self.target_fault_id), None)。
        self.target_row = next((row for row in _arr(self.d_matrix.get("rows")) if _fault_id(row) == self.target_fault_id), None)
        if self.target_row is None:
            raise SimulationBackendError("INVALID_SCHEMA", "targetFaultId", "targetFaultId is not present in dMatrix.rows")
        # 实例状态 self.remaining_rows：remaining行集合。
        # 初始化值：list(_arr(self.d_matrix.get('rows')))。
        self.remaining_rows = list(_arr(self.d_matrix.get("rows")))
        # 实例状态 self.used_point_codes：used点codes。
        # 初始化值：set()。
        self.used_point_codes = set()
        # 实例状态 self.operations：operations。
        # 初始化值：[]。
        self.operations = []
        # 实例状态 self.path_steps：路径步数。
        # 初始化值：[]。
        self.path_steps = []

    # remaining故障标识集合（remaining_fault_ids）。
    # 返回路径：[_fault_id(row) for row in self.remaining_rows]。
    # Coordinate remaining fault ids.
    # Return case: the collection built from the matching entries.
    # Delegates to _fault_id.
    @property
    def remaining_fault_ids(self):
        return [_fault_id(row) for row in self.remaining_rows]

    # 下一路径（_next_path）。
    # 返回路径：build_troubleshooting_path(self.d_matrix, self.target_fault_id, remaining_rows=self.remaining_rows, used_point_codes=self.used_point_codes, max_steps=。
    # Coordinate next path.
    # Return case: the result of build_troubleshooting_path.
    # Delegates to build_troubleshooting_path.
    def _next_path(self):
        return build_troubleshooting_path(
            self.d_matrix,
            self.target_fault_id,
            remaining_rows=self.remaining_rows,
            used_point_codes=self.used_point_codes,
            max_steps=self.max_steps,
        )

    # 初始响应（initial_response）。
    # 返回字段：status（状态）、targetFaultId（目标故障标识）、currentPath（当前路径）、nextRecommendedStep（下一Recommended阶跃）、remainingFaultIds（remaining故障标识集合）、operations（operations）。
    # Coordinate initial response.
    # Return case: a dictionary with status, targetFaultId, currentPath, nextRecommendedStep, remainingFaultIds, operations.
    # Delegates to self._next_path, path.get.
    def initial_response(self):
        path = self._next_path()
        return {
            "status": "success",
            "targetFaultId": self.target_fault_id,
            "currentPath": path,
            "nextRecommendedStep": path["steps"][0] if path.get("steps") else None,
            "remainingFaultIds": self.remaining_fault_ids,
            "operations": [],
        }

    # 当前路径（_current_path）。
    # 返回字段：ok（成功）、faultId（故障标识）、faultName（故障名称）、targetLabel（目标标签）、layer（层）、steps（步数）。
    # Coordinate current path.
    # Return case: a dictionary with ok, faultId, faultName, targetLabel, layer, steps.
    # Delegates to _fault_id, self.target_row.get, _clone.
    def _current_path(self):
        return {
            "ok": True,
            "faultId": _fault_id(self.target_row),
            "faultName": self.target_row.get("faultName") or _fault_id(self.target_row),
            "targetLabel": self.target_row.get("targetLabel") or "",
            "layer": self.target_row.get("layer") or "",
            "steps": _clone(self.path_steps),
        }

    # 记录操作（record_operation）。
    # 参数 operation：操作。
    # 返回字段：status（状态）、targetFaultId（目标故障标识）、currentPath（当前路径）、nextRecommendedStep（下一Recommended阶跃）、remainingFaultIds（remaining故障标识集合）、operations（operations）、routeQuality（routeQuality）。
    # 分支条件：not isinstance(operation, dict)；满足时执行对应分支。
    # 分支条件：point_code；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Record operation.
    # Input operation: Operation supplied by the caller.
    # Return case: a dictionary with status, targetFaultId, currentPath, nextRecommendedStep, remainingFaultIds, operations, routeQuality.
    # Updates member state: self.used_point_codes, self.remaining_rows, self.path_steps.
    # Updates member state: self.operations.
    # Delegates to SimulationBackendError, self._next_path, before_path.get.
    # Delegates to _point_code_from_operation, _normalize_observed, operation.get.
    # Delegates to _observed_to_detectable, get_matrix_cell_for_point, target_cell.get.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'operation', 'operation must be an object').
    def record_operation(self, operation):
        if not isinstance(operation, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "operation", "operation must be an object")

        before_path = self._next_path()
        recommended = before_path["steps"][0] if before_path.get("steps") else None
        point_code = _point_code_from_operation(operation)
        observed = _normalize_observed(operation.get("observed"))
        detectable = _observed_to_detectable(observed)
        target_cell = get_matrix_cell_for_point(self.target_row, point_code) if point_code else None
        expected_detectable = bool(target_cell.get("detectable")) if target_cell else None

        if point_code:
            self.used_point_codes.add(point_code)
        if detectable is not None and point_code:
            self.remaining_rows = [
                row
                for row in self.remaining_rows
                if bool((get_matrix_cell_for_point(row, point_code) or {}).get("detectable")) == detectable
            ]

        matched_recommended = bool(recommended and point_code and recommended.get("pointCode") == point_code)
        route_step = {
            "index": len(self.path_steps) + 1,
            "operationId": operation.get("operationId") or f"operation-{len(self.path_steps) + 1}",
            "actionType": operation.get("actionType") or "",
            "pointId": operation.get("pointId") or (target_cell or {}).get("pointId"),
            "pointCode": point_code,
            "pointName": compact_diagnostic_point_name(operation.get("pointName") or (target_cell or {}).get("pointName")),
            "studentObserved": observed,
            "expectedForTarget": "unknown" if expected_detectable is None else ("abnormal" if expected_detectable else "normal"),
            "routeMatched": matched_recommended,
            "remainingFaultIds": self.remaining_fault_ids,
            "remainingFaultNames": [row.get("faultName") or _fault_id(row) for row in self.remaining_rows],
            "rawAction": _clone(operation.get("rawAction") or {}),
        }
        self.path_steps.append(route_step)
        self.operations.append(_clone(operation))

        next_path = self._next_path()
        next_step = None if len(self.remaining_rows) <= 1 else (next_path["steps"][0] if next_path.get("steps") else None)
        return {
            "status": "success",
            "targetFaultId": self.target_fault_id,
            "currentPath": self._current_path(),
            "nextRecommendedStep": next_step,
            "remainingFaultIds": self.remaining_fault_ids,
            "operations": _clone(self.operations),
            "routeQuality": {
                "matchedRecommendedStep": matched_recommended,
                "unnecessaryOperation": target_cell is None,
                "remainingFaultCount": len(self.remaining_rows),
            },
        }
