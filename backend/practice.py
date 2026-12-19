# Python 模块：backend/practice.py。
# 公开定义：normalize_practice_type、SequencePracticeSession、PracticeSession。
# 依赖模块：copy、math、threading、time、datetime、dataclasses、itertools、backend.diagnostic_knowledge、backend.practice_action_protocol、backend.practice_action_rules、backend.practice_actions、backend.practice_observation、backend.practice_scoring、backend.practice_report、backend.schemas、backend.troubleshooting。
import copy
import math
import threading
import time
from datetime import datetime, timezone
from dataclasses import replace

from backend.diagnostic_knowledge import (
    MAX_CONCURRENT_FAULTS,
    _apply_manual_combination_relations,
    _knowledge_graph_diagnostic_data,
    build_diagnostic_knowledge_graph,
    build_multi_fault_troubleshooting_plan,
    edge_endpoint_display_name,
    iter_fault_combinations,
)
from backend.practice_action_protocol import normalize_practice_action
from backend.practice_action_rules import PracticeActionRuleEngine
from backend.practice_actions import PracticeActionRuntime
from backend.practice_observation import (
    compare_physical_snapshots,
    point_type,
)
from backend.practice_scoring import (
    evaluate_path_quality,
    evaluate_practice_submission_score,
    grade_for_score,
    round_practice_total_score,
)
from backend.practice_report import build_practice_evaluation_report
from backend.practice_target_ids import device_ids_by_node, remap_repair_path, remap_repair_step
from backend.schemas import SimulationBackendError
from backend.troubleshooting import (
    TroubleshootingSession,
    _fault_id,
)


# 模块配置 DEFAULT_MAX_LIFETIME_SECONDS：默认最大值LIFETIMESECONDS。
# 初始化值：86400.0。
DEFAULT_MAX_LIFETIME_SECONDS = 86400.0
OPTIMAL_ACTION_PRIORITY = 80

_TIME_UNIT_SECONDS = {"s": 1.0, "ms": 1e-3, "us": 1e-6, "ns": 1e-9, "ps": 1e-12}

# Normalize time unit.
# Input value: Input value to normalize, inspect or transform.
# Return case: 'us'.
# Return case: the unit value or 's'.
# Early exit when unit in {'µs', 'μs'}: 'us'.
def _normalize_time_unit(value):
    unit = str(value or "s").strip().lower()
    if unit in {"µs", "μs"}:
        return "us"
    return unit if unit in _TIME_UNIT_SECONDS else "s"

# 模块配置 PRACTICE_TYPE_TROUBLESHOOTING：实训类型TROUBLESHOOTING。
# 初始化值：'troubleshooting'。
PRACTICE_TYPE_TROUBLESHOOTING = "troubleshooting"
# 模块配置 PRACTICE_TYPE_INSPECTION_1：实训类型INSPECTION1。
# 初始化值：'inspection1'。
PRACTICE_TYPE_INSPECTION_1 = "inspection1"
# 模块配置 PRACTICE_TYPE_INSPECTION_2：实训类型INSPECTION2。
# 初始化值：'inspection2'。
PRACTICE_TYPE_INSPECTION_2 = "inspection2"
# 模块配置 PRACTICE_TYPE_INSPECTION_3：实训类型INSPECTION3。
# 初始化值：'inspection3'。
PRACTICE_TYPE_INSPECTION_3 = "inspection3"
# 模块配置 PRACTICE_TYPE_INSPECTION_4：实训类型INSPECTION4。
# 初始化值：'inspection4'。
PRACTICE_TYPE_INSPECTION_4 = "inspection4"
# 模块配置 PRACTICE_TYPE_POWER_ON_SELF_TEST_TRAINING：实训类型功率响应SELF测试TRAINING。
# 初始化值：'powerOnSelfTestTraining'。
PRACTICE_TYPE_POWER_ON_SELF_TEST_TRAINING = "powerOnSelfTestTraining"
# 模块配置 PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM：实训类型功率响应SELF测试EXAM。
# 初始化值：'powerOnSelfTestExam'。
PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM = "powerOnSelfTestExam"
# 模块配置 SUPPORTED_PRACTICE_TYPES：支持的实训类型集合。
# 初始化值：{PRACTICE_TYPE_TROUBLESHOOTING, PRACTICE_TYPE_INSPECTION_1, PRACTICE_TYPE_INSPECTION_2, PRACTICE_TYPE_INSPECTION_3, PRACTICE_TYPE_INSPECTION_4, PRACTI。
SUPPORTED_PRACTICE_TYPES = {
    PRACTICE_TYPE_TROUBLESHOOTING,
    PRACTICE_TYPE_INSPECTION_1,
    PRACTICE_TYPE_INSPECTION_2,
    PRACTICE_TYPE_INSPECTION_3,
    PRACTICE_TYPE_INSPECTION_4,
    PRACTICE_TYPE_POWER_ON_SELF_TEST_TRAINING,
    PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM,
}
# 模块配置 INTERNAL_OPTIMAL_ACTION_SEQUENCES：内部OPTIMAL动作SEQUENCES。
# 初始化值：{PRACTICE_TYPE_INSPECTION_2: tuple(range(1, 18)), PRACTICE_TYPE_INSPECTION_4: tuple(range(1, 34)), PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM: tuple(range(。
INTERNAL_OPTIMAL_ACTION_SEQUENCES = {
    PRACTICE_TYPE_INSPECTION_2: tuple(range(1, 18)),
    PRACTICE_TYPE_INSPECTION_4: tuple(range(1, 34)),
    PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM: tuple(range(1, 13)),
}
# 模块配置 FIXED_SCORE_PRACTICE_TYPES：固定评分实训类型集合。
# 初始化值：{PRACTICE_TYPE_INSPECTION_1, PRACTICE_TYPE_INSPECTION_3, PRACTICE_TYPE_POWER_ON_SELF_TEST_TRAINING}。
FIXED_SCORE_PRACTICE_TYPES = {
    PRACTICE_TYPE_INSPECTION_1,
    PRACTICE_TYPE_INSPECTION_3,
    PRACTICE_TYPE_POWER_ON_SELF_TEST_TRAINING,
}


# 复制（_clone）。
# 参数 value：值。
# 返回路径：{key: _clone(item) for key, item in value.items()}。
# 返回路径：[_clone(item) for item in value]。
# 返回路径：value。
# 分支条件：isinstance(value, dict)；满足时执行对应分支。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# Copy nested dictionaries and lists without sharing their mutable containers.
# Input value: Input value to normalize, inspect or transform.
# Return case: the collection built from the matching entries.
# Return case: the value value.
# Early exit when isinstance(value, dict): the collection built from the matching entries.
# Early exit when isinstance(value, list): the collection built from the matching entries.
# Delegates to _clone, value.items.
def _clone(value):
    if isinstance(value, dict):
        return {key: _clone(item) for key, item in value.items()}
    if isinstance(value, list):
        return [_clone(item) for item in value]
    return value


# arr（_arr）。
# 参数 value：值。
# 返回路径：value if isinstance(value, list) else []。
# Accept list-shaped data and treat other input shapes as an empty collection.
# Input value: Input value to normalize, inspect or transform.
# Return case: the value value or an empty list.
def _arr(value):
    return value if isinstance(value, list) else []


# Use the same scalar, vector and I/Q envelope values as the task export.
# 参数 value：值。
# 返回路径：[_public_signal_value(item) for item in value]。
# 返回字段：i（i）、q（q）、referenceFrequencyHz（reference频率Hz）。
# 返回路径：None。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# 分支条件：isinstance(value, dict)；满足时执行对应分支。
# Coordinate public signal value.
# Input value: Input value to normalize, inspect or transform.
# Return case: the collection built from the matching entries.
# Return case: a dictionary with i, q, referenceFrequencyHz.
# Return case: None.
# Return case: the value value.
# Early exit when isinstance(value, list): the collection built from the matching entries.
# Early exit when all((isinstance(item, (int, float)) and (not isinstance(item, bool)) and math.isfinite(item) for ite: a dictionary with i, q, referenceFrequencyHz.
# Early exit when isinstance(value, (int, float)) and (not isinstance(value, bool)) and math.isfinite(value): the value value.
# Delegates to _public_signal_value, value.get, math.isfinite.
def _public_signal_value(value):
    """Use the same scalar, vector and I/Q envelope values as the task export."""
    if isinstance(value, list):
        return [_public_signal_value(item) for item in value]
    if isinstance(value, dict):
        i = value.get("i", value.get("re"))
        q = value.get("q", value.get("im"))
        frequency = value.get("referenceFrequencyHz")
        if all(isinstance(item, (int, float)) and not isinstance(item, bool) and math.isfinite(item)
               for item in (i, q, frequency)):
            return {"i": i, "q": q, "referenceFrequencyHz": frequency}
        return None
    if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value):
        return value
    return None


# compact测量采样点集合（_compact_measurement_samples）。
# 参数 samples：采样点集合。
# 参数 value_key：值键；默认 'actual'。
# 返回路径：samples。
# 返回路径：compact。
# 分支条件：len(samples) < 3；满足时执行对应分支。
# 分支条件：samples[index][value_key] != samples[index - 1][value_key]；满足时执行对应分支。
# Coordinate compact measurement samples.
# Input samples: Samples supplied by the caller.
# Input value_key: Value key supplied by the caller. Defaults to 'actual'.
# Return case: the samples value.
# Return case: the compact value.
# Early exit when len(samples) < 3: the samples value.
# Delegates to append_run.
def _compact_measurement_samples(samples, value_key="actual"):
    if len(samples) < 3:
        return samples
    compact = []

    # 追加运行（append_run）。
    # 参数 start：启动。
    # 参数 end：结束。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：start == end；满足时执行对应分支。
    # Append run.
    # Input start: Start supplied by the caller.
    # Input end: End supplied by the caller.
    # Updates member state: compact.
    # Delegates to compact.append.
    def append_run(start, end):
        if start == end:
            compact.append({**samples[start], "constantRangeBoundary": "single"})
        else:
            compact.append({**samples[start], "constantRangeBoundary": "start"})
            compact.append({**samples[end], "constantRangeBoundary": "end"})

    run_start = 0
    for index in range(1, len(samples)):
        if samples[index][value_key] != samples[index - 1][value_key]:
            append_run(run_start, index - 1)
            run_start = index
    append_run(run_start, len(samples) - 1)
    return compact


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


# 故障标识（_fault_id）。
# 参数 row：行。
# 返回路径：_text(row.get('faultId') or row.get('faultTypeId') or row.get('caseId') or row.get('id'))。
# Coordinate fault id.
# Input row: Row supplied by the caller.
# Return case: the result of _text.
# Delegates to _text, row.get.
def _fault_id(row):
    return _text(row.get("faultId") or row.get("faultTypeId") or row.get("caseId") or row.get("id"))


# Return the canvas component or wire id on which a fault occurs.
# 参数 row：行。
# 返回路径：_text(row.get('targetEdgeId') or row.get('targetId'))。
# 返回路径：_text(row.get('targetNodeId') or row.get('targetId'))。
# 分支条件：target_kind in {'edge', 'wire', 'line', 'connection'} or _text(row.get('targetEdgeId'))；满足时执行对应分支。
# Coordinate fault target id.
# Input row: Row supplied by the caller.
# Return case: the result of _text.
# Early exit when target_kind in {'edge', 'wire', 'line', 'connection'} or _text(row.get('targetEdgeId')): the result of _text.
# Delegates to _text, row.get.
def _fault_target_id(row):
    """Return the canvas component or wire id on which a fault occurs."""
    target_kind = _text(row.get("targetKind")).lower()
    if target_kind in {"edge", "wire", "line", "connection"} or _text(row.get("targetEdgeId")):
        return _text(row.get("targetEdgeId") or row.get("targetId"))
    return _text(row.get("targetNodeId") or row.get("targetId"))


# Return the public component ID declared by a compiled node.
# 参数 node：节点。
# 返回路径：_text(getattr(getattr(node, 'module', None), 'module_id', '') or getattr(node, 'component_id', ''))。
# Coordinate component module id.
# Input node: Node supplied by the caller.
# Return case: the result of _text.
# Delegates to _text.
def _component_module_id(node):
    """Return the public component ID declared by a compiled node."""
    return _text(
        getattr(getattr(node, "module", None), "module_id", "")
        or getattr(node, "component_id", "")
    )


# 点代码（_point_code）。
# 参数 point：点。
# 返回路径：_text(point.get('shortName') or point.get('pointCode') or point.get('pointId'))。
# Coordinate point code.
# Input point: Measurement-point metadata and endpoint bindings.
# Return case: the result of _text.
# Delegates to _text, point.get.
def _point_code(point):
    return _text(point.get("shortName") or point.get("pointCode") or point.get("pointId"))


# 矩阵cell（_matrix_cell）。
# 参数 row：行。
# 参数 point_code：点代码。
# 返回路径：next((cell for cell in _arr(row.get('cells')) if _text(cell.get('pointCode')) == point_code or _text(cell.get('pointId')) == point_code), None)。
# Coordinate matrix cell.
# Input row: Row supplied by the caller.
# Input point_code: Stable diagnostic measurement-point code.
# Return case: the result of next.
# Delegates to _arr, row.get, _text.
# Delegates to cell.get.
def _matrix_cell(row, point_code):
    return next(
        (
            cell
            for cell in _arr(row.get("cells"))
            if _text(cell.get("pointCode")) == point_code or _text(cell.get("pointId")) == point_code
        ),
        None,
    )


# 点按代码（_point_by_code）。
# 参数 d_matrix：d矩阵。
# 参数 point_code：点代码。
# 返回路径：next((point for point in _arr((d_matrix or {}).get('points')) if _point_code(point) == point_code), {})。
# Coordinate point by code.
# Input d_matrix: Fault-to-measurement detectability matrix.
# Input point_code: Stable diagnostic measurement-point code.
# Return case: the result of next.
# Delegates to _arr, _point_code.
def _point_by_code(d_matrix, point_code):
    return next(
        (
            point
            for point in _arr((d_matrix or {}).get("points"))
            if _point_code(point) == point_code
        ),
        {},
    )


# round评分（_round_score）。
# 参数 value：值。
# 返回路径：round(float(value), 3)。
# Round an individual score component to the precision expected by the report.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of round.
def _round_score(value):
    return round(float(value), 3)


# lifecycleseconds（_lifecycle_seconds）。
# 参数 config：配置。
# 参数 field：字段。
# 参数 default：默认。
# 返回路径：default。
# 返回路径：float(value)。
# 分支条件：value is None；满足时执行对应分支。
# 分支条件：isinstance(value, bool) or not isinstance(value, (int, float))；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Coordinate lifecycle seconds.
# Input config: Config supplied by the caller.
# Input field: Field supplied by the caller.
# Input default: Default supplied by the caller.
# Return case: the default value.
# Return case: the result of float.
# Early exit when value is None: the default value.
# Delegates to config.get, SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', f'lifecycle.{field}', f'lifecycle.{field} must be a number').
# Raises SimulationBackendError('INVALID_SCHEMA', f'lifecycle.{field}', f'lifecycle.{field} must be non-negative').
def _lifecycle_seconds(config, field, default):
    value = config.get(field)
    if value is None:
        return default
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise SimulationBackendError("INVALID_SCHEMA", f"lifecycle.{field}", f"lifecycle.{field} must be a number")
    if value < 0:
        raise SimulationBackendError("INVALID_SCHEMA", f"lifecycle.{field}", f"lifecycle.{field} must be non-negative")
    return float(value)


# resource限制int（_resource_limit_int）。
# 参数 config：配置。
# 参数 field：字段。
# 参数 default：默认。
# 返回路径：default。
# 返回路径：value。
# 分支条件：value is None；满足时执行对应分支。
# 分支条件：isinstance(value, bool) or not isinstance(value, int)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Coordinate resource limit int.
# Input config: Config supplied by the caller.
# Input field: Field supplied by the caller.
# Input default: Default supplied by the caller.
# Return case: the default value.
# Return case: the value value.
# Early exit when value is None: the default value.
# Delegates to config.get, SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', f'resourceLimits.{field}', f'resourceLimits.{field} must be an integer').
# Raises SimulationBackendError('INVALID_SCHEMA', f'resourceLimits.{field}', f'resourceLimits.{field} must be non-negative').
def _resource_limit_int(config, field, default):
    value = config.get(field)
    if value is None:
        return default
    if isinstance(value, bool) or not isinstance(value, int):
        raise SimulationBackendError("INVALID_SCHEMA", f"resourceLimits.{field}", f"resourceLimits.{field} must be an integer")
    if value < 0:
        raise SimulationBackendError("INVALID_SCHEMA", f"resourceLimits.{field}", f"resourceLimits.{field} must be non-negative")
    return value


# 规范化实训类型（normalize_practice_type）。
# 参数 value：值。
# 返回路径：practice_type。
# 分支条件：practice_type not in SUPPORTED_PRACTICE_TYPES；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Normalize practice type.
# Input value: Input value to normalize, inspect or transform.
# Return case: the practice type value.
# Delegates to _text, SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', 'practiceType', 'practiceType must be one of: ' + ', '.join(sorted(SUPPORTED_PR.
def normalize_practice_type(value):
    practice_type = _text(value, PRACTICE_TYPE_TROUBLESHOOTING)
    if practice_type not in SUPPORTED_PRACTICE_TYPES:
        raise SimulationBackendError(
            "INVALID_SCHEMA",
            "practiceType",
            "practiceType must be one of: " + ", ".join(sorted(SUPPORTED_PRACTICE_TYPES)),
        )
    return practice_type


# Lightweight practice session for inspection and power-on self-test tasks.
# 类接口：__init__, is_expired, close, lifecycle_summary, initial_response, status_response, record_action, submit。
class SequencePracticeSession:
    """Lightweight practice session for inspection and power-on self-test tasks."""

    is_sequence_practice = True

    # 初始化（__init__）。
    # 参数 practice_session_id：实训会话标识。
    # 参数 practice_type：实训类型。
    # 参数 lifecycle：lifecycle；默认 None。
    # 参数 resource_limits：resource限制集合；默认 None。
    # 参数 default_max_actions：默认最大值动作集合；默认 200。
    # 参数 studentid：studentid；默认 ''。
    # 参数 jobid：jobid；默认 ''。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：self.practice_type == PRACTICE_TYPE_TROUBLESHOOTING；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate init.
    # Input practice_session_id: Stable identifier for practice session.
    # Input practice_type: Practice type supplied by the caller.
    # Input lifecycle: Lifecycle supplied by the caller. Defaults to None.
    # Input resource_limits: Resource limits supplied by the caller. Defaults to None.
    # Input default_max_actions: Default max actions supplied by the caller. Defaults to 200.
    # Input studentid: Learner identifier supplied by the practice-task caller. Defaults to ''.
    # Input jobid: External practice-task identifier used in the final result. Defaults to ''.
    # Updates member state: self.practice_session_id, self.simulation_session_id, self.practice_type.
    # Updates member state: self.student_action_sequence, self.student_action_correctness, self.studentid.
    # Updates member state: self.jobid, self.lock, self.started_at.
    # Delegates to normalize_practice_type, SimulationBackendError, _text.
    # Delegates to threading.RLock, time.time, _lifecycle_seconds.
    # Delegates to _resource_limit_int.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'practiceType', 'sequence practice requires an inspection or power-on self-test.
    def __init__(
        self,
        practice_session_id,
        practice_type,
        lifecycle=None,
        resource_limits=None,
        default_max_actions=200,
        studentid="",
        jobid="",
    ):
        # 实例状态 self.practice_session_id：实训会话标识。
        # 初始化值：practice_session_id。
        self.practice_session_id = practice_session_id
        # 实例状态 self.simulation_session_id：仿真会话标识。
        # 初始化值：''。
        self.simulation_session_id = ""
        # 实例状态 self.practice_type：实训类型。
        # 初始化值：normalize_practice_type(practice_type)。
        self.practice_type = normalize_practice_type(practice_type)
        if self.practice_type == PRACTICE_TYPE_TROUBLESHOOTING:
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "practiceType",
                "sequence practice requires an inspection or power-on self-test practiceType",
            )
        # 实例状态 self.student_action_sequence：student动作序列。
        # 初始化值：[]。
        self.student_action_sequence = []
        # 实例状态 self.student_action_correctness：student动作correctness。
        # 初始化值：[]。
        self.student_action_correctness = []
        # 实例状态 self.studentid：studentid。
        # 初始化值：_text(studentid)。
        self.studentid = _text(studentid)
        # 实例状态 self.jobid：jobid。
        # 初始化值：_text(jobid)。
        self.jobid = _text(jobid)
        # 实例状态 self.lock：锁定。
        # 初始化值：threading.RLock()。
        self.lock = threading.RLock()
        # 实例状态 self.started_at：已开始at。
        # 初始化值：time.time()。
        self.started_at = time.time()
        # 实例状态 self.created_at：createdat。
        # 初始化值：self.started_at。
        self.created_at = self.started_at
        # 实例状态 self.last_activity_at：末尾activityat。
        # 初始化值：self.started_at。
        self.last_activity_at = self.started_at
        # 实例状态 self.submitted_at：submittedat。
        # 初始化值：None。
        self.submitted_at = None
        # 实例状态 self.ended_at：已结束at。
        # 初始化值：None。
        self.ended_at = None
        # 实例状态 self.lifecycle_state：lifecycle状态。
        # 初始化值：'active'。
        self.lifecycle_state = "active"
        lifecycle_config = lifecycle if isinstance(lifecycle, dict) else {}
        # 实例状态 self.max_lifetime_seconds：最大值lifetimeseconds。
        # 初始化值：_lifecycle_seconds(lifecycle_config, 'maxLifetimeSeconds', DEFAULT_MAX_LIFETIME_SECONDS)。
        self.max_lifetime_seconds = _lifecycle_seconds(
            lifecycle_config, "maxLifetimeSeconds", DEFAULT_MAX_LIFETIME_SECONDS
        )
        resource_config = resource_limits if isinstance(resource_limits, dict) else {}
        # 实例状态 self.max_actions：最大值动作集合。
        # 初始化值：_resource_limit_int(resource_config, 'maxActions', default_max_actions)。
        self.max_actions = _resource_limit_int(resource_config, "maxActions", default_max_actions)

    # 判断expired（is_expired）。
    # 参数 now：now；默认 None。
    # 返回路径：False。
    # 返回路径：checked_at - self.created_at >= self.max_lifetime_seconds。
    # 分支条件：self.lifecycle_state != 'active'；满足时执行对应分支。
    # Determine expired.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: False.
    # Return case: the boolean comparison result.
    # Early exit when self.lifecycle_state != 'active': False.
    # Delegates to time.time.
    def is_expired(self, now=None):
        if self.lifecycle_state != "active":
            return False
        checked_at = time.time() if now is None else float(now)
        return checked_at - self.created_at >= self.max_lifetime_seconds

    # 关闭（close）。
    # 参数 state：状态。
    # 参数 now：now；默认 None。
    # 返回路径：self.lifecycle_summary(now=self.ended_at)。
    # Close .
    # Input state: Mutable state owned by the current session or component.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: the result of self.lifecycle_summary.
    # Updates member state: self.lifecycle_state, self.ended_at, self.last_activity_at.
    # Delegates to time.time, self.lifecycle_summary.
    def close(self, state, now=None):
        self.lifecycle_state = state
        self.ended_at = time.time() if now is None else float(now)
        self.last_activity_at = self.ended_at
        return self.lifecycle_summary(now=self.ended_at)

    # lifecyclesummary（lifecycle_summary）。
    # 参数 now：now；默认 None。
    # 返回字段：state（状态）、actionCount（动作数量）、maxActions（最大值动作集合）、durationSeconds（持续时间Seconds）。
    # Coordinate lifecycle summary.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: a dictionary with state, actionCount, maxActions, durationSeconds.
    # Delegates to time.time.
    def lifecycle_summary(self, now=None):
        checked_at = time.time() if now is None else float(now)
        duration_until = self.ended_at if self.ended_at is not None else checked_at
        return {
            "state": self.lifecycle_state,
            "actionCount": len(self.student_action_sequence),
            "maxActions": self.max_actions,
            "durationSeconds": max(0.0, duration_until - self.created_at),
        }

    # 初始响应（initial_response）。
    # 返回字段：status（状态）、sessionId（会话标识）、practiceSessionId（实训会话标识）、practiceType（实训类型）。
    # Coordinate initial response.
    # Return case: a dictionary with status, sessionId, practiceSessionId, practiceType.
    def initial_response(self):
        return {
            "status": "success",
            "sessionId": self.practice_session_id,
            "practiceSessionId": self.practice_session_id,
            "practiceType": self.practice_type,
        }

    # 状态响应（status_response）。
    # 返回字段：status（状态）、practiceSessionId（实训会话标识）、practiceType（实训类型）、lifecycle（lifecycle）。
    # Coordinate status response.
    # Return case: a dictionary with status, practiceSessionId, practiceType, lifecycle.
    # Delegates to self.lifecycle_summary.
    def status_response(self):
        return {
            "status": "success",
            "practiceSessionId": self.practice_session_id,
            "practiceType": self.practice_type,
            "lifecycle": self.lifecycle_summary(),
        }

    # 记录动作（record_action）。
    # 参数 action：动作。
    # 参数 steps：步数；默认 1。
    # 返回字段：status（状态）。
    # 分支条件：self.practice_type in FIXED_SCORE_PRACTICE_TYPES；满足时执行对应分支。
    # 分支条件：not isinstance(action, dict)；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Record action.
    # Input action: Incoming practice action or normalized action record.
    # Input steps: Steps supplied by the caller. Defaults to 1.
    # Return case: a dictionary with status.
    # Updates member state: self.student_action_sequence, self.student_action_correctness, self.last_activity_at.
    # Delegates to SimulationBackendError, action.get, self.student_action_sequence.append.
    # Delegates to self.student_action_correctness.append, time.time.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'actionNumber', f'{self.practice_type} does not accept practice actions').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'action', 'action must be an object').
    def record_action(self, action, steps=1):
        if self.practice_type in FIXED_SCORE_PRACTICE_TYPES:
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "actionNumber",
                f"{self.practice_type} does not accept practice actions",
            )
        if not isinstance(action, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "action", "action must be an object")
        action_number = action.get("actionNumber")
        if isinstance(action_number, bool) or not isinstance(action_number, int) or action_number < 1:
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "actionNumber",
                "actionNumber must be a positive integer",
            )
        is_correct = action.get("isCorrect")
        if self.practice_type == PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM and not isinstance(is_correct, bool):
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "isCorrect",
                "isCorrect must be a boolean for powerOnSelfTestExam",
            )
        if len(self.student_action_sequence) >= self.max_actions:
            raise SimulationBackendError(
                "SIMULATION_LIMIT_EXCEEDED",
                "resourceLimits.maxActions",
                "practice action count is outside the allowed range",
            )
        self.student_action_sequence.append(action_number)
        if self.practice_type == PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM:
            self.student_action_correctness.append(is_correct)
        self.last_activity_at = time.time()
        return {"status": "success"}

    # submit（submit）。
    # 参数 payload：载荷。
    # 返回字段：studentId（student标识）、jobId（job标识）、totalScore（total评分）。
    # 返回字段：studentId（student标识）、jobId（job标识）、totalScore（total评分）。
    # 分支条件：not isinstance(payload, dict)；满足时执行对应分支。
    # 分支条件：self.practice_type in FIXED_SCORE_PRACTICE_TYPES；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Submit .
    # Input payload: Incoming request data to validate and process.
    # Return case: a dictionary with studentId, jobId, totalScore.
    # Updates member state: self.submitted_at.
    # Delegates to SimulationBackendError, time.time, self.close.
    # Delegates to round_practice_total_score.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'submission', 'submission must be an object').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'actionNumber', f'{self.practice_type} requires exactly {len(expected)} actions.
    def submit(self, payload):
        if not isinstance(payload, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "submission", "submission must be an object")
        if self.practice_type in FIXED_SCORE_PRACTICE_TYPES:
            self.submitted_at = time.time()
            self.close("submitted", now=self.submitted_at)
            return {"studentId": self.studentid, "jobId": self.jobid, "totalScore": 100.0}
        expected = INTERNAL_OPTIMAL_ACTION_SEQUENCES[self.practice_type]
        actual = self.student_action_sequence
        if len(actual) != len(expected):
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "actionNumber",
                f"{self.practice_type} requires exactly {len(expected)} actions before submission",
            )
        if self.practice_type == PRACTICE_TYPE_POWER_ON_SELF_TEST_EXAM:
            # Order is a prerequisite: correctness earns the remaining half only
            # when this action matches the expected step at its submitted position.
            earned_half_steps = sum(
                1 + int(is_correct)
                for expected_number, actual_number, is_correct in zip(
                    expected, actual, self.student_action_correctness
                )
                if expected_number == actual_number
            )
            total_score = round_practice_total_score(100 * earned_half_steps / (2 * len(expected)))
        else:
            correct_count = sum(expected_number == actual_number for expected_number, actual_number in zip(expected, actual))
            total_score = round_practice_total_score(100 * correct_count / len(expected))
        self.submitted_at = time.time()
        self.close("submitted", now=self.submitted_at)
        return {"studentId": self.studentid, "jobId": self.jobid, "totalScore": total_score}


# 规范化连接绑定集合（_normalize_connection_bindings）。
# 参数 bindings：绑定集合。
# 返回路径：[binding for binding in grouped.values() if binding['backingEdgeIds']]。
# 分支条件：not isinstance(binding, dict)；满足时执行对应分支。
# 分支条件：not all(endpoints)；满足时执行对应分支。
# Normalize connection bindings.
# Input bindings: Bindings supplied by the caller.
# Return case: the collection built from the matching entries.
# Updates member state: grouped, current[].
# Delegates to _arr, _text, binding.get.
# Delegates to grouped.setdefault, current[].append, grouped.values.
def _normalize_connection_bindings(bindings):
    grouped = {}
    for binding in _arr(bindings):
        if not isinstance(binding, dict):
            continue
        endpoints = (
            _text(binding.get("sourceDeviceId")),
            _text(binding.get("sourcePort")),
            _text(binding.get("targetDeviceId")),
            _text(binding.get("targetPort")),
        )
        if not all(endpoints):
            continue
        current = grouped.setdefault(endpoints, {
            "sourceDeviceId": endpoints[0],
            "sourcePort": endpoints[1],
            "targetDeviceId": endpoints[2],
            "targetPort": endpoints[3],
            "backingEdgeIds": [],
        })
        for candidate in _arr(binding.get("backingEdgeIds")):
            edge_id = _text(candidate)
            if edge_id and edge_id not in current["backingEdgeIds"]:
                current["backingEdgeIds"].append(edge_id)
    return [binding for binding in grouped.values() if binding["backingEdgeIds"]]


# 实训会话（PracticeSession）。
# 类接口：__init__, is_expired, close, lifecycle_summary, status_response, _build_troubleshooting_state, _measurement_source_for_point, _record_measurement_source_nodes, _measurement_endpoint_pairs_by_direction, _measurement_endpoint_pairs_for_point, _measurement_element_names_for_point, _resolve_measurement_point_action。
class PracticeSession:
    # 初始化（__init__）。
    # 参数 practice_session_id：实训会话标识。
    # 参数 simulation_session_id：仿真会话标识。
    # 参数 simulation_session：仿真会话。
    # 参数 d_matrix：d矩阵。
    # 参数 target_fault_id：目标故障标识。
    # 参数 target_fault_ids：目标故障标识集合；默认 None。
    # 参数 initial_point_states：初始点状态集合；默认 None。
    # 参数 initial_recommended_path：初始recommended路径；默认 None。
    # 参数 scoring_rules：评分rules；默认 None。
    # 参数 lifecycle：lifecycle；默认 None。
    # 参数 action_rules：动作rules；默认 None。
    # 参数 resource_limits：resource限制集合；默认 None。
    # 参数 display_console_controls：显示控制台controls；默认 None。
    # 参数 connection_bindings：连接绑定集合；默认 None。
    # 参数 diagnostic_conditions：诊断conditions；默认 None。
    # 参数 model_graph：模型图；默认 None。
    # 参数 default_max_actions：默认最大值动作集合；默认 200。
    # 参数 studentid：studentid；默认 ''。
    # 参数 jobid：jobid；默认 ''。
    # 参数 display_console_devices：显示控制台devices；默认 None。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：normalized_fault_id and normalized_fault_id not in normalized_target_fault_ids；满足时执行对应分支。
    # 分支条件：missing_target_fault_ids；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate init.
    # Input practice_session_id: Stable identifier for practice session.
    # Input simulation_session_id: Stable identifier for simulation session.
    # Input simulation_session: Simulation session supplied by the caller.
    # Input d_matrix: Fault-to-measurement detectability matrix.
    # Input target_fault_id: Stable identifier for target fault.
    # Input target_fault_ids: Stable identifiers for target fault. Defaults to None.
    # Input initial_point_states: Initial point states supplied by the caller. Defaults to None.
    # Input initial_recommended_path: Initial recommended path supplied by the caller. Defaults to None.
    # Input scoring_rules: Optional scoring overrides; missing settings use the platform defaults. Defaults to None.
    # Input lifecycle: Lifecycle supplied by the caller. Defaults to None.
    # Input action_rules: Action rules supplied by the caller. Defaults to None.
    # Input resource_limits: Resource limits supplied by the caller. Defaults to None.
    # Input display_console_controls: Display console controls supplied by the caller. Defaults to None.
    # Input connection_bindings: Connection bindings supplied by the caller. Defaults to None.
    # Input diagnostic_conditions: Diagnostic conditions supplied by the caller. Defaults to None.
    # Input model_graph: Model graph supplied by the caller. Defaults to None.
    # Input default_max_actions: Default max actions supplied by the caller. Defaults to 200.
    # Input studentid: Learner identifier supplied by the practice-task caller. Defaults to ''.
    # Input jobid: External practice-task identifier used in the final result. Defaults to ''.
    # Input display_console_devices: Display console devices supplied by the caller. Defaults to None.
    # Updates member state: self.practice_session_id, self.simulation_session_id, self.simulation_session.
    # Updates member state: self.model_graph, self.time_unit, self.connection_bindings.
    # Updates member state: self.display_console_devices, self.studentid, self.jobid.
    # Delegates to _clone, self.model_graph.get, _normalize_time_unit.
    # Delegates to time_config.get, _normalize_connection_bindings, _arr.
    # Delegates to device.get, _text, PracticeActionRuntime.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'targetFaultIds', f"targetFaultIds contains faults that are not present in dMat.
    def __init__(
        self,
        practice_session_id,
        simulation_session_id,
        simulation_session,
        d_matrix,
        target_fault_id,
        target_fault_ids=None,
        initial_point_states=None,
        initial_recommended_path=None,
        scoring_rules=None,
        lifecycle=None,
        action_rules=None,
        resource_limits=None,
        display_console_controls=None,
        connection_bindings=None,
        diagnostic_conditions=None,
        model_graph=None,
        default_max_actions=200,
        studentid="",
        jobid="",
        display_console_devices=None,
        simulation_scheduler=None,
    ):
        # 实例状态 self.practice_session_id：实训会话标识。
        # 初始化值：practice_session_id。
        self.practice_session_id = practice_session_id
        # 实例状态 self.simulation_session_id：仿真会话标识。
        # 初始化值：simulation_session_id。
        self.simulation_session_id = simulation_session_id
        # 实例状态 self.simulation_session：仿真会话。
        # 初始化值：simulation_session。
        self.simulation_session = simulation_session
        self.simulation_scheduler = simulation_scheduler
        # 实例状态 self.model_graph：模型图。
        # 初始化值：_clone(model_graph) if isinstance(model_graph, dict) else {}。
        self.model_graph = _clone(model_graph) if isinstance(model_graph, dict) else {}
        time_config = self.model_graph.get("simulationConfig") or {}
        self.time_unit = _normalize_time_unit(time_config.get("timeUnit", time_config.get("durationUnit")))
        # 实例状态 self.connection_bindings：连接绑定集合。
        # 初始化值：_normalize_connection_bindings(connection_bindings)。
        self.connection_bindings = _normalize_connection_bindings(connection_bindings)
        self.device_ids = device_ids_by_node(self.model_graph)
        if not self.device_ids:
            self.device_ids = device_ids_by_node({"nodes": [
                {"id": node_id, "componentId": _component_module_id(node)}
                for node_id, node in simulation_session.graph.nodes.items()
            ]})
        self.node_ids_by_device = {device: node for node, device in self.device_ids.items()}
        # The first backing edge is the representative kept by the render exporter.
        self.wire_ids = {
            edge_id: binding["backingEdgeIds"][0]
            for binding in self.connection_bindings
            for edge_id in binding["backingEdgeIds"]
        }
        # 实例状态 self.display_console_devices：显示控制台devices。
        # 初始化值：[device for device in _arr(self.model_graph.get('displayConsoleDevices')) or _arr(display_console_devices) if isinstance(device, dict) and device.get(。
        self.display_console_devices = [
            device for device in (
                _arr(self.model_graph.get("displayConsoleDevices")) or _arr(display_console_devices)
            )
            if isinstance(device, dict) and device.get("type") == "display_console"
            and isinstance(device.get("id"), str) and device["id"]
        ]
        # 实例状态 self.studentid：studentid。
        # 初始化值：_text(studentid)。
        self.studentid = _text(studentid)
        # 实例状态 self.jobid：jobid。
        # 初始化值：_text(jobid)。
        self.jobid = _text(jobid)
        # Practice actions and direct simulation steps touch the same runtime.
        # Sharing one lock prevents the two endpoints from mutating it at once.
        # 实例状态 self.lock：锁定。
        # 初始化值：simulation_session.lock。
        self.lock = simulation_session.lock
        # 实例状态 self.action_runtime：动作运行态。
        # 初始化值：PracticeActionRuntime(simulation_session, display_console_controls=display_console_controls)。
        self.action_runtime = PracticeActionRuntime(
            simulation_session,
            display_console_controls=display_console_controls,
        )
        # 实例状态 self.display_console_controls：显示控制台controls。
        # 初始化值：_clone(_arr(display_console_controls))。
        self.display_console_controls = _clone(_arr(display_console_controls))
        # 实例状态 self.diagnostic_conditions：诊断conditions。
        # 初始化值：self._normalize_diagnostic_conditions(diagnostic_conditions, d_matrix)。
        self.diagnostic_conditions = self._normalize_diagnostic_conditions(diagnostic_conditions, d_matrix)
        # 实例状态 self.rule_engine：ruleengine。
        # 初始化值：PracticeActionRuleEngine(simulation_session, rules=action_rules)。
        self.rule_engine = PracticeActionRuleEngine(simulation_session, rules=action_rules)
        normalized_target_fault_ids = []
        for fault_id in _arr(target_fault_ids) or [target_fault_id]:
            normalized_fault_id = _text(fault_id)
            if normalized_fault_id and normalized_fault_id not in normalized_target_fault_ids:
                normalized_target_fault_ids.append(normalized_fault_id)
        primary_target_fault_id = _text(target_fault_id) or (
            normalized_target_fault_ids[0] if normalized_target_fault_ids else ""
        )
        # 实例状态 self.troubleshooting：troubleshooting。
        # 初始化值：TroubleshootingSession(d_matrix, primary_target_fault_id)。
        self.troubleshooting = TroubleshootingSession(d_matrix, primary_target_fault_id)
        self._record_measurement_source_nodes()
        matrix_fault_ids = {
            _fault_id(row)
            for row in _arr(self.troubleshooting.d_matrix.get("rows"))
            if _fault_id(row)
        }
        missing_target_fault_ids = [
            fault_id for fault_id in normalized_target_fault_ids if fault_id not in matrix_fault_ids
        ]
        if missing_target_fault_ids:
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "targetFaultIds",
                f"targetFaultIds contains faults that are not present in dMatrix.rows: {', '.join(missing_target_fault_ids)}",
            )
        # 实例状态 self.target_fault_ids：目标故障标识集合。
        # 初始化值：normalized_target_fault_ids or [primary_target_fault_id]。
        self.target_fault_ids = normalized_target_fault_ids or [primary_target_fault_id]
        self.max_candidate_fault_count = min(MAX_CONCURRENT_FAULTS, len(matrix_fault_ids))
        # 实例状态 self.diagnostic_knowledge_graph：诊断知识图。
        # 初始化值：build_diagnostic_knowledge_graph(self.troubleshooting.d_matrix, model_graph=model_graph)。
        self.diagnostic_knowledge_graph = build_diagnostic_knowledge_graph(
            self.troubleshooting.d_matrix,
            model_graph=model_graph,
        )
        # 实例状态 self._knowledge_graph_measurement_points：知识图测量点集合。
        # 初始化值：{}。
        self._knowledge_graph_measurement_points = {}
        self._index_diagnostic_knowledge_graph()
        # Keep the original matrix for final-fault validation and retain a
        # session-local working matrix for the iterative diagnosis process.
        # Each virtual measurement consumes one point column. Single-fault
        # sessions retain the legacy row filtering, while multi-fault sessions
        # evaluate the saved evidence against fault-row combinations.
        # 实例状态 self.active_d_matrix：激活状态d矩阵。
        # 初始化值：_clone(self.troubleshooting.d_matrix)。
        self.active_d_matrix = _clone(self.troubleshooting.d_matrix)
        # 实例状态 self.initial_point_states：初始点状态集合。
        # 初始化值：_clone(initial_point_states) if isinstance(initial_point_states, list) else self._initial_point_states_from_d_matrix()。
        self.initial_point_states = (
            _clone(initial_point_states)
            if isinstance(initial_point_states, list)
            else self._initial_point_states_from_d_matrix()
        )
        # 实例状态 self.target_fault_id：目标故障标识。
        # 初始化值：primary_target_fault_id。
        self.target_fault_id = primary_target_fault_id
        # 实例状态 self.scoring_rules：评分rules。
        # 初始化值：scoring_rules if isinstance(scoring_rules, dict) else {}。
        self.scoring_rules = scoring_rules if isinstance(scoring_rules, dict) else {}
        # 实例状态 self.started_at：已开始at。
        # 初始化值：time.time()。
        self.started_at = time.time()
        # 实例状态 self.submitted_at：submittedat。
        # 初始化值：None。
        self.submitted_at = None
        # 实例状态 self.student_actions：student动作集合。
        # 初始化值：[]。
        self.student_actions = []
        # 实例状态 self.simulation_action_history：仿真动作历史。
        # 初始化值：[]。
        self.simulation_action_history = []
        # 实例状态 self.recommended_path_history：recommended路径历史。
        # 初始化值：[]。
        self.recommended_path_history = []
        # 实例状态 self.actual_troubleshooting_steps：实际troubleshooting步数。
        # 初始化值：[]。
        self.actual_troubleshooting_steps = []
        # 实例状态 self.dynamic_reference_history：dynamicreference历史。
        # 初始化值：[]。
        self.dynamic_reference_history = []
        # 实例状态 self.physical_measurement_snapshots：物理测量snapshots。
        # 初始化值：[]。
        self.physical_measurement_snapshots = []
        # 实例状态 self.virtual_measurements：virtualmeasurements。
        # 初始化值：[]。
        self.virtual_measurements = []
        # 实例状态 self.repair_attempts：repairattempts。
        # 初始化值：[]。
        self.repair_attempts = []
        # 实例状态 self.operation_results：操作结果集合。
        # 初始化值：{}。
        self.operation_results = {}
        # Apply known physical evidence before even the first candidate search.
        self.latest_physical_measurement_snapshot = self._initial_physical_snapshot()
        # 实例状态 self.latest_simulation_result：latest仿真结果。
        # 初始化值：None。
        self._latest_result = None
        # 实例状态 self.initial_physical_measurement_snapshot：初始物理测量快照。
        # 初始化值：None。
        self.initial_physical_measurement_snapshot = None
        # 实例状态 self.initial_best_path：初始best路径。
        # 初始化值：_clone(initial_recommended_path) if isinstance(initial_recommended_path, dict) else generated_initial_path。
        self.initial_best_path = (
            _clone(initial_recommended_path)
            if isinstance(initial_recommended_path, dict)
            else self._build_initial_recommended_path(self.troubleshooting.initial_response()["currentPath"])
        )
        # 实例状态 self.initial_best_path：初始best路径。
        # 初始化值：self._ensure_path_step_texts(self.initial_best_path)。
        # Authored paths can come from either generation of task package. Key-node
        # coverage and the simulator both compare concrete internal instances.
        remap_repair_path(self.initial_best_path, self.node_ids_by_device, self.wire_ids)
        self.initial_best_path = self._ensure_path_step_texts(self.initial_best_path)
        # `keySteps` is part of the authored initial path.  Derive scoring
        # nodes from it instead of accepting a second, duplicative keyNodes
        # payload from the client.  Older paths without usable keySteps retain
        # the automatic fault-tree fallback.
        # 实例状态 self.fault_tree_key_nodes：故障tree键节点集合。
        # 初始化值：(self._build_key_nodes_from_initial_path(self.initial_best_path) if isinstance(initial_recommended_path, dict) else []) or self._build_fault_tree_key_。
        self.fault_tree_key_nodes = (
            self._build_key_nodes_from_initial_path(self.initial_best_path)
            if isinstance(initial_recommended_path, dict)
            else []
        ) or self._build_fault_tree_key_nodes()
        lifecycle_config = lifecycle if isinstance(lifecycle, dict) else {}
        # 实例状态 self.max_lifetime_seconds：最大值lifetimeseconds。
        # 初始化值：_lifecycle_seconds(lifecycle_config, 'maxLifetimeSeconds', DEFAULT_MAX_LIFETIME_SECONDS)。
        self.max_lifetime_seconds = _lifecycle_seconds(
            lifecycle_config, "maxLifetimeSeconds", DEFAULT_MAX_LIFETIME_SECONDS
        )
        # 实例状态 self.lifecycle_state：lifecycle状态。
        # 初始化值：'active'。
        self.lifecycle_state = "active"
        # 实例状态 self.created_at：createdat。
        # 初始化值：self.started_at。
        self.created_at = self.started_at
        # 实例状态 self.last_activity_at：末尾activityat。
        # 初始化值：self.started_at。
        self.last_activity_at = self.started_at
        # 实例状态 self.ended_at：已结束at。
        # 初始化值：None。
        self.ended_at = None
        resource_config = resource_limits if isinstance(resource_limits, dict) else {}
        # 实例状态 self.max_actions：最大值动作集合。
        # 初始化值：_resource_limit_int(resource_config, 'maxActions', default_max_actions)。
        self.max_actions = _resource_limit_int(resource_config, "maxActions", default_max_actions)

    # 判断expired（is_expired）。
    # 参数 now：now；默认 None。
    # 返回路径：False。
    # 返回路径：checked_at - self.created_at >= self.max_lifetime_seconds。
    # 分支条件：self.lifecycle_state != 'active'；满足时执行对应分支。
    # Determine expired.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: False.
    # Return case: the boolean comparison result.
    # Early exit when self.lifecycle_state != 'active': False.
    # Delegates to time.time.
    def is_expired(self, now=None):
        if self.lifecycle_state != "active":
            return False
        checked_at = time.time() if now is None else now
        return checked_at - self.created_at >= self.max_lifetime_seconds

    # 关闭（close）。
    # 参数 state：状态。
    # 参数 now：now；默认 None。
    # 返回路径：self.lifecycle_summary(now=self.ended_at)。
    # Close .
    # Input state: Mutable state owned by the current session or component.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: the result of self.lifecycle_summary.
    # Updates member state: self.lifecycle_state, self.ended_at, self.last_activity_at.
    # Delegates to time.time, self.lifecycle_summary.
    def close(self, state, now=None):
        self.lifecycle_state = state
        self.ended_at = time.time() if now is None else now
        self.last_activity_at = self.ended_at
        return self.lifecycle_summary(now=self.ended_at)

    # lifecyclesummary（lifecycle_summary）。
    # 参数 now：now；默认 None。
    # 返回字段：state（状态）、createdAt（createdAt）、lastActivityAt（末尾ActivityAt）、submittedAt（submittedAt）、endedAt（已结束At）、durationSeconds（持续时间Seconds）、idleSeconds（空闲Seconds）、actionCount（动作数量）、maxLifetimeSeconds（最大值LifetimeSeconds）、idleTimeoutSeconds（空闲TimeoutSeconds）、maxActions（最大值动作集合）。
    # Coordinate lifecycle summary.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: a dictionary with state, createdAt, lastActivityAt, submittedAt, endedAt, durationSeconds, idleSeconds, actionCount, maxLifetimeSeconds, idleTimeoutSeconds, maxActions.
    # Delegates to time.time.
    def lifecycle_summary(self, now=None):
        checked_at = time.time() if now is None else now
        ended_at = self.ended_at
        duration_until = ended_at if ended_at is not None else checked_at
        return {
            "state": self.lifecycle_state,
            "createdAt": self.created_at,
            "lastActivityAt": self.last_activity_at,
            "submittedAt": self.submitted_at,
            "endedAt": ended_at,
            "durationSeconds": max(0.0, duration_until - self.created_at),
            "idleSeconds": max(0.0, checked_at - self.last_activity_at),
            "actionCount": len(self.student_actions),
            "maxLifetimeSeconds": self.max_lifetime_seconds,
            "idleTimeoutSeconds": None,
            "maxActions": self.max_actions,
        }

    # 状态响应（status_response）。
    # 返回字段：status（状态）、sessionId（会话标识）、practiceSessionId（实训会话标识）、simulationSessionId（仿真会话标识）、targetFaultId（目标故障标识）、lifecycle（lifecycle）、troubleshootingState（troubleshooting状态）。
    # Coordinate status response.
    # Return case: a dictionary with status, sessionId, practiceSessionId, simulationSessionId, targetFaultId, lifecycle, troubleshootingState.
    # Delegates to self.lifecycle_summary, self._build_troubleshooting_state.
    def status_response(self):
        return {
            "status": "success",
            "sessionId": self.practice_session_id,
            "practiceSessionId": self.practice_session_id,
            "simulationSessionId": self.simulation_session_id,
            "targetFaultId": self.target_fault_id,
            "lifecycle": self.lifecycle_summary(),
            "troubleshootingState": self._build_troubleshooting_state(),
        }

    # 构建troubleshooting状态（_build_troubleshooting_state）。
    # 返回字段：virtualMeasurements（virtualMeasurements）、repairAttempts（repairAttempts）、faultCandidates（故障Candidates）、faultCandidateCombinations（故障CandidateCombinations）、continuousPath（连续路径）、nextContinuousAction（下一连续动作）、diagnosticContext（诊断上下文）、status（状态）。
    # Build troubleshooting state.
    # Return case: a dictionary with virtualMeasurements, repairAttempts, faultCandidates, faultCandidateCombinations, continuousPath, nextContinuousAction, diagnosticContext, status.
    # Delegates to self._build_dynamic_reference, _clone.
    # Delegates to self._flatten_candidate_fault_ids, dynamic_reference.get, self._current_condition_values.
    # Delegates to _arr.
    def _build_troubleshooting_state(self):
        dynamic_reference = self._build_dynamic_reference()
        candidate_combinations = dynamic_reference["candidateFaultCombinations"]
        return {
            "virtualMeasurements": _clone(self.virtual_measurements),
            "repairAttempts": _clone(self.repair_attempts),
            "faultCandidates": self._flatten_candidate_fault_ids(candidate_combinations),
            "faultCandidateCombinations": _clone(candidate_combinations),
            "continuousPath": _clone(dynamic_reference.get("continuousPath")),
            "nextContinuousAction": _clone(dynamic_reference.get("nextContinuousAction")),
            "diagnosticContext": {
                "values": _clone(self._current_condition_values()),
            },
            "status": dynamic_reference["diagnosisStatus"],
        }

    # 测量源面向点（_measurement_source_for_point）。
    # 参数 point：点。
    # 返回路径：(source_node_id, source_device_id, source_port, channel, edge)。
    # 分支条件：edge is None；满足时执行对应分支。
    # 分支条件：all(endpoints)；满足时执行对应分支。
    # Coordinate measurement source for point.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Return case: a tuple containing the source node id value, the source device id value, the source port value, the channel value.
    # Delegates to _text, point.get, graph.nodes.items.
    # Delegates to _component_module_id, self._simulation_result_device_id, graph.nodes.get.
    def _measurement_source_for_point(self, point):
        graph = self.simulation_session.graph
        edge_id = _text(point.get("edgeId") or point.get("edgeID") or point.get("targetEdgeId") or point.get("targetId"))
        channel = _text(point.get("channel"), edge_id)
        edge = next((item for item in graph.edges if item.id == edge_id), None)

        if edge is None:
            endpoints = (
                _text(point.get("sourceDeviceId")),
                _text(point.get("sourcePort")),
                _text(point.get("targetDeviceId")),
                _text(point.get("targetPort")),
            )
            if all(endpoints):
                public_binding = next(
                    (
                        item for item in self.connection_bindings
                        if tuple(item[key] for key in (
                            "sourceDeviceId", "sourcePort", "targetDeviceId", "targetPort"
                        )) == endpoints
                    ),
                    None,
                )
                if public_binding is not None:
                    edges_by_id = {item.id: item for item in graph.edges}
                    edge = next(
                        (edges_by_id[edge_id] for edge_id in public_binding["backingEdgeIds"] if edge_id in edges_by_id),
                        None,
                    )

        if edge is None and channel:
            binding = next((item for item in graph.measurements if item.id == channel), None)
            if binding is not None:
                edge = next(
                    (
                        item
                        for item in graph.edges
                        if item.target_node_id == binding.scope_node_id and item.target_port_index == binding.target_port_index
                    ),
                    None,
                )

        source_candidates = [
            _text(point.get("measurementSourceNodeId")),
            _text(point.get("sourceNodeId")),
            _text(point.get("nodeId")),
            _text(edge.source_node_id) if edge is not None else "",
            # `sourceDeviceId` is a legacy display field and may contain a
            # canvas ID. Use it only after component-node identifiers.
            _text(point.get("sourceDeviceId")),
        ]
        source_node_id = next(
            (candidate for candidate in source_candidates if candidate in graph.nodes),
            "",
        )
        if not source_node_id:
            for candidate in source_candidates:
                matches = [
                    node_id for node_id, node in graph.nodes.items()
                    if candidate and _component_module_id(node) == candidate
                ]
                if len(matches) == 1:
                    source_node_id = matches[0]
                    break
        if not source_node_id:
            source_node_id = _text(edge.source_node_id) if edge is not None else ""
        if not source_node_id:
            source_node_id = next((candidate for candidate in source_candidates if candidate), "")
        source_device_id = self._simulation_result_device_id(source_node_id)
        source_port = _text(point.get("sourcePortId") or point.get("portId") or point.get("sourcePort"))
        if not source_port and edge is not None:
            node = graph.nodes.get(edge.source_node_id)
            if node is not None and edge.source_port_index < len(node.output_port_ids):
                source_port = node.output_port_ids[edge.source_port_index]
            else:
                source_port = "output" if edge.source_port_index == 0 else f"output-{edge.source_port_index + 1}"
        return source_node_id, source_device_id, source_port, channel, edge

    # Record the sources used by the public measurement and console results.
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：source_node_id in graph.nodes；满足时执行对应分支。
    # 分支条件：isinstance(channels, dict)；满足时执行对应分支。
    # Record measurement source nodes.
    # Updates member state: source_ids, self.simulation_session.graph.
    # Delegates to _arr, self._measurement_source_for_point, source_ids.add.
    # Delegates to device.get, source_ids.update, _text.
    # Delegates to channel.get, channels.values, source_ids.intersection_update.
    def _record_measurement_source_nodes(self):
        """Record the sources used by the public measurement and console results."""
        graph = self.simulation_session.graph
        source_ids = set()
        for point in _arr((self.troubleshooting.d_matrix or {}).get("points")):
            source_node_id, *_ = self._measurement_source_for_point(point)
            if source_node_id in graph.nodes:
                source_ids.add(source_node_id)
        for device in self.display_console_devices:
            channels = device.get("channels")
            if isinstance(channels, dict):
                source_ids.update(
                    _text(channel.get("sourceDeviceId"))
                    for channel in channels.values() if isinstance(channel, dict)
                )
        source_ids.intersection_update(graph.nodes)
        if not source_ids.issubset(graph.recorded_node_ids):
            self.simulation_session.graph = replace(
                graph,
                reported_node_ids=graph.reported_node_ids | source_ids,
            )

    # 测量端点pairs按方向（_measurement_endpoint_pairs_by_direction）。
    # 参数 point：点。
    # 返回字段：source（源）、target（目标）。
    # 分支条件：separator and channel_component and channel_port；满足时执行对应分支。
    # 分支条件：edge is not None；满足时执行对应分支。
    # Coordinate measurement endpoint pairs by direction.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Return case: a dictionary with source, target.
    # Updates member state: target_pairs, source_pairs.
    # Delegates to self._measurement_source_for_point, _text, point.get.
    # Delegates to channel.rpartition, channel_port.lower, channel_port.upper.
    # Delegates to target_pairs.add, graph.nodes.get, source_pairs.add.
    def _measurement_endpoint_pairs_by_direction(self, point):
        source_node_id, source_device_id, source_port, channel, edge = self._measurement_source_for_point(point)
        graph = self.simulation_session.graph
        source_pairs = {
            (source_node_id, source_port),
            (source_device_id, source_port),
            (_text(point.get("sourceDeviceId")), _text(point.get("sourcePort"))),
        }
        target_pairs = {
            (_text(point.get("targetDeviceId")), _text(point.get("targetPort"))),
        }
        channel_component, separator, channel_port = channel.rpartition(".")
        if separator and channel_component and channel_port:
            channel_port_id = channel_port.upper() if channel_port.lower().startswith("ch") else channel_port
            target_pairs.add((channel_component, channel_port_id))
        if edge is not None:
            source_node = graph.nodes.get(edge.source_node_id)
            if source_node is not None and edge.source_port_index < len(source_node.output_port_ids):
                source_port_id = _text(source_node.output_port_ids[edge.source_port_index])
                source_pairs.add((_text(edge.source_node_id), source_port_id))
                source_pairs.add((self._simulation_result_device_id(_text(edge.source_node_id)), source_port_id))

            target_node = graph.nodes.get(edge.target_node_id)
            target_port = ""
            if target_node is not None and edge.target_port_index < len(target_node.input_ports):
                target_port = _text(target_node.input_ports[edge.target_port_index].get("id"))
            if not target_port:
                target_port = "input" if edge.target_port_index == 0 else f"input-{edge.target_port_index + 1}"
            target_node_id = _text(edge.target_node_id)
            target_pairs.add((target_node_id, target_port))
            target_pairs.add((self._simulation_result_device_id(target_node_id), target_port))
        return {
            "source": {(component_id, port_id) for component_id, port_id in source_pairs if component_id and port_id},
            "target": {(component_id, port_id) for component_id, port_id in target_pairs if component_id and port_id},
        }

    # 测量端点pairs面向点（_measurement_endpoint_pairs_for_point）。
    # 参数 point：点。
    # 返回路径：directional_pairs['source'] | directional_pairs['target']。
    # Coordinate measurement endpoint pairs for point.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Return case: directional_pairs['source'] | directional_pairs['target'].
    # Delegates to self._measurement_endpoint_pairs_by_direction.
    def _measurement_endpoint_pairs_for_point(self, point):
        directional_pairs = self._measurement_endpoint_pairs_by_direction(point)
        return directional_pairs["source"] | directional_pairs["target"]

    # 测量元素名称集合面向点（_measurement_element_names_for_point）。
    # 参数 point：点。
    # 参数 requested_pair：requestedpair。
    # 返回路径：names。
    # 分支条件：uses_source；满足时执行对应分支。
    # 分支条件：uses_target；满足时执行对应分支。
    # Coordinate measurement element names for point.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Input requested_pair: Requested pair supplied by the caller.
    # Return case: the names value.
    # Delegates to add, point.get, self._measurement_endpoint_pairs_by_direction.
    # Delegates to self._measurement_source_for_point, _text, node.get.
    # Delegates to _arr, self.model_graph.get, nodes.get.
    def _measurement_element_names_for_point(self, point, requested_pair):
        names = []

        # 添加（add）。
        # 参数 value：值。
        # 无显式返回数据；主要通过状态更新或下游调用完成处理。
        # 分支条件：name and name not in names；满足时执行对应分支。
        # Coordinate add.
        # Input value: Input value to normalize, inspect or transform.
        # Updates member state: names.
        # Delegates to _text, names.append.
        def add(value):
            name = _text(value)
            if name and name not in names:
                names.append(name)

        add(point.get("elementName"))
        directional_pairs = self._measurement_endpoint_pairs_by_direction(point)
        uses_source = requested_pair in directional_pairs["source"]
        uses_target = requested_pair in directional_pairs["target"]
        if uses_source:
            add(point.get("sourceElementName"))
            add(point.get("sourceVectorElementName"))
        if uses_target:
            add(point.get("targetElementName"))
            add(point.get("targetVectorElementName"))

        vector_index = point.get("vectorIndex", 0)
        if isinstance(vector_index, bool) or not isinstance(vector_index, int) or vector_index < 0:
            vector_index = 0

        # 添加端口名称集合（add_port_names）。
        # 参数 port：端口。
        # 无显式返回数据；主要通过状态更新或下游调用完成处理。
        # 分支条件：not isinstance(port, dict)；满足时执行对应分支。
        # 分支条件：isinstance(element_names, list)；满足时执行对应分支。
        # Coordinate add port names.
        # Input port: Port supplied by the caller.
        # Return case: None.
        # Early exit when not isinstance(port, dict): None.
        # Delegates to port.get, add.
        def add_port_names(port):
            if not isinstance(port, dict):
                return
            element_names = port.get("elementNames")
            if isinstance(element_names, list):
                for name in element_names:
                    add(name)
            else:
                add(port.get("elementName"))
            vector_names = port.get("vectorElementNames")
            if isinstance(vector_names, list) and vector_index < len(vector_names):
                add(vector_names[vector_index])

        _source_node_id, _source_device_id, _source_port, _channel, edge = self._measurement_source_for_point(point)
        if edge is not None:
            nodes = {
                _text(node.get("id")): node
                for node in _arr(self.model_graph.get("nodes"))
                if isinstance(node, dict) and _text(node.get("id"))
            }
            source_node = nodes.get(_text(edge.source_node_id), {})
            target_node = nodes.get(_text(edge.target_node_id), {})
            source_ports = _arr(source_node.get("outputs")) + _arr(source_node.get("powerOutputs"))
            target_ports = _arr(target_node.get("inputs")) + _arr(target_node.get("powerInputs"))
            if uses_source and edge.source_port_index < len(source_ports):
                add_port_names(source_ports[edge.source_port_index])
            if uses_target and edge.target_port_index < len(target_ports):
                add_port_names(target_ports[edge.target_port_index])
        return names

    # 解析测量点动作（_resolve_measurement_point_action）。
    # 参数 action_record：动作记录。
    # 返回路径：resolved。
    # 分支条件：not candidates；满足时执行对应分支。
    # 分支条件：len(candidates) > 1；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Resolve measurement point action.
    # Input action_record: Normalized action together with its operation identity.
    # Return case: the resolved value.
    # Updates member state: resolved[].
    # Delegates to _text, action_record.get, _arr.
    # Delegates to point_type, _point_code, self._measurement_endpoint_pairs_for_point.
    # Delegates to self._measurement_element_names_for_point, SimulationBackendError, _clone.
    # Raises SimulationBackendError('TARGET_NOT_FOUND', 'elementName', f'no virtual measurement point matches {component_id}:{port_id.
    # Raises SimulationBackendError('INVALID_ACTION_SCHEMA', 'elementName', f'measurement endpoint and element name map to multiple v.
    def _resolve_measurement_point_action(self, action_record):
        requested_element_name = _text(action_record.get("elementName"))

        candidates = [
            point
            for point in _arr((self.troubleshooting.d_matrix or {}).get("points"))
            if point_type(self.troubleshooting.d_matrix, _point_code(point)) == "virtual"
        ]

        component_id = _text(action_record.get("componentId"))
        port_id = _text(action_record.get("portId"))
        requested_pair = (component_id, port_id)
        candidates = [
            point for point in candidates
            if requested_pair in self._measurement_endpoint_pairs_for_point(point)
            and requested_element_name in self._measurement_element_names_for_point(point, requested_pair)
        ]

        if not candidates:
            raise SimulationBackendError(
                "TARGET_NOT_FOUND",
                "elementName",
                f"no virtual measurement point matches {component_id}:{port_id}:{requested_element_name}",
            )
        if len(candidates) > 1:
            raise SimulationBackendError(
                "INVALID_ACTION_SCHEMA",
                "elementName",
                (
                    "measurement endpoint and element name map to multiple virtual measurement points: "
                    f"{component_id}:{port_id}:{requested_element_name}"
                ),
            )

        point = candidates[0]
        resolved = _clone(action_record)
        resolved_point_code = _point_code(point)
        resolved["pointCode"] = resolved_point_code
        resolved["target"] = {
            "type": "testPoint",
            "id": _text(point.get("channel") or point.get("pointId") or resolved_point_code),
        }
        resolved["targetId"] = resolved["target"]["id"]
        resolved["resolvedMeasurementPoint"] = {
            "pointCode": resolved_point_code,
            "pointId": _text(point.get("pointId")),
            "elementName": requested_element_name,
        }
        return resolved

    # 仿真结果设备标识（_simulation_result_device_id）。
    # 参数 node_id：节点标识。
    # 返回路径：node_id。
    # 返回路径：module_id if module_count == 1 else node_id。
    # 分支条件：not module_id；满足时执行对应分支。
    # Coordinate simulation result device id.
    # Input node_id: Stable identifier for node.
    # Return case: the node id value.
    # Return case: the module id value or the node id value.
    # Early exit when not module_id: the node id value.
    # Delegates to graph.nodes.get, _component_module_id, graph.nodes.values.
    def _simulation_result_device_id(self, node_id):
        if node_id in getattr(self, "device_ids", {}):
            return self.device_ids[node_id]
        graph = self.simulation_session.graph
        node = graph.nodes.get(node_id)
        module_id = _component_module_id(node)
        if not module_id:
            return node_id
        module_count = sum(
            1
            for candidate in graph.nodes.values()
            if _component_module_id(candidate) == module_id
        )
        return module_id if module_count == 1 else node_id

    # 测量实际值（_measurement_actual_value）。
    # 参数 simulation_result：仿真结果。
    # 参数 sample_index：采样索引。
    # 参数 channel：通道。
    # 参数 source_node_id：源节点标识。
    # 参数 source_device_id：源设备标识。
    # 参数 source_port：源端口。
    # 参数 edge：连线。
    # 参数 point：点。
    # 返回路径：value。
    # 返回路径：None。
    # 返回路径：next((value for raw in outputs.values() if (value := selected_value(raw)) is not None), None)。
    # 分支条件：isinstance(curve_values, list) and sample_index < len(curve_values)；满足时执行对应分支。
    # 分支条件：value is not None；满足时执行对应分支。
    # Coordinate measurement actual value.
    # Input simulation_result: Simulation output containing sample times, component outputs and metrics.
    # Input sample_index: Sample index supplied by the caller.
    # Input channel: Channel supplied by the caller.
    # Input source_node_id: Stable identifier for source node.
    # Input source_device_id: Stable identifier for source device.
    # Input source_port: Source port supplied by the caller.
    # Input edge: Compiled connection joining a source port to a target port.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Return case: the value value.
    # Return case: None.
    # Return case: the result of next.
    # Updates member state: keys.
    # Early exit when value is not None: the value value.
    # Early exit when sample_index >= len(steps) or not (source_node_id or source_device_id): None.
    # Delegates to channels.get, selected_value, steps[].get.
    # Delegates to actual_outputs.get, self.simulation_session.graph.nodes.get, keys.append.
    # Delegates to keys.extend, outputs.get, outputs.values.
    def _measurement_actual_value(self, simulation_result, sample_index, channel, source_node_id, source_device_id, source_port, edge, point):
        # 所选值（selected_value）。
        # 参数 raw：原始。
        # 返回路径：value[max(0, min(index, len(value) - 1))] if value else None。
        # 返回路径：value。
        # 分支条件：isinstance(value, list)；满足时执行对应分支。
        # Coordinate selected value.
        # Input raw: Raw supplied by the caller.
        # Return case: value[max(0, min(index, len(value) - 1))] or None.
        # Return case: the value value.
        # Delegates to _public_signal_value, point.get.
        def selected_value(raw):
            value = _public_signal_value(raw)
            if isinstance(value, list):
                try:
                    index = int(point.get("vectorIndex", 0))
                except (TypeError, ValueError):
                    index = 0
                return value[max(0, min(index, len(value) - 1))] if value else None
            return value

        channels = ((simulation_result or {}).get("curves") or {}).get("channels") or {}
        curve_values = channels.get(f"{channel}.actual")
        if isinstance(curve_values, list) and sample_index < len(curve_values):
            value = selected_value(curve_values[sample_index])
            if value is not None:
                return value

        steps = ((simulation_result or {}).get("componentOutputs") or {}).get("steps") or []
        if sample_index >= len(steps) or not (source_node_id or source_device_id):
            return None
        actual_outputs = steps[sample_index].get("actual") or {}
        outputs = actual_outputs.get(source_node_id) or actual_outputs.get(source_device_id) or {}
        keys = [source_port]
        if edge is not None:
            source_node = self.simulation_session.graph.nodes.get(edge.source_node_id)
            if source_node is not None and edge.source_port_index < len(source_node.outputs):
                keys.append(source_node.outputs[edge.source_port_index])
            keys.extend([
                "output" if edge.source_port_index == 0 else f"output-{edge.source_port_index + 1}",
                f"output-{edge.source_port_index}",
            ])
        for key in keys:
            value = selected_value(outputs.get(key))
            if value is not None:
                return value
        return next(
            (value for raw in outputs.values() if (value := selected_value(raw)) is not None),
            None,
        )

    # Convert runtime seconds into the time unit selected for public measurement results.
    # Input seconds: Seconds supplied by the caller.
    # Return case: the seconds value.
    # Return case: the result of float.
    # Early exit when not isinstance(seconds, (int, float)) or not math.isfinite(seconds): the seconds value.
    # Delegates to math.isfinite, format.
    def _display_time(self, seconds):
        if not isinstance(seconds, (int, float)) or not math.isfinite(seconds):
            return seconds
        scale = _TIME_UNIT_SECONDS[getattr(self, "time_unit", "s")]
        return float(format(seconds / scale, ".15g"))

    # Locate a wire binding and determine whether any of its backing edges has an enabled fault.
    # Input edge: Compiled connection joining a source port to a target port.
    # Return case: a tuple containing False, None.
    # Return case: a tuple containing the result of any, the binding value.
    # Early exit when edge is None: a tuple containing False, None.
    # Delegates to fault.get.
    def _wire_fault_context(self, edge):
        if edge is None:
            return False, None
        binding = next((item for item in getattr(self, "connection_bindings", [])
                        if edge.id in item["backingEdgeIds"]), None)
        edge_ids = set(binding["backingEdgeIds"] if binding else [edge.id])
        runtime = getattr(self.simulation_session, "fault_runtime", None)
        faults = getattr(runtime, "fault_instances", [])
        return any(fault.get("enabled", True) and fault.get("targetId") in edge_ids
                   for fault in faults), binding

    # Build one measurement point with separate upstream and downstream samples for a faulty connection.
    # Input base: Base supplied by the caller.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Input edge: Compiled connection joining a source port to a target port.
    # Input binding: Binding supplied by the caller.
    # Input simulation_result: Simulation output containing sample times, component outputs and metrics.
    # Input times: Times supplied by the caller.
    # Return case: the measurement value.
    # Updates member state: measurement[], element_names[], samples.
    # Delegates to node.get, raw_nodes.get, _arr.
    # Delegates to source_node.get, target_node.get, graph.nodes.get.
    # Delegates to compiled_inputs[].get, _text, point.get.
    def _wire_endpoint_measurement(self, base, point, edge, binding, simulation_result, times):
        graph = self.simulation_session.graph
        raw_nodes = {node.get("id"): node for node in getattr(self, "model_graph", {}).get("nodes", [])}
        source_node = raw_nodes.get(edge.source_node_id, {})
        target_node = raw_nodes.get(edge.target_node_id, {})
        source_ports = _arr(source_node.get("outputs")) + _arr(source_node.get("powerOutputs"))
        target_ports = _arr(target_node.get("inputs")) + _arr(target_node.get("powerInputs"))
        source_meta = source_ports[edge.source_port_index] if edge.source_port_index < len(source_ports) else {}
        target_meta = target_ports[edge.target_port_index] if edge.target_port_index < len(target_ports) else {}
        target_node_compiled = graph.nodes.get(edge.target_node_id)
        compiled_inputs = (getattr(target_node_compiled, "input_ports", ())
                           + getattr(target_node_compiled, "power_input_ports", ()))
        target_port = (compiled_inputs[edge.target_port_index].get("id")
                       if edge.target_port_index < len(compiled_inputs) else "")
        endpoints = binding or {
            "sourceDeviceId": _text(point.get("sourceDeviceId")) or base["sourceDeviceId"],
            "sourcePort": _text(point.get("sourcePort")) or base["sourcePort"],
            "targetDeviceId": _text(point.get("targetDeviceId")) or self._simulation_result_device_id(edge.target_node_id),
            "targetPort": _text(point.get("targetPort")) or target_port or ("input" if edge.target_port_index == 0 else f"input-{edge.target_port_index + 1}"),
        }
        steps = _arr(((simulation_result or {}).get("componentOutputs") or {}).get("steps"))
        traces = [(step.get("edgeValues") or {}).get(edge.id) for step in steps]
        length = max([0] + [len(trace["source"]) for trace in traces
                            if trace and isinstance(trace.get("source"), list)]
                     + [int(meta.get("vectorLength") or 0) for meta in (source_meta, target_meta)])
        requested_index = point.get("vectorIndex")
        index = (max(0, min(requested_index, length - 1))
                 if isinstance(requested_index, int) and not isinstance(requested_index, bool) and length
                 else 0 if length else None)
        local_has_fault = any(fault.get("enabled", True) and fault.get("targetId") == edge.id
                              for fault in self.simulation_session.fault_runtime.fault_instances)
        measurement = {
            key: base[key] for key in ("pointCode", "pointId", "pointName", "channel", "hasWireFault")
        }
        if index is not None:
            measurement["vectorIndex"] = index
        element_names = {}
        for side, meta in (("source", source_meta), ("target", target_meta)):
            if index is None:
                name = _text(point.get(f"{side}ElementName")) or _text(
                    next(iter(_arr(meta.get("elementNames"))), "") or meta.get("elementName"))
                fallback = element_names.get("source", "元素 1")
            else:
                names = _arr(meta.get("vectorElementNames"))
                saved_names = _arr(point.get("vectorElementNames"))
                name = _text(point.get(f"{side}VectorElementName"))
                name = name or (_text(names[index]) if index < len(names) else "")
                fallback = element_names.get("source") or (
                    _text(saved_names[index]) if index < len(saved_names) else "") or f"第 {index + 1} 路"
            element_names[side] = name or fallback
            samples = []
            for sample_index, time_value in enumerate(times):
                trace = traces[sample_index] if sample_index < len(traces) else None
                if trace is not None:
                    value = _public_signal_value(trace.get(side))
                    if index is not None:
                        value = value[index] if isinstance(value, list) and index < len(value) else None
                elif side == "source" or not local_has_fault:
                    selected_point = {**point, **({"vectorIndex": index} if index is not None else {})}
                    value = self._measurement_actual_value(
                        {"componentOutputs": (simulation_result or {}).get("componentOutputs", {})},
                        sample_index, "", edge.source_node_id, base["sourceDeviceId"], base["sourcePort"], edge, selected_point)
                else:
                    # Older traces must never substitute the upstream value for the faulty input.
                    value = None
                samples.append({"time": self._display_time(time_value), "actual": value})
            measurement[side] = {
                f"{side}DeviceId": endpoints[f"{side}DeviceId"],
                f"{side}Port": endpoints[f"{side}Port"],
                f"{side}ElementName": element_names[side],
                "samples": _compact_measurement_samples(samples),
            }
        return measurement

    # Public sample axes use the task's saved unit; runtime values remain in seconds.
    # Build measurement result.
    # Input simulation_result: Simulation output containing sample times, component outputs and metrics.
    # Return case: a dictionary with status, simulationConfig, physicalMeasurements, virtualMeasurements, summary, diagnosticContext.
    # Updates member state: bucket.
    # Delegates to _arr, _point_code, self._measurement_source_for_point.
    # Delegates to self._display_time, self._measurement_actual_value, _compact_measurement_samples.
    # Delegates to _text, point.get, self._wire_fault_context.
    def _build_measurement_result(self, simulation_result):
        times = _arr(((simulation_result or {}).get("curves") or {}).get("time"))
        points_by_type = {"physical": [], "virtual": []}
        for point in _arr((self.troubleshooting.d_matrix or {}).get("points")):
            point_code = _point_code(point)
            source_node_id, source_device_id, source_port, channel, edge = self._measurement_source_for_point(point)
            samples = [
                {
                    "time": self._display_time(time_value),
                    "actual": self._measurement_actual_value(
                        simulation_result, index, channel, source_node_id, source_device_id, source_port, edge, point
                    ),
                }
                for index, time_value in enumerate(times)
            ]
            samples = _compact_measurement_samples(samples)
            source_vector_element_name = _text(point.get("sourceVectorElementName"))
            target_vector_element_name = _text(point.get("targetVectorElementName"))
            has_wire_fault, wire_binding = self._wire_fault_context(edge)
            measurement = {
                "pointCode": point_code,
                "pointId": _text(point.get("pointId")),
                "pointName": _text(point.get("name")),
                "channel": channel,
                "sourceDeviceId": source_device_id,
                "sourcePort": source_port,
                "hasWireFault": has_wire_fault,
                "samples": samples,
                **(
                    {"sourceVectorElementName": source_vector_element_name}
                    if source_vector_element_name
                    else {}
                ),
                **(
                    {"targetVectorElementName": target_vector_element_name}
                    if target_vector_element_name
                    else {}
                ),
            }
            bucket = points_by_type[point_type(self.troubleshooting.d_matrix, point_code)]
            if has_wire_fault:
                bucket.append(self._wire_endpoint_measurement(
                    measurement, point, edge, wire_binding, simulation_result, times))
            else:
                bucket.append(measurement)
        metrics = (simulation_result or {}).get("metrics") or {}
        return {
            "status": "completed" if metrics.get("done") else _text((simulation_result or {}).get("status"), "completed"),
            "simulationConfig": {
                "duration": self.simulation_session.graph.duration,
                "stepSize": self.simulation_session.graph.step_size,
                "timeUnit": getattr(self, "time_unit", "s"),
            },
            "physicalMeasurements": points_by_type["physical"],
            "virtualMeasurements": points_by_type["virtual"],
            "summary": {
                "sampleCount": metrics.get("sampleCount", len(times)),
                "done": bool(metrics.get("done")),
            },
            "diagnosticContext": {
                "values": _clone(self._current_condition_values()),
            },
        }

    # 显示控制台通道序列（_display_console_channel_series）。
    # 参数 console_id：控制台标识。
    # 参数 channel：通道。
    # 参数 steps：步数。
    # 返回路径：[]。
    # 返回路径：_compact_measurement_samples(samples, value_key='value')。
    # 分支条件：not channel.get('connected')；满足时执行对应分支。
    # 分支条件：any((type(index) is not int or index < 0 for index in (port_index, input_index)))；满足时执行对应分支。
    # Coordinate display console channel series.
    # Input console_id: Stable identifier for console.
    # Input channel: Channel supplied by the caller.
    # Input steps: Steps supplied by the caller.
    # Return case: an empty list.
    # Return case: the result of _compact_measurement_samples.
    # Updates member state: samples.
    # Early exit when not channel.get('connected'): an empty list.
    # Early exit when any((type(index) is not int or index < 0 for index in (port_index, input_index))): an empty list.
    # Delegates to channel.get, type, graph.nodes.get.
    # Delegates to _text, source.output_port_ids.index, step.get.
    # Delegates to outputs.get, samples.append, self._display_time.
    def _display_console_channel_series(self, console_id, channel, steps):
        if not channel.get("connected"):
            return []
        port_index = channel.get("portIndex")
        input_index = channel.get("inputIndex")
        if any(type(index) is not int or index < 0 for index in (port_index, input_index)):
            return []

        graph = self.simulation_session.graph
        console = graph.nodes.get(console_id)
        console_output = (
            console.output_names[port_index]
            if console is not None and console.type == "display_console" and port_index < len(console.input_ports)
            else None
        )

        source_id = _text(channel.get("sourceDeviceId"))
        source = graph.nodes.get(source_id)
        source_port = _text(channel.get("sourcePort"))
        source_output = (
            source.output_names[source.output_port_ids.index(source_port)]
            if source is not None and source_port in source.output_port_ids
            else None
        )

        samples = []
        for step in steps:
            outputs = step.get("actual") or {}
            console_outputs = outputs.get(console_id) or {}
            if console_output is not None and console_output in console_outputs:
                vector = console_outputs[console_output]
            else:
                vector = (outputs.get(source_id) or {}).get(source_output)
            value = vector[input_index] if isinstance(vector, list) and input_index < len(vector) else None
            samples.append({"t": self._display_time(step["time"]), "value": self._display_console_series_value(value)})
        return _compact_measurement_samples(samples, value_key="value")

    # 显示控制台序列值（_display_console_series_value）。
    # 参数 value：值。
    # 返回路径：[PracticeSession._display_console_series_value(item) for item in value]。
    # 返回路径：value。
    # 返回路径：None。
    # 分支条件：isinstance(value, list)；满足时执行对应分支。
    # 分支条件：isinstance(value, (int, float)) and math.isfinite(value)；满足时执行对应分支。
    # Coordinate display console series value.
    # Input value: Input value to normalize, inspect or transform.
    # Return case: the collection built from the matching entries.
    # Return case: the value value.
    # Return case: None.
    # Early exit when isinstance(value, list): the collection built from the matching entries.
    # Early exit when isinstance(value, (int, float)) and math.isfinite(value): the value value.
    # Delegates to PracticeSession._display_console_series_value, math.isfinite.
    @staticmethod
    def _display_console_series_value(value):
        if isinstance(value, list):
            return [PracticeSession._display_console_series_value(item) for item in value]
        if isinstance(value, (int, float)) and math.isfinite(value):
            return value
        return None

    # 构建显示控制台渲染数据（_build_display_console_render_data）。
    # 参数 simulation_result：仿真结果。
    # 返回字段：devices（devices）。
    # 分支条件：not isinstance(channel, dict)；满足时执行对应分支。
    # 分支条件：isinstance(control_state, dict)；满足时执行对应分支。
    # Build display console render data.
    # Input simulation_result: Simulation output containing sample times, component outputs and metrics.
    # Return case: a dictionary with devices, timeUnit.
    # Updates member state: device[], device[][], parameter[].
    # Updates member state: devices.
    # Delegates to _arr, simulation_result.get, _clone.
    # Delegates to definition.get, channels.items, self._display_console_channel_series.
    # Delegates to device.get, control_state.get, self.simulation_session.graph.nodes.get.
    def _build_display_console_render_data(self, simulation_result):
        steps = _arr((simulation_result.get("componentOutputs") or {}).get("steps"))
        devices = []
        for definition in self.display_console_devices:
            device = {
                key: _clone(definition[key])
                for key in ("id", "displayName", "type", "measurementPorts", "controlState")
                if key in definition
            }
            channels = definition.get("channels")
            device["channels"] = {}
            for channel_id, channel in (channels.items() if isinstance(channels, dict) else ()):
                if not isinstance(channel, dict):
                    continue
                device["channels"][channel_id] = {
                    **{key: channel[key] for key in (
                        "label", "unit", "dataType", "displayScale", "portId", "portIndex",
                        "inputIndex", "connected", "sourceDeviceId", "sourcePort",
                    ) if key in channel},
                    "series": self._display_console_channel_series(device["id"], channel, steps),
                }
            control_state = device.get("controlState")
            if isinstance(control_state, dict):
                for target in [control_state, *_arr(control_state.get("targets"))]:
                    if not isinstance(target, dict):
                        continue
                    node = self.simulation_session.graph.nodes.get(_text(target.get("targetComponentId")))
                    if node is None:
                        continue
                    for parameter in _arr(target.get("parameters")):
                        key = _text(parameter.get("key")) if isinstance(parameter, dict) else ""
                        if key in node.parameters:
                            value = node.parameters[key]
                            parameter["value"] = value
                            parameter["displayValue"] = self._display_console_parameter_value(parameter, value)
            devices.append(device)
        return {"devices": devices, "timeUnit": getattr(self, "time_unit", "s")}

    # 显示控制台参数值（_display_console_parameter_value）。
    # 参数 parameter：参数。
    # 参数 value：值。
    # 返回路径：value * base / display。
    # 返回路径：value。
    # 分支条件：base and display and isinstance(value, (int, float))；满足时执行对应分支。
    # Coordinate display console parameter value.
    # Input parameter: Parameter supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Return case: value * base / display.
    # Return case: the value value.
    # Early exit when base and display and isinstance(value, (int, float)): value * base / display.
    # Delegates to frequency_factors.get, _text, parameter.get.
    @staticmethod
    def _display_console_parameter_value(parameter, value):
        frequency_factors = {"hz": 1, "khz": 1e3, "mhz": 1e6, "ghz": 1e9}
        base = frequency_factors.get(_text(parameter.get("unit")).lower())
        display = frequency_factors.get(_text(parameter.get("displayUnit")).lower())
        if base and display and isinstance(value, (int, float)):
            return value * base / display
        return value

    # 组件显示名称（_component_display_name）。
    # 参数 component_id：组件标识。
    # 返回路径：_text(node.get('name'), component_id)。
    # 返回路径：component_id。
    # 分支条件：_text(node.get('id')) == component_id；满足时执行对应分支。
    # Coordinate component display name.
    # Input component_id: Stable component identifier used by the model or practice task.
    # Return case: the result of _text.
    # Return case: the component id value.
    # Early exit when _text(node.get('id')) == component_id: the result of _text.
    # Delegates to _text, _arr, self.model_graph.get.
    # Delegates to node.get.
    def _component_display_name(self, component_id):
        component_id = _text(component_id)
        for node in _arr(self.model_graph.get("nodes")):
            if _text(node.get("id")) == component_id:
                name = _text(node.get("name"))
                if name and name != component_id:
                    return name
        return self._public_target_id(component_id)

    # wire显示名称（_wire_display_name）。
    # 参数 wire_id：wire标识。
    # 返回路径：edge_endpoint_display_name(self.model_graph, wire_id)。
    # Coordinate wire display name.
    # Input wire_id: Stable identifier for wire.
    # Return case: the result of edge_endpoint_display_name.
    # Delegates to _text, edge_endpoint_display_name.
    def _wire_display_name(self, wire_id):
        wire_id = _text(wire_id)
        return edge_endpoint_display_name(self.model_graph, wire_id)

    # 路径阶跃文本（_path_step_text）。
    # 参数 action_type：动作类型。
    # 参数 target：目标；默认 None。
    # 参数 point_code：点代码；默认 ''。
    # 参数 component_id：组件标识；默认 ''。
    # 参数 parameter：参数；默认 ''。
    # 参数 value：值；默认 None。
    # 返回路径：f"检测测点：{_text(point_code)}{(f' {point_name}' if point_name else '')}。"。
    # 返回路径：f'更换连线：{self._wire_display_name(target_id)}。'。
    # 返回路径：f'更换设备：{self._component_display_name(target_id)}。'。
    # 分支条件：action_type in {'measure', 'measurePoint'}；满足时执行对应分支。
    # 分支条件：action_type == 'replaceWire'；满足时执行对应分支。
    # Coordinate path step text.
    # Input action_type: Action type supplied by the caller.
    # Input target: Target supplied by the caller. Defaults to None.
    # Input point_code: Stable diagnostic measurement-point code. Defaults to ''.
    # Input component_id: Stable component identifier used by the model or practice task. Defaults to ''.
    # Input parameter: Parameter supplied by the caller. Defaults to ''.
    # Input value: Input value to normalize, inspect or transform. Defaults to None.
    # Return case: f"检测测点：{_text(point_code)}{(f' {point_name}' if point_name else '')}。".
    # Return case: f'更换连线：{self._wire_display_name(target_id)}。'.
    # Return case: f'更换设备：{self._component_display_name(target_id)}。'.
    # Return case: f'调整显控台参数：{component_name} 的 {_text(parameter)} 设置为 {value}。'.
    # Early exit when action_type == 'replaceWire': f'更换连线：{self._wire_display_name(target_id)}。'.
    # Early exit when action_type == 'replaceComponent': f'更换设备：{self._component_display_name(target_id)}。'.
    # Delegates to _text, target.get, _point_by_code.
    # Delegates to point.get, self._wire_display_name, self._component_display_name.
    def _path_step_text(self, action_type, target=None, point_code="", component_id="", parameter="", value=None):
        action_type = _text(action_type)
        target = target if isinstance(target, dict) else {}
        target_id = _text(target.get("id"))
        if action_type in {"measure", "measurePoint"}:
            point = _point_by_code(self.troubleshooting.d_matrix, point_code)
            point_name = _text(point.get("name") or point.get("pointName"))
            return f"检测测点：{_text(point_code)}{f' {point_name}' if point_name else ''}。"
        if action_type == "replaceWire":
            return f"更换连线：{self._wire_display_name(target_id)}。"
        if action_type == "replaceComponent":
            return f"更换设备：{self._component_display_name(target_id)}。"
        if action_type == "adjustDisplayConsoleParameter":
            component_name = self._component_display_name(component_id)
            return f"调整显控台参数：{component_name} 的 {_text(parameter)} 设置为 {value}。"
        return "执行排故操作。"

    # 确保路径阶跃texts（_ensure_path_step_texts）。
    # 参数 path：路径。
    # 返回路径：normalized_path。
    # 分支条件：not isinstance(step, dict)；满足时执行对应分支。
    # 分支条件：not _text(enriched.get('text'))；满足时执行对应分支。
    # Ensure path step texts.
    # Input path: Path supplied by the caller.
    # Return case: the normalized path value.
    # Updates member state: enriched[], normalized_steps, normalized_path[].
    # Delegates to _clone, _arr, normalized_path.get.
    # Delegates to _text, enriched.get, self._path_step_text.
    # Delegates to normalized_steps.append.
    def _ensure_path_step_texts(self, path):
        normalized_path = _clone(path) if isinstance(path, dict) else {}
        normalized_steps = []
        for step in _arr(normalized_path.get("steps")):
            if not isinstance(step, dict):
                continue
            enriched = _clone(step)
            if not _text(enriched.get("text")):
                action_type = _text(enriched.get("actionType") or enriched.get("action"))
                target = enriched.get("target") if isinstance(enriched.get("target"), dict) else {
                    "id": _text(enriched.get("targetId")),
                }
                enriched["text"] = self._path_step_text(
                    action_type,
                    target=target,
                    point_code=_text(enriched.get("pointCode")),
                    component_id=_text(enriched.get("componentId")),
                    parameter=_text(enriched.get("parameter") or enriched.get("parameterKey")),
                    value=enriched.get("value"),
                )
            normalized_steps.append(enriched)
        normalized_path["steps"] = normalized_steps
        return normalized_path

    # 追加测量路径阶跃（_append_measurement_path_step）。
    # 参数 action_record：动作记录。
    # 参数 virtual_measurement：virtual测量。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Append measurement path step.
    # Input action_record: Normalized action together with its operation identity.
    # Input virtual_measurement: Virtual measurement supplied by the caller.
    # Updates member state: self.actual_troubleshooting_steps.
    # Delegates to self._candidate_fault_id_combinations_from_current_evidence, self.actual_troubleshooting_steps.append, action_record.get.
    # Delegates to _clone, self._path_step_text, virtual_measurement.get.
    # Delegates to self._flatten_candidate_fault_ids.
    def _append_measurement_path_step(self, action_record, virtual_measurement):
        candidate_fault_combinations = self._candidate_fault_id_combinations_from_current_evidence()
        self.actual_troubleshooting_steps.append({
            "stepIndex": len(self.actual_troubleshooting_steps) + 1,
            "operationId": action_record.get("operationId") or f"operation-{len(self.actual_troubleshooting_steps) + 1}",
            "actionType": "measurePoint",
            "target": _clone(action_record.get("target") or {}),
            "pointCode": action_record.get("pointCode") or "",
            "text": self._path_step_text(
                "measurePoint",
                target=action_record.get("target"),
                point_code=action_record.get("pointCode") or "",
            ),
            "observed": virtual_measurement.get("observed") or "unknown",
            "routeRole": "evidenceCollection",
            "virtualMeasurement": _clone(virtual_measurement),
            "candidateFaultsAfterAction": self._flatten_candidate_fault_ids(candidate_fault_combinations),
            "candidateFaultCombinationsAfterAction": candidate_fault_combinations,
        })

    # 追加repair路径阶跃（_append_repair_path_step）。
    # 参数 action_record：动作记录。
    # 参数 action_application：动作application。
    # 参数 repair_effect：repaireffect。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Append repair path step.
    # Input action_record: Normalized action together with its operation identity.
    # Input action_application: Action application supplied by the caller.
    # Input repair_effect: Repair effect supplied by the caller.
    # Updates member state: self.actual_troubleshooting_steps.
    # Delegates to action_record.get, self._candidate_fault_id_combinations_from_current_evidence, self.actual_troubleshooting_steps.append.
    # Delegates to _clone, self._path_step_text, _text.
    # Delegates to self._flatten_candidate_fault_ids.
    def _append_repair_path_step(self, action_record, action_application, repair_effect):
        action_type = action_record.get("actionType") or ""
        candidate_fault_combinations = self._candidate_fault_id_combinations_from_current_evidence()
        self.actual_troubleshooting_steps.append({
            "stepIndex": len(self.actual_troubleshooting_steps) + 1,
            "operationId": action_record.get("operationId") or f"operation-{len(self.actual_troubleshooting_steps) + 1}",
            "actionType": action_type,
            "target": _clone(action_record.get("target") or {}),
            "faultId": action_record.get("faultId") or "",
            "text": self._path_step_text(
                action_type,
                target=action_record.get("target"),
                component_id=action_record.get("componentId") or "",
                parameter=_text(action_record.get("parameter")),
                value=(action_record.get("parameters") or {}).get(action_record.get("parameter")),
            ),
            "routeRole": "conditionConfiguration" if action_type == "adjustDisplayConsoleParameter" else "repairAttempt",
            "appliedAction": _clone(action_application),
            "repairEffect": _clone(repair_effect),
            **({
                "componentId": action_record.get("componentId") or "",
                "parameters": _clone(action_record.get("parameters") or {}),
            } if action_type == "adjustDisplayConsoleParameter" else {}),
            "candidateFaultsAfterAction": self._flatten_candidate_fault_ids(candidate_fault_combinations),
            "candidateFaultCombinationsAfterAction": candidate_fault_combinations,
        })

    # 实际troubleshooting路径（_actual_troubleshooting_path）。
    # 返回字段：ok（成功）、basis（basis）、faultId（故障标识）、steps（步数）。
    # Coordinate actual troubleshooting path.
    # Return case: a dictionary with ok, basis, faultId, steps.
    # Delegates to _clone.
    def _actual_troubleshooting_path(self):
        return {
            "ok": True,
            "basis": "studentActions",
            "faultId": self.target_fault_id,
            "steps": _clone(self.actual_troubleshooting_steps),
        }

    # 构建初始recommended路径（_build_initial_recommended_path）。
    # 参数 base_path：基础路径。
    # 返回路径：path。
    # 分支条件：action in {'replaceComponent', 'replaceWire'}；满足时执行对应分支。
    # 分支条件：action == 'adjustDisplayConsoleParameter'；满足时执行对应分支。
    # Build initial recommended path.
    # Input base_path: Base path supplied by the caller.
    # Return case: the path value.
    # Updates member state: steps, path[].
    # Delegates to _clone, _arr, path.get.
    # Delegates to _text, step.get, self._path_step_text.
    # Delegates to steps.append, _point_by_code, point.get.
    def _build_initial_recommended_path(self, base_path):
        path = _clone(base_path)
        steps = []
        for step in _arr(path.get("steps")):
            action = _text(step.get("actionType") or step.get("action"))
            if action in {"replaceComponent", "replaceWire"}:
                continue
            if action == "adjustDisplayConsoleParameter":
                component_id = _text(step.get("componentId") or step.get("targetComponentId"))
                parameter = _text(step.get("parameter") or step.get("parameterKey"))
                enriched = {
                    **_clone(step),
                    "index": len(steps) + 1,
                    "rank": len(steps) + 1,
                    "actionType": "adjustDisplayConsoleParameter",
                    "routeRole": "conditionConfiguration",
                    "priority": 96,
                    "recommendationTier": "optimal",
                    "confidence": 0.96,
                    "text": _text(step.get("text")) or self._path_step_text(
                        action,
                        component_id=component_id,
                        parameter=parameter,
                        value=step.get("value"),
                    ),
                }
                steps.append(enriched)
                continue
            point_code = _text(step.get("pointCode"))
            point = _point_by_code(self.troubleshooting.d_matrix, point_code)
            target_id = _text(point.get("channel") or step.get("pointId") or point.get("pointId") or point_code)
            enriched = {
                **_clone(step),
                "index": len(steps) + 1,
                "rank": len(steps) + 1,
                "actionType": "measurePoint",
                "target": {"type": "testPoint", "id": target_id},
                "routeRole": "evidenceCollection",
                "priority": max(60, 88 - (len(steps) * 6)),
                "recommendationTier": "optimal" if not steps else "acceptable",
                "confidence": 0.8,
                "text": _text(step.get("text")) or self._path_step_text(
                    "measurePoint", target={"id": target_id}, point_code=point_code
                ),
            }
            steps.append(enriched)

        for repair_action in self._rank_repair_actions(self._repair_reference_actions()):
            steps.append({
                "index": len(steps) + 1,
                "rank": len(steps) + 1,
                **_clone(repair_action),
            })

        path["basis"] = "initialEvidenceAndFaultModel"
        path["steps"] = steps
        return path

    # 键节点标签面向点（_key_node_label_for_point）。
    # 参数 prefix：prefix。
    # 参数 point_code：点代码。
    # 返回路径：f'{prefix} {point_code} {name}'.strip()。
    # Coordinate key node label for point.
    # Input prefix: Prefix supplied by the caller.
    # Input point_code: Stable diagnostic measurement-point code.
    # Return case: f'{prefix} {point_code} {name}'.strip().
    # Delegates to _point_by_code, _text, point.get.
    def _key_node_label_for_point(self, prefix, point_code):
        point = _point_by_code(self.troubleshooting.d_matrix, point_code)
        name = _text(point.get("name") or point.get("pointName") or point_code, point_code)
        return f"{prefix} {point_code} {name}".strip()

    # Convert authored initial-path key steps into scoring key nodes.
    # 参数 initial_path：初始路径。
    # 返回路径：[]。
    # 返回路径：nodes。
    # 分支条件：not isinstance(initial_path, dict)；满足时执行对应分支。
    # 分支条件：not isinstance(step, dict)；满足时执行对应分支。
    # Build key nodes from initial path.
    # Input initial_path: Initial path supplied by the caller.
    # Return case: an empty list.
    # Return case: the nodes value.
    # Updates member state: seen_node_ids, nodes, node[].
    # Early exit when not isinstance(initial_path, dict): an empty list.
    # Early exit when not nodes: an empty list.
    # Delegates to _arr, initial_path.get, _text.
    # Delegates to step.get, point_type, self._key_node_label_for_point.
    # Delegates to self._path_step_text, supplied_target.get, _clone.
    def _build_key_nodes_from_initial_path(self, initial_path):
        """Convert authored initial-path key steps into scoring key nodes."""
        if not isinstance(initial_path, dict):
            return []

        nodes = []
        seen_node_ids = set()
        for step in _arr(initial_path.get("keySteps")):
            if not isinstance(step, dict):
                continue

            action = _text(step.get("actionType") or step.get("action"))
            if action in {"measure", "measurePoint"}:
                point_code = _text(step.get("pointCode"))
                if (
                    not point_code
                    or point_type(self.troubleshooting.d_matrix, point_code) != "virtual"
                ):
                    continue
                node_id = f"measure-{point_code}"
                node = {
                    "nodeId": node_id,
                    "type": "measurePoint",
                    "pointCode": point_code,
                    "label": _text(step.get("text")) or self._key_node_label_for_point("测量虚拟测点", point_code),
                    "text": _text(step.get("text")) or self._path_step_text(
                        "measurePoint", point_code=point_code
                    ),
                    "score": 0,
                }
            elif action in {"replaceComponent", "replaceWire"}:
                supplied_target = step.get("target") if isinstance(step.get("target"), dict) else {}
                target_id = _text(supplied_target.get("id") or step.get("targetId"))
                target_type = _text(supplied_target.get("type")) or (
                    "wire" if action == "replaceWire" else "component"
                )
                if not target_id or target_type not in {"component", "wire"}:
                    continue
                node_id = f"repair-{target_type}-{target_id}"
                node = {
                    "nodeId": node_id,
                    "type": "repairTarget",
                    "target": {"type": target_type, "id": target_id},
                    "faultIds": _clone(self.target_fault_ids),
                    "label": _text(step.get("targetLabel") or step.get("text")) or (
                        "更换故障线路" if target_type == "wire" else "更换故障组件"
                    ),
                    "text": _text(step.get("text")) or self._path_step_text(
                        action, target={"id": target_id}
                    ),
                    "score": 0,
                }
            elif action == "adjustDisplayConsoleParameter":
                component_id = _text(step.get("componentId") or step.get("targetComponentId"))
                parameter = _text(step.get("parameter") or step.get("parameterKey"))
                if not component_id or not parameter:
                    continue
                node_id = f"condition-{component_id}-{parameter}"
                node = {
                    "nodeId": node_id,
                    "type": "displayConsoleParameter",
                    "target": _clone(step.get("target") or {}),
                    "componentId": component_id,
                    "parameter": parameter,
                    "value": step.get("value"),
                    "label": _text(step.get("text")) or "调整显控台参数",
                    "text": _text(step.get("text")) or self._path_step_text(
                        action,
                        component_id=component_id,
                        parameter=parameter,
                        value=step.get("value"),
                    ),
                    "score": 0,
                }
            else:
                continue

            if node_id not in seen_node_ids:
                seen_node_ids.add(node_id)
                nodes.append(node)

        if not nodes:
            return []

        score_per_node = 12.0 / len(nodes)
        allocated_score = 0.0
        for index, node in enumerate(nodes):
            node_score = (
                12.0 - allocated_score
                if index == len(nodes) - 1
                else _round_score(score_per_node)
            )
            node["score"] = _round_score(node_score)
            allocated_score += node["score"]
        return nodes

    # 构建故障tree键节点集合（_build_fault_tree_key_nodes）。
    # 返回路径：[]。
    # 返回路径：nodes。
    # 分支条件：not isinstance(target_row, dict)；满足时执行对应分支。
    # 分支条件：virtual_cells；满足时执行对应分支。
    # Build fault tree key nodes.
    # Return case: an empty list.
    # Return case: the nodes value.
    # Updates member state: nodes, repair_nodes_by_target[], repair_node[].
    # Updates member state: measurement_node[].
    # Early exit when not isinstance(target_row, dict): an empty list.
    # Delegates to _arr, target_row.get, cell.get.
    # Delegates to _text, point_type, ranked_virtual[].get.
    # Delegates to self._key_node_label_for_point, self._path_step_text, nodes.append.
    def _build_fault_tree_key_nodes(self):
        target_row = self.troubleshooting.target_row
        if not isinstance(target_row, dict):
            return []

        nodes = []
        measurement_node = None
        cells = [
            cell
            for cell in _arr(target_row.get("cells"))
            if cell.get("detectable") and _text(cell.get("pointCode"))
        ]
        virtual_cells = [
            cell
            for cell in cells
            if point_type(self.troubleshooting.d_matrix, _text(cell.get("pointCode"))) == "virtual"
        ]
        if virtual_cells:
            ranked_virtual = sorted(
                virtual_cells,
                key=lambda item: (-self._expected_information_gain(_text(item.get("pointCode"))), _text(item.get("pointCode"))),
            )
            point_code = _text(ranked_virtual[0].get("pointCode"))
            measurement_node = {
                "nodeId": f"measure-{point_code}",
                "type": "measurePoint",
                "pointCode": point_code,
                "label": self._key_node_label_for_point("测量虚拟测点", point_code),
                "text": self._path_step_text("measurePoint", point_code=point_code),
                "score": 0,
            }
            nodes.append(measurement_node)

        edge_ids = {edge.id for edge in self.simulation_session.graph.edges}
        repair_nodes_by_target = {}
        for fault in self.simulation_session.fault_runtime.fault_instances:
            if not bool(fault.get("enabled", True)):
                continue
            fault_id = _text(fault.get("faultId"))
            target_id = _text(fault.get("targetId"))
            if not fault_id or not target_id:
                continue
            if target_id in self.simulation_session.graph.nodes:
                target = {"type": "component", "id": target_id}
                label = "更换故障组件"
            elif target_id in edge_ids:
                target = {"type": "wire", "id": target_id}
                label = "更换故障线路"
            else:
                continue
            target_identity = (target["type"], target["id"])
            repair_node = repair_nodes_by_target.get(target_identity)
            if repair_node is None:
                repair_node = {
                    "nodeId": f"repair-{fault_id}",
                    "type": "repairTarget",
                    "target": target,
                    "faultId": fault_id,
                    "faultIds": [fault_id],
                    "label": label,
                    "text": self._path_step_text(
                        "replaceWire" if target["type"] == "wire" else "replaceComponent",
                        target=target,
                    ),
                    "score": 0,
                }
                repair_nodes_by_target[target_identity] = repair_node
                nodes.append(repair_node)
            elif fault_id not in repair_node["faultIds"]:
                repair_node["faultIds"].append(fault_id)

        repair_nodes = list(repair_nodes_by_target.values())
        measurement_budget = 6.0 if measurement_node and repair_nodes else 12.0 if measurement_node else 0.0
        repair_budget = 12.0 - measurement_budget
        if measurement_node:
            measurement_node["score"] = _round_score(measurement_budget)
        if repair_nodes:
            repair_score = repair_budget / len(repair_nodes)
            allocated_repair_score = 0.0
            for index, repair_node in enumerate(repair_nodes):
                node_score = (
                    repair_budget - allocated_repair_score
                    if index == len(repair_nodes) - 1
                    else _round_score(repair_score)
                )
                repair_node["score"] = _round_score(node_score)
                allocated_repair_score += repair_node["score"]
        return nodes

    # known点observations（_known_point_observations）。
    # 返回路径：observations。
    # 分支条件：point_code and observed in {'normal', 'abnormal'}；满足时执行对应分支。
    # 分支条件：point_code and observed in {'normal', 'abnormal'}；满足时执行对应分支。
    # Coordinate known point observations.
    # Return case: the observations value.
    # Updates member state: observations[].
    # Delegates to _arr, _text, point.get.
    # Delegates to measurement.get.
    def _known_point_observations(self):
        observations = {}
        for point in _arr((self.latest_physical_measurement_snapshot or {}).get("points")):
            point_code = _text(point.get("pointCode"))
            observed = _text(point.get("observed")).lower()
            if point_code and observed in {"normal", "abnormal"}:
                observations[point_code] = observed
        for measurement in self.virtual_measurements:
            point_code = _text(measurement.get("pointCode"))
            observed = _text(measurement.get("observed")).lower()
            if point_code and observed in {"normal", "abnormal"}:
                observations[point_code] = observed
        return observations

    def _enabled_fault_ids(self):
        enabled = {
            _text(fault.get("faultId"))
            for fault in _arr(self.simulation_session.fault_runtime.fault_instances)
            if _text(fault.get("faultId")) and bool(fault.get("enabled", True))
        }
        # Fall back to the matrix only for tasks without runtime instances.
        if self.simulation_session.fault_runtime.fault_instances:
            return enabled
        return {
            _fault_id(row)
            for row in _arr(self.troubleshooting.d_matrix.get("rows"))
            if _fault_id(row)
        }

    # 规范化诊断conditions（_normalize_diagnostic_conditions）。
    # 参数 conditions：conditions。
    # 参数 d_matrix：d矩阵。
    # 返回路径：normalized。
    # 分支条件：not isinstance(raw, dict)；满足时执行对应分支。
    # 分支条件：not key；满足时执行对应分支。
    # Normalize diagnostic conditions.
    # Input conditions: Condition definitions that determine active diagnostic detectability.
    # Input d_matrix: Fault-to-measurement detectability matrix.
    # Return case: the normalized value.
    # Updates member state: options, normalized.
    # Delegates to context.get, _arr, _text.
    # Delegates to raw.get, key.split, option.get.
    # Delegates to options.append, normalized.append, context_values.get.
    @staticmethod
    def _normalize_diagnostic_conditions(conditions, d_matrix):
        context = (d_matrix or {}).get("diagnosticContext") if isinstance(d_matrix, dict) else {}
        context_values = context.get("values") if isinstance(context, dict) and isinstance(context.get("values"), dict) else {}
        normalized = []
        for raw in _arr(conditions):
            if not isinstance(raw, dict):
                continue
            key = _text(raw.get("key"))
            if not key:
                continue
            key_parts = key.split(":", 2)
            component_id = _text(raw.get("componentId")) or (key_parts[1] if len(key_parts) == 3 and key_parts[0] == "component" else "")
            parameter_key = _text(raw.get("parameterKey")) or (key_parts[2] if len(key_parts) == 3 and key_parts[0] == "component" else "")
            options = []
            for option in _arr(raw.get("options")):
                if isinstance(option, dict):
                    value = option.get("value", option.get("id", option.get("key")))
                    label = _text(option.get("label") or option.get("name"), _text(value))
                else:
                    value = option
                    label = _text(option)
                if value is not None and _text(value):
                    options.append({"value": value, "label": label})
            normalized.append({
                "key": key,
                "componentId": component_id,
                "parameterKey": parameter_key,
                "label": _text(raw.get("label"), key),
                "options": options,
                "currentValue": context_values.get(key, raw.get("currentValue")),
            })
        return normalized

    # 当前condition值集合（_current_condition_values）。
    # 返回路径：values。
    # Coordinate current condition values.
    # Return case: the values value.
    # Updates member state: values[].
    # Delegates to _text, condition.get, self.simulation_session.graph.nodes.get.
    # Delegates to node.parameters.get.
    def _current_condition_values(self):
        values = {}
        for condition in self.diagnostic_conditions:
            component_id = _text(condition.get("componentId"))
            parameter_key = _text(condition.get("parameterKey"))
            node = self.simulation_session.graph.nodes.get(component_id) if component_id else None
            values[condition["key"]] = (
                node.parameters.get(parameter_key)
                if node is not None and parameter_key in node.parameters
                else condition.get("currentValue")
            )
        return values

    # condition值集合equal（_condition_values_equal）。
    # 参数 left：左侧。
    # 参数 right：右侧。
    # 返回路径：float(left) == float(right)。
    # 返回路径：str(left) == str(right)。
    # 分支条件：isinstance(left, (int, float)) and (not isinstance(left, bool)) and isinstance(right, (int, float)) and (not isinstance(right, bool))；满足时执行对应分支。
    # Compare diagnostic condition values after normalizing their representations.
    # Input left: Left supplied by the caller.
    # Input right: Right supplied by the caller.
    # Return case: the boolean comparison result.
    # Early exit when isinstance(left, (int, float)) and (not isinstance(left, bool)) and isinstance(right, (int, float)) : the boolean comparison result.
    @staticmethod
    def _condition_values_equal(left, right):
        if isinstance(left, (int, float)) and not isinstance(left, bool) and isinstance(right, (int, float)) and not isinstance(right, bool):
            return float(left) == float(right)
        return str(left) == str(right)

    # condition可检测性（_condition_detectability）。
    # 参数 point：点。
    # 参数 row：行。
    # 参数 values：值集合。
    # 返回路径：None。
    # 返回路径：bool(matching_rules[0].get('detectable'))。
    # 分支条件：not condition_keys；满足时执行对应分支。
    # 分支条件：_text(rule.get('faultId') or rule.get('faultTypeId')) != fault_id；满足时执行对应分支。
    # Coordinate condition detectability.
    # Input point: Measurement-point metadata and endpoint bindings.
    # Input row: Row supplied by the caller.
    # Input values: Values supplied by the caller.
    # Return case: None.
    # Return case: the result of bool.
    # Updates member state: matching_rules.
    # Early exit when not condition_keys: None.
    # Early exit when not matching_rules: None.
    # Delegates to _text, _arr, point.get.
    # Delegates to _fault_id, rule.get, PracticeSession._condition_values_equal.
    # Delegates to values.get, matching_rules.append, matching_rules.sort.
    @staticmethod
    def _condition_detectability(point, row, values):
        condition_keys = [_text(key) for key in _arr(point.get("conditionKeys")) if _text(key)]
        if not condition_keys:
            return None
        fault_id = _fault_id(row)
        matching_rules = []
        for rule in _arr(point.get("detectabilityRules")):
            if _text(rule.get("faultId") or rule.get("faultTypeId")) != fault_id:
                continue
            when = rule.get("when") if isinstance(rule.get("when"), dict) else {}
            if all(key in when and PracticeSession._condition_values_equal(when[key], values.get(key)) for key in condition_keys):
                matching_rules.append(rule)
        if not matching_rules:
            return None
        matching_rules.sort(key=lambda rule: len(rule.get("when") or {}), reverse=True)
        return bool(matching_rules[0].get("detectable"))

    # 矩阵面向当前conditions（_matrix_for_current_conditions）。
    # 参数 matrix：矩阵。
    # 返回路径：matrix。
    # 分支条件：not self.diagnostic_conditions；满足时执行对应分支。
    # 分支条件：not point_code；满足时执行对应分支。
    # Coordinate matrix for current conditions.
    # Input matrix: Matrix supplied by the caller.
    # Return case: the matrix value.
    # Updates member state: cell[], matrix[].
    # Early exit when not self.diagnostic_conditions: the matrix value.
    # Delegates to self._current_condition_values, _arr, matrix.get.
    # Delegates to _point_code, self._condition_detectability, _matrix_cell.
    def _matrix_for_current_conditions(self, matrix):
        if not self.diagnostic_conditions:
            return matrix
        values = self._current_condition_values()
        for point in _arr(matrix.get("points")):
            point_code = _point_code(point)
            if not point_code:
                continue
            for row in _arr(matrix.get("rows")):
                detectable = self._condition_detectability(point, row, values)
                if detectable is None:
                    continue
                cell = _matrix_cell(row, point_code)
                if cell is not None:
                    cell["detectable"] = detectable
                    cell["value"] = 1 if detectable else 0
        matrix["diagnosticContext"] = {
            **(matrix.get("diagnosticContext") if isinstance(matrix.get("diagnosticContext"), dict) else {}),
            "values": values,
        }
        return matrix

    # condition控制器（_condition_controller）。
    # 参数 condition：condition。
    # 返回路径：next((control for control in self.display_console_controls if _text(control.get('targetComponentId') or control.get('componentId')) == component_id an。
    # Coordinate condition controller.
    # Input condition: Condition supplied by the caller.
    # Return case: the result of next.
    # Delegates to _text, condition.get, control.get.
    # Delegates to _arr.
    def _condition_controller(self, condition):
        component_id = _text(condition.get("componentId"))
        parameter_key = _text(condition.get("parameterKey"))
        return next((
            control for control in self.display_console_controls
            if _text(control.get("targetComponentId") or control.get("componentId")) == component_id
            and parameter_key in {_text(key) for key in _arr(control.get("parameterKeys"))}
        ), None)

    # 单个参数condition动作（_single_parameter_condition_action）。
    # 参数 matrix：矩阵。
    # 参数 target_fault_ids：目标故障标识集合。
    # 返回路径：None。
    # 返回路径：actions[0] if actions else None。
    # 分支条件：len(target_fault_ids) != 1 or not self.diagnostic_conditions；满足时执行对应分支。
    # 分支条件：target_row is None；满足时执行对应分支。
    # Coordinate single parameter condition action.
    # Input matrix: Matrix supplied by the caller.
    # Input target_fault_ids: Stable identifiers for target fault.
    # Return case: None.
    # Return case: actions[0] or None.
    # Updates member state: values, option_by_value, actions.
    # Early exit when len(target_fault_ids) != 1 or not self.diagnostic_conditions: None.
    # Early exit when target_row is None: None.
    # Delegates to _arr, matrix.get, _fault_id.
    # Delegates to self._current_condition_values, _text, point.get.
    # Delegates to _point_code, conditions_by_key.get, self._condition_controller.
    def _single_parameter_condition_action(self, matrix, target_fault_ids):
        if len(target_fault_ids) != 1 or not self.diagnostic_conditions:
            return None
        target_row = next((row for row in _arr(matrix.get("rows")) if _fault_id(row) == target_fault_ids[0]), None)
        if target_row is None:
            return None
        conditions_by_key = {condition["key"]: condition for condition in self.diagnostic_conditions}
        current_values = self._current_condition_values()
        candidates = [row for row in _arr(matrix.get("rows")) if _fault_id(row) != _fault_id(target_row)]
        actions = []
        for point in _arr(matrix.get("points")):
            if _text(point.get("pointType")).lower() != "physical":
                continue
            point_code = _point_code(point)
            for condition_key in _arr(point.get("conditionKeys")):
                condition = conditions_by_key.get(_text(condition_key))
                controller = self._condition_controller(condition or {})
                if condition is None or controller is None:
                    continue
                values = list(condition.get("options") or [])
                values.extend(
                    {"value": rule.get("when", {}).get(condition_key), "label": _text(rule.get("when", {}).get(condition_key))}
                    for rule in _arr(point.get("detectabilityRules"))
                    if isinstance(rule.get("when"), dict) and condition_key in rule["when"]
                )
                option_by_value = {}
                for option in values:
                    value = option.get("value") if isinstance(option, dict) else option
                    if value is not None:
                        option_by_value.setdefault(str(value), option)
                before = self._condition_detectability(point, target_row, current_values)
                if before is None:
                    continue
                for value, option in option_by_value.items():
                    if self._condition_values_equal(current_values.get(condition_key), option.get("value") if isinstance(option, dict) else option):
                        continue
                    scenario_values = {**current_values, condition_key: option.get("value") if isinstance(option, dict) else option}
                    after = self._condition_detectability(point, target_row, scenario_values)
                    if after is None or after == before:
                        continue
                    if any(
                        self._condition_detectability(point, row, current_values) == before
                        and self._condition_detectability(point, row, scenario_values) == after
                        for row in candidates
                    ):
                        continue
                    next_value = scenario_values[condition_key]
                    actions.append({
                        "action": "adjustDisplayConsoleParameter",
                        "actionType": "adjustDisplayConsoleParameter",
                        "target": {"type": "displayConsole", "id": _text(controller.get("displayConsoleId") or controller.get("consoleId"))},
                        "componentId": condition["componentId"],
                        "parameter": condition["parameterKey"],
                        "value": next_value,
                        "routeRole": "conditionConfiguration",
                        "priority": 96,
                        "recommendationTier": "optimal",
                        "confidence": 0.96,
                        "reason": f"切换 {condition['label']} 后，物理测点 {point_code} 的前后状态可唯一定位目标故障。",
                        "text": self._path_step_text(
                            "adjustDisplayConsoleParameter",
                            component_id=condition["componentId"],
                            parameter=condition["parameterKey"],
                            value=next_value,
                        ),
                    })
        return actions[0] if actions else None

    # D matrix for faults which are still present after student repairs.
    # 返回路径：self._matrix_for_current_conditions(matrix)。
    # Coordinate current diagnostic matrix.
    # Return case: the result of self._matrix_for_current_conditions.
    # Updates member state: matrix[].
    # Delegates to self._enabled_fault_ids, _clone, _arr.
    # Delegates to matrix.get, _fault_id, self._matrix_for_current_conditions.
    def _current_diagnostic_matrix(self):
        """D matrix for faults which are still present after student repairs."""
        enabled_fault_ids = self._enabled_fault_ids()
        matrix = _clone(self.troubleshooting.d_matrix)
        matrix["rows"] = [
            row for row in _arr(matrix.get("rows"))
            if _fault_id(row) in enabled_fault_ids
        ]
        return self._matrix_for_current_conditions(matrix)

    # 当前目标故障标识集合（_current_target_fault_ids）。
    # 返回路径：[fault_id for fault_id in self.target_fault_ids if fault_id in enabled_fault_ids]。
    # Coordinate current target fault ids.
    # Return case: the collection built from the matching entries.
    # Delegates to self._enabled_fault_ids.
    def _current_target_fault_ids(self):
        enabled_fault_ids = self._enabled_fault_ids()
        if not self.simulation_session.fault_runtime.fault_instances:
            enabled_fault_ids -= self._replaced_fault_ids(a["appliedAction"] for a in self.repair_attempts)
        return [fault_id for fault_id in self.target_fault_ids if fault_id in enabled_fault_ids]

    # 报告目标名称（_report_target_name）。
    # 参数 target_type：目标类型。
    # 参数 target_id：目标标识。
    # 返回路径：_text(node.get('label'), normalized_id)。
    # 返回路径：normalized_id。
    # 分支条件：node.get('kind') == expected_kind and _text(node.get('id')) == normalized_id；满足时执行对应分支。
    # Coordinate report target name.
    # Input target_type: Target type supplied by the caller.
    # Input target_id: Stable identifier for target.
    # Return case: the result of _text.
    # Return case: the normalized id value.
    # Early exit when node.get('kind') == expected_kind and _text(node.get('id')) == normalized_id: the result of _text.
    # Delegates to _text, _arr, self.diagnostic_knowledge_graph.get.
    # Delegates to node.get.
    def _report_target_name(self, target_type, target_id):
        expected_kind = "signalEdge" if target_type == "wire" else "component"
        normalized_id = _text(target_id)
        for node in _arr(self.diagnostic_knowledge_graph.get("nodes")):
            if node.get("kind") == expected_kind and _text(node.get("id")) == normalized_id:
                label = _text(node.get("label"))
                if label and label != normalized_id:
                    return label
        return self._public_target_id(normalized_id)

    def _publish_report_repair_targets(self, evaluation_report):
        """Keep names on student actions and public IDs on recommendations and applied changes."""
        remap_repair_path(evaluation_report.get("initialOptimalPath"), self.device_ids, self.wire_ids)
        for evaluation in _arr(evaluation_report.get("stepEvaluations")):
            remap_repair_step(evaluation.get("systemRecommendedAction"), self.device_ids, self.wire_ids)
            student_action = evaluation.get("studentAction")
            if not isinstance(student_action, dict):
                continue
            if student_action.get("actionType") not in {"replaceComponent", "replaceWire"}:
                continue
            target = student_action.get("target")
            if not isinstance(target, dict):
                continue
            target_type = _text(target.get("type"))
            target_id = _text(target.get("id"))
            if target_type not in {"component", "wire"} or not target_id:
                continue
            student_action["target"] = {
                "type": target_type,
                "name": self._report_target_name(target_type, target_id),
            }
            applied = student_action.get("appliedAction") or {}
            for change in _arr(applied.get("changes")):
                for field in ("targetId", "componentId", "wireId"):
                    if field in change:
                        change[field] = self._public_target_id(change[field])
                if "wireIds" in change:
                    change["wireIds"] = list(dict.fromkeys(self._public_target_id(i) for i in change["wireIds"]))

    def _public_target_id(self, target_id):
        return self.device_ids.get(target_id, self.wire_ids.get(target_id, target_id))

    def _publish_key_node_targets(self, path_evaluation):
        # Scoring is complete. Translate the detached coverage data before the
        # report builder derives missed-target descriptions and coverage flags.
        renamed = {}
        for node in path_evaluation.get("faultTreeKeyNodes", []):
            if node.get("type") != "repairTarget":
                continue
            target = node["target"]
            old_id = target["id"]
            target["id"] = self._public_target_id(old_id)
            if node["nodeId"] == f"repair-{target['type']}-{old_id}":
                new_id = f"repair-{target['type']}-{target['id']}"
                renamed[node["nodeId"]] = new_id
                node["nodeId"] = new_id
        coverage = path_evaluation.get("keyNodeCoverage", {})
        for key in ("coveredNodeIds", "missedNodeIds"):
            coverage[key] = [renamed.get(i, i) for i in coverage.get(key, [])]

    # 连续dynamic路径（_continuous_dynamic_path）。
    # 返回字段：ok（成功）、isolated（isolated）、faultIds（故障标识集合）、remainingCandidateFaultSets（remainingCandidate故障Sets）、steps（步数）、summary（summary）。
    # 返回路径：plan。
    # 返回路径：None。
    # 分支条件：not target_fault_ids or not _arr(matrix.get('rows'))；满足时执行对应分支。
    # Coordinate continuous dynamic path.
    # Return case: a dictionary with ok, isolated, faultIds, remainingCandidateFaultSets, steps, summary.
    # Return case: the plan value.
    # Return case: None.
    # Early exit when not target_fault_ids or not _arr(matrix.get('rows')): a dictionary with ok, isolated, faultIds, remainingCandidateFaultSets, steps, summary.
    # Delegates to self._current_target_fault_ids, self._current_diagnostic_matrix, _arr.
    # Delegates to matrix.get, build_multi_fault_troubleshooting_plan, self._known_point_observations.
    def _continuous_dynamic_path(self):
        target_fault_ids = self._current_target_fault_ids()
        matrix = self._current_diagnostic_matrix()
        if not target_fault_ids or not _arr(matrix.get("rows")):
            return {
                "ok": True,
                "isolated": True,
                "faultIds": target_fault_ids,
                "remainingCandidateFaultSets": [[]],
                "steps": [],
                "summary": "目标故障均已通过实践操作清除。",
            }
        try:
            plan = build_multi_fault_troubleshooting_plan(
                matrix,
                target_fault_ids,
                observations=self._known_point_observations(),
                max_faults=self.max_candidate_fault_count,
                max_steps=4,
                model_graph=self.model_graph,
            )
            return plan
        except SimulationBackendError:
            # Keep the legacy recommendation engine available for incomplete
            # older task packages that do not contain a usable D matrix.
            return None

    # 连续路径下一动作集合（_continuous_path_next_actions）。
    # 参数 path：路径。
    # 返回路径：[]。
    # 返回路径：[{'actionType': 'measurePoint', 'target': {'type': 'testPoint', 'id': _text(point.get('channel') or step.get('pointId') or point_code)}, 'pointCode': 。
    # 返回路径：[result]。
    # 分支条件：not isinstance(path, dict)；满足时执行对应分支。
    # 分支条件：step is None；满足时执行对应分支。
    # Coordinate continuous path next actions.
    # Input path: Path supplied by the caller.
    # Return case: an empty list.
    # Return case: a list of 1 entries.
    # Updates member state: result[].
    # Early exit when not isinstance(path, dict): an empty list.
    # Early exit when step is None: an empty list.
    # Early exit when action == 'adjustDisplayConsoleParameter': a list of 1 entries.
    # Delegates to _arr, path.get, _text.
    # Delegates to step.get, _point_by_code, point.get.
    # Delegates to self._path_step_text, _clone, self._safety_prerequisites.
    def _continuous_path_next_actions(self, path):
        if not isinstance(path, dict):
            return []
        step = next((item for item in _arr(path.get("steps")) if isinstance(item, dict)), None)
        if step is None:
            return []
        action = _text(step.get("action"))
        if action == "measure":
            point_code = _text(step.get("pointCode"))
            point = _point_by_code(self.troubleshooting.d_matrix, point_code)
            return [{
                "actionType": "measurePoint",
                "target": {"type": "testPoint", "id": _text(point.get("channel") or step.get("pointId") or point_code)},
                "pointCode": point_code,
                "routeRole": "postRepairRetest" if step.get("purpose") == "postRepairRetest" else "evidenceCollection",
                "expectedState": step.get("expectedState"),
                "expectedInformationGain": 1.0 if step.get("purpose") == "postRepairRetest" else 0.8,
                "priority": 95,
                "recommendationTier": "optimal",
                "confidence": 0.95,
                "reason": _text(step.get("reason") or step.get("expected") or "continuous diagnostic path next measurement"),
                "text": _text(step.get("text")) or self._path_step_text(
                    "measurePoint", point_code=point_code
                ),
            }]
        if action in {"replaceComponent", "replaceWire"}:
            action_type = action
            result = {
                "actionType": action_type,
                "target": {
                    "type": "wire" if action_type == "replaceWire" else "component",
                    "id": _text(step.get("targetId")),
                },
                "faultIds": _clone(_arr(step.get("relatedFaultIds"))),
                "routeRole": "diagnosticIsolation" if step.get("purpose") == "diagnosticIsolation" else "repairAttempt",
                "priority": 94,
                "recommendationTier": "optimal",
                "confidence": 0.95,
                "candidateSupportRatio": 1.0,
                "reason": _text(step.get("text"), "continuous diagnostic path next repair"),
                "text": _text(step.get("text")) or self._path_step_text(
                    action_type, target={"id": _text(step.get("targetId"))}
                ),
            }
            prerequisites = self._safety_prerequisites(action_type)
            if prerequisites:
                result["safetyPrerequisites"] = prerequisites
            return [result]
        if action == "adjustDisplayConsoleParameter":
            return [{
                "actionType": "adjustDisplayConsoleParameter",
                "target": _clone(step.get("target") or {}),
                "componentId": _text(step.get("componentId")),
                "parameter": _text(step.get("parameter")),
                "value": step.get("value"),
                "routeRole": "conditionConfiguration",
                "priority": 96,
                "recommendationTier": "optimal",
                "confidence": 0.96,
                "reason": _text(step.get("reason"), "switch display-console condition and rerun simulation"),
                "text": _text(step.get("text")) or self._path_step_text(
                    "adjustDisplayConsoleParameter",
                    component_id=_text(step.get("componentId")),
                    parameter=_text(step.get("parameter")),
                    value=step.get("value"),
                ),
            }]
        return []

    def _replaced_fault_ids(self, applications):
        """Infer affected faults from the replaced objects, regardless of repair success."""
        replaced = set()
        for application in applications:
            for change in _arr(application.get("changes")):
                if change.get("type") == "component_replaced":
                    replaced.add(("component", change["componentId"]))
                elif change.get("type") == "wire_replaced":
                    for wire_id in change.get("wireIds") or [change["wireId"]]:
                        replaced.add(("wire", wire_id))
        if not replaced:
            return set()
        return {
            fault_id
            for fault_id, relations in self._knowledge_graph_repair_relations_by_fault().items()
            if any((r["target"]["type"], r["target"]["id"]) in replaced for r in relations)
        }

    def _invalidated_virtual_point_codes_from_repair(self, action_application):
        affected_fault_ids = self._replaced_fault_ids([action_application])
        if not affected_fault_ids:
            return []
        affected = {
            code for fault_id in affected_fault_ids
            for code, detectable in self._fault_signatures.get(fault_id, {}).items() if detectable
        }
        for rule in self._mask_rules:
            if affected_fault_ids.intersection(rule["faultIds"]):
                affected.update(rule["pointIds"])
        return sorted(code for code in affected if point_type(self.troubleshooting.d_matrix, code) == "virtual")

    # invalidatevirtualmeasurementsafterrepair（_invalidate_virtual_measurements_after_repair）。
    # 参数 action_application：动作application。
    # 返回路径：[]。
    # 返回路径：invalidated。
    # 分支条件：not invalidated；满足时执行对应分支。
    # Invalidate virtual measurements after repair.
    # Input action_application: Action application supplied by the caller.
    # Return case: an empty list.
    # Return case: the invalidated value.
    # Updates member state: self.virtual_measurements, self.active_d_matrix.
    # Early exit when not invalidated: an empty list.
    # Delegates to self._invalidated_virtual_point_codes_from_repair, _text, measurement.get.
    # Delegates to _clone, self._apply_virtual_measurement_to_active_d_matrix.
    def _invalidate_virtual_measurements_after_repair(self, action_application, changed_keys=()):
        invalidated = self._invalidated_virtual_point_codes_from_repair(action_application)
        if changed_keys:
            invalidated = sorted(set(invalidated) | {
                _point_code(point) for point in _arr(self.troubleshooting.d_matrix.get("points"))
                if changed_keys.intersection(_arr(point.get("conditionKeys")))
                and point_type(self.troubleshooting.d_matrix, _point_code(point)) == "virtual"
            })
        if not invalidated:
            return []
        invalidated_set = set(invalidated)
        self.virtual_measurements = [
            measurement for measurement in self.virtual_measurements
            if _text(measurement.get("pointCode")) not in invalidated_set
        ]
        # The legacy working matrix removes a column after it is measured.
        # Rebuild it so an invalidated virtual point can be selected again.
        self.active_d_matrix = _clone(self.troubleshooting.d_matrix)
        for measurement in self.virtual_measurements:
            self._apply_virtual_measurement_to_active_d_matrix(
                measurement.get("pointCode"), measurement.get("observed")
            )
        return invalidated

    # Legacy fallback when an older task does not provide saved results.
    # 返回路径：self._point_states_from_d_matrix(use_target_when_no_enabled_faults=True)。
    # Coordinate initial point states from d matrix.
    # Return case: the result of self._point_states_from_d_matrix.
    # Delegates to self._point_states_from_d_matrix.
    def _initial_point_states_from_d_matrix(self):
        """Legacy fallback when an older task does not provide saved results."""
        return self._point_states_from_d_matrix(use_target_when_no_enabled_faults=True)

    # Build current normal/abnormal point states from enabled faults and the D matrix.
    # 参数 use_target_when_no_enabled_faults：use目标whenno启用故障集合；默认 False。
    # 返回路径：[point_state(point) for point in points]。
    # 分支条件：not rows and (enabled_fault_ids or use_target_when_no_enabled_faults)；满足时执行对应分支。
    # Coordinate point states from d matrix.
    # Input use_target_when_no_enabled_faults: Use target when no enabled faults supplied by the caller. Defaults to False.
    # Return case: the collection built from the matching entries.
    # Delegates to self._matrix_for_current_conditions, _clone, _text.
    # Delegates to fault.get, _arr, matrix.get.
    # Delegates to _fault_id, point_state.
    def _point_states_from_d_matrix(self, use_target_when_no_enabled_faults=False):
        """Build current normal/abnormal point states from enabled faults and the D matrix."""
        matrix = self._matrix_for_current_conditions(_clone(self.troubleshooting.d_matrix))
        enabled_fault_ids = {
            _text(fault.get("faultId"))
            for fault in self.simulation_session.fault_runtime.fault_instances
            if bool(fault.get("enabled", True)) and _text(fault.get("faultId"))
        }
        rows = [
            row for row in _arr(matrix.get("rows"))
            if _fault_id(row) in enabled_fault_ids
        ]
        if not rows and (enabled_fault_ids or use_target_when_no_enabled_faults):
            target_row = next(
                (
                    row for row in _arr(matrix.get("rows"))
                    if _fault_id(row) == self.troubleshooting.target_fault_id
                ),
                None,
            )
            rows = [target_row] if target_row is not None else []

        # 点状态（point_state）。
        # 参数 point：点。
        # 返回字段：pointCode（点代码）、observed（observed）。
        # Coordinate point state.
        # Input point: Measurement-point metadata and endpoint bindings.
        # Return case: a dictionary with pointCode, observed.
        # Delegates to _point_code, _matrix_cell.
        def point_state(point):
            point_code = _point_code(point)
            states = [
                bool((_matrix_cell(row, point_code) or {}).get("detectable"))
                for row in rows
                if _matrix_cell(row, point_code) is not None
            ]
            detected = any(states)
            if detected and self._mask_rules:
                detected = _apply_manual_combination_relations(
                    {point_code: True}, [_fault_id(row) for row in rows], self._mask_rules
                )[point_code]
            observed = (
                "abnormal"
                if detected
                else "normal"
                if states or not rows
                else "unknown"
            )
            return {
                "pointCode": point_code,
                "observed": observed,
            }

        points = _arr(matrix.get("points"))
        return [point_state(point) for point in points]

    # d矩阵测量面向点（_d_matrix_measurement_for_point）。
    # 参数 point_code：点代码。
    # 返回字段：pointCode（点代码）、pointId（点标识）、pointName（点名称）、channel（通道）、observed（observed）、source（源）。
    # Coordinate d matrix measurement for point.
    # Input point_code: Stable diagnostic measurement-point code.
    # Return case: a dictionary with pointCode, pointId, pointName, channel, observed, source; unpacked keys retain the base record.
    # Delegates to self._point_states_from_d_matrix, _text, item.get.
    # Delegates to _point_by_code, point.get.
    def _d_matrix_measurement_for_point(self, point_code):
        measurement = next(
            (
                item for item in self._point_states_from_d_matrix()
                if _text(item.get("pointCode")) == _text(point_code)
            ),
            None,
        )
        point = _point_by_code(self.troubleshooting.d_matrix, point_code)
        return {
            "pointCode": _text(point_code),
            "pointId": _text(point.get("pointId")),
            "pointName": _text(point.get("name")),
            "channel": _text(point.get("channel")),
            **(
                {"sourceVectorElementName": _text(point.get("sourceVectorElementName"))}
                if _text(point.get("sourceVectorElementName"))
                else {}
            ),
            **(
                {"targetVectorElementName": _text(point.get("targetVectorElementName"))}
                if _text(point.get("targetVectorElementName"))
                else {}
            ),
            "observed": _text((measurement or {}).get("observed"), "unknown"),
            "source": "d-matrix",
        }

    # 物理快照从d矩阵（_physical_snapshot_from_d_matrix）。
    # 返回字段：source（源）、points（点集合）、abnormalPointCodes（abnormal点Codes）、normalPointCodes（normal点Codes）、unknownPointCodes（unknown点Codes）。
    # Coordinate physical snapshot from d matrix.
    # Return case: a dictionary with source, points, abnormalPointCodes, normalPointCodes, unknownPointCodes.
    # Delegates to self._d_matrix_measurement_for_point, _point_code, _arr.
    # Delegates to self.troubleshooting.d_matrix.get, point_type.
    def _physical_snapshot_from_d_matrix(self):
        points = [
            self._d_matrix_measurement_for_point(_point_code(point))
            for point in _arr(self.troubleshooting.d_matrix.get("points"))
            if point_type(self.troubleshooting.d_matrix, _point_code(point)) == "physical"
        ]
        return {
            "source": "d-matrix",
            "points": points,
            "abnormalPointCodes": [point["pointCode"] for point in points if point["observed"] == "abnormal"],
            "normalPointCodes": [point["pointCode"] for point in points if point["observed"] == "normal"],
            "unknownPointCodes": [point["pointCode"] for point in points if point["observed"] == "unknown"],
        }

    # 初始测量面向点（_initial_measurement_for_point）。
    # 参数 point_code：点代码。
    # 参数 measurement_type：测量类型。
    # 返回字段：pointCode（点代码）、pointId（点标识）、pointName（点名称）、channel（通道）、observed（observed）、source（源）。
    # 返回字段：pointCode（点代码）、pointId（点标识）、pointName（点名称）、channel（通道）、observed（observed）、source（源）。
    # 分支条件：measurement is None；满足时执行对应分支。
    # Coordinate initial measurement for point.
    # Input point_code: Stable diagnostic measurement-point code.
    # Input measurement_type: Measurement type supplied by the caller.
    # Return case: a dictionary with pointCode, pointId, pointName, channel, observed, source.
    # Delegates to _arr, _text, item.get.
    # Delegates to _point_by_code, point.get, measurement.get.
    def _initial_measurement_for_point(self, point_code, measurement_type):
        measurement = next(
            (
                item
                for item in _arr(self.initial_point_states)
                if _text(item.get("pointCode") or item.get("pointId")) == _text(point_code)
            ),
            None,
        )
        if measurement is None:
            point = _point_by_code(self.troubleshooting.d_matrix, point_code)
            return {
                "pointCode": _text(point_code),
                "pointId": _text(point.get("pointId")),
                "pointName": _text(point.get("name")),
                "channel": _text(point.get("channel")),
                "observed": "unknown",
                "source": "initial-point-states",
            }
        observed = _text(measurement.get("observed")).lower()
        return {
            "pointCode": _text(measurement.get("pointCode") or point_code),
            "pointId": _text(measurement.get("pointId")),
            "pointName": _text(measurement.get("pointName")),
            "channel": _text(measurement.get("channel")),
            "observed": observed if observed in {"normal", "abnormal", "unknown"} else "unknown",
            "source": "initial-point-states",
        }

    # 初始物理快照（_initial_physical_snapshot）。
    # 返回字段：source（源）、points（点集合）、abnormalPointCodes（abnormal点Codes）、normalPointCodes（normal点Codes）、unknownPointCodes（unknown点Codes）。
    # Coordinate initial physical snapshot.
    # Return case: a dictionary with source, points, abnormalPointCodes, normalPointCodes, unknownPointCodes.
    # Delegates to self._initial_measurement_for_point, _point_code, _arr.
    # Delegates to self.troubleshooting.d_matrix.get, point_type.
    def _initial_physical_snapshot(self):
        points = [
            self._initial_measurement_for_point(_point_code(point), "physical")
            for point in _arr(self.troubleshooting.d_matrix.get("points"))
            if point_type(self.troubleshooting.d_matrix, _point_code(point)) == "physical"
        ]
        return {
            "source": "initial-point-states",
            "points": points,
            "abnormalPointCodes": [point["pointCode"] for point in points if point["observed"] == "abnormal"],
            "normalPointCodes": [point["pointCode"] for point in points if point["observed"] == "normal"],
            "unknownPointCodes": [point["pointCode"] for point in points if point["observed"] == "unknown"],
        }

    # Apply a measured virtual-point state to the working D matrix.
    # 参数 point_code：点代码。
    # 参数 observed：observed。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：not point_code；满足时执行对应分支。
    # 分支条件：self.max_candidate_fault_count == 1 and normalized_observed in {'normal', 'abnormal'}；满足时执行对应分支。
    # Apply virtual measurement to active d matrix.
    # Input point_code: Stable diagnostic measurement-point code.
    # Input observed: Observed supplied by the caller.
    # Return case: None.
    # Updates member state: self.active_d_matrix[], row[].
    # Early exit when not point_code: None.
    # Delegates to _text, _arr, self.active_d_matrix.get.
    # Delegates to _matrix_cell, _point_code, row.get.
    # Delegates to cell.get.
    def _apply_virtual_measurement_to_active_d_matrix(self, point_code, observed):
        """Apply a measured virtual-point state to the working D matrix."""
        point_code = _text(point_code)
        if not point_code:
            return

        normalized_observed = _text(observed).lower()
        if self.max_candidate_fault_count == 1 and normalized_observed in {"normal", "abnormal"}:
            expected_detectable = normalized_observed == "abnormal"
            self.active_d_matrix["rows"] = [
                row
                for row in _arr(self.active_d_matrix.get("rows"))
                if bool((_matrix_cell(row, point_code) or {}).get("detectable")) == expected_detectable
            ]

        self.active_d_matrix["points"] = [
            point
            for point in _arr(self.active_d_matrix.get("points"))
            if _point_code(point) != point_code
        ]
        for row in _arr(self.active_d_matrix.get("rows")):
            row["cells"] = [
                cell
                for cell in _arr(row.get("cells"))
                if _text(cell.get("pointCode") or cell.get("pointId")) != point_code
            ]

    def _index_diagnostic_knowledge_graph(self):
        data = _knowledge_graph_diagnostic_data(self.diagnostic_knowledge_graph, sparse=True)
        self._knowledge_graph_measurement_points = {_point_code(p): p for p in data["points"]}
        self._fault_constraints = data["constraints"]
        self._mask_rules = [r for r in self._fault_constraints if r["type"] == "masks"]
        self._fault_signatures = data["signatures"]
        if self.diagnostic_conditions:
            values = self._current_condition_values()
            for point in _arr(self.troubleshooting.d_matrix.get("points")):
                if not point.get("conditionKeys"):
                    continue
                code = _point_code(point)
                for row in _arr(self.troubleshooting.d_matrix.get("rows")):
                    detectable = self._condition_detectability(point, row, values)
                    if detectable is not None:
                        self._fault_signatures[_fault_id(row)][code] = detectable
        self._candidate_cache = None

    def _combined_expected_observation(self, candidate_rows, point_code):
        ids = [_fault_id(row) for row in candidate_rows]
        states = [self._fault_signatures[f][point_code] for f in ids if point_code in self._fault_signatures[f]]
        if not states:
            return None
        detected = any(states)
        if detected and self._mask_rules:
            detected = _apply_manual_combination_relations({point_code: True}, ids, self._mask_rules)[point_code]
        return "abnormal" if detected else "normal"

    def _all_candidate_fault_combinations(self):
        return self._candidate_fault_combinations_from_current_evidence({})

    def _normal_after_replacement(self, observations):
        # With no remaining abnormal evidence, allow a useful retest but
        # never reward another speculative replacement.
        return "abnormal" not in observations.values() and any(
            attempt["actionType"] in {"replaceComponent", "replaceWire"}
            for attempt in self.repair_attempts
        )

    def _candidate_fault_combinations_from_current_evidence(self, observations=None):
        if observations is None:
            observations = self._known_point_observations()
        replaced = self._replaced_fault_ids(attempt["appliedAction"] for attempt in self.repair_attempts)
        key = (tuple(sorted(observations.items())), frozenset(replaced), self.max_candidate_fault_count)
        if self._candidate_cache is not None and self._candidate_cache[0] == key:
            return self._candidate_cache[1]

        rows = [
            row for row in _arr(self.troubleshooting.d_matrix.get("rows"))
            if _fault_id(row) and _fault_id(row) not in replaced
        ]
        evidence = {code: value == "abnormal" for code, value in observations.items()}
        candidates = list(iter_fault_combinations(
            rows, self._fault_signatures, evidence, self._fault_constraints, self.max_candidate_fault_count
        ))
        # Keep only the latest evidence state. A contradictory observation
        # must not turn the entire fault catalog back into repair advice.
        self._candidate_cache = (key, candidates)
        return candidates

    # candidate行集合从当前evidence（_candidate_rows_from_current_evidence）。
    # 返回路径：rows。
    # 分支条件：fault_id and fault_id not in seen_fault_ids；满足时执行对应分支。
    # Coordinate candidate rows from current evidence.
    # Return case: the rows value.
    # Updates member state: seen_fault_ids, rows.
    # Delegates to self._candidate_fault_combinations_from_current_evidence, _fault_id, seen_fault_ids.add.
    # Delegates to rows.append.
    def _candidate_rows_from_current_evidence(self):
        rows = []
        seen_fault_ids = set()
        for candidate_rows in self._candidate_fault_combinations_from_current_evidence():
            for row in candidate_rows:
                fault_id = _fault_id(row)
                if fault_id and fault_id not in seen_fault_ids:
                    seen_fault_ids.add(fault_id)
                    rows.append(row)
        return rows

    # candidate故障标识combinations从当前evidence（_candidate_fault_id_combinations_from_current_evidence）。
    # 返回路径：[[_fault_id(row) for row in candidate_rows if _fault_id(row)] for candidate_rows in self._candidate_fault_combinations_from_current_evidence()]。
    # Coordinate candidate fault id combinations from current evidence.
    # Return case: the collection built from the matching entries.
    # Delegates to _fault_id, self._candidate_fault_combinations_from_current_evidence.
    def _candidate_fault_id_combinations_from_current_evidence(self):
        return [
            [_fault_id(row) for row in candidate_rows if _fault_id(row)]
            for candidate_rows in self._candidate_fault_combinations_from_current_evidence()
        ]

    # 展平candidate故障标识集合（_flatten_candidate_fault_ids）。
    # 参数 candidate_fault_combinations：candidate故障combinations。
    # 返回路径：fault_ids。
    # 分支条件：fault_id and fault_id not in fault_ids；满足时执行对应分支。
    # Coordinate flatten candidate fault ids.
    # Input candidate_fault_combinations: Candidate fault combinations supplied by the caller.
    # Return case: the fault ids value.
    # Updates member state: fault_ids.
    # Delegates to fault_ids.append.
    def _flatten_candidate_fault_ids(self, candidate_fault_combinations):
        fault_ids = []
        for candidate_fault_ids in candidate_fault_combinations:
            for fault_id in candidate_fault_ids:
                if fault_id and fault_id not in fault_ids:
                    fault_ids.append(fault_id)
        return fault_ids

    # candidate故障标识集合从当前evidence（_candidate_fault_ids_from_current_evidence）。
    # 返回路径：self._flatten_candidate_fault_ids(self._candidate_fault_id_combinations_from_current_evidence())。
    # Coordinate candidate fault ids from current evidence.
    # Return case: the result of self._flatten_candidate_fault_ids.
    # Delegates to self._flatten_candidate_fault_ids, self._candidate_fault_id_combinations_from_current_evidence.
    def _candidate_fault_ids_from_current_evidence(self):
        return self._flatten_candidate_fault_ids(
            self._candidate_fault_id_combinations_from_current_evidence()
        )

    # 预期information增益（_expected_information_gain）。
    # 参数 point_code：点代码。
    # 参数 candidate_combinations：candidatecombinations；默认 None。
    # 返回路径：0.0。
    # 返回路径：_round_score(min(detectable, non_detectable) * 2 / total)。
    # 已知测点或没有候选故障时，信息增益为零。
    # 分支条件：expected is None；满足时执行对应分支。
    # Estimate the candidate-set information gained by observing the requested point.
    # Input point_code: Stable diagnostic measurement-point code.
    # Input candidate_combinations: Fault combinations compatible with the accumulated evidence. Defaults to None.
    # Return case: 0.0.
    # Return case: the result of _round_score.
    # A retest can distinguish one remaining fault from a healthy system.
    # Early exit when total <= 1 or detectable == 0 or non_detectable == 0: 0.0.
    # Delegates to self._candidate_fault_combinations_from_current_evidence, self._known_point_observations, self._combined_expected_observation.
    # Delegates to _round_score.
    def _expected_information_gain(self, point_code, candidate_combinations=None):
        candidate_combinations = (
            candidate_combinations
            if candidate_combinations is not None
            else self._candidate_fault_combinations_from_current_evidence()
        )
        known = self._known_point_observations()
        if point_code in known or not candidate_combinations:
            return 0.0

        detectable = 0
        # After recovery, a healthy system also predicts a normal retest.
        non_detectable = 1 if self._normal_after_replacement(known) else 0
        for candidate_rows in candidate_combinations:
            expected = self._combined_expected_observation(candidate_rows, point_code)
            if expected is None:
                continue
            if expected == "abnormal":
                detectable += 1
            else:
                non_detectable += 1
        total = detectable + non_detectable
        if total <= 1 or detectable == 0 or non_detectable == 0:
            return 0.0
        return _round_score((min(detectable, non_detectable) * 2) / total)

    # riskcost（_risk_cost）。
    # 参数 risk_level：risk级别。
    # 返回路径：{'none': 0, 'low': 1, 'medium': 2, 'high': 3}.get(_text(risk_level).lower(), 2)。
    # Coordinate risk cost.
    # Input risk_level: Risk level supplied by the caller.
    # Return case: {'none': 0, 'low': 1, 'medium': 2, 'high': 3}.get(_text(risk_level).lower(), 2).
    # Delegates to _text.
    def _risk_cost(self, risk_level):
        return {
            "none": 0,
            "low": 1,
            "medium": 2,
            "high": 3,
        }.get(_text(risk_level).lower(), 2)

    # recommendationtier（_recommendation_tier）。
    # 参数 priority：priority。
    # 返回路径：'optimal'。
    # 返回路径：'acceptable'。
    # 返回路径：'lowValue'。
    # 分支条件：priority >= 80；满足时执行对应分支。
    # 分支条件：priority >= 50；满足时执行对应分支。
    # Coordinate recommendation tier.
    # Input priority: Priority supplied by the caller.
    # Return case: 'optimal'.
    # Return case: 'acceptable'.
    # Return case: 'lowValue'.
    # Early exit when priority >= 80: 'optimal'.
    # Early exit when priority >= 50: 'acceptable'.
    def _recommendation_tier(self, priority):
        if priority >= OPTIMAL_ACTION_PRIORITY:
            return "optimal"
        if priority >= 50:
            return "acceptable"
        return "lowValue"

    # safetyprerequisites（_safety_prerequisites）。
    # 参数 action_type：动作类型。
    # 返回路径：prerequisites。
    # 分支条件：rule.get('requiresPowerOff')；满足时执行对应分支。
    # Coordinate safety prerequisites.
    # Input action_type: Action type supplied by the caller.
    # Return case: the prerequisites value.
    # Updates member state: prerequisites.
    # Delegates to self.rule_engine.rules.get, rule.get, prerequisites.append.
    def _safety_prerequisites(self, action_type):
        rule = self.rule_engine.rules.get(action_type, {})
        prerequisites = []
        if rule.get("requiresPowerOff"):
            prerequisites.append({"type": "powerOff", "required": True})
        return prerequisites

    # safetyprerequisitessatisfied（_safety_prerequisites_satisfied）。
    # 参数 action_record：动作记录。
    # 参数 candidate：candidate。
    # 返回路径：True。
    # 返回路径：False。
    # 分支条件：not prerequisites；满足时执行对应分支。
    # 分支条件：prerequisite.get('type') == 'powerOff' and prerequisite.get('required') and (safety_state.get('powerOff') is not True)；满足时执行对应分支。
    # Coordinate safety prerequisites satisfied.
    # Input action_record: Normalized action together with its operation identity.
    # Input candidate: Candidate supplied by the caller.
    # Return case: True.
    # Return case: False.
    # Early exit when not prerequisites: True.
    # Early exit when prerequisite.get('type') == 'powerOff' and prerequisite.get('required') and (safety_state.get('power: False.
    # Delegates to _arr, candidate.get, action_record.get.
    # Delegates to prerequisite.get, safety_state.get.
    def _safety_prerequisites_satisfied(self, action_record, candidate):
        prerequisites = _arr(candidate.get("safetyPrerequisites"))
        if not prerequisites:
            return True
        safety_state = action_record.get("safetyState") if isinstance(action_record.get("safetyState"), dict) else {}
        for prerequisite in prerequisites:
            if prerequisite.get("type") == "powerOff" and prerequisite.get("required") and safety_state.get("powerOff") is not True:
                return False
        return True

    # 匹配quality评分（_match_quality_score）。
    # 参数 candidate：candidate。
    # 返回路径：('optimal', 1.0)。
    # 返回路径：('acceptable', 0.7)。
    # 返回路径：('lowValue', 0.4)。
    # 分支条件：tier == 'optimal'；满足时执行对应分支。
    # 分支条件：tier == 'acceptable'；满足时执行对应分支。
    # Match quality score.
    # Input candidate: Candidate supplied by the caller.
    # Return case: a tuple containing 'optimal', 1.0.
    # Return case: a tuple containing 'acceptable', 0.7.
    # Return case: a tuple containing 'lowValue', 0.4.
    # Early exit when tier == 'optimal': a tuple containing 'optimal', 1.0.
    # Early exit when tier == 'acceptable': a tuple containing 'acceptable', 0.7.
    # Early exit when tier == 'lowValue': a tuple containing 'lowValue', 0.4.
    # Delegates to candidate.get.
    def _match_quality_score(self, candidate):
        tier = candidate.get("recommendationTier")
        if tier == "optimal":
            return "optimal", 1.0
        if tier == "acceptable":
            return "acceptable", 0.7
        if tier == "lowValue":
            return "lowValue", 0.4
        return "acceptable", 0.7

    # 测量reference动作集合（_measurement_reference_actions）。
    # 返回路径：actions。
    # 分支条件：point_code not in active_point_codes or point_code in measured_codes；满足时执行对应分支。
    # 分支条件：(graph_point_type or point_type(self.active_d_matrix, point_code)) != 'virtual'；满足时执行对应分支。
    # Coordinate measurement reference actions.
    # Return case: the actions value.
    # Updates member state: actions.
    # Delegates to _text, measurement.get, self._candidate_fault_combinations_from_current_evidence.
    # Delegates to _point_code, _arr, self.active_d_matrix.get.
    # Delegates to self._knowledge_graph_measurement_points.items, graph_point.get, point_type.
    def _measurement_reference_actions(self, candidate_combinations=None):
        if candidate_combinations is None:
            candidate_combinations = self._candidate_fault_combinations_from_current_evidence()
        measured_codes = {
            _text(measurement.get("pointCode"))
            for measurement in self.virtual_measurements
            if _text(measurement.get("pointCode"))
        }
        active_point_codes = {
            _point_code(point)
            for point in _arr(self.active_d_matrix.get("points"))
            if _point_code(point)
        }
        actions = []
        for point_code, graph_point in self._knowledge_graph_measurement_points.items():
            if point_code not in active_point_codes or point_code in measured_codes:
                continue
            graph_point_type = _text(graph_point.get("pointType")).lower()
            if (graph_point_type or point_type(self.active_d_matrix, point_code)) != "virtual":
                continue
            if not any(
                point_code in self._fault_signatures[fault_id]
                for candidate_rows in candidate_combinations
                for fault_id in [_fault_id(row) for row in candidate_rows]
            ):
                continue
            point = _point_by_code(self.troubleshooting.d_matrix, point_code)
            target_id = _text(point.get("channel") or point.get("pointId"))
            information_gain = self._expected_information_gain(point_code, candidate_combinations)
            if len(candidate_combinations) <= 1 and not information_gain:
                priority = 45
            else:
                priority = 70 + int(information_gain * 25)
            actions.append({
                "actionType": "measurePoint",
                "target": {"type": "testPoint", "id": target_id},
                "pointCode": point_code,
                "routeRole": "evidenceCollection",
                "expectedInformationGain": information_gain,
                "priority": priority,
                "recommendationTier": self._recommendation_tier(priority),
                "confidence": _round_score(0.55 + (information_gain * 0.4)),
                "reason": "virtual point can reduce remaining uncertainty",
                "text": self._path_step_text("measurePoint", point_code=point_code),
            })
        return actions

    def _repair_action_priority(self, best_measurement_gain, observed_count, support_ratio):
        # Several fault hypotheses can require the same repair.
        if support_ratio == 1:
            return 92, 0.9
        if best_measurement_gain > 0:
            priority = 35 + int(round(35 * support_ratio))
        else:
            priority = 45 + int(round(40 * support_ratio))
        confidence = 0.35 + (0.5 * support_ratio) + (0.05 if observed_count else 0)
        return priority, min(0.9, confidence)

    # 知识图repair关系集合按故障（_knowledge_graph_repair_relations_by_fault）。
    # 返回路径：relations_by_fault。
    # 分支条件：relation.get('type') != 'RESOLVED_BY_REPLACING'；满足时执行对应分支。
    # 分支条件：action_type not in {'replaceComponent', 'replaceWire'}；满足时执行对应分支。
    # Coordinate knowledge graph repair relations by fault.
    # Return case: the relations by fault value.
    # Updates member state: relations_by_fault.
    # Delegates to _arr, self.diagnostic_knowledge_graph.get, relation.get.
    # Delegates to _text, source.get, target.get.
    # Delegates to relations_by_fault.setdefault.
    def _knowledge_graph_repair_relations_by_fault(self):
        relations_by_fault = {}
        graph_node_ids = set(self.simulation_session.graph.nodes)
        graph_edge_ids = {edge.id for edge in self.simulation_session.graph.edges}
        for relation in _arr(self.diagnostic_knowledge_graph.get("relations")):
            if relation.get("type") != "RESOLVED_BY_REPLACING":
                continue
            source = relation.get("source") if isinstance(relation.get("source"), dict) else {}
            target = relation.get("target") if isinstance(relation.get("target"), dict) else {}
            fault_id = _text(source.get("id"))
            target_id = _text(target.get("id"))
            target_kind = _text(target.get("kind"))
            action_type = _text(relation.get("action"))
            if action_type not in {"replaceComponent", "replaceWire"}:
                action_type = "replaceWire" if target_kind == "signalEdge" else "replaceComponent"
            if action_type == "replaceComponent":
                target_type = "component"
                if target_id not in graph_node_ids:
                    continue
            else:
                target_type = "wire"
                if target_id not in graph_edge_ids:
                    continue
            if fault_id and target_id:
                relations_by_fault.setdefault(fault_id, []).append({
                    "actionType": action_type,
                    "target": {"type": target_type, "id": target_id},
                })
        return relations_by_fault

    def _action_identity(self, action):
        kind = action["actionType"]
        target_id = (action.get("target") or {}).get("id")
        if kind == "measurePoint":
            return kind, action.get("pointCode")
        if kind == "replaceComponent":
            return kind, self.device_ids.get(target_id, target_id)
        if kind == "replaceWire":
            return kind, self.wire_ids.get(target_id, target_id)
        if kind == "adjustDisplayConsoleParameter":
            component = action.get("componentId")
            return (kind, self.device_ids.get(component, component), action.get("parameter"), action.get("value"))
        return kind, target_id

    def _candidate_repair_target_support(self, candidate_combinations):
        # Normalize before counting: several faults or backing edges in one
        # hypothesis may all refer to a single replacement.
        relations_by_fault = self._knowledge_graph_repair_relations_by_fault()
        support_by_target = {}
        for candidate_rows in candidate_combinations:
            counted = set()
            for row in candidate_rows:
                fault_id = _fault_id(row)
                for relation in relations_by_fault.get(fault_id, []):
                    identity = self._action_identity(relation)
                    if identity not in support_by_target:
                        support = _clone(relation)
                        if relation["actionType"] == "replaceWire":
                            support["target"]["id"] = identity[1]
                        support.update(faultIds=[], supportingCombinationCount=0)
                        support_by_target[identity] = support
                    support = support_by_target[identity]
                    if identity not in counted:
                        support["supportingCombinationCount"] += 1
                        counted.add(identity)
                    if fault_id not in support["faultIds"]:
                        support["faultIds"].append(fault_id)
        return list(support_by_target.values())

    def _unique_recommendations(self, actions):
        """Merge repeated suggestions within a single evidence state, never across retests."""
        unique = {}
        for action in actions:
            key = self._action_identity(action)
            if key not in unique:
                unique[key] = _clone(action)
                continue
            previous = unique[key]
            best = max((previous, action), key=lambda item: (item.get("priority", 0), item.get("confidence", 0)))
            merged = _clone(best)
            for field in ("faultIds", "safetyPrerequisites"):
                values = []
                for item in (previous, action):
                    for value in _arr(item.get(field)):
                        if value not in values:
                            values.append(_clone(value))
                if values:
                    merged[field] = values
            unique[key] = merged
        return unique.values()

    # repairreference动作集合（_repair_reference_actions）。
    # 返回路径：actions。
    # 分支条件：safety_prerequisites；满足时执行对应分支。
    # Coordinate repair reference actions.
    # Return case: the actions value.
    # Updates member state: action[], actions.
    # Delegates to self._candidate_fault_combinations_from_current_evidence, self._measurement_reference_actions.
    # Delegates to self._known_point_observations, self._candidate_repair_target_support, target_support.get.
    def _repair_reference_actions(self, candidate_combinations=None, measurement_actions=None):
        observations = self._known_point_observations()
        if self._normal_after_replacement(observations):
            return []
        if candidate_combinations is None:
            candidate_combinations = self._candidate_fault_combinations_from_current_evidence(observations)
        if measurement_actions is None:
            measurement_actions = self._measurement_reference_actions(candidate_combinations)
        candidate_count = len(candidate_combinations)
        best_measurement_gain = max(
            (action["expectedInformationGain"] for action in measurement_actions),
            default=0.0,
        )
        observed_count = len(observations)
        actions = []
        targets = self._candidate_repair_target_support(candidate_combinations)
        max_support = max((target["supportingCombinationCount"] for target in targets), default=0)
        for target_support in targets:
            support_count = int(target_support.get("supportingCombinationCount") or 0)
            support_ratio = support_count / candidate_count if candidate_count else 0.0
            priority, confidence = self._repair_action_priority(
                best_measurement_gain,
                observed_count,
                support_ratio,
            )
            # When no measurement can distinguish the remaining hypotheses,
            # equally supported best repairs deserve the same full credit.
            if best_measurement_gain == 0 and support_count == max_support:
                priority = max(priority, OPTIMAL_ACTION_PRIORITY)
            action_type = target_support["actionType"]
            rule = self.rule_engine.rules.get(action_type, {})
            fault_ids = _arr(target_support.get("faultIds"))
            action = {
                "actionType": action_type,
                "target": _clone(target_support["target"]),
                "faultId": fault_ids[0] if fault_ids else "",
                "faultIds": _clone(fault_ids),
                "routeRole": "repairAttempt",
                "candidateSupportRatio": _round_score(support_ratio),
                "supportingCombinationCount": support_count,
                "candidateCombinationCount": candidate_count,
                "priority": priority,
                "recommendationTier": self._recommendation_tier(priority),
                "confidence": _round_score(confidence),
                "timeCostSeconds": rule.get("durationSeconds", 0),
                "riskCost": self._risk_cost(
                    rule.get("riskLevel", "low" if action_type == "replaceWire" else "medium")
                ),
                "reason": (
                    f"knowledge-graph repair target is supported by {support_count} "
                    f"of {candidate_count} candidate fault combinations"
                ),
                "text": self._path_step_text(action_type, target=target_support["target"]),
            }
            safety_prerequisites = self._safety_prerequisites(action_type)
            if safety_prerequisites:
                action["safetyPrerequisites"] = safety_prerequisites
            actions.append(action)
        return actions

    # rankrepair动作集合（_rank_repair_actions）。
    # 参数 actions：动作集合。
    # 返回路径：sorted_actions。
    # Rank repair actions.
    # Input actions: Actions supplied by the caller.
    # Return case: the sorted actions value.
    # Updates member state: action[].
    # Delegates to _clone.
    def _rank_repair_actions(self, actions):
        sorted_actions = sorted(
            self._unique_recommendations(actions),
            key=lambda action: (
                -int(action.get("priority") or 0),
                -float(action.get("confidence") or 0),
                int(action.get("riskCost") or 0),
                int(action.get("timeCostSeconds") or 0),
                _text(action.get("faultId") or (action.get("target") or {}).get("id")),
            ),
        )
        for index, action in enumerate(sorted_actions, start=1):
            action["rank"] = index
        return sorted_actions

    # rankreference动作集合（_rank_reference_actions）。
    # 参数 actions：动作集合。
    # 返回路径：sorted_actions。
    # Rank reference actions.
    # Input actions: Actions supplied by the caller.
    # Return case: the sorted actions value.
    # Updates member state: action[].
    # Delegates to _clone.
    def _rank_reference_actions(self, actions):
        role_order = {"evidenceCollection": 0, "repairAttempt": 1, "recoveryVerification": 2}
        sorted_actions = sorted(
            self._unique_recommendations(actions),
            key=lambda action: (
                -int(action.get("priority") or 0),
                -float(action.get("confidence") or 0),
                int(action.get("riskCost") or 0),
                int(action.get("timeCostSeconds") or 0),
                role_order.get(action.get("routeRole"), 9),
                _text(action.get("pointCode") or action.get("faultId") or (action.get("target") or {}).get("id")),
            ),
        )
        for index, action in enumerate(sorted_actions, start=1):
            action["rank"] = index
        return sorted_actions

    def _build_decision_reference(self):
        """Score measurements and repairs against the same pre-action evidence."""
        observations = self._known_point_observations()
        candidates = self._candidate_fault_combinations_from_current_evidence(observations)
        candidate_fault_combinations = [[_fault_id(row) for row in rows] for rows in candidates]
        measurements = self._measurement_reference_actions(candidates)
        status = "inProgress"
        if self._normal_after_replacement(observations):
            measurements = [item for item in measurements if item["expectedInformationGain"] > 0]
            status = "pendingVerification" if measurements else "resolved"
        repairs = self._repair_reference_actions(candidates, measurements)
        return {
            "basis": "currentEvidenceAndFaultCombinations",
            "diagnosisStatus": status,
            "candidateFaultIds": self._flatten_candidate_fault_ids(candidate_fault_combinations),
            "candidateFaultCombinations": candidate_fault_combinations,
            "observedPointStates": [
                {"pointCode": point_code, "observed": observed}
                for point_code, observed in sorted(observations.items())
            ],
            "recommendedActionSet": self._rank_reference_actions(measurements + repairs),
        }

    def _build_dynamic_reference(self):
        """Attach the answer-dependent path only for status and review."""
        reference = self._build_decision_reference()
        if reference["diagnosisStatus"] != "inProgress":
            # During verification, the review path must not reveal a hidden
            # repair before a student has collected evidence for it.
            actions = reference["recommendedActionSet"]
            reference["nextContinuousAction"] = _clone(actions[0]) if actions else None
            reference["continuousPath"] = {
                "ok": True,
                "isolated": not actions,
                "faultIds": [],
                "remainingCandidateFaultSets": reference["candidateFaultCombinations"] or [[]],
                "steps": [{"index": 1, "action": "measure", "pointCode": actions[0]["pointCode"],
                           "purpose": "postRepairRetest", "text": actions[0]["text"]}] if actions else [],
                "summary": "请复测以确认维修效果。" if actions else "当前证据未显示需要继续维修。",
            }
            return reference
        continuous_path = self._continuous_dynamic_path()
        if continuous_path is not None:
            continuous_actions = self._continuous_path_next_actions(continuous_path)
            reference["continuousPath"] = _clone(continuous_path)
            reference["nextContinuousAction"] = _clone(continuous_actions[0]) if continuous_actions else None
        return reference

    # 匹配dynamicreference（_match_dynamic_reference）。
    # 参数 action_record：动作记录。
    # 参数 reference：reference。
    # 返回字段：matched（matched）、matchType（匹配类型）、matchQuality（匹配Quality）、score（评分）、safetyPrerequisiteSatisfied（safetyPrerequisiteSatisfied）、matchedAction（matched动作）。
    # 返回字段：matched（matched）、matchType（匹配类型）、matchQuality（匹配Quality）、score（评分）、safetyPrerequisiteSatisfied（safetyPrerequisiteSatisfied）、matchedAction（matched动作）。
    # 返回字段：matched（matched）、matchType（匹配类型）、matchQuality（匹配Quality）、score（评分）、safetyPrerequisiteSatisfied（safetyPrerequisiteSatisfied）、matchedAction（matched动作）。
    # 分支条件：candidate.get('actionType') != action_record.get('actionType')；满足时执行对应分支。
    # 分支条件：candidate.get('actionType') == 'measurePoint' and candidate.get('pointCode') == action_record.get('pointCode')；满足时执行对应分支。
    # Match dynamic reference.
    # Input action_record: Normalized action together with its operation identity.
    # Input reference: Reference supplied by the caller.
    # Return case: a dictionary with matched, matchType, matchQuality, score, safetyPrerequisiteSatisfied, matchedAction.
    # Early exit when not safety_satisfied: a dictionary with matched, matchType, matchQuality, score, safetyPrerequisiteSatisfied, matchedAction.
    # Delegates to _arr, reference.get, candidate.get.
    # Delegates to action_record.get, self._match_quality_score, _clone.
    # Delegates to self._safety_prerequisites_satisfied.
    def _match_dynamic_reference(self, action_record, reference):
        for candidate in _arr(reference.get("recommendedActionSet")):
            if candidate.get("actionType") != action_record.get("actionType"):
                continue
            if candidate.get("actionType") == "measurePoint" and candidate.get("pointCode") == action_record.get("pointCode"):
                match_quality, score = self._match_quality_score(candidate)
                return {
                    "matched": True,
                    "matchType": "exactMeasurement",
                    "matchQuality": match_quality,
                    "score": score,
                    "safetyPrerequisiteSatisfied": True,
                    "matchedAction": _clone(candidate),
                }
            if candidate.get("actionType") in {"replaceComponent", "replaceWire"}:
                if self._action_identity(candidate) == self._action_identity(action_record):
                    safety_satisfied = self._safety_prerequisites_satisfied(action_record, candidate)
                    if not safety_satisfied:
                        return {
                            "matched": True,
                            "matchType": "unsafeRepair",
                            "matchQuality": "unsafe",
                            "score": 0.0,
                            "safetyPrerequisiteSatisfied": False,
                            "matchedAction": _clone(candidate),
                        }
                    match_quality, score = self._match_quality_score(candidate)
                    return {
                        "matched": True,
                        "matchType": "exactRepair",
                        "matchQuality": match_quality,
                        "score": score,
                        "safetyPrerequisiteSatisfied": True,
                        "matchedAction": _clone(candidate),
                    }
        return {
            "matched": False,
            "matchType": "unmatched",
            "matchQuality": "unmatched",
            "score": 0.0,
            "safetyPrerequisiteSatisfied": None,
            "matchedAction": None,
        }

    # student动作summary（_student_action_summary）。
    # 参数 action_record：动作记录。
    # 返回路径：summary。
    # 分支条件：action_record.get('operationId')；满足时执行对应分支。
    # 分支条件：action_record.get('pointCode')；满足时执行对应分支。
    # Coordinate student action summary.
    # Input action_record: Normalized action together with its operation identity.
    # Return case: the summary value.
    # Updates member state: summary[].
    # Delegates to action_record.get, _clone.
    def _student_action_summary(self, action_record):
        summary = {
            "actionType": action_record.get("actionType") or "",
            "target": _clone(action_record.get("target") or {}),
        }
        if action_record.get("operationId"):
            summary["operationId"] = action_record.get("operationId")
        if action_record.get("pointCode"):
            summary["pointCode"] = action_record.get("pointCode")
        if action_record.get("faultId"):
            summary["faultId"] = action_record.get("faultId")
        if action_record.get("observed"):
            summary["observed"] = action_record.get("observed")
        if action_record.get("safetyViolation"):
            summary["safetyViolation"] = True
        return summary

    # 追加dynamicreference记录（_append_dynamic_reference_record）。
    # 参数 action_record：动作记录。
    # 参数 reference_before：referencebefore。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Append dynamic reference record.
    # Input action_record: Normalized action together with its operation identity.
    # Input reference_before: Reference before supplied by the caller.
    # Updates member state: self.dynamic_reference_history.
    # Delegates to self.dynamic_reference_history.append, action_record.get, _clone.
    # Delegates to self._student_action_summary, self._match_dynamic_reference, self._build_decision_reference.
    def _append_dynamic_reference_record(self, action_record, reference_before):
        self.dynamic_reference_history.append({
            "stepIndex": len(self.dynamic_reference_history) + 1,
            "operationId": action_record.get("operationId") or f"operation-{len(self.dynamic_reference_history) + 1}",
            "referenceBeforeAction": _clone(reference_before),
            "studentAction": self._student_action_summary(action_record),
            "matchResult": self._match_dynamic_reference(action_record, reference_before),
            "referenceAfterAction": self._build_decision_reference(),
        })

    # 求值路径quality（_evaluate_path_quality）。
    # 返回路径：evaluate_path_quality(actual_troubleshooting_steps=self.actual_troubleshooting_steps, student_actions=self.student_actions, dynamic_reference_history=。
    # Evaluate path quality.
    # Return case: the result of evaluate_path_quality.
    # Delegates to evaluate_path_quality.
    def _evaluate_path_quality(self):
        return evaluate_path_quality(
            actual_troubleshooting_steps=self.actual_troubleshooting_steps,
            student_actions=self.student_actions,
            dynamic_reference_history=self.dynamic_reference_history,
            initial_physical_measurement_snapshot=self.initial_physical_measurement_snapshot,
            fault_tree_key_nodes=self.fault_tree_key_nodes,
        )

    # 初始响应（initial_response）。
    # 返回字段：status（状态）、sessionId（会话标识）、practiceSessionId（实训会话标识）、simulationSessionId（仿真会话标识）、lifecycle（lifecycle）。
    # Coordinate initial response.
    # Return case: a dictionary with status, sessionId, practiceSessionId, simulationSessionId, timeUnit, lifecycle.
    # Updates member state: self.latest_physical_measurement_snapshot, self.initial_physical_measurement_snapshot, self.physical_measurement_snapshots.
    # Delegates to self._initial_physical_snapshot, _clone, self.physical_measurement_snapshots.append.
    # Delegates to self.lifecycle_summary.
    def initial_response(self):
        snapshot = self._initial_physical_snapshot()
        self.latest_physical_measurement_snapshot = _clone(snapshot)
        self.initial_physical_measurement_snapshot = _clone(snapshot)
        self.physical_measurement_snapshots.append(_clone(snapshot))
        return {
            "status": "success",
            "sessionId": self.practice_session_id,
            "practiceSessionId": self.practice_session_id,
            "simulationSessionId": self.simulation_session_id,
            "timeUnit": self.time_unit,
            "lifecycle": self.lifecycle_summary(),
        }

    # 创建动作transaction快照（_create_action_transaction_snapshot）。
    # 返回字段：simulation（仿真）、practice（实训）。
    # Capture the mutable session data needed to roll back a failed practice action.
    # Return case: a dictionary with simulation, practice.
    # Delegates to self.simulation_session.create_state_snapshot, copy.deepcopy.
    def _create_action_transaction_snapshot(self):
        session_fields = (
            "active_d_matrix",
            "student_actions",
            "simulation_action_history",
            "recommended_path_history",
            "actual_troubleshooting_steps",
            "dynamic_reference_history",
            "physical_measurement_snapshots",
            "virtual_measurements",
            "repair_attempts",
            "latest_physical_measurement_snapshot",
            "last_activity_at",
        )
        return {
            "simulation": self.simulation_session.create_state_snapshot(),
            # Reruns replace this read-only trace. Keep it by reference for rollback.
            "latestResult": self._latest_result,
            "practice": {
                field: copy.deepcopy(getattr(self, field))
                for field in session_fields
            },
        }

    # restore动作transaction快照（_restore_action_transaction_snapshot）。
    # 参数 snapshot：快照。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Restore the state captured before an action that did not complete successfully.
    # Input snapshot: Previously captured state to restore or inspect.
    # Delegates to self.simulation_session.restore_state_snapshot, snapshot[].items, setattr.
    # Delegates to copy.deepcopy.
    def _restore_action_transaction_snapshot(self, snapshot):
        self.simulation_session.restore_state_snapshot(snapshot["simulation"])
        self._index_diagnostic_knowledge_graph()
        self._latest_result = snapshot["latestResult"]
        for field, value in snapshot["practice"].items():
            setattr(self, field, copy.deepcopy(value))

    @property
    def latest_simulation_result(self):
        # Keep large traces packed until explicitly requested. Unpacking creates
        # a private object and attaches only this learner's session identifiers.
        if isinstance(self._latest_result, bytes):
            result = self.simulation_scheduler.unpack_trace(self._latest_result, self.simulation_session.run_id)
            result["sessionId"] = self.simulation_session_id
            self._latest_result = result
        return self._latest_result

    def _rerun_and_build_view(self, include_console):
        def build_view(trace):
            view = {"simulationResult": self._build_measurement_result(trace)}
            if include_console:
                view["renderData"] = self._build_display_console_render_data(trace)
            return view

        if self.simulation_scheduler is None:
            trace = self.simulation_session.run_actual_from_zero()
            trace["sessionId"] = self.simulation_session_id
            self._latest_result = trace
            return build_view(trace)

        # Only inputs used by the two renderers belong here. Observation history,
        # repair outcomes and evaluation records are local to the practice session.
        view_inputs = (
            self.time_unit, self.troubleshooting.d_matrix.get("points"), self.connection_bindings,
            self.model_graph.get("nodes"), self.diagnostic_conditions,
            self.display_console_devices if include_console else None,
        )
        self._latest_result, view = self.simulation_scheduler.run(
            self.simulation_session, view_inputs=view_inputs, build_view=build_view
        )
        return view

    # cached操作结果（_cached_operation_result）。
    # 参数 normalized_action：规范化后的动作。
    # 返回路径：None。
    # 返回路径：copy.deepcopy(existing['result'])。
    # 分支条件：not operation_id；满足时执行对应分支。
    # 分支条件：existing is None；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Reuse an earlier result for a repeated operation without applying its effects twice.
    # Input normalized_action: Normalized action supplied by the caller.
    # Return case: None.
    # Return case: the result of copy.deepcopy.
    # Early exit when not operation_id: None.
    # Early exit when existing is None: None.
    # Delegates to normalized_action.get, self.operation_results.get, SimulationBackendError.
    # Delegates to copy.deepcopy.
    # Raises SimulationBackendError('OPERATION_ID_CONFLICT', 'operationId', f'operationId has already been used with a different acti.
    def _cached_operation_result(self, normalized_action):
        operation_id = normalized_action.get("operationId") or ""
        if not operation_id:
            return None
        existing = self.operation_results.get(operation_id)
        if existing is None:
            return None
        if existing["action"] != normalized_action:
            raise SimulationBackendError(
                "OPERATION_ID_CONFLICT",
                "operationId",
                f"operationId has already been used with a different action: {operation_id}",
            )
        return copy.deepcopy(existing["result"])

    # remember操作结果（_remember_operation_result）。
    # 参数 normalized_action：规范化后的动作。
    # 参数 result：结果。
    # 返回路径：result。
    # 分支条件：operation_id；满足时执行对应分支。
    # Coordinate remember operation result.
    # Input normalized_action: Normalized action supplied by the caller.
    # Input result: Result supplied by the caller.
    # Return case: the result value.
    # Updates member state: self.operation_results[].
    # Delegates to normalized_action.get, copy.deepcopy.
    def _remember_operation_result(self, normalized_action, result):
        operation_id = normalized_action.get("operationId") or ""
        if operation_id:
            self.operation_results[operation_id] = {
                "action": copy.deepcopy(normalized_action),
                "result": copy.deepcopy(result),
            }
        return result

    # Resolve a public component ID to its model node instance.
    # 参数 action_record：动作记录。
    # 返回路径：(action_record, requested_module_id)。
    # 返回路径：(resolved_action, resolved_node_id)。
    # 分支条件：not matched_node_ids；满足时执行对应分支。
    # 分支条件：requested_module_id in self.simulation_session.graph.nodes；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Resolve component module target.
    # Input action_record: Normalized action together with its operation identity.
    # Return case: a tuple containing the action record value, the requested module id value.
    # Return case: a tuple containing the resolved action value, the resolved node id value.
    # Updates member state: resolved_action[].
    # Early exit when requested_module_id in self.simulation_session.graph.nodes: a tuple containing the action record value, the requested module id value.
    # Delegates to _text, action_record.get, self.simulation_session.graph.nodes.items.
    # Delegates to _component_module_id, SimulationBackendError, _clone.
    # Raises SimulationBackendError('TARGET_NOT_FOUND', 'target.id', f'component module not found: {requested_module_id}').
    # Raises SimulationBackendError('AMBIGUOUS_COMPONENT_MODULE_ID', 'target.id', f'component module matches multiple nodes: {request.
    def _resolve_component_module_target(self, action_record):
        """Resolve a public component ID to its model node instance.

        Three-dimensional clients identify a component replacement with its
        module ID or declared component ID. The simulator itself still needs the
        executable node ID to disable the matching fault and to evaluate the
        repair, so retain the public ID and rewrite only the runtime action.
        Node IDs remain accepted for existing clients during the transition.
        """
        requested_module_id = _text((action_record.get("target") or {}).get("id"))
        public_match = getattr(self, "node_ids_by_device", {}).get(requested_module_id)
        if public_match == requested_module_id:
            return action_record, public_match
        matched_node_ids = [public_match] if public_match else sorted(
            node_id
            for node_id, node in self.simulation_session.graph.nodes.items()
            if _component_module_id(node) == requested_module_id
        )
        if not matched_node_ids:
            # Backward compatibility for existing practice clients that still
            # send the executable node ID.
            if requested_module_id in self.simulation_session.graph.nodes:
                return action_record, requested_module_id
            raise SimulationBackendError(
                "TARGET_NOT_FOUND",
                "target.id",
                f"component module not found: {requested_module_id}",
            )
        if len(matched_node_ids) > 1:
            raise SimulationBackendError(
                "AMBIGUOUS_COMPONENT_MODULE_ID",
                "target.id",
                f"component module matches multiple nodes: {requested_module_id}",
            )

        resolved_node_id = matched_node_ids[0]
        resolved_action = _clone(action_record)
        resolved_action["target"] = {"type": "component", "id": resolved_node_id}
        resolved_action["targetId"] = resolved_node_id
        resolved_action["componentModuleId"] = requested_module_id
        return resolved_action, resolved_node_id

    # wire端点端口标识（_wire_endpoint_port_id）。
    # 参数 edge：连线。
    # 参数 direction：方向。
    # 返回路径：_text(ports[port_index].get('id'), fallback)。
    # 返回路径：fallback。
    # 分支条件：direction == 'source'；满足时执行对应分支。
    # 分支条件：0 <= port_index < len(ports)；满足时执行对应分支。
    # Coordinate wire endpoint port id.
    # Input edge: Compiled connection joining a source port to a target port.
    # Input direction: Direction supplied by the caller.
    # Return case: the result of _text.
    # Return case: the fallback value.
    # Early exit when 0 <= port_index < len(ports): the result of _text.
    # Delegates to _text, self.simulation_session.graph.nodes.get, ports[].get.
    def _wire_endpoint_port_id(self, edge, direction):
        if direction == "source":
            node_id = _text(edge.source_node_id)
            port_index = edge.source_port_index
            fallback = "output" if port_index == 0 else f"output-{port_index + 1}"
            node = self.simulation_session.graph.nodes.get(node_id)
            ports = tuple(getattr(node, "output_ports", ()) or ()) + tuple(
                getattr(node, "power_output_ports", ()) or ()
            )
        else:
            node_id = _text(edge.target_node_id)
            port_index = edge.target_port_index
            fallback = "input" if port_index == 0 else f"input-{port_index + 1}"
            node = self.simulation_session.graph.nodes.get(node_id)
            ports = tuple(getattr(node, "input_ports", ()) or ()) + tuple(
                getattr(node, "power_input_ports", ()) or ()
            )
        if 0 <= port_index < len(ports):
            return _text(ports[port_index].get("id"), fallback)
        return fallback

    # 解析wire端点目标（_resolve_wire_endpoint_target）。
    # 参数 action_record：动作记录。
    # 返回路径：action_record。
    # 返回路径：resolved_action。
    # 分支条件：not all((_text(action_record.get(field)) for field in endpoint_fields))；满足时执行对应分支。
    # 分支条件：binding_matches；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Resolve wire endpoint target.
    # Input action_record: Normalized action together with its operation identity.
    # Return case: the action record value.
    # Return case: the resolved action value.
    # Updates member state: edge_ids, resolved_action[].
    # Early exit when not all((_text(action_record.get(field)) for field in endpoint_fields)): the action record value.
    # Delegates to _text, action_record.get, edge_ids.append.
    # Delegates to SimulationBackendError, _clone, component_matches.
    # Delegates to self._wire_endpoint_port_id.
    # Raises SimulationBackendError('TARGET_NOT_FOUND', 'sourceComponentId', 'wire binding does not reference an executable edge').
    # Raises SimulationBackendError('TARGET_NOT_FOUND', 'sourceComponentId', f'wire not found for endpoints: {source_component_id}:{s.
    def _resolve_wire_endpoint_target(self, action_record):
        endpoint_fields = (
            "sourceComponentId",
            "sourcePortId",
            "targetComponentId",
            "targetPortId",
        )
        if not all(_text(action_record.get(field)) for field in endpoint_fields):
            # A public wire can span several executable edges. A direct wire
            # replacement must update the same edges as its endpoint form.
            target_id = (action_record.get("target") or {}).get("id")
            if target_id in self.wire_ids:
                public_id = self.wire_ids[target_id]
                edge_ids = [edge.id for edge in self.simulation_session.graph.edges
                            if self.wire_ids.get(edge.id) == public_id]
                if edge_ids:
                    return {**action_record, "targetIds": edge_ids}
            return action_record

        source_component_id = _text(action_record.get("sourceComponentId"))
        source_port_id = _text(action_record.get("sourcePortId"))
        target_component_id = _text(action_record.get("targetComponentId"))
        target_port_id = _text(action_record.get("targetPortId"))

        binding_matches = [
            binding
            for binding in self.connection_bindings
            if binding["sourceDeviceId"] == source_component_id
            and binding["sourcePort"] == source_port_id
            and binding["targetDeviceId"] == target_component_id
            and binding["targetPort"] == target_port_id
        ]
        if binding_matches:
            edge_ids = []
            graph_edge_ids = {edge.id for edge in self.simulation_session.graph.edges}
            for binding in binding_matches:
                for edge_id in binding["backingEdgeIds"]:
                    if edge_id in graph_edge_ids and edge_id not in edge_ids:
                        edge_ids.append(edge_id)
            if not edge_ids:
                raise SimulationBackendError(
                    "TARGET_NOT_FOUND",
                    "sourceComponentId",
                    "wire binding does not reference an executable edge",
                )
            resolved_action = _clone(action_record)
            resolved_action["target"] = {"type": "wire", "id": edge_ids[0]}
            resolved_action["targetId"] = edge_ids[0]
            resolved_action["targetIds"] = edge_ids
            return resolved_action

        # 组件matches（component_matches）。
        # 参数 requested_id：requested标识。
        # 参数 node_id：节点标识。
        # 返回路径：requested_id in {node_id, self._simulation_result_device_id(node_id)}。
        # Coordinate component matches.
        # Input requested_id: Stable identifier for requested.
        # Input node_id: Stable identifier for node.
        # Return case: the boolean comparison result.
        # Delegates to self._simulation_result_device_id.
        def component_matches(requested_id, node_id):
            return requested_id in {node_id, self._simulation_result_device_id(node_id)}

        matches = [
            edge
            for edge in self.simulation_session.graph.edges
            if component_matches(source_component_id, _text(edge.source_node_id))
            and self._wire_endpoint_port_id(edge, "source") == source_port_id
            and component_matches(target_component_id, _text(edge.target_node_id))
            and self._wire_endpoint_port_id(edge, "target") == target_port_id
        ]
        if not matches:
            raise SimulationBackendError(
                "TARGET_NOT_FOUND",
                "sourceComponentId",
                (
                    "wire not found for endpoints: "
                    f"{source_component_id}:{source_port_id} -> {target_component_id}:{target_port_id}"
                ),
            )
        resolved_action = _clone(action_record)
        resolved_action["target"] = {"type": "wire", "id": matches[0].id}
        resolved_action["targetId"] = matches[0].id
        resolved_action["targetIds"] = [edge.id for edge in matches]
        return resolved_action

    # 记录动作（record_action）。
    # 参数 action：动作。
    # 参数 steps：步数；默认 1。
    # 返回路径：cached_result。
    # 返回路径：self._remember_operation_result(normalized_action, result)。
    # 分支条件：not isinstance(action, dict)；满足时执行对应分支。
    # 分支条件：action_record.get('actionType') == 'measurePoint'；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Record action.
    # Input action: Incoming practice action or normalized action record.
    # Input steps: Steps supplied by the caller. Defaults to 1.
    # Return case: the cached result value.
    # Return case: the result of self._remember_operation_result.
    # Updates member state: action_record, action_record[], self.student_actions.
    # Updates member state: self.last_activity_at, self.simulation_action_history, simulation_result[].
    # Updates member state: self.latest_simulation_result, self.latest_physical_measurement_snapshot, self.physical_measurement_snapshots.
    # Early exit when cached_result is not None: the cached result value.
    # Delegates to SimulationBackendError, normalize_practice_action, action_record.get.
    # Delegates to self._resolve_measurement_point_action, self._resolve_wire_endpoint_target, _clone.
    # Delegates to self._cached_operation_result, self._resolve_component_module_target, action_record.setdefault.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'action', 'action must be an object').
    # Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'resourceLimits.maxActions', 'practice action count is outside the a.
    def record_action(self, action, steps=1):
        if not isinstance(action, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "action", "action must be an object")
        action_record = normalize_practice_action(action)
        if action_record.get("actionType") == "measurePoint":
            action_record = self._resolve_measurement_point_action(action_record)
        if action_record.get("actionType") == "replaceWire":
            action_record = self._resolve_wire_endpoint_target(action_record)
        normalized_action = _clone(action_record)
        # 先查 operationId 缓存，再执行有副作用的动作；网络重试不应重复更换或推进仿真。
        cached_result = self._cached_operation_result(normalized_action)
        if cached_result is not None:
            return cached_result
        if len(self.student_actions) >= self.max_actions:
            raise SimulationBackendError(
                "SIMULATION_LIMIT_EXCEEDED",
                "resourceLimits.maxActions",
                "practice action count is outside the allowed range",
            )
        resolved_component_node_id = ""
        if action_record.get("actionType") == "replaceComponent":
            action_record, resolved_component_node_id = self._resolve_component_module_target(action_record)
        action_record.setdefault("recordedAt", time.time())
        reference_before = self._build_decision_reference()
        if action_record.get("actionType") == "measurePoint":
            result = self._record_measure_point_action(action_record, normalized_action, steps, reference_before)
            return self._remember_operation_result(normalized_action, result)

        transaction_snapshot = self._create_action_transaction_snapshot()
        try:
            safety_check = self.rule_engine.evaluate(action_record)
            previous_conditions = self._current_condition_values()
            action_application = self.action_runtime.apply(action_record)
            current_conditions = self._current_condition_values()
            changed_keys = {k for k in current_conditions if previous_conditions.get(k) != current_conditions[k]}
            if changed_keys:
                self._index_diagnostic_knowledge_graph()
            action_record["simulationActionResult"] = _clone(action_application)
            if safety_check.get("safetyViolation"):
                action_record["safetyViolation"] = True
            self.student_actions.append(action_record)
            self.last_activity_at = action_record["recordedAt"]
            self.simulation_action_history.append({
                "index": len(self.simulation_action_history) + 1,
                "operationId": action_record.get("operationId") or f"operation-{len(self.simulation_action_history) + 1}",
                "recordedAt": action_record["recordedAt"],
                "result": _clone(action_application),
            })
            previous_snapshot = _clone(self.latest_physical_measurement_snapshot or {})
            # Every model-changing practice action reruns only the current
            # actual path. Measurement actions return before reaching here.
            view = self._rerun_and_build_view(action_record.get("actionType") in {"replaceComponent", "replaceWire"})
            snapshot = self._physical_snapshot_from_d_matrix()
            repair_effect = compare_physical_snapshots(previous_snapshot, snapshot)
            invalidated_virtual_point_codes = self._invalidate_virtual_measurements_after_repair(action_application, changed_keys)
            self.latest_physical_measurement_snapshot = _clone(snapshot)
            self.physical_measurement_snapshots.append(_clone(snapshot))
            repair_attempt = {
                "operationId": action_record.get("operationId") or f"operation-{len(self.repair_attempts) + 1}",
                "actionType": action_record.get("actionType") or "",
                "target": _clone(action_record.get("target") or {}),
                "faultId": action_record.get("faultId") or "",
                "appliedAction": _clone(action_application),
                "repairEffect": _clone(repair_effect),
                "invalidatedVirtualPointCodes": _clone(invalidated_virtual_point_codes),
            }
            if action_record.get("safetyViolation"):
                repair_attempt["safetyViolation"] = True
            self.repair_attempts.append(repair_attempt)
            action_record["repairEffect"] = _clone(repair_effect)
            action_record["physicalMeasurementSnapshot"] = _clone(snapshot)
            action_record["invalidatedVirtualPointCodes"] = _clone(invalidated_virtual_point_codes)
            self._append_repair_path_step(action_record, action_application, repair_effect)
            self._append_dynamic_reference_record(action_record, reference_before)
            result = {
                "status": "success",
                "sessionId": self.practice_session_id,
                "practiceSessionId": self.practice_session_id,
                "simulationSessionId": self.simulation_session_id,
                "normalizedAction": normalized_action,
                **view,
                **(
                    {"appliedParameters": _clone(action_application.get("changes") or [])}
                    if action_record.get("actionType") == "adjustDisplayConsoleParameter"
                    else {}
                ),
            }
            if resolved_component_node_id:
                # The response includes the resolved target, but retries compare
                # the original normalized request, without response-only fields.
                result["normalizedAction"] = {
                    **normalized_action,
                    "resolvedTarget": {"type": "component", "id": resolved_component_node_id},
                }
            return self._remember_operation_result(normalized_action, result)
        except Exception:
            # 失败动作恢复会话快照，使仿真状态、诊断证据和动作历史保持同一事务边界。
            self._restore_action_transaction_snapshot(transaction_snapshot)
            raise

    # 记录测量点动作（_record_measure_point_action）。
    # 参数 action_record：动作记录。
    # 参数 normalized_action：规范化后的动作。
    # 参数 steps：步数。
    # 参数 reference_before：referencebefore。
    # 返回字段：status（状态）、sessionId（会话标识）、practiceSessionId（实训会话标识）、simulationSessionId（仿真会话标识）、normalizedAction（规范化后的动作）。
    # 分支条件：measured_point_type != 'virtual'；满足时执行对应分支。
    # 分支条件：isinstance(self.latest_simulation_result, dict)；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Record measure point action.
    # Input action_record: Normalized action together with its operation identity.
    # Input normalized_action: Normalized action supplied by the caller.
    # Input steps: Steps supplied by the caller.
    # Input reference_before: Reference before supplied by the caller.
    # Return case: a dictionary with status, sessionId, practiceSessionId, simulationSessionId, normalizedAction.
    # Updates member state: action_record[], self.student_actions, self.last_activity_at.
    # Updates member state: self.virtual_measurements, self.simulation_action_history.
    # Delegates to point_type, action_record.get, SimulationBackendError.
    # Delegates to self._d_matrix_measurement_for_point, self._initial_measurement_for_point, _clone.
    # Delegates to self.student_actions.append, self.virtual_measurements.append, self._apply_virtual_measurement_to_active_d_matrix.
    # Raises SimulationBackendError('INVALID_ACTION_SCHEMA', 'pointCode', 'measurePoint can only be used for virtual measurement poin.
    def _record_measure_point_action(self, action_record, normalized_action, steps, reference_before):
        measured_point_type = point_type(self.troubleshooting.d_matrix, action_record.get("pointCode"))
        if measured_point_type != "virtual":
            raise SimulationBackendError(
                "INVALID_ACTION_SCHEMA",
                "pointCode",
                "measurePoint can only be used for virtual measurement points",
            )
        point_code = action_record.get("pointCode")
        if self._latest_result is not None:
            virtual_measurement = self._d_matrix_measurement_for_point(point_code)
        else:
            virtual_measurement = self._initial_measurement_for_point(point_code, "virtual")
        action_record["observed"] = virtual_measurement["observed"]
        action_record["virtualMeasurement"] = _clone(virtual_measurement)
        self.student_actions.append(action_record)
        self.last_activity_at = action_record["recordedAt"]
        self.virtual_measurements.append(_clone(virtual_measurement))
        self._apply_virtual_measurement_to_active_d_matrix(
            action_record.get("pointCode"),
            virtual_measurement.get("observed"),
        )
        self._append_measurement_path_step(action_record, virtual_measurement)
        self._append_dynamic_reference_record(action_record, reference_before)
        self.simulation_action_history.append({
            "index": len(self.simulation_action_history) + 1,
            "operationId": action_record.get("operationId") or f"operation-{len(self.simulation_action_history) + 1}",
            "recordedAt": action_record["recordedAt"],
            "result": {"status": "measured", "virtualMeasurement": _clone(virtual_measurement)},
        })
        return {
            "status": "success",
            "sessionId": self.practice_session_id,
            "practiceSessionId": self.practice_session_id,
            "simulationSessionId": self.simulation_session_id,
            "normalizedAction": normalized_action,
        }

    # submit（submit）。
    # 参数 payload：载荷。
    # 返回字段：status（状态）、sessionId（会话标识）、practiceSessionId（实训会话标识）、simulationSessionId（仿真会话标识）、evaluationReport（evaluation报告）。
    # 分支条件：not isinstance(payload, dict)；满足时执行对应分支。
    # 分支条件：not isinstance(final_target_inputs, list) or not final_target_inputs；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Submit .
    # Input payload: Incoming request data to validate and process.
    # Return case: a dictionary with status, sessionId, practiceSessionId, simulationSessionId, evaluationReport.
    # Updates member state: submitted_target_ids, canonical_target_by_fault_id, canonical_target_by_submitted_id.
    # Updates member state: final_target_ids, expected_target_ids, self.submitted_at.
    # Updates member state: evaluation_report[].
    # Delegates to SimulationBackendError, payload.get, _text.
    # Delegates to submitted_target_ids.append, _fault_id, _arr.
    # Delegates to self.troubleshooting.d_matrix.get, self.diagnostic_knowledge_graph.get, relation.get.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'submission', 'submission must be an object').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'finalTargetIds', 'finalTargetIds must be a non-empty array').
    def submit(self, payload):
        if not isinstance(payload, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "submission", "submission must be an object")
        final_target_inputs = payload.get("finalTargetIds")
        if not isinstance(final_target_inputs, list) or not final_target_inputs:
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "finalTargetIds",
                "finalTargetIds must be a non-empty array",
            )

        submitted_target_ids = []
        for value in final_target_inputs:
            target_id = _text(value)
            if not target_id:
                raise SimulationBackendError(
                    "INVALID_SCHEMA",
                    "finalTargetIds",
                    "each finalTargetIds item must be a non-empty string",
                )
            if target_id not in submitted_target_ids:
                submitted_target_ids.append(target_id)

        rows_by_fault_id = {
            _fault_id(row): row
            for row in _arr(self.troubleshooting.d_matrix.get("rows"))
            if _fault_id(row)
        }
        canonical_target_by_fault_id = {}
        for relation in _arr(self.diagnostic_knowledge_graph.get("relations")):
            if relation.get("type") != "OCCURS_ON":
                continue
            source = relation.get("source") if isinstance(relation.get("source"), dict) else {}
            target = relation.get("target") if isinstance(relation.get("target"), dict) else {}
            fault_id = _text(source.get("id"))
            target_id = _text(target.get("id"))
            if source.get("kind") == "fault" and target_id:
                canonical_target_by_fault_id.setdefault(fault_id, target_id)

        canonical_target_by_submitted_id = {}
        for fault_id, row in rows_by_fault_id.items():
            raw_target_id = _fault_target_id(row)
            canonical_target_id = self._public_target_id(canonical_target_by_fault_id.get(fault_id, raw_target_id))
            if raw_target_id and canonical_target_id:
                canonical_target_by_submitted_id.setdefault(raw_target_id, canonical_target_id)
                canonical_target_by_submitted_id.setdefault(canonical_target_id, canonical_target_id)

        final_target_ids = []
        for submitted_target_id in submitted_target_ids:
            canonical_target_id = canonical_target_by_submitted_id.get(
                submitted_target_id, self._public_target_id(submitted_target_id)
            )
            if canonical_target_id not in final_target_ids:
                final_target_ids.append(canonical_target_id)

        expected_target_ids = []
        for target_fault_id in self.target_fault_ids:
            raw_target_id = _fault_target_id(rows_by_fault_id.get(target_fault_id, {}))
            target_id = self._public_target_id(canonical_target_by_fault_id.get(target_fault_id, raw_target_id))
            if not target_id:
                raise SimulationBackendError(
                    "INVALID_SCHEMA",
                    "dMatrix.rows",
                    f"target fault {target_fault_id} must declare targetNodeId or targetEdgeId for final target scoring",
                )
            if target_id not in expected_target_ids:
                expected_target_ids.append(target_id)

        expected_target_id_set = set(expected_target_ids)
        final_target_id_set = set(final_target_ids)
        matched_target_ids = [target_id for target_id in expected_target_ids if target_id in final_target_id_set]
        missed_target_ids = [target_id for target_id in expected_target_ids if target_id not in final_target_id_set]
        extra_target_ids = [target_id for target_id in final_target_ids if target_id not in expected_target_id_set]
        intersection_count = len(expected_target_id_set & final_target_id_set)
        union_count = len(expected_target_id_set | final_target_id_set)
        set_accuracy = intersection_count / union_count if union_count else 1.0
        precision = intersection_count / len(final_target_id_set) if final_target_id_set else 0.0
        recall = intersection_count / len(expected_target_id_set) if expected_target_id_set else 0.0
        correct = expected_target_id_set == final_target_id_set
        self.submitted_at = time.time()
        self.close("submitted", now=self.submitted_at)
        # 评分采用会话创建到服务端收到最终提交之间的实际经过时间，等待时间也计入。
        # 报告的整秒时长在评分之后生成，避免 1800 秒附近的舍入改变效率档位。
        elapsed_seconds = max(0.0, self.submitted_at - self.started_at)
        path_evaluation = self._evaluate_path_quality()
        scoring_result = evaluate_practice_submission_score(
            correct=correct,
            elapsed_seconds=elapsed_seconds,
            scoring_rules=self.scoring_rules,
            student_actions=self.student_actions,
            path_evaluation=path_evaluation,
            fault_set_accuracy=set_accuracy,
        )
        self._publish_key_node_targets(path_evaluation)
        evaluation_report = build_practice_evaluation_report(
            score=scoring_result["score"],
            grade=scoring_result["grade"],
            score_breakdown=scoring_result["scoreBreakdown"],
            correct=correct,
            expected_target_ids=expected_target_ids,
            final_target_ids=final_target_ids,
            set_accuracy=set_accuracy,
            precision=precision,
            recall=recall,
            matched_target_ids=matched_target_ids,
            missed_target_ids=missed_target_ids,
            extra_target_ids=extra_target_ids,
            initial_optimal_path=self.initial_best_path,
            actual_steps=self.actual_troubleshooting_steps,
            dynamic_reference_history=self.dynamic_reference_history,
            path_evaluation=path_evaluation,
            elapsed_seconds=elapsed_seconds,
            scoring_rules=self.scoring_rules,
        )
        evaluation_report["studentId"] = self.studentid
        evaluation_report["jobId"] = self.jobid
        evaluation_report["submittedAt"] = (
            datetime.fromtimestamp(self.submitted_at, tz=timezone.utc)
            .isoformat()
            .replace("+00:00", "Z")
        )
        evaluation_report["totalDurationSeconds"] = round(elapsed_seconds)
        self._publish_report_repair_targets(evaluation_report)
        return {
            "status": "success",
            "sessionId": self.practice_session_id,
            "practiceSessionId": self.practice_session_id,
            "simulationSessionId": self.simulation_session_id,
            "evaluationReport": evaluation_report,
        }

    # 构建recommendation记录（_build_recommendation_record）。
    # 参数 action_record：动作记录。
    # 返回字段：stepIndex（阶跃索引）、operationId（操作标识）、actionType（动作类型）、recommendedStep（recommended阶跃）、recommendedPath（recommended路径）、actualPointCode（实际点代码）、actualPointId（实际点标识）、observed（observed）、matchedRecommendedStep（matchedRecommended阶跃）。
    # Build recommendation record.
    # Input action_record: Normalized action together with its operation identity.
    # Return case: a dictionary with stepIndex, operationId, actionType, recommendedStep, recommendedPath, actualPointCode, actualPointId, observed, matchedRecommendedStep.
    # Delegates to self.troubleshooting._next_path, before_path.get, _text.
    # Delegates to action_record.get, _clone, recommended_step.get.
    def _build_recommendation_record(self, action_record):
        before_path = self.troubleshooting._next_path()
        recommended_step = before_path["steps"][0] if before_path.get("steps") else None
        actual_point_code = _text(action_record.get("pointCode") or action_record.get("shortName") or action_record.get("pointId"))
        return {
            "stepIndex": len(self.recommended_path_history) + 1,
            "operationId": action_record.get("operationId") or f"operation-{len(self.recommended_path_history) + 1}",
            "actionType": action_record.get("actionType") or "",
            "recommendedStep": _clone(recommended_step),
            "recommendedPath": _clone(before_path),
            "actualPointCode": actual_point_code,
            "actualPointId": action_record.get("pointId"),
            "observed": action_record.get("observed"),
            "matchedRecommendedStep": bool(
                recommended_step and actual_point_code and recommended_step.get("pointCode") == actual_point_code
            ),
        }

    # grade（_grade）。
    # 参数 score：评分。
    # 返回路径：grade_for_score(score)。
    # Coordinate grade.
    # Input score: Score supplied by the caller.
    # Return case: the result of grade_for_score.
    # Delegates to grade_for_score.
    @staticmethod
    def _grade(score):
        return grade_for_score(score)
