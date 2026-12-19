# Python 模块：backend/practice_observation.py。
# 公开定义：find_point、point_type、compare_physical_snapshots。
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
# 返回路径：''。
# 返回路径：str(value).strip()。
# 分支条件：value is None；满足时执行对应分支。
# Normalize a text field and fall back when no nonempty value remains.
# Input value: Input value to normalize, inspect or transform.
# Return case: ''.
# Return case: str(value).strip().
# Early exit when value is None: ''.
def _text(value):
    if value is None:
        return ""
    return str(value).strip()


# 点类型（_point_type）。
# 参数 point：点。
# 返回路径：value if value in {'physical', 'virtual'} else 'physical'。
# Coordinate point type.
# Input point: Measurement-point metadata and endpoint bindings.
# Return case: the value value or 'physical'.
# Delegates to _text.
def _point_type(point):
    value = _text((point or {}).get("pointType") or (point or {}).get("type")).lower()
    return value if value in {"physical", "virtual"} else "physical"


# 查找点（_find_point）。
# 参数 d_matrix：d矩阵。
# 参数 point_code：点代码。
# 返回路径：point。
# 返回路径：{}。
# 分支条件：_text(point.get('shortName')) == point_code or _text(point.get('pointId')) == point_code；满足时执行对应分支。
# Find point.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input point_code: Stable diagnostic measurement-point code.
# Return case: the point value.
# Return case: a dictionary with .
# Early exit when _text(point.get('shortName')) == point_code or _text(point.get('pointId')) == point_code: the point value.
# Delegates to _arr, _text, point.get.
def _find_point(d_matrix, point_code):
    for point in _arr((d_matrix or {}).get("points")):
        if _text(point.get("shortName")) == point_code or _text(point.get("pointId")) == point_code:
            return point
    return {}


# 查找点（find_point）。
# 参数 d_matrix：d矩阵。
# 参数 point_code：点代码。
# 返回路径：_find_point(d_matrix, point_code)。
# Find point.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input point_code: Stable diagnostic measurement-point code.
# Return case: the result of _find_point.
# Delegates to _find_point.
def find_point(d_matrix, point_code):
    return _find_point(d_matrix, point_code)


# 点类型（point_type）。
# 参数 d_matrix：d矩阵。
# 参数 point_code：点代码。
# 返回路径：_point_type(_find_point(d_matrix, point_code))。
# Coordinate point type.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input point_code: Stable diagnostic measurement-point code.
# Return case: the result of _point_type.
# Delegates to _point_type, _find_point.
def point_type(d_matrix, point_code):
    return _point_type(_find_point(d_matrix, point_code))


# 比较物理snapshots（compare_physical_snapshots）。
# 参数 before：before。
# 参数 after：after。
# 返回字段：effective（生效的）、recoveredPointCodes（recovered点Codes）、newAbnormalPointCodes（newAbnormal点Codes）、remainingAbnormalPointCodes（remainingAbnormal点Codes）、unchangedAbnormalPointCodes（unchangedAbnormal点Codes）、status（状态）。
# 分支条件：not isinstance(before, dict) or not isinstance(after, dict) or (not before and (not after))；满足时执行对应分支。
# 分支条件：not remaining and recovered；满足时执行对应分支。
# Coordinate compare physical snapshots.
# Input before: Before supplied by the caller.
# Input after: After supplied by the caller.
# Return case: a dictionary with effective, recoveredPointCodes, newAbnormalPointCodes, remainingAbnormalPointCodes, unchangedAbnormalPointCodes, status.
# Delegates to _arr.
def compare_physical_snapshots(before, after):
    before_abnormal = set(_arr((before or {}).get("abnormalPointCodes")))
    after_abnormal = set(_arr((after or {}).get("abnormalPointCodes")))
    recovered = sorted(before_abnormal - after_abnormal)
    remaining = sorted(after_abnormal)
    unchanged = sorted(before_abnormal & after_abnormal)
    new_abnormal = sorted(after_abnormal - before_abnormal)
    if not isinstance(before, dict) or not isinstance(after, dict) or (not before and not after):
        status = "unknown"
    elif not remaining and recovered:
        status = "recovered"
    elif recovered:
        status = "improved"
    elif new_abnormal:
        status = "worse"
    elif remaining or unchanged:
        status = "unchanged"
    else:
        status = "unchanged"
    return {
        "effective": bool(recovered) and status in {"recovered", "improved"},
        "recoveredPointCodes": recovered,
        "newAbnormalPointCodes": new_abnormal,
        "remainingAbnormalPointCodes": remaining,
        "unchangedAbnormalPointCodes": unchanged,
        "status": status,
    }
