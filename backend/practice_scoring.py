# Python 模块：backend/practice_scoring.py。
# 公开定义：round_practice_total_score、calculate_single_step_decision_reasonability_score、calculate_information_gain_score、grade_for_score、evaluate_path_quality、evaluate_practice_submission_score。
# 依赖模块：decimal。
from decimal import Decimal, ROUND_HALF_UP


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


# round评分（_round_score）。
# 参数 value：值。
# 返回路径：round(float(value), 3)。
# Round an individual score component to the precision expected by the report.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of round.
def _round_score(value):
    return round(float(value), 3)


# round实训total评分（round_practice_total_score）。
# 参数 value：值。
# 返回路径：float(Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))。
# Round the final score to two decimals using decimal half-up rounding.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of float.
# Delegates to Decimal.
def round_practice_total_score(value):
    return float(Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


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


# repairidentity（_repair_identity）。
# 参数 step：阶跃。
# 返回路径：(_text(step.get('actionType')), _text(step.get('faultId')), _text(target.get('type')), _text(target.get('id')))。
# Coordinate repair identity.
# Input step: Step supplied by the caller.
# Return case: a tuple containing the result of _text, the result of _text, the result of _text, the result of _text.
# Delegates to step.get, _text, target.get.
def _repair_identity(step):
    target = step.get("target") if isinstance(step.get("target"), dict) else {}
    return (
        _text(step.get("actionType")),
        _text(step.get("faultId")),
        _text(target.get("type")),
        _text(target.get("id")),
    )


# duplicaterepair数量（_duplicate_repair_count）。
# 参数 repairs：repairs。
# 返回路径：duplicate_count。
# 分支条件：identity in seen；满足时执行对应分支。
# Coordinate duplicate repair count.
# Input repairs: Repairs supplied by the caller.
# Return case: the duplicate count value.
# Updates member state: seen.
# Delegates to _repair_identity, seen.add.
def _duplicate_repair_count(repairs):
    seen = set()
    duplicate_count = 0
    for repair in repairs:
        identity = _repair_identity(repair)
        if identity in seen:
            duplicate_count += 1
        else:
            seen.add(identity)
    return duplicate_count


# 阶跃目标（_step_target）。
# 参数 step：阶跃。
# 返回路径：step.get('target') if isinstance(step.get('target'), dict) else {}。
# Coordinate step target.
# Input step: Step supplied by the caller.
# Return case: the result of step.get or a dictionary with .
# Delegates to step.get.
def _step_target(step):
    return step.get("target") if isinstance(step.get("target"), dict) else {}


# covers物理evidence（_covers_physical_evidence）。
# 参数 node：节点。
# 参数 initial_physical_measurement_snapshot：初始物理测量快照。
# 返回路径：False。
# 返回路径：True。
# 分支条件：not point_code；满足时执行对应分支。
# 分支条件：_text(point.get('pointCode')) == point_code and observed in {'normal', 'abnormal'}；满足时执行对应分支。
# Coordinate covers physical evidence.
# Input node: Node supplied by the caller.
# Input initial_physical_measurement_snapshot: Initial physical measurement snapshot supplied by the caller.
# Return case: False.
# Return case: True.
# Early exit when not point_code: False.
# Early exit when _text(point.get('pointCode')) == point_code and observed in {'normal', 'abnormal'}: True.
# Delegates to _text, node.get, _arr.
# Delegates to point.get.
def _covers_physical_evidence(node, initial_physical_measurement_snapshot):
    point_code = _text(node.get("pointCode"))
    if not point_code:
        return False
    for point in _arr((initial_physical_measurement_snapshot or {}).get("points")):
        observed = _text(point.get("observed")).lower()
        if _text(point.get("pointCode")) == point_code and observed in {"normal", "abnormal"}:
            return True
    return False


# covers测量点（_covers_measure_point）。
# 参数 node：节点。
# 参数 steps：步数。
# 返回路径：bool(point_code and any((step.get('actionType') == 'measurePoint' and _text(step.get('pointCode')) == point_code for step in steps)))。
# Coordinate covers measure point.
# Input node: Node supplied by the caller.
# Input steps: Steps supplied by the caller.
# Return case: the result of bool.
# Delegates to _text, node.get, step.get.
def _covers_measure_point(node, steps):
    point_code = _text(node.get("pointCode"))
    return bool(point_code and any(
        step.get("actionType") == "measurePoint"
        and _text(step.get("pointCode")) == point_code
        for step in steps
    ))


# coversrepair目标（_covers_repair_target）。
# 参数 node：节点。
# 参数 steps：步数。
# 返回路径：True。
# 返回路径：False。
# 分支条件：step.get('actionType') not in {'replaceComponent', 'replaceWire'}；满足时执行对应分支。
# 分支条件：_text(target.get('type')) != _text(expected_target.get('type'))；满足时执行对应分支。
# Coordinate covers repair target.
# Input node: Node supplied by the caller.
# Input steps: Steps supplied by the caller.
# Return case: True.
# Return case: False.
# Delegates to node.get, step.get, _step_target.
# Delegates to _text, target.get, expected_target.get.
def _covers_repair_target(node, steps):
    expected_target = node.get("target") if isinstance(node.get("target"), dict) else {}
    for step in steps:
        if step.get("actionType") not in {"replaceComponent", "replaceWire"}:
            continue
        target = _step_target(step)
        if _text(target.get("type")) != _text(expected_target.get("type")):
            continue
        if _text(target.get("id")) != _text(expected_target.get("id")):
            continue
        return True
    return False


# covers显示控制台参数（_covers_display_console_parameter）。
# 参数 node：节点。
# 参数 steps：步数。
# 返回路径：True。
# 返回路径：False。
# 分支条件：step.get('actionType') != 'adjustDisplayConsoleParameter'；满足时执行对应分支。
# 分支条件：_text(step.get('componentId')) != expected_component_id；满足时执行对应分支。
# Coordinate covers display console parameter.
# Input node: Node supplied by the caller.
# Input steps: Steps supplied by the caller.
# Return case: True.
# Return case: False.
# Early exit when expected_value is None or parameters.get(expected_parameter) == expected_value: True.
# Delegates to _text, node.get, step.get.
# Delegates to parameters.get.
def _covers_display_console_parameter(node, steps):
    expected_component_id = _text(node.get("componentId"))
    expected_parameter = _text(node.get("parameter"))
    expected_value = node.get("value")
    for step in steps:
        if step.get("actionType") != "adjustDisplayConsoleParameter":
            continue
        if _text(step.get("componentId")) != expected_component_id:
            continue
        parameters = step.get("parameters") if isinstance(step.get("parameters"), dict) else {}
        if expected_parameter not in parameters:
            continue
        if expected_value is None or parameters.get(expected_parameter) == expected_value:
            return True
    return False


# 求值键节点coverage（_evaluate_key_node_coverage）。
# 参数 fault_tree_key_nodes：故障tree键节点集合。
# 参数 steps：步数。
# 参数 initial_physical_measurement_snapshot：初始物理测量快照。
# 返回字段：score（评分）、maxScore（最大值评分）、coveredNodeIds（covered节点标识集合）、missedNodeIds（missed节点标识集合）。
# 分支条件：node_type == 'physicalEvidence'；满足时执行对应分支。
# 分支条件：node_type == 'measurePoint'；满足时执行对应分支。
# Evaluate key node coverage.
# Input fault_tree_key_nodes: Fault tree key nodes supplied by the caller.
# Input steps: Steps supplied by the caller.
# Input initial_physical_measurement_snapshot: Initial physical measurement snapshot supplied by the caller.
# Return case: a dictionary with score, maxScore, coveredNodeIds, missedNodeIds.
# Updates member state: covered_node_ids, missed_node_ids.
# Delegates to _arr, _text, node.get.
# Delegates to _covers_physical_evidence, _covers_measure_point, _covers_repair_target.
# Delegates to _covers_display_console_parameter, covered_node_ids.append, missed_node_ids.append.
def _evaluate_key_node_coverage(fault_tree_key_nodes, steps, initial_physical_measurement_snapshot):
    nodes = _arr(fault_tree_key_nodes)
    covered_node_ids = []
    missed_node_ids = []
    score = 0
    max_score = 0
    for node in nodes:
        node_id = _text(node.get("nodeId"))
        node_score = float(node.get("score") or 0)
        max_score += node_score
        node_type = node.get("type")
        if node_type == "physicalEvidence":
            covered = _covers_physical_evidence(node, initial_physical_measurement_snapshot)
        elif node_type == "measurePoint":
            covered = _covers_measure_point(node, steps)
        elif node_type == "repairTarget":
            covered = _covers_repair_target(node, steps)
        elif node_type == "displayConsoleParameter":
            covered = _covers_display_console_parameter(node, steps)
        else:
            covered = False
        if covered:
            score += node_score
            covered_node_ids.append(node_id)
        else:
            missed_node_ids.append(node_id)
    return {
        "score": _round_score(min(12, score)),
        "maxScore": _round_score(min(12, max_score)),
        "coveredNodeIds": covered_node_ids,
        "missedNodeIds": missed_node_ids,
    }


# 路径efficiency评分（_path_efficiency_score）。
# 参数 ineffective_repairs：ineffectiverepairs。
# 参数 repairs：repairs。
# 参数 unmatched_count：unmatched数量。
# 返回路径：max(0, 8 - min(8, deductions))。
# Coordinate path efficiency score.
# Input ineffective_repairs: Ineffective repairs supplied by the caller.
# Input repairs: Repairs supplied by the caller.
# Input unmatched_count: Unmatched count supplied by the caller.
# Return case: the result of max.
# Delegates to _duplicate_repair_count.
def _path_efficiency_score(ineffective_repairs, repairs, unmatched_count):
    deductions = (len(ineffective_repairs) * 2) + _duplicate_repair_count(repairs) + unmatched_count
    return max(0, 8 - min(8, deductions))


# 规范化后的匹配评分（_normalized_match_score）。
# 参数 entry：条目。
# 返回路径：0.0。
# 返回路径：max(0.0, min(1.0, score))。
# 分支条件：not isinstance(match_result, dict)；满足时执行对应分支。
# Coordinate normalized match score.
# Input entry: Entry supplied by the caller.
# Return case: 0.0.
# Return case: the result of max.
# Early exit when not isinstance(match_result, dict): 0.0.
# Delegates to entry.get, match_result.get.
def _normalized_match_score(entry):
    match_result = entry.get("matchResult") if isinstance(entry, dict) else {}
    if not isinstance(match_result, dict):
        return 0.0
    try:
        score = float(match_result.get("score") or 0)
    except (TypeError, ValueError):
        score = 0.0
    return max(0.0, min(1.0, score))


# 计算单个阶跃decisionreasonability评分（calculate_single_step_decision_reasonability_score）。
# 参数 dynamic_reference_history：dynamicreference历史。
# 返回字段：metric（metric）、score（评分）、maxScore（最大值评分）、stepCount（阶跃数量）、averageDecisionScore（averageDecision评分）、stepScores（阶跃Scores）。
# 分支条件：not isinstance(match_result, dict)；满足时执行对应分支。
# Calculate single step decision reasonability score.
# Input dynamic_reference_history: Dynamic reference history supplied by the caller.
# Return case: a dictionary with metric, score, maxScore, stepCount, averageDecisionScore, stepScores.
# Updates member state: step_scores.
# Delegates to _arr, entry.get, _normalized_match_score.
# Delegates to step_scores.append, match_result.get, _round_score.
def calculate_single_step_decision_reasonability_score(dynamic_reference_history):
    step_scores = []
    for entry in _arr(dynamic_reference_history):
        match_result = entry.get("matchResult") if isinstance(entry, dict) else {}
        if not isinstance(match_result, dict):
            match_result = {}
        decision_score = _normalized_match_score(entry)
        step_scores.append({
            "stepIndex": entry.get("stepIndex"),
            "operationId": entry.get("operationId") or "",
            "matched": bool(match_result.get("matched")),
            "matchQuality": match_result.get("matchQuality") or "unmatched",
            "decisionScore": _round_score(decision_score),
        })

    step_count = len(step_scores)
    raw_average_decision_score = (
        sum(item["decisionScore"] for item in step_scores) / step_count
        if step_count
        else 0
    )
    average_decision_score = _round_score(raw_average_decision_score)
    return {
        "metric": "singleStepDecisionReasonability",
        "score": _round_score(INFORMATION_GAIN_SCORE * raw_average_decision_score),
        "maxScore": INFORMATION_GAIN_SCORE,
        "stepCount": step_count,
        "averageDecisionScore": average_decision_score,
        "stepScores": step_scores,
    }


# 计算information增益评分（calculate_information_gain_score）。
# 参数 dynamic_reference_history：dynamicreference历史。
# 返回路径：calculate_single_step_decision_reasonability_score(dynamic_reference_history)。
# Calculate information gain score.
# Input dynamic_reference_history: Dynamic reference history supplied by the caller.
# Return case: the result of calculate_single_step_decision_reasonability_score.
# Delegates to calculate_single_step_decision_reasonability_score.
def calculate_information_gain_score(dynamic_reference_history):
    return calculate_single_step_decision_reasonability_score(dynamic_reference_history)


# 模块配置 FAULT_DETECTION_SCORE：故障DETECTION评分。
# 初始化值：30。
FAULT_DETECTION_SCORE = 30
# 模块配置 ROUTE_QUALITY_SCORE：ROUTEQUALITY评分。
# 初始化值：50。
ROUTE_QUALITY_SCORE = 50
# 模块配置 DIAGNOSTIC_TREE_PATH_SCORE：诊断TREE路径评分。
# 初始化值：20。
DIAGNOSTIC_TREE_PATH_SCORE = 20
# 模块配置 INFORMATION_GAIN_SCORE：INFORMATION增益评分。
# 初始化值：30。
INFORMATION_GAIN_SCORE = 30
# 模块配置 EFFICIENCY_SCORE：EFFICIENCY评分。
# 初始化值：5。
EFFICIENCY_SCORE = 5
# 模块配置 SAFETY_SCORE：SAFETY评分。
# 初始化值：15。
SAFETY_SCORE = 15

# 模块配置 ROUTE_QUALITY_BREAKDOWN：ROUTEQUALITYBREAKDOWN。
# 初始化值：{'evidenceCollection': 12, 'pathOrder': 10, 'repairLocalization': 15, 'recoveryVerification': 8, 'operationControl': 5}。
ROUTE_QUALITY_BREAKDOWN = {
    "evidenceCollection": 12,
    "pathOrder": 10,
    "repairLocalization": 15,
    "recoveryVerification": 8,
    "operationControl": 5,
}


# grade面向评分（grade_for_score）。
# 参数 score：评分。
# 返回路径：'优秀'。
# 返回路径：'良好'。
# 返回路径：'中等'。
# 分支条件：score >= 90；满足时执行对应分支。
# 分支条件：score >= 80；满足时执行对应分支。
# Coordinate grade for score.
# Input score: Score supplied by the caller.
# Return case: '优秀'.
# Return case: '良好'.
# Return case: '中等'.
# Return case: '合格'.
# Early exit when score >= 90: '优秀'.
# Early exit when score >= 80: '良好'.
# Early exit when score >= 70: '中等'.
def grade_for_score(score):
    if score >= 90:
        return "优秀"
    if score >= 80:
        return "良好"
    if score >= 70:
        return "中等"
    if score >= 60:
        return "合格"
    return "不合格"


# 求值路径quality（evaluate_path_quality）。
# 参数 actual_troubleshooting_steps：实际troubleshooting步数。
# 参数 student_actions：student动作集合。
# 参数 dynamic_reference_history：dynamicreference历史。
# 参数 initial_physical_measurement_snapshot：初始物理测量快照。
# 参数 fault_tree_key_nodes：故障tree键节点集合；默认 None。
# 返回字段：totalStepCount（total阶跃数量）、measuredVirtualPointCount（measuredVirtual点数量）、componentRepairAttemptCount（组件RepairAttempt数量）、wireRepairAttemptCount（wireRepairAttempt数量）、repairAttemptCount（repairAttempt数量）、effectiveRepairCount（生效的Repair数量）、ineffectiveRepairCount（ineffectiveRepair数量）、safetyViolationCount（safetyViolation数量）、evidenceBeforeFirstRepair（evidenceBefore首个Repair）、dynamicReferenceMatchedCount（dynamicReferenceMatched数量）、dynamicReferenceUnmatchedCount（dynamicReferenceUnmatched数量）、dynamicReferenceMatchScore（dynamicReference匹配评分）。
# 分支条件：quality not in dynamic_quality_counts；满足时执行对应分支。
# 分支条件：repairs；满足时执行对应分支。
# Evaluate path quality.
# Input actual_troubleshooting_steps: Actual troubleshooting steps supplied by the caller.
# Input student_actions: Recorded student actions, including per-action safety violations.
# Input dynamic_reference_history: Dynamic reference history supplied by the caller.
# Input initial_physical_measurement_snapshot: Initial physical measurement snapshot supplied by the caller.
# Input fault_tree_key_nodes: Fault tree key nodes supplied by the caller. Defaults to None.
# Return case: a dictionary with totalStepCount, measuredVirtualPointCount, componentRepairAttemptCount, wireRepairAttemptCount, repairAttemptCount, effectiveRepairCount, ineffectiveRepairCount, safetyViolationCount, evidenceBeforeFirstRepair
# Updates member state: dynamic_quality_counts[].
# Delegates to _arr, step.get, action.get.
# Delegates to entry.get, _round_score, _duplicate_repair_count.
# Delegates to _evaluate_key_node_coverage, calculate_information_gain_score, _path_efficiency_score.
def evaluate_path_quality(
    actual_troubleshooting_steps,
    student_actions,
    dynamic_reference_history,
    initial_physical_measurement_snapshot,
    fault_tree_key_nodes=None,
):
    steps = _arr(actual_troubleshooting_steps)
    measurement_count = sum(1 for step in steps if step.get("actionType") == "measurePoint")
    component_repairs = [step for step in steps if step.get("actionType") == "replaceComponent"]
    wire_repairs = [step for step in steps if step.get("actionType") == "replaceWire"]
    repairs = component_repairs + wire_repairs
    effective_repairs = [step for step in repairs if (step.get("repairEffect") or {}).get("effective")]
    ineffective_repairs = [step for step in repairs if not (step.get("repairEffect") or {}).get("effective")]
    safety_violations = sum(1 for action in _arr(student_actions) if action.get("safetyViolation"))
    first_repair_index = min((step.get("stepIndex", 0) for step in repairs), default=0)
    evidence_before_first_repair = bool(first_repair_index and any(
        step.get("actionType") == "measurePoint" and step.get("stepIndex", 0) < first_repair_index
        for step in steps
    ))
    has_repair = bool(repairs)
    repair_statuses = {(step.get("repairEffect") or {}).get("status") for step in repairs}
    has_recovery_signal = bool({"recovered", "improved"} & repair_statuses)
    dynamic_history = _arr(dynamic_reference_history)
    dynamic_matches = [entry for entry in dynamic_history if (entry.get("matchResult") or {}).get("matched")]
    dynamic_unmatched = [entry for entry in dynamic_history if not (entry.get("matchResult") or {}).get("matched")]
    dynamic_scores = [
        float((entry.get("matchResult") or {}).get("score") or 0)
        for entry in dynamic_history
    ]
    dynamic_score_total = _round_score(sum(dynamic_scores))
    dynamic_average_score = (
        _round_score(dynamic_score_total / len(dynamic_history))
        if dynamic_history
        else 0
    )
    dynamic_match_score = dynamic_average_score
    dynamic_quality_counts = {
        "optimal": 0,
        "acceptable": 0,
        "lowValue": 0,
        "unsafe": 0,
        "unmatched": 0,
    }
    for entry in dynamic_history:
        quality = (entry.get("matchResult") or {}).get("matchQuality") or "unmatched"
        if quality not in dynamic_quality_counts:
            quality = "unmatched"
        dynamic_quality_counts[quality] += 1
    first_repair_dynamic_match = False
    if repairs:
        first_repair_operation_id = next(
            (
                step.get("operationId")
                for step in sorted(repairs, key=lambda item: item.get("stepIndex", 0))
                if step.get("operationId")
            ),
            "",
        )
        first_repair_dynamic_match = any(
            entry.get("operationId") == first_repair_operation_id
            and (entry.get("matchResult") or {}).get("matched")
            and (entry.get("matchResult") or {}).get("matchQuality") != "unsafe"
            for entry in dynamic_history
        )
    physical_evidence_available = bool(
        _arr((initial_physical_measurement_snapshot or {}).get("abnormalPointCodes"))
        or _arr((initial_physical_measurement_snapshot or {}).get("normalPointCodes"))
    )
    evidence_credited = bool(measurement_count) or (has_repair and first_repair_dynamic_match and physical_evidence_available)
    operation_control_deductions = (
        (len(ineffective_repairs) * 2)
        + _duplicate_repair_count(repairs)
        + dynamic_quality_counts["unmatched"]
    )
    key_node_coverage = _evaluate_key_node_coverage(
        fault_tree_key_nodes,
        steps,
        initial_physical_measurement_snapshot,
    )
    information_gain = calculate_information_gain_score(dynamic_history)
    path_efficiency = (
        _path_efficiency_score(
            ineffective_repairs,
            repairs,
            dynamic_quality_counts["unmatched"],
        )
        if steps
        else 0
    )
    diagnostic_tree_path_breakdown = {
        "keyNodeCoverage": key_node_coverage["score"],
        "pathEfficiency": path_efficiency,
    }
    diagnostic_tree_path_score = _round_score(sum(diagnostic_tree_path_breakdown.values()))
    if not steps:
        breakdown = {
            "evidenceCollection": 0,
            "pathOrder": 0,
            "repairLocalization": 0,
            "recoveryVerification": 0,
            "operationControl": 0,
        }
    else:
        breakdown = {
            "evidenceCollection": ROUTE_QUALITY_BREAKDOWN["evidenceCollection"] if evidence_credited else 0,
            "pathOrder": ROUTE_QUALITY_BREAKDOWN["pathOrder"] if (
                not has_repair or evidence_before_first_repair or first_repair_dynamic_match
            ) else 0,
            "repairLocalization": ROUTE_QUALITY_BREAKDOWN["repairLocalization"] if effective_repairs else (
                8 if has_repair and not ineffective_repairs else 0
            ),
            "recoveryVerification": ROUTE_QUALITY_BREAKDOWN["recoveryVerification"] if has_recovery_signal else 0,
            "operationControl": max(
                0,
                ROUTE_QUALITY_BREAKDOWN["operationControl"] - min(
                    ROUTE_QUALITY_BREAKDOWN["operationControl"],
                    operation_control_deductions,
                ),
            ),
        }
    score = sum(breakdown.values())
    score = max(0, min(ROUTE_QUALITY_SCORE, score))
    return {
        "totalStepCount": len(steps),
        "measuredVirtualPointCount": measurement_count,
        "componentRepairAttemptCount": len(component_repairs),
        "wireRepairAttemptCount": len(wire_repairs),
        "repairAttemptCount": len(repairs),
        "effectiveRepairCount": len(effective_repairs),
        "ineffectiveRepairCount": len(ineffective_repairs),
        "safetyViolationCount": safety_violations,
        "evidenceBeforeFirstRepair": evidence_before_first_repair,
        "dynamicReferenceMatchedCount": len(dynamic_matches),
        "dynamicReferenceUnmatchedCount": len(dynamic_unmatched),
        "dynamicReferenceMatchScore": dynamic_match_score,
        "dynamicReferenceScoreTotal": dynamic_score_total,
        "dynamicReferenceAverageScore": dynamic_average_score,
        "dynamicReferenceOptimalCount": dynamic_quality_counts["optimal"],
        "dynamicReferenceAcceptableCount": dynamic_quality_counts["acceptable"],
        "dynamicReferenceLowValueCount": dynamic_quality_counts["lowValue"],
        "dynamicReferenceUnsafeCount": dynamic_quality_counts["unsafe"],
        "faultTreeKeyNodes": _clone(_arr(fault_tree_key_nodes)),
        "keyNodeCoverage": key_node_coverage,
        "diagnosticTreePathBreakdown": diagnostic_tree_path_breakdown,
        "diagnosticTreePathScore": min(DIAGNOSTIC_TREE_PATH_SCORE, diagnostic_tree_path_score),
        "informationGain": information_gain,
        "informationGainScore": information_gain["score"],
        "routeQualityBreakdown": breakdown,
        "routeQualityScore": score,
    }


# 求值实训submission评分（evaluate_practice_submission_score）。
# 参数 correct：correct。
# 参数 elapsed_seconds：elapsedseconds。
# 参数 scoring_rules：评分rules。
# 参数 student_actions：student动作集合。
# 参数 path_evaluation：路径evaluation。
# 参数 fault_set_accuracy：故障集合accuracy；默认 None。
# 返回字段：score（评分）、grade（grade）、scoreBreakdown（评分Breakdown）、deductions（deductions）。
# 分支条件：diagnostic_tree_path is None；满足时执行对应分支。
# 分支条件：information_gain is None；满足时执行对应分支。
# Combine localization, diagnostic path, decisions, elapsed time and safety into the practice score.
# Input correct: Whether the final submitted target set exactly matches the expected set.
# Input elapsed_seconds: Server-measured wall-clock seconds elapsed since the practice session began.
# Input scoring_rules: Optional scoring overrides; missing settings use the platform defaults.
# Input student_actions: Recorded student actions, including per-action safety violations.
# Input path_evaluation: Diagnostic path metrics computed before final scoring.
# Input fault_set_accuracy: Intersection-over-union accuracy for the selected fault targets. Defaults to None.
# Return case: a dictionary with score, grade, scoreBreakdown, deductions.
# Updates member state: deductions.
# Delegates to safe_path_evaluation.get, _arr, action.get.
# Delegates to scoring_config.get, _round_score, round_practice_total_score.
# Delegates to Decimal, score_breakdown.values, deductions.append.
def evaluate_practice_submission_score(
    correct,
    elapsed_seconds,
    scoring_rules,
    student_actions,
    path_evaluation,
    fault_set_accuracy=None,
):
    scoring_config = scoring_rules if isinstance(scoring_rules, dict) else {}
    safe_path_evaluation = path_evaluation if isinstance(path_evaluation, dict) else {}
    route_quality_score = float(safe_path_evaluation.get("routeQualityScore") or 0)
    diagnostic_tree_path = safe_path_evaluation.get("diagnosticTreePathScore")
    if diagnostic_tree_path is None:
        diagnostic_tree_path = min(DIAGNOSTIC_TREE_PATH_SCORE, route_quality_score * DIAGNOSTIC_TREE_PATH_SCORE / ROUTE_QUALITY_SCORE)
    information_gain = safe_path_evaluation.get("informationGainScore")
    if information_gain is None:
        information_gain = min(INFORMATION_GAIN_SCORE, route_quality_score * INFORMATION_GAIN_SCORE / ROUTE_QUALITY_SCORE)
    safety_violations = sum(1 for action in _arr(student_actions) if action.get("safetyViolation"))
    safety = max(0, SAFETY_SCORE - (safety_violations * 5))
    # 用时评分只有两档：不超过阈值得 5 分，超过后固定为 2.5 分。
    # 阈值默认 1800 秒；任务显式传入 fullEfficiencySeconds 时优先采用任务配置。
    # 此处比较服务端原始秒数，不能先对报告中的展示时长取整再判断边界。
    efficiency = EFFICIENCY_SCORE if elapsed_seconds <= float(scoring_config.get("fullEfficiencySeconds", 1800)) else EFFICIENCY_SCORE / 2
    if fault_set_accuracy is None:
        normalized_fault_set_accuracy = 1.0 if correct else 0.0
    else:
        try:
            normalized_fault_set_accuracy = float(fault_set_accuracy)
        except (TypeError, ValueError):
            normalized_fault_set_accuracy = 0.0
        normalized_fault_set_accuracy = max(0.0, min(1.0, normalized_fault_set_accuracy))
    fault_detection = _round_score(FAULT_DETECTION_SCORE * normalized_fault_set_accuracy)
    score_breakdown = {
        "faultLocalization": fault_detection,
        "diagnosticTreePath": _round_score(diagnostic_tree_path),
        "informationGain": _round_score(information_gain),
        "efficiency": efficiency,
        "safetyCompliance": safety,
    }
    score = round_practice_total_score(sum(Decimal(str(value)) for value in score_breakdown.values()))
    deductions = []
    if not correct:
        deductions.append({
            "reason": "最终故障集合未完全匹配",
            "points": _round_score(-(FAULT_DETECTION_SCORE - fault_detection)),
        })
    if safety_violations:
        deductions.append({"reason": "存在安全违规操作", "points": -(SAFETY_SCORE - safety)})
    return {
        "score": score,
        "grade": grade_for_score(score),
        "scoreBreakdown": score_breakdown,
        "deductions": deductions,
    }
