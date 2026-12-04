# Python 模块：backend/practice_report.py。
# 公开定义：build_practice_evaluation_report。
# 模块配置 SCORE_ITEMS：评分项集合。
# 初始化值：(('faultLocalization', '故障定位', 30), ('diagnosticTreePath', '诊断树路径', 20), ('informationGain', '单步决策合理性', 30), ('efficiency', '排故效率', 5), ('safetyCompli。
SCORE_ITEMS = (
    ("faultLocalization", "故障定位", 30),
    ("diagnosticTreePath", "诊断树路径", 20),
    ("informationGain", "单步决策合理性", 30),
    ("efficiency", "排故效率", 5),
    ("safetyCompliance", "安全合规", 15),
)

# 模块配置 RATING_LABELS：RATING标签集合。
# 初始化值：{'optimal': '最优', 'acceptable': '合理', 'lowValue': '低价值', 'unsafe': '不安全', 'unmatched': '未匹配推荐'}。
RATING_LABELS = {
    "optimal": "最优",
    "acceptable": "合理",
    "lowValue": "低价值",
    "unsafe": "不安全",
    "unmatched": "未匹配推荐",
}

# 模块配置 STEP_DECISION_MAX_SCORE：阶跃DECISION最大值评分。
# 初始化值：30。
STEP_DECISION_MAX_SCORE = 30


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


# Remove report-only duplicates without changing the internal scoring data.
# 参数 value：值。
# 返回路径：[_without_redundant_step_fields(item) for item in value]。
# 返回路径：value。
# 返回路径：result。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# 分支条件：not isinstance(value, dict)；满足时执行对应分支。
# Coordinate without redundant step fields.
# Input value: Input value to normalize, inspect or transform.
# Return case: the collection built from the matching entries.
# Return case: the value value.
# Return case: the result value.
# Updates member state: result.
# Early exit when isinstance(value, list): the collection built from the matching entries.
# Early exit when not isinstance(value, dict): the value value.
# Delegates to _without_redundant_step_fields, value.items, result.get.
# Delegates to result.pop.
def _without_redundant_step_fields(value):
    """Remove report-only duplicates without changing the internal scoring data."""
    if isinstance(value, list):
        return [_without_redundant_step_fields(item) for item in value]
    if not isinstance(value, dict):
        return value
    result = {
        key: _without_redundant_step_fields(item)
        for key, item in value.items()
        if key not in {
            "virtualMeasurement",
            "candidateFaultsAfterAction",
            "timeCostSeconds",
            "riskCost",
            "candidateSupportRatio",
            "supportingCombinationCount",
            "candidateCombinationCount",
        }
    }
    if "faultIds" in result or not result.get("faultId"):
        result.pop("faultId", None)
    return result


# Keep the authored path while omitting diagnostic implementation data.
# 参数 path：路径。
# 返回路径：_clone(path)。
# 返回路径：{key: _clone(value) for key, value in path.items() if key not in {'candidateFaultSets', 'knowledgeGraph', 'pathGeneration', 'source', 'isCustomized'}}。
# 分支条件：not isinstance(path, dict)；满足时执行对应分支。
# Coordinate compact initial optimal path.
# Input path: Path supplied by the caller.
# Return case: the result of _clone.
# Return case: the collection built from the matching entries.
# Early exit when not isinstance(path, dict): the result of _clone.
# Delegates to _clone, path.items.
def _compact_initial_optimal_path(path):
    """Keep the authored path while omitting diagnostic implementation data."""
    if not isinstance(path, dict):
        return _clone(path)
    return {
        key: _clone(value)
        for key, value in path.items()
        if key not in {
            "candidateFaultSets",
            "knowledgeGraph",
            "pathGeneration",
            "source",
            "isCustomized",
        }
    }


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


# 评分（_score）。
# 参数 value：值。
# 返回路径：round(float(value or 0), 3)。
# Coordinate score.
# Input value: Input value to normalize, inspect or transform.
# Return case: the result of round.
def _score(value):
    return round(float(value or 0), 3)


# 评分details（_score_details）。
# 参数 score_breakdown：评分breakdown。
# 返回路径：details。
# Coordinate score details.
# Input score_breakdown: Score breakdown supplied by the caller.
# Return case: the details value.
# Updates member state: details.
# Delegates to _score, details.append.
def _score_details(score_breakdown):
    details = []
    for item, label, max_score in SCORE_ITEMS:
        actual = _score((score_breakdown or {}).get(item))
        details.append({
            "item": item,
            "label": label,
            "score": actual,
            "maxScore": max_score,
            "deductedPoints": _score(max_score - actual),
        })
    return details


# studentrating（_student_rating）。
# 参数 match_result：匹配结果。
# 返回字段：level（级别）、label（标签）、score（评分）、reason（reason）。
# 分支条件：result.get('matched')；满足时执行对应分支。
# 分支条件：level == 'unsafe'；满足时执行对应分支。
# Coordinate student rating.
# Input match_result: Match result supplied by the caller.
# Return case: a dictionary with level, label, score, reason.
# Delegates to result.get, RATING_LABELS.get, _score.
def _student_rating(match_result):
    result = match_result if isinstance(match_result, dict) else {}
    level = result.get("matchQuality") or "unmatched"
    if result.get("matched"):
        reason = ((result.get("matchedAction") or {}).get("reason") or "学生动作命中当时的系统推荐动作")
    else:
        reason = "学生动作未命中当时的系统推荐动作集合"
    if level == "unsafe":
        reason = "动作命中推荐目标，但未满足安全前置条件"
    return {
        "level": level,
        "label": RATING_LABELS.get(level, level),
        "score": _score(result.get("score")),
        "reason": reason,
    }


# 规范化后的candidatecombinations（_normalized_candidate_combinations）。
# 参数 reference：reference。
# 返回路径：combinations。
# 分支条件：not fault_ids or identity in seen；满足时执行对应分支。
# Coordinate normalized candidate combinations.
# Input reference: Reference supplied by the caller.
# Return case: the combinations value.
# Updates member state: seen, combinations.
# Delegates to _arr, source.get, _text.
# Delegates to seen.add, combinations.append.
def _normalized_candidate_combinations(reference):
    combinations = []
    seen = set()
    source = reference if isinstance(reference, dict) else {}
    for candidate in _arr(source.get("candidateFaultCombinations")):
        fault_ids = sorted({_text(fault_id) for fault_id in _arr(candidate) if _text(fault_id)})
        identity = tuple(fault_ids)
        if not fault_ids or identity in seen:
            continue
        seen.add(identity)
        combinations.append(fault_ids)
    return combinations


# candidatechange（_candidate_change）。
# 参数 reference_before：referencebefore。
# 参数 reference_after：referenceafter。
# 返回字段：candidateFaultCombinationsBefore（candidate故障CombinationsBefore）、candidateFaultCombinationsAfter（candidate故障CombinationsAfter）、candidateCountBefore（candidate数量Before）、candidateCountAfter（candidate数量After）、removedCandidateCombinations（removedCandidateCombinations）、addedCandidateCombinations（addedCandidateCombinations）。
# Coordinate candidate change.
# Input reference_before: Reference before supplied by the caller.
# Input reference_after: Reference after supplied by the caller.
# Return case: a dictionary with candidateFaultCombinationsBefore, candidateFaultCombinationsAfter, candidateCountBefore, candidateCountAfter, removedCandidateCombinations, addedCandidateCombinations.
# Delegates to _normalized_candidate_combinations.
def _candidate_change(reference_before, reference_after):
    before = _normalized_candidate_combinations(reference_before)
    after = _normalized_candidate_combinations(reference_after)
    before_keys = {tuple(candidate) for candidate in before}
    after_keys = {tuple(candidate) for candidate in after}
    return {
        "candidateFaultCombinationsBefore": before,
        "candidateFaultCombinationsAfter": after,
        "candidateCountBefore": len(before),
        "candidateCountAfter": len(after),
        "removedCandidateCombinations": [candidate for candidate in before if tuple(candidate) not in after_keys],
        "addedCandidateCombinations": [candidate for candidate in after if tuple(candidate) not in before_keys],
    }


# tier评分（_tier_score）。
# 参数 action：动作。
# 返回路径：0.0。
# 返回路径：{'optimal': 1.0, 'acceptable': 0.7, 'lowValue': 0.4}.get(action.get('recommendationTier'), 0.0)。
# 分支条件：not isinstance(action, dict)；满足时执行对应分支。
# Coordinate tier score.
# Input action: Incoming practice action or normalized action record.
# Return case: 0.0.
# Return case: {'optimal': 1.0, 'acceptable': 0.7, 'lowValue': 0.4}.get(action.get('recommendationTier'), 0.0).
# Early exit when not isinstance(action, dict): 0.0.
# Delegates to action.get.
def _tier_score(action):
    if not isinstance(action, dict):
        return 0.0
    return {
        "optimal": 1.0,
        "acceptable": 0.7,
        "lowValue": 0.4,
    }.get(action.get("recommendationTier"), 0.0)


# 阶跃information增益（_step_information_gain）。
# 参数 student_action：student动作。
# 参数 match_result：匹配结果。
# 参数 recommendations：recommendations。
# 参数 candidate_change：candidatechange。
# 返回字段：expectedInformationGain（预期Information增益）、bestAvailableInformationGain（best可用性Information增益）、candidateReductionCount（candidateReduction数量）、candidateReductionRatio（candidateReduction比例）、candidateSupportRatio（candidateSupport比例）。
# Coordinate step information gain.
# Input student_action: Student action supplied by the caller.
# Input match_result: Match result supplied by the caller.
# Input recommendations: Recommendations supplied by the caller.
# Input candidate_change: Candidate change supplied by the caller.
# Return case: a dictionary with expectedInformationGain, bestAvailableInformationGain, candidateReductionCount, candidateReductionRatio, candidateSupportRatio.
# Delegates to action.get, _score, student_action.get.
# Delegates to matched_action.get.
def _step_information_gain(student_action, match_result, recommendations, candidate_change):
    matched_action = (match_result or {}).get("matchedAction")
    matched_action = matched_action if isinstance(matched_action, dict) else {}
    measurement_gains = [
        float(action.get("expectedInformationGain") or 0)
        for action in recommendations
        if action.get("actionType") == "measurePoint"
    ]
    before_count = candidate_change["candidateCountBefore"]
    after_count = candidate_change["candidateCountAfter"]
    reduction_count = before_count - after_count
    reduction_ratio = reduction_count / before_count if before_count else 0.0
    return {
        "expectedInformationGain": _score(
            matched_action.get("expectedInformationGain")
            if student_action.get("actionType") == "measurePoint"
            else 0
        ),
        "bestAvailableInformationGain": _score(max(measurement_gains, default=0.0)),
        "candidateReductionCount": reduction_count,
        "candidateReductionRatio": _score(reduction_ratio),
        "candidateSupportRatio": _score(matched_action.get("candidateSupportRatio")),
    }


# 阶跃deductionreasons（_step_deduction_reasons）。
# 参数 student_action：student动作。
# 参数 match_result：匹配结果。
# 参数 reference_before：referencebefore。
# 参数 information_gain：information增益。
# 返回路径：reasons。
# 分支条件：match_quality == 'unsafe'；满足时执行对应分支。
# 分支条件：not result.get('matched')；满足时执行对应分支。
# Coordinate step deduction reasons.
# Input student_action: Student action supplied by the caller.
# Input match_result: Match result supplied by the caller.
# Input reference_before: Reference before supplied by the caller.
# Input information_gain: Information gain supplied by the caller.
# Return case: the reasons value.
# Delegates to student_action.get, result.get, add.
# Delegates to _text, item.get, _arr.
# Delegates to _score, matched_action.get.
def _step_deduction_reasons(student_action, match_result, reference_before, information_gain):
    result = match_result if isinstance(match_result, dict) else {}
    action_type = student_action.get("actionType") or ""
    match_quality = result.get("matchQuality") or "unmatched"
    matched_action = result.get("matchedAction") if isinstance(result.get("matchedAction"), dict) else {}
    reasons = []

    # 添加（add）。
    # 参数 code：代码。
    # 参数 reason：reason。
    # 参数 suggestion：suggestion。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：any((item['code'] == code for item in reasons))；满足时执行对应分支。
    # Coordinate add.
    # Input code: Code supplied by the caller.
    # Input reason: Reason supplied by the caller.
    # Input suggestion: Suggestion supplied by the caller.
    # Return case: None.
    # Updates member state: reasons.
    # Early exit when any((item['code'] == code for item in reasons)): None.
    # Delegates to reasons.append.
    def add(code, reason, suggestion):
        if any(item["code"] == code for item in reasons):
            return
        reasons.append({"code": code, "reason": reason, "suggestion": suggestion})

    if match_quality == "unsafe":
        add(
            "SAFETY_PREREQUISITE_MISSING",
            "维修动作命中了候选目标，但未满足断电等安全前置条件。",
            "完成安全前置操作后再执行更换。",
        )
        return reasons

    if not result.get("matched"):
        if action_type == "measurePoint":
            point_code = _text(student_action.get("pointCode"))
            observed_codes = {
                _text(item.get("pointCode"))
                for item in _arr((reference_before or {}).get("observedPointStates"))
            }
            if point_code and point_code in observed_codes:
                add("REPEATED_MEASUREMENT", "重复检测了状态已经确定的测点。", "选择尚未检测且能区分候选故障的测点。")
            else:
                add("UNRECOMMENDED_MEASUREMENT", "所选测点不在当前知识图谱推荐集合中。", "优先选择能够缩小候选故障组合的测点。")
        elif action_type in {"replaceComponent", "replaceWire"}:
            add("WRONG_REPAIR_TARGET", "更换目标不在当前候选故障组合对应的知识图谱维修关系中。", "根据当前证据支持率选择设备或连线。")
        else:
            add("UNMATCHED_ACTION", "该操作未匹配当前动态推荐动作集合。", "按照当前候选故障和知识图谱关系选择下一步操作。")
        return reasons

    if action_type == "measurePoint":
        expected_gain = information_gain["expectedInformationGain"]
        best_gain = information_gain["bestAvailableInformationGain"]
        if expected_gain + 0.001 < best_gain:
            add("LOWER_INFORMATION_GAIN", f"该测点预期信息增益为 {expected_gain}，低于当前最佳值 {best_gain}。", "优先检测信息增益更高的测点。")
        if information_gain["candidateReductionCount"] <= 0 and match_quality != "optimal":
            add("NO_CANDIDATE_REDUCTION", "该检测步骤没有缩小候选故障组合范围。", "选择能将当前候选划分为不同观测结果的测点。")
    elif action_type in {"replaceComponent", "replaceWire"}:
        support_ratio = _score(matched_action.get("candidateSupportRatio"))
        if support_ratio < 1.0:
            add("LOW_TARGET_SUPPORT", f"该维修目标仅得到 {support_ratio} 的候选组合支持率。", "继续收集证据，或选择被更多候选组合共同支持的维修目标。")
        if information_gain["bestAvailableInformationGain"] > 0 and match_quality != "optimal":
            add("PREMATURE_REPAIR", "仍存在具有信息增益的检测动作，当前更换时机偏早。", "先检测高信息增益测点，再决定维修目标。")

    if match_quality == "lowValue" and not reasons:
        add("LOW_VALUE_ACTION", "该操作有效但当前诊断价值较低。", "选择优先级、信息增益或候选支持率更高的动作。")
    elif match_quality == "acceptable" and not reasons:
        add("SUBOPTIMAL_ACTION", "该操作合理，但没有达到当前最优动作的效用。", "优先选择动态推荐集合中评级为最优的动作。")
    return reasons


# 阶跃evaluations（_step_evaluations）。
# 参数 actual_steps：实际步数。
# 参数 dynamic_reference_history：dynamicreference历史。
# 返回路径：result。
# Coordinate step evaluations.
# Input actual_steps: Actual steps supplied by the caller.
# Input dynamic_reference_history: Dynamic reference history supplied by the caller.
# Return case: the result value.
# Updates member state: result.
# Delegates to step.get, _arr, entry.get.
# Delegates to reference_before.get, _clone, actual_by_operation.get.
# Delegates to _candidate_change, _step_information_gain, match_result.get.
def _step_evaluations(actual_steps, dynamic_reference_history):
    actual_by_operation = {
        step.get("operationId"): step
        for step in _arr(actual_steps)
        if isinstance(step, dict) and step.get("operationId")
    }
    result = []
    history = _arr(dynamic_reference_history)
    step_max_points = STEP_DECISION_MAX_SCORE / len(history) if history else 0.0
    for entry in history:
        operation_id = entry.get("operationId") or ""
        reference_before = entry.get("referenceBeforeAction") or {}
        reference_after = entry.get("referenceAfterAction") or {}
        recommendations = _arr(reference_before.get("recommendedActionSet"))
        recommended_action = recommendations[0] if recommendations else None
        student_action = _clone(actual_by_operation.get(operation_id) or entry.get("studentAction") or {})
        match_result = entry.get("matchResult") if isinstance(entry.get("matchResult"), dict) else {}
        candidate_change = _candidate_change(reference_before, reference_after)
        information_gain = _step_information_gain(
            student_action,
            match_result,
            recommendations,
            candidate_change,
        )
        decision_score = max(0.0, min(1.0, float(match_result.get("score") or 0)))
        best_available_score = _tier_score(recommended_action)
        result.append({
            "stepIndex": entry.get("stepIndex"),
            "operationId": operation_id,
            "studentAction": student_action,
            "studentRating": _student_rating(match_result),
            "systemRecommendedAction": _clone(recommended_action),
            "decisionScore": _score(decision_score),
            "bestAvailableDecisionScore": _score(best_available_score),
            "maxDecisionPoints": _score(step_max_points),
            "earnedDecisionPoints": _score(step_max_points * decision_score),
            "deductedDecisionPoints": _score(step_max_points * (1 - decision_score)),
            "deductionReasons": _step_deduction_reasons(
                student_action,
                match_result,
                reference_before,
                information_gain,
            ),
        })
    return result


# 键节点报告（_key_node_report）。
# 参数 path_evaluation：路径evaluation。
# 返回字段：score（评分）、maxScore（最大值评分）、coveredNodeIds（covered节点标识集合）、missedNodeIds（missed节点标识集合）、nodes（节点集合）。
# Coordinate key node report.
# Input path_evaluation: Diagnostic path metrics computed before final scoring.
# Return case: a dictionary with score, maxScore, coveredNodeIds, missedNodeIds, nodes.
# Updates member state: item[], nodes.
# Delegates to evaluation.get, _arr, coverage.get.
# Delegates to _clone, item.get, nodes.append.
# Delegates to _score.
def _key_node_report(path_evaluation):
    evaluation = path_evaluation if isinstance(path_evaluation, dict) else {}
    coverage = evaluation.get("keyNodeCoverage") if isinstance(evaluation.get("keyNodeCoverage"), dict) else {}
    covered_ids = set(_arr(coverage.get("coveredNodeIds")))
    nodes = []
    for node in _arr(evaluation.get("faultTreeKeyNodes")):
        item = _clone(node)
        covered = item.get("nodeId") in covered_ids
        item["covered"] = covered
        item["coverageStatus"] = "covered" if covered else "missed"
        nodes.append(item)
    return {
        "score": _score(coverage.get("score")),
        "maxScore": _score(coverage.get("maxScore")),
        "coveredNodeIds": _clone(_arr(coverage.get("coveredNodeIds"))),
        "missedNodeIds": _clone(_arr(coverage.get("missedNodeIds"))),
        "nodes": nodes,
    }


# missed键节点descriptions（_missed_key_node_descriptions）。
# 参数 path_evaluation：路径evaluation。
# 返回路径：descriptions。
# 分支条件：not isinstance(node, dict)；满足时执行对应分支。
# 分支条件：node_type == 'measurePoint'；满足时执行对应分支。
# Coordinate missed key node descriptions.
# Input path_evaluation: Diagnostic path metrics computed before final scoring.
# Return case: the descriptions value.
# Updates member state: descriptions.
# Delegates to evaluation.get, _arr, coverage.get.
# Delegates to _text, node.get, nodes_by_id.get.
# Delegates to descriptions.append, target.get.
def _missed_key_node_descriptions(path_evaluation):
    evaluation = path_evaluation if isinstance(path_evaluation, dict) else {}
    coverage = evaluation.get("keyNodeCoverage") if isinstance(evaluation.get("keyNodeCoverage"), dict) else {}
    missed_ids = _arr(coverage.get("missedNodeIds"))
    nodes_by_id = {
        _text(node.get("nodeId")): node
        for node in _arr(evaluation.get("faultTreeKeyNodes"))
        if _text(node.get("nodeId"))
    }
    descriptions = []
    for node_id in missed_ids:
        node = nodes_by_id.get(_text(node_id))
        if not isinstance(node, dict):
            descriptions.append(_text(node_id))
            continue
        node_type = _text(node.get("type"))
        if node_type == "measurePoint":
            descriptions.append(f"测量{_text(node.get('pointCode'), _text(node_id))}")
            continue
        if node_type == "repairTarget":
            target = node.get("target") if isinstance(node.get("target"), dict) else {}
            target_type = _text(target.get("type"))
            target_name = _text(target.get("name") or target.get("id"), _text(node_id))
            if target_type == "wire":
                descriptions.append(f"更换连线{target_name}")
                continue
            if target_type == "component":
                descriptions.append(f"更换设备：{target_name}")
                continue
        if node_type == "displayConsoleParameter":
            descriptions.append(_text(node.get("text"), _text(node_id)).rstrip("。"))
            continue
        descriptions.append(_text(node.get("text") or node.get("label"), _text(node_id)).rstrip("。"))
    return descriptions


# deductionreason（_deduction_reason）。
# 参数 item：项。
# 参数 correct：correct。
# 参数 path_evaluation：路径evaluation。
# 参数 elapsed_seconds：elapsedseconds。
# 参数 scoring_rules：评分rules。
# 返回路径：('学生最终定位目标集合与正确组件、连线集合不一致', '结合测点证据重新核对漏报及多报的组件或连线。')。
# 返回路径：(reason, '优先覆盖关键测点和维修目标，减少无效或重复更换。')。
# 返回路径：(f'部分步骤未采用当时更有价值的诊断动作，未匹配推荐步骤数：{unmatched}', '每一步先选择优先级和信息增益更高的系统推荐动作。')。
# 分支条件：item == 'faultLocalization'；满足时执行对应分支。
# 分支条件：item == 'diagnosticTreePath'；满足时执行对应分支。
# Coordinate deduction reason.
# Input item: Item supplied by the caller.
# Input correct: Whether the final submitted target set exactly matches the expected set.
# Input path_evaluation: Diagnostic path metrics computed before final scoring.
# Input elapsed_seconds: Server-measured wall-clock seconds elapsed since the practice session began.
# Input scoring_rules: Optional scoring overrides; missing settings use the platform defaults.
# Return case: a tuple containing '学生最终定位目标集合与正确组件、连线集合不一致', '结合测点证据重新核对漏报及多报的组件或连线。'.
# Return case: a tuple containing the reason value, '优先覆盖关键测点和维修目标，减少无效或重复更换。'.
# Return case: a tuple containing f'部分步骤未采用当时更有价值的诊断动作，未匹配推荐步骤数：{unmatched}', '每一步先选择优先级和信息增益更高的系统推荐动作。'.
# Return case: a tuple containing f'实践用时 {round(float(elapsed_seconds), 3)} 秒，超过效率满分阈值 {round(limit, 3)} 秒', '在保证证据充分的前提下减少停顿和重复操作。'.
# Early exit when item == 'faultLocalization': a tuple containing '学生最终定位目标集合与正确组件、连线集合不一致', '结合测点证据重新核对漏报及多报的组件或连线。'.
# Delegates to _missed_key_node_descriptions, evaluation.get.
def _deduction_reason(item, correct, path_evaluation, elapsed_seconds, scoring_rules):
    evaluation = path_evaluation if isinstance(path_evaluation, dict) else {}
    if item == "faultLocalization":
        return "学生最终定位目标集合与正确组件、连线集合不一致", "结合测点证据重新核对漏报及多报的组件或连线。"
    if item == "diagnosticTreePath":
        missed = _missed_key_node_descriptions(evaluation)
        reason = "关键节点未完全覆盖或路径中存在无效、重复操作"
        if missed:
            reason = f"未覆盖关键节点：{', '.join(missed)}"
        return reason, "优先覆盖关键测点和维修目标，减少无效或重复更换。"
    if item == "informationGain":
        unmatched = int(evaluation.get("dynamicReferenceUnmatchedCount") or 0)
        return f"部分步骤未采用当时更有价值的诊断动作，未匹配推荐步骤数：{unmatched}", "每一步先选择优先级和信息增益更高的系统推荐动作。"
    if item == "efficiency":
        limit = float((scoring_rules or {}).get("fullEfficiencySeconds", 1800))
        return f"实践用时 {round(float(elapsed_seconds), 3)} 秒，超过效率满分阈值 {round(limit, 3)} 秒", "在保证证据充分的前提下减少停顿和重复操作。"
    if item == "safetyCompliance":
        violations = int(evaluation.get("safetyViolationCount") or 0)
        return f"存在 {violations} 次安全违规操作", "执行更换前确认断电等安全前置条件。"
    return "该评分项未获得满分", "复盘对应评分项并优化操作。"


# deductionanalysis（_deduction_analysis）。
# 参数 score_details：评分details。
# 参数 correct：correct。
# 参数 path_evaluation：路径evaluation。
# 参数 elapsed_seconds：elapsedseconds。
# 参数 scoring_rules：评分rules。
# 返回路径：deductions。
# 分支条件：detail['deductedPoints'] <= 0；满足时执行对应分支。
# Coordinate deduction analysis.
# Input score_details: Score details supplied by the caller.
# Input correct: Whether the final submitted target set exactly matches the expected set.
# Input path_evaluation: Diagnostic path metrics computed before final scoring.
# Input elapsed_seconds: Server-measured wall-clock seconds elapsed since the practice session began.
# Input scoring_rules: Optional scoring overrides; missing settings use the platform defaults.
# Return case: the deductions value.
# Updates member state: deductions.
# Delegates to _deduction_reason, deductions.append.
def _deduction_analysis(score_details, correct, path_evaluation, elapsed_seconds, scoring_rules):
    deductions = []
    for detail in score_details:
        if detail["deductedPoints"] <= 0:
            continue
        reason, suggestion = _deduction_reason(
            detail["item"],
            correct,
            path_evaluation,
            elapsed_seconds,
            scoring_rules,
        )
        deductions.append({
            "item": detail["item"],
            "label": detail["label"],
            "deductedPoints": detail["deductedPoints"],
            "reason": reason,
            "improvementSuggestion": suggestion,
        })
    return deductions


# 构建实训evaluation报告（build_practice_evaluation_report）。
# 参数 score：评分。
# 参数 grade：grade。
# 参数 score_breakdown：评分breakdown。
# 参数 correct：correct。
# 参数 expected_target_ids：预期目标标识集合。
# 参数 final_target_ids：final目标标识集合。
# 参数 set_accuracy：集合accuracy。
# 参数 precision：精度。
# 参数 recall：recall。
# 参数 matched_target_ids：matched目标标识集合。
# 参数 missed_target_ids：missed目标标识集合。
# 参数 extra_target_ids：extra目标标识集合。
# 参数 initial_optimal_path：初始optimal路径。
# 参数 actual_steps：实际步数。
# 参数 dynamic_reference_history：dynamicreference历史。
# 参数 path_evaluation：路径evaluation。
# 参数 elapsed_seconds：elapsedseconds。
# 参数 scoring_rules：评分rules。
# 返回路径：_without_redundant_step_fields(report)。
# 分支条件：suggestion not in suggestions；满足时执行对应分支。
# 分支条件：not suggestions；满足时执行对应分支。
# Build practice evaluation report.
# Input score: Score supplied by the caller.
# Input grade: Grade supplied by the caller.
# Input score_breakdown: Score breakdown supplied by the caller.
# Input correct: Whether the final submitted target set exactly matches the expected set.
# Input expected_target_ids: Stable identifiers for expected target.
# Input final_target_ids: Stable identifiers for final target.
# Input set_accuracy: Set accuracy supplied by the caller.
# Input precision: Precision supplied by the caller.
# Input recall: Recall supplied by the caller.
# Input matched_target_ids: Stable identifiers for matched target.
# Input missed_target_ids: Stable identifiers for missed target.
# Input extra_target_ids: Stable identifiers for extra target.
# Input initial_optimal_path: Initial optimal path supplied by the caller.
# Input actual_steps: Actual steps supplied by the caller.
# Input dynamic_reference_history: Dynamic reference history supplied by the caller.
# Input path_evaluation: Diagnostic path metrics computed before final scoring.
# Input elapsed_seconds: Server-measured wall-clock seconds elapsed since the practice session began.
# Input scoring_rules: Optional scoring overrides; missing settings use the platform defaults.
# Return case: the result of _without_redundant_step_fields.
# Updates member state: suggestions.
# Delegates to _score_details, _deduction_analysis, suggestions.append.
# Delegates to _score, _clone, _arr.
# Delegates to _compact_initial_optimal_path, _step_evaluations, _key_node_report.
def build_practice_evaluation_report(
    *,
    score,
    grade,
    score_breakdown,
    correct,
    expected_target_ids,
    final_target_ids,
    set_accuracy,
    precision,
    recall,
    matched_target_ids,
    missed_target_ids,
    extra_target_ids,
    initial_optimal_path,
    actual_steps,
    dynamic_reference_history,
    path_evaluation,
    elapsed_seconds,
    scoring_rules,
):
    score_details = _score_details(score_breakdown)
    deduction_analysis = _deduction_analysis(
        score_details,
        correct,
        path_evaluation,
        elapsed_seconds,
        scoring_rules,
    )
    suggestions = []
    for deduction in deduction_analysis:
        suggestion = deduction["improvementSuggestion"]
        if suggestion not in suggestions:
            suggestions.append(suggestion)
    if not suggestions:
        suggestions.append("保持当前排故策略，并继续关注关键证据、操作安全和路径效率。")
    report = {
        "totalScore": _score(score),
        "grade": grade,
        "targetConclusion": {
            "correct": bool(correct),
            "exactMatch": bool(correct),
            "expectedTargetIds": _clone(_arr(expected_target_ids)),
            "studentTargetIds": _clone(_arr(final_target_ids)),
            "setAccuracy": _score(set_accuracy),
            "precision": _score(precision),
            "recall": _score(recall),
            "matchedTargetIds": _clone(_arr(matched_target_ids)),
            "missedTargetIds": _clone(_arr(missed_target_ids)),
            "extraTargetIds": _clone(_arr(extra_target_ids)),
        },
        "scoreDetails": score_details,
        "initialOptimalPath": _compact_initial_optimal_path(initial_optimal_path),
        "stepEvaluations": _step_evaluations(actual_steps, dynamic_reference_history),
        "keyNodeCoverage": _key_node_report(path_evaluation),
        "deductionAnalysis": deduction_analysis,
        "improvementSuggestions": suggestions,
    }
    return _without_redundant_step_fields(report)
