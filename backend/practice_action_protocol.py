# Python 模块：backend/practice_action_protocol.py。
# 公开定义：normalize_practice_action。
# 依赖模块：backend.schemas。
from backend.schemas import SimulationBackendError


# 模块配置 SUPPORTED_ACTION_TARGETS：支持的动作目标集合。
# 初始化值：{'adjustDisplayConsoleParameter': 'displayConsole', 'replaceComponent': 'component', 'replaceWire': 'wire', 'measurePoint': 'testPoint'}。
SUPPORTED_ACTION_TARGETS = {
    "adjustDisplayConsoleParameter": "displayConsole",
    "replaceComponent": "component",
    "replaceWire": "wire",
    "measurePoint": "testPoint",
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


# require文本（_require_text）。
# 参数 payload：载荷。
# 参数 field：字段。
# 返回路径：value。
# 分支条件：not value；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Coordinate require text.
# Input payload: Incoming request data to validate and process.
# Input field: Field supplied by the caller.
# Return case: the value value.
# Delegates to _text, payload.get, SimulationBackendError.
# Raises SimulationBackendError('INVALID_ACTION_SCHEMA', field, f'{field} is required').
def _require_text(payload, field):
    value = _text(payload.get(field))
    if not value:
        raise SimulationBackendError("INVALID_ACTION_SCHEMA", field, f"{field} is required")
    return value


# 校验步数（_validate_steps）。
# 参数 value：值。
# 返回路径：1。
# 返回路径：value。
# 分支条件：value is None；满足时执行对应分支。
# 分支条件：isinstance(value, bool) or not isinstance(value, int)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Validate steps.
# Input value: Input value to normalize, inspect or transform.
# Return case: 1.
# Return case: the value value.
# Early exit when value is None: 1.
# Delegates to SimulationBackendError.
# Raises SimulationBackendError('INVALID_ACTION_SCHEMA', 'steps', 'steps must be an integer').
# Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'steps', 'steps is outside the allowed range').
def _validate_steps(value):
    if value is None:
        return 1
    if isinstance(value, bool) or not isinstance(value, int):
        raise SimulationBackendError("INVALID_ACTION_SCHEMA", "steps", "steps must be an integer")
    if value < 1 or value > 1000:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "steps", "steps is outside the allowed range")
    return value


# 测量端点（_measurement_endpoint）。
# 参数 action：动作。
# 返回字段：componentId（组件标识）、portId（端口标识）。
# Coordinate measurement endpoint.
# Input action: Incoming practice action or normalized action record.
# Return case: a dictionary with componentId, portId.
# Delegates to _require_text.
def _measurement_endpoint(action):
    component_id = _require_text(action, "componentId")
    port_id = _require_text(action, "portId")
    return {"componentId": component_id, "portId": port_id}


# wireendpoints（_wire_endpoints）。
# 参数 action：动作。
# 返回路径：None。
# 返回路径：fields。
# 分支条件：not any(fields.values())；满足时执行对应分支。
# 分支条件：missing；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Coordinate wire endpoints.
# Input action: Incoming practice action or normalized action record.
# Return case: None.
# Return case: the fields value.
# Early exit when not any(fields.values()): None.
# Delegates to _text, action.get, fields.values.
# Delegates to fields.items, SimulationBackendError.
# Raises SimulationBackendError('INVALID_ACTION_SCHEMA', missing[0], 'replaceWire requires sourceComponentId, sourcePortId, targe.
def _wire_endpoints(action):
    fields = {
        "sourceComponentId": _text(action.get("sourceComponentId") or action.get("sourceDeviceId")),
        "sourcePortId": _text(action.get("sourcePortId") or action.get("sourcePort")),
        "targetComponentId": _text(action.get("targetComponentId") or action.get("targetDeviceId")),
        "targetPortId": _text(action.get("targetPortId") or action.get("targetPort")),
    }
    if not any(fields.values()):
        return None
    missing = [field for field, value in fields.items() if not value]
    if missing:
        raise SimulationBackendError(
            "INVALID_ACTION_SCHEMA",
            missing[0],
            "replaceWire requires sourceComponentId, sourcePortId, targetComponentId and targetPortId",
        )
    return fields


# 规范化实训动作（normalize_practice_action）。
# 参数 action：动作。
# 返回路径：normalized。
# 分支条件：not isinstance(action, dict)；满足时执行对应分支。
# 分支条件：expected_target_type is None；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Normalize practice action.
# Input action: Incoming practice action or normalized action record.
# Return case: the normalized value.
# Updates member state: normalized, normalized[].
# Delegates to SimulationBackendError, _require_text, SUPPORTED_ACTION_TARGETS.get.
# Delegates to action.get, _measurement_endpoint, _wire_endpoints.
# Delegates to _text, target.get, _validate_steps.
# Raises SimulationBackendError('INVALID_ACTION_SCHEMA', 'action', 'action must be an object').
# Raises SimulationBackendError('UNSUPPORTED_ACTION_TYPE', 'actionType', f'unsupported action type: {action_type}').
def normalize_practice_action(action):
    if not isinstance(action, dict):
        raise SimulationBackendError("INVALID_ACTION_SCHEMA", "action", "action must be an object")

    action_type = _require_text(action, "actionType")
    expected_target_type = SUPPORTED_ACTION_TARGETS.get(action_type)
    if expected_target_type is None:
        raise SimulationBackendError("UNSUPPORTED_ACTION_TYPE", "actionType", f"unsupported action type: {action_type}")

    target = action.get("target")
    endpoint = _measurement_endpoint(action) if action_type == "measurePoint" else None
    wire_endpoints = _wire_endpoints(action) if action_type == "replaceWire" else None
    if not isinstance(target, dict):
        if action_type == "measurePoint":
            target = {"type": expected_target_type, "id": f"{endpoint['componentId']}::{endpoint['portId']}"}
        elif action_type == "replaceWire" and wire_endpoints is not None:
            target = {"type": expected_target_type}
        else:
            raise SimulationBackendError("INVALID_ACTION_SCHEMA", "target", "target must be an object")

    target_type = _require_text(target, "type")
    if target_type != expected_target_type:
        raise SimulationBackendError(
            "INVALID_ACTION_SCHEMA",
            "target.type",
            f"target.type must be {expected_target_type} for {action_type}",
        )
    target_id = _text(target.get("id"))
    if not target_id and action_type == "measurePoint":
        target_id = f"{endpoint['componentId']}::{endpoint['portId']}"
    if not target_id and wire_endpoints is None:
        raise SimulationBackendError("INVALID_ACTION_SCHEMA", "target.id", "target.id is required")
    normalized = {
        "protocolVersion": _text(action.get("protocolVersion")) or "1.0",
        "operationId": _text(action.get("operationId")),
        "actionType": action_type,
        "target": {
            "type": target_type,
            **({"id": target_id} if target_id else {}),
        },
        **({"targetId": target_id} if target_id else {}),
        "steps": _validate_steps(action.get("steps")),
        "safetyState": action.get("safetyState") if isinstance(action.get("safetyState"), dict) else {},
        "rawAction": action.get("rawAction") if isinstance(action.get("rawAction"), dict) else {},
    }
    if wire_endpoints is not None:
        normalized.update(wire_endpoints)
    if action_type == "measurePoint":
        normalized.update(endpoint)
        normalized["elementName"] = _require_text(action, "elementName")
    elif action_type == "adjustDisplayConsoleParameter":
        parameters = action.get("parameters") if isinstance(action.get("parameters"), dict) else {}
        parameter = _text(action.get("parameter") or action.get("parameterName"))
        if parameter:
            if "value" not in action:
                raise SimulationBackendError("INVALID_ACTION_SCHEMA", "value", "value is required")
            parameters = {**parameters, parameter: action.get("value")}
        if not parameters:
            raise SimulationBackendError(
                "INVALID_ACTION_SCHEMA",
                "parameters",
                "parameters or parameter/value is required",
            )
        if len(parameters) != 1:
            raise SimulationBackendError(
                "INVALID_ACTION_SCHEMA",
                "parameters",
                "only one display-console parameter may be adjusted per action",
            )
        normalized["parameters"] = dict(parameters)
        component_id = _text(action.get("componentId") or action.get("targetComponentId"))
        if component_id:
            normalized["componentId"] = component_id
    else:
        fault_id = _text(action.get("faultId"))
        if fault_id:
            normalized["faultId"] = fault_id
    client_time = _text(action.get("clientTime"))
    if client_time:
        normalized["clientTime"] = client_time
    return normalized
