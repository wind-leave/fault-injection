# Python 模块：backend/practice_actions.py。
# 公开定义：PracticeActionRuntime。
# 依赖模块：backend.schemas。
from backend.schemas import SimulationBackendError, ensure_number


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


# 规范化后的动作类型（_normalized_action_type）。
# 参数 action：动作。
# 返回路径：_text(action.get('actionType') or action.get('type')).replace('_', '').replace('-', '').lower()。
# Coordinate normalized action type.
# Input action: Incoming practice action or normalized action record.
# Return case: _text(action.get('actionType') or action.get('type')).replace('_', '').replace('-', '').lower().
# Delegates to _text, action.get.
def _normalized_action_type(action):
    return _text(action.get("actionType") or action.get("type")).replace("_", "").replace("-", "").lower()


# 目标标识（_target_id）。
# 参数 action：动作。
# 返回路径：_text(action.get('targetId') or action.get('componentId') or action.get('nodeId') or action.get('edgeId') or action.get('lineId'))。
# Coordinate target id.
# Input action: Incoming practice action or normalized action record.
# Return case: the result of _text.
# Delegates to _text, action.get.
def _target_id(action):
    return _text(
        action.get("targetId")
        or action.get("componentId")
        or action.get("nodeId")
        or action.get("edgeId")
        or action.get("lineId")
    )


# 实训动作运行态（PracticeActionRuntime）。
# 类接口：__init__, _normalize_display_console_controls, skipped, apply, _require_target, _require_node, _require_edge, _disable_target_faults, _adjust_display_console_parameters, _replace_component, _replace_wire, _disconnect_line。
class PracticeActionRuntime:
    # 初始化（__init__）。
    # 参数 simulation_session：仿真会话。
    # 参数 display_console_controls：显示控制台controls；默认 None。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input simulation_session: Simulation session supplied by the caller.
    # Input display_console_controls: Display console controls supplied by the caller. Defaults to None.
    # Updates member state: self.simulation_session, self.display_console_controls.
    # Delegates to self._normalize_display_console_controls.
    def __init__(self, simulation_session, display_console_controls=None):
        # 实例状态 self.simulation_session：仿真会话。
        # 初始化值：simulation_session。
        self.simulation_session = simulation_session
        # 实例状态 self.display_console_controls：显示控制台controls。
        # 初始化值：self._normalize_display_console_controls(display_console_controls)。
        self.display_console_controls = self._normalize_display_console_controls(display_console_controls)

    # 规范化显示控制台controls（_normalize_display_console_controls）。
    # 参数 controls：controls。
    # 返回路径：normalized。
    # 分支条件：not isinstance(control, dict)；满足时执行对应分支。
    # 分支条件：console_id and component_id and parameter_keys；满足时执行对应分支。
    # Normalize display console controls.
    # Input controls: Controls supplied by the caller.
    # Return case: the normalized value.
    # Updates member state: [], normalized.
    # Delegates to _text, control.get, normalized.setdefault.
    def _normalize_display_console_controls(self, controls):
        normalized = {}
        for control in controls if isinstance(controls, list) else []:
            if not isinstance(control, dict):
                continue
            console_id = _text(control.get("displayConsoleId") or control.get("consoleId"))
            component_id = _text(control.get("targetComponentId") or control.get("componentId"))
            parameter_keys = {
                _text(key)
                for key in (control.get("parameterKeys") if isinstance(control.get("parameterKeys"), list) else [])
                if _text(key)
            }
            if console_id and component_id and parameter_keys:
                normalized.setdefault(console_id, {})[component_id] = {
                    "displayConsoleId": console_id,
                    "targetComponentId": component_id,
                    "componentType": _text(control.get("componentType")),
                    "parameterKeys": parameter_keys,
                }
        return normalized

    # skipped（skipped）。
    # 参数 action：动作。
    # 参数 warning：warning；默认 'action skipped by business rules'。
    # 返回字段：status（状态）、actionType（动作类型）、changes（changes）、warnings（warnings）。
    # Coordinate skipped.
    # Input action: Incoming practice action or normalized action record.
    # Input warning: Warning supplied by the caller. Defaults to 'action skipped by business rules'.
    # Return case: a dictionary with status, actionType, changes, warnings.
    # Delegates to action.get.
    def skipped(self, action, warning="action skipped by business rules"):
        return {
            "status": "skipped",
            "actionType": action.get("actionType") or "",
            "changes": [],
            "warnings": [warning],
        }

    # 应用（apply）。
    # 参数 action：动作。
    # 返回字段：status（状态）、actionType（动作类型）、changes（changes）、warnings（warnings）。
    # 返回字段：status（状态）、actionType（动作类型）、changes（changes）、warnings（warnings）。
    # 分支条件：not isinstance(action, dict)；满足时执行对应分支。
    # 分支条件：action_type == 'adjustdisplayconsoleparameter'；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Apply .
    # Input action: Incoming practice action or normalized action record.
    # Return case: a dictionary with status, actionType, changes, warnings.
    # Delegates to SimulationBackendError, _normalized_action_type, self._adjust_display_console_parameters.
    # Delegates to self._replace_component, self._replace_wire, self._disconnect_line.
    # Delegates to self._reconnect_line, self._reset_device, self._adjust_parameters.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'action', 'action must be an object').
    def apply(self, action):
        if not isinstance(action, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "action", "action must be an object")

        action_type = _normalized_action_type(action)
        if action_type == "adjustdisplayconsoleparameter":
            changes = self._adjust_display_console_parameters(action)
        elif action_type in {"replacecomponent", "repaircomponent"}:
            changes = self._replace_component(action)
        elif action_type == "replacewire":
            changes = self._replace_wire(action)
        elif action_type == "disconnectline":
            changes = self._disconnect_line(action)
        elif action_type == "reconnectline":
            changes = self._reconnect_line(action)
        elif action_type == "resetdevice":
            changes = self._reset_device(action)
        elif action_type == "adjustparameter":
            changes = self._adjust_parameters(action)
        else:
            return {
                "status": "ignored",
                "actionType": action.get("actionType") or "",
                "changes": [],
                "warnings": ["action does not modify simulation state"],
            }

        return {
            "status": "applied",
            "actionType": action.get("actionType") or "",
            "changes": changes,
            "warnings": [],
        }

    # require目标（_require_target）。
    # 参数 action：动作。
    # 参数 field：字段。
    # 返回路径：target_id。
    # 分支条件：not target_id；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate require target.
    # Input action: Incoming practice action or normalized action record.
    # Input field: Field supplied by the caller.
    # Return case: the target id value.
    # Delegates to _target_id, SimulationBackendError.
    # Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} is required').
    def _require_target(self, action, field):
        target_id = _target_id(action)
        if not target_id:
            raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} is required")
        return target_id

    # require节点（_require_node）。
    # 参数 node_id：节点标识。
    # 参数 field：字段；默认 'targetId'。
    # 返回路径：node。
    # 分支条件：node is None；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate require node.
    # Input node_id: Stable identifier for node.
    # Input field: Field supplied by the caller. Defaults to 'targetId'.
    # Return case: the node value.
    # Delegates to self.simulation_session.graph.nodes.get, SimulationBackendError.
    # Raises SimulationBackendError('TARGET_NOT_FOUND', field, f'node not found: {node_id}').
    def _require_node(self, node_id, field="targetId"):
        node = self.simulation_session.graph.nodes.get(node_id)
        if node is None:
            raise SimulationBackendError("TARGET_NOT_FOUND", field, f"node not found: {node_id}")
        return node

    # require连线（_require_edge）。
    # 参数 edge_id：连线标识。
    # 参数 field：字段；默认 'targetId'。
    # 返回路径：edge。
    # 分支条件：edge is None；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate require edge.
    # Input edge_id: Stable identifier for edge.
    # Input field: Field supplied by the caller. Defaults to 'targetId'.
    # Return case: the edge value.
    # Delegates to SimulationBackendError.
    # Raises SimulationBackendError('TARGET_NOT_FOUND', field, f'edge not found: {edge_id}').
    def _require_edge(self, edge_id, field="targetId"):
        edge = next((item for item in self.simulation_session.graph.edges if item.id == edge_id), None)
        if edge is None:
            raise SimulationBackendError("TARGET_NOT_FOUND", field, f"edge not found: {edge_id}")
        return edge

    # disable目标故障集合（_disable_target_faults）。
    # 参数 target_id：目标标识。
    # 返回路径：changes。
    # 分支条件：_text(fault.get('targetId')) != target_id or not bool(fault.get('enabled', True))；满足时执行对应分支。
    # Coordinate disable target faults.
    # Input target_id: Stable identifier for target.
    # Return case: the changes value.
    # Updates member state: fault[], changes.
    # Delegates to _text, fault.get, changes.append.
    def _disable_target_faults(self, target_id):
        changes = []
        for fault in self.simulation_session.fault_runtime.fault_instances:
            if _text(fault.get("targetId")) != target_id or not bool(fault.get("enabled", True)):
                continue
            fault["enabled"] = False
            changes.append({
                "type": "fault_disabled",
                "faultId": fault.get("faultId") or "",
                "targetId": fault.get("targetId") or "",
                "previousEnabled": True,
                "newEnabled": False,
            })
        return changes

    # adjust显示控制台参数（_adjust_display_console_parameters）。
    # 参数 action：动作。
    # 返回路径：changes。
    # 分支条件：controls is None；满足时执行对应分支。
    # 分支条件：component_id；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate adjust display console parameters.
    # Input action: Incoming practice action or normalized action record.
    # Return case: the changes value.
    # Updates member state: validated_updates, node.parameters[], changes.
    # Delegates to self._require_target, self.display_console_controls.get, SimulationBackendError.
    # Delegates to _text, action.get, controls.get.
    # Delegates to iter, controls.values, self._require_node.
    # Raises SimulationBackendError('TARGET_NOT_FOUND', 'target.id', f'display console control not found: {console_id}').
    # Raises SimulationBackendError('INVALID_ACTION_SCHEMA', 'componentId', f'componentId is not controlled by display console {conso.
    def _adjust_display_console_parameters(self, action):
        console_id = self._require_target(action, "target.id")
        controls = self.display_console_controls.get(console_id)
        if controls is None:
            raise SimulationBackendError(
                "TARGET_NOT_FOUND",
                "target.id",
                f"display console control not found: {console_id}",
            )
        component_id = _text(action.get("componentId") or action.get("targetComponentId"))
        if component_id:
            control = controls.get(component_id)
            if control is None:
                raise SimulationBackendError(
                    "INVALID_ACTION_SCHEMA",
                    "componentId",
                    f"componentId is not controlled by display console {console_id}: {component_id}",
                )
        elif len(controls) == 1:
            control = next(iter(controls.values()))
        else:
            raise SimulationBackendError(
                "INVALID_ACTION_SCHEMA",
                "componentId",
                f"componentId is required for display console {console_id}",
            )
        expected_component_id = control["targetComponentId"]
        node = self._require_node(expected_component_id, "componentId")
        updates = action.get("parameters") if isinstance(action.get("parameters"), dict) else {}
        if not updates:
            raise SimulationBackendError("INVALID_ACTION_SCHEMA", "parameters", "parameters is required")
        if len(updates) != 1:
            raise SimulationBackendError(
                "INVALID_ACTION_SCHEMA",
                "parameters",
                "only one display-console parameter may be adjusted per action",
            )

        validated_updates = []
        for name, raw_value in updates.items():
            parameter_name = _text(name)
            if parameter_name not in control["parameterKeys"]:
                raise SimulationBackendError(
                    "PARAMETER_NOT_ALLOWED",
                    f"parameters.{parameter_name}",
                    f"parameter is not controlled by display console {console_id}: {parameter_name}",
                )
            new_value = ensure_number(raw_value, f"parameters.{parameter_name}")
            validated_updates.append((parameter_name, new_value))

        changes = []
        for parameter_name, new_value in validated_updates:
            old_value = node.parameters.get(parameter_name)
            node.parameters[parameter_name] = new_value
            changes.append({
                "type": "display_console_parameter_updated",
                "displayConsoleId": console_id,
                "nodeId": expected_component_id,
                "parameter": parameter_name,
                "previousValue": old_value,
                "newValue": new_value,
            })
        return changes

    # 替换组件（_replace_component）。
    # 参数 action：动作。
    # 返回路径：changes。
    # Replace component.
    # Input action: Incoming practice action or normalized action record.
    # Return case: the changes value.
    # Updates member state: changes.
    # Delegates to self._require_target, self._require_node, self._disable_target_faults.
    # Delegates to changes.append.
    def _replace_component(self, action):
        node_id = self._require_target(action, "targetId")
        self._require_node(node_id, "target.id")
        changes = self._disable_target_faults(node_id)
        changes.append({
            "type": "component_replaced",
            "componentId": node_id,
            "clearedFaultIds": [change["faultId"] for change in changes],
        })
        return changes

    # 替换wire（_replace_wire）。
    # 参数 action：动作。
    # 返回路径：changes。
    # 分支条件：edge_id and edge_id not in edge_ids；满足时执行对应分支。
    # 分支条件：not edge_ids；满足时执行对应分支。
    # Replace wire.
    # Input action: Incoming practice action or normalized action record.
    # Return case: the changes value.
    # Updates member state: edge_ids, changes.
    # Delegates to action.get, _text, edge_ids.append.
    # Delegates to self._require_target, self._require_edge, changes.extend.
    # Delegates to self._disable_target_faults, self.simulation_session.fault_runtime.reconnect_edge, change.get.
    def _replace_wire(self, action):
        edge_ids = []
        for candidate in action.get("targetIds") if isinstance(action.get("targetIds"), list) else []:
            edge_id = _text(candidate)
            if edge_id and edge_id not in edge_ids:
                edge_ids.append(edge_id)
        if not edge_ids:
            edge_ids = [self._require_target(action, "targetId")]
        for edge_id in edge_ids:
            self._require_edge(edge_id, "target.id")
        changes = []
        for edge_id in edge_ids:
            changes.extend(self._disable_target_faults(edge_id))
            self.simulation_session.fault_runtime.reconnect_edge(edge_id)
        cleared_fault_ids = [
            change["faultId"] for change in changes
            if change.get("type") == "fault_disabled"
        ]
        changes.append({
            "type": "wire_replaced",
            "wireId": edge_ids[0],
            "wireIds": edge_ids,
            "clearedFaultIds": cleared_fault_ids,
        })
        return changes

    # 断开连线（_disconnect_line）。
    # 参数 action：动作。
    # 返回路径：[{'type': 'line_disconnected', 'edgeId': edge_id}]。
    # Disconnect line.
    # Input action: Incoming practice action or normalized action record.
    # Return case: a list of 1 entries.
    # Delegates to self._require_target, self._require_edge, self.simulation_session.fault_runtime.disconnect_edge.
    def _disconnect_line(self, action):
        edge_id = self._require_target(action, "targetId")
        self._require_edge(edge_id)
        self.simulation_session.fault_runtime.disconnect_edge(edge_id)
        return [{"type": "line_disconnected", "edgeId": edge_id}]

    # 重新连接连线（_reconnect_line）。
    # 参数 action：动作。
    # 返回路径：[{'type': 'line_reconnected', 'edgeId': edge_id}]。
    # Coordinate reconnect line.
    # Input action: Incoming practice action or normalized action record.
    # Return case: a list of 1 entries.
    # Delegates to self._require_target, self._require_edge, self.simulation_session.fault_runtime.reconnect_edge.
    def _reconnect_line(self, action):
        edge_id = self._require_target(action, "targetId")
        self._require_edge(edge_id)
        self.simulation_session.fault_runtime.reconnect_edge(edge_id)
        return [{"type": "line_reconnected", "edgeId": edge_id}]

    # 重置设备（_reset_device）。
    # 参数 action：动作。
    # 返回路径：[{'type': 'device_state_reset', 'nodeId': node_id, 'clearedModes': removed_modes, 'clearedPreviousValueModes': removed_previous, 'clearedEdgeStateIds'。
    # 分支条件：node_id in states；满足时执行对应分支。
    # 分支条件：len(key) == 2 and key[1] == node_id；满足时执行对应分支。
    # Reset device.
    # Input action: Incoming practice action or normalized action record.
    # Return case: a list of 1 entries.
    # Updates member state: removed_modes, states, removed_previous.
    # Updates member state: self.simulation_session.previous_values, self.simulation_session.fault_runtime.edge_state.
    # Delegates to self._require_target, self._require_node, self.simulation_session.module_states.items.
    # Delegates to removed_modes.append, states.pop, removed_previous.append.
    # Delegates to self.simulation_session.previous_values.pop, self.simulation_session.fault_runtime.edge_state.pop.
    def _reset_device(self, action):
        node_id = self._require_target(action, "targetId")
        self._require_node(node_id)
        removed_modes = []
        for mode, states in self.simulation_session.module_states.items():
            if node_id in states:
                removed_modes.append(mode)
                states.pop(node_id, None)
        removed_previous = []
        for key in list(self.simulation_session.previous_values):
            if len(key) == 2 and key[1] == node_id:
                removed_previous.append(key[0])
                self.simulation_session.previous_values.pop(key, None)
        related_edges = [
            edge.id
            for edge in self.simulation_session.graph.edges
            if edge.source_node_id == node_id or edge.target_node_id == node_id
        ]
        for edge_id in related_edges:
            self.simulation_session.fault_runtime.edge_state.pop(edge_id, None)
        return [{
            "type": "device_state_reset",
            "nodeId": node_id,
            "clearedModes": removed_modes,
            "clearedPreviousValueModes": removed_previous,
            "clearedEdgeStateIds": related_edges,
        }]

    # adjust参数（_adjust_parameters）。
    # 参数 action：动作。
    # 返回路径：changes。
    # 分支条件：isinstance(action.get('parameters'), dict)；满足时执行对应分支。
    # 分支条件：parameter；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate adjust parameters.
    # Input action: Incoming practice action or normalized action record.
    # Return case: the changes value.
    # Updates member state: updates, updates[], node.parameters[].
    # Updates member state: changes.
    # Delegates to self._require_target, self._require_node, action.get.
    # Delegates to updates.update, _text, SimulationBackendError.
    # Delegates to updates.items, ensure_number, node.parameters.get.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'value', 'value is required').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'parameter', 'parameter or parameters is required').
    def _adjust_parameters(self, action):
        node_id = self._require_target(action, "targetId")
        node = self._require_node(node_id)
        updates = {}
        if isinstance(action.get("parameters"), dict):
            updates.update(action["parameters"])
        parameter = _text(action.get("parameter") or action.get("parameterName"))
        if parameter:
            if "value" not in action:
                raise SimulationBackendError("INVALID_SCHEMA", "value", "value is required")
            updates[parameter] = action.get("value")
        if not updates:
            raise SimulationBackendError("INVALID_SCHEMA", "parameter", "parameter or parameters is required")

        changes = []
        for name, raw_value in updates.items():
            parameter_name = _text(name)
            if not parameter_name:
                raise SimulationBackendError("INVALID_SCHEMA", "parameter", "parameter name is required")
            new_value = ensure_number(raw_value, f"parameters.{parameter_name}")
            old_value = node.parameters.get(parameter_name)
            node.parameters[parameter_name] = new_value
            changes.append({
                "type": "parameter_updated",
                "nodeId": node_id,
                "parameter": parameter_name,
                "previousValue": old_value,
                "newValue": new_value,
            })
        return changes
