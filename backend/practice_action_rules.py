# Python 模块：backend/practice_action_rules.py。
# 公开定义：PracticeActionRuleEngine。
# 模块配置 DEFAULT_RULES：默认RULES。
# 初始化值：{'replaceComponent': {'durationSeconds': 120, 'riskLevel': 'medium'}, 'replaceWire': {'durationSeconds': 90, 'riskLevel': 'low'}}。
DEFAULT_RULES = {
    "replaceComponent": {"durationSeconds": 120, "riskLevel": "medium"},
    "replaceWire": {"durationSeconds": 90, "riskLevel": "low"},
}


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


# 实训动作RuleEngine（PracticeActionRuleEngine）。
# 类接口：__init__, _merge_rules, evaluate。
class PracticeActionRuleEngine:
    # 初始化（__init__）。
    # 参数 simulation_session：仿真会话。
    # 参数 rules：rules；默认 None。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input simulation_session: Simulation session supplied by the caller.
    # Input rules: Rules supplied by the caller. Defaults to None.
    # Updates member state: self.simulation_session, self.rules.
    # Delegates to self._merge_rules.
    def __init__(self, simulation_session, rules=None):
        # 实例状态 self.simulation_session：仿真会话。
        # 初始化值：simulation_session。
        self.simulation_session = simulation_session
        # 实例状态 self.rules：rules。
        # 初始化值：self._merge_rules(rules)。
        self.rules = self._merge_rules(rules)

    # 合并rules（_merge_rules）。
    # 参数 rules：rules。
    # 返回路径：merged。
    # 分支条件：isinstance(rules, dict)；满足时执行对应分支。
    # 分支条件：isinstance(rule, dict)；满足时执行对应分支。
    # Coordinate merge rules.
    # Input rules: Rules supplied by the caller.
    # Return case: the merged value.
    # Updates member state: merged.
    # Delegates to DEFAULT_RULES.items, rules.items, merged.setdefault.
    def _merge_rules(self, rules):
        merged = {key: dict(value) for key, value in DEFAULT_RULES.items()}
        if isinstance(rules, dict):
            for action_type, rule in rules.items():
                if isinstance(rule, dict):
                    merged.setdefault(action_type, {}).update(rule)
        return merged

    # 求值（evaluate）。
    # 参数 action：动作。
    # 返回字段：safetyPrerequisiteSatisfied（safetyPrerequisiteSatisfied）、safetyViolation（safetyViolation）。
    # 返回路径：None。
    # Evaluate .
    # Input action: Incoming practice action or normalized action record.
    # Return case: a dictionary with safetyPrerequisiteSatisfied, safetyViolation.
    # Return case: None.
    # Delegates to _text, action.get, self.rules.get.
    # Delegates to rule.get, safety_state.get.
    def evaluate(self, action):
        action_type = _text(action.get("actionType"))
        rule = self.rules.get(action_type, {})
        safety_state = action.get("safetyState") if isinstance(action.get("safetyState"), dict) else {}
        return {
            "safetyPrerequisiteSatisfied": not (
                rule.get("requiresPowerOff") and safety_state.get("powerOff") is not True
            ),
            "safetyViolation": bool(
                rule.get("requiresPowerOff") and safety_state.get("powerOff") is not True
            ),
        }
        return None
