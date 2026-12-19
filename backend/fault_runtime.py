# Python 模块：backend/fault_runtime.py。
# 公开定义：FaultRuntime。
# 依赖模块：copy、hashlib。
import copy
import hashlib


# 故障运行态（FaultRuntime）。
# 类接口：__init__, disconnect_edge, reconnect_edge, can_use_single_path, _is_active, _parameter_key, _parameter_keys, _is_module_parameter_fault, _signal_binding_name, _matches_node_signal, _frozen_signal_value, _zero_like。
class FaultRuntime:
    # 初始化（__init__）。
    # 参数 fault_instances：故障实例集合。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 每个运行时实例独立持有冻结值、连线状态和故障生命周期集合。
    # 输入故障列表会浅复制为新列表，列表中的故障对象仍保持原引用。
    # Coordinate init.
    # Input fault_instances: Fault instances supplied by the caller.
    # Updates member state: self.fault_instances, self.edge_state, self.frozen_parameters.
    # Updates member state: self.frozen_signals, self.started_fault_ids, self.ended_fault_ids.
    # Updates member state: self.disconnected_edge_ids.
    def __init__(self, fault_instances):
        # 实例状态 self.fault_instances：故障实例集合。
        # 初始化值：list(fault_instances or [])。
        self.fault_instances = list(fault_instances or [])
        # 实例状态 self.edge_state：连线状态。
        # 初始化值：{}。
        self.edge_state = {}
        # 实例状态 self.frozen_parameters：冻结参数。
        # 初始化值：{}。
        self.frozen_parameters = {}
        # 实例状态 self.frozen_signals：冻结信号集合。
        # 初始化值：{}。
        self.frozen_signals = {}
        # 实例状态 self.started_fault_ids：已开始故障标识集合。
        # 初始化值：set()。
        self.started_fault_ids = set()
        # 实例状态 self.ended_fault_ids：已结束故障标识集合。
        # 初始化值：set()。
        self.ended_fault_ids = set()
        # 实例状态 self.disconnected_edge_ids：已断开连线标识集合。
        # 初始化值：set()。
        self.disconnected_edge_ids = set()
        self._batch_targets = None

    def for_batch(self):
        """Index faults in declaration order for one synchronous step request.

        A shallow view shares the session's mutable delay queues, frozen values
        and event sets. The index itself never survives a parameter/target edit.
        """
        if not self.fault_instances:
            return self
        view = copy.copy(self)
        view._batch_targets = {}
        for fault in self.fault_instances:
            if fault.get("enabled", True):
                view._batch_targets.setdefault(fault.get("targetId"), []).append(fault)
        return view

    def _target_faults(self, target_id):
        if self._batch_targets is None:
            return self.fault_instances
        return self._batch_targets.get(target_id, ())

    # 断开连线（disconnect_edge）。
    # 参数 edge_id：连线标识。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Disconnect edge.
    # Input edge_id: Stable identifier for edge.
    # Updates member state: self.disconnected_edge_ids.
    # Delegates to self.disconnected_edge_ids.add.
    def disconnect_edge(self, edge_id):
        self.disconnected_edge_ids.add(edge_id)

    # 重新连接连线（reconnect_edge）。
    # 参数 edge_id：连线标识。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate reconnect edge.
    # Input edge_id: Stable identifier for edge.
    # Updates member state: self.disconnected_edge_ids.
    # Delegates to self.disconnected_edge_ids.discard.
    def reconnect_edge(self, edge_id):
        self.disconnected_edge_ids.discard(edge_id)

    # Whether actual and reference paths are guaranteed to be identical.
    # 返回路径：not self.fault_instances and (not self.disconnected_edge_ids)。
    # Coordinate can use single path.
    # Return case: not self.fault_instances and (not self.disconnected_edge_ids).
    def can_use_single_path(self):
        """Whether actual and reference paths are guaranteed to be identical.

        A configured fault may affect state before or after its active window
        (for example, a delayed or held edge value), so merely checking whether
        a fault is active at one timestamp is not sufficient.  The simulation
        engine may share a path only when the run has no configured faults and
        no line is manually disconnected.
        """
        return not self.fault_instances and not self.disconnected_edge_ids

    # 判断激活状态（_is_active）。
    # 参数 fault：故障。
    # 参数 time：时间。
    # 返回路径：False。
    # 返回路径：time >= start and (duration == 0.0 or time <= end)。
    # 分支条件：not fault.get('enabled', True)；满足时执行对应分支。
    # enabled 缺省为启用；显式禁用会先于时间窗判定返回。
    # duration 为零代表持续生效；正持续时间包含起点和终点。
    # 负持续时间会把结束时间收敛到起点，通常仅在起点这一时刻满足窗口条件。
    # Determine active.
    # Input fault: Fault supplied by the caller.
    # Input time: Current simulation time in seconds.
    # Return case: False.
    # Return case: time >= start and (duration == 0.0 or time <= end).
    # Early exit when not fault.get('enabled', True): False.
    # Delegates to fault.get.
    def _is_active(self, fault, time):
        if not fault.get("enabled", True):
            return False
        start = float(fault.get("startTime", 0.0))
        duration = float(fault.get("duration", 0.0))
        end = start + max(duration, 0.0)
        return time >= start and (duration == 0.0 or time <= end)

    # 参数键（_parameter_key）。
    # 参数 fault：故障。
    # 返回路径：key。
    # 返回路径：target_field[len(prefix):]。
    # 返回路径：''。
    # 分支条件：key；满足时执行对应分支。
    # 分支条件：normalized_target_field.startswith(prefix)；满足时执行对应分支。
    # Coordinate parameter key.
    # Input fault: Fault supplied by the caller.
    # Return case: the key value.
    # Return case: target_field[len(prefix):].
    # Return case: ''.
    # Early exit when key: the key value.
    # Early exit when normalized_target_field.startswith(prefix): target_field[len(prefix):].
    # Delegates to fault.get, target_field.lower, normalized_target_field.startswith.
    @staticmethod
    def _parameter_key(fault):
        key = str(fault.get("parameterKey") or fault.get("targetParameter") or "").strip()
        if key:
            return key
        target_field = str(fault.get("targetField") or "").strip()
        normalized_target_field = target_field.lower()
        for prefix in ("params.", "parameter.", "parameters."):
            if normalized_target_field.startswith(prefix):
                return target_field[len(prefix):]
        return ""

    # 参数键集合（_parameter_keys）。
    # 参数 fault：故障。
    # 返回路径：keys。
    # 分支条件：isinstance(configured, list)；满足时执行对应分支。
    # 分支条件：key and key not in keys；满足时执行对应分支。
    # 显式 parameterKeys 保持首次出现的顺序，并去除空键和重复键。
    # 单个主参数若尚未出现，会插在列表首位，以维持旧配置的优先顺序。
    # Coordinate parameter keys.
    # Input fault: Fault supplied by the caller.
    # Return case: the keys value.
    # Updates member state: keys.
    # Delegates to fault.get, keys.append, cls._parameter_key.
    # Delegates to keys.insert.
    @classmethod
    def _parameter_keys(cls, fault):
        configured = fault.get("parameterKeys")
        keys = []
        if isinstance(configured, list):
            for value in configured:
                key = str(value or "").strip()
                if key and key not in keys:
                    keys.append(key)
        primary = cls._parameter_key(fault)
        if primary and primary not in keys:
            keys.insert(0, primary)
        return keys

    # 判断模块参数故障（_is_module_parameter_fault）。
    # 参数 fault：故障。
    # 返回路径：bool(self._parameter_keys(fault)) and fault.get('injectionForm') == 'module-variable'。
    # Determine module parameter fault.
    # Input fault: Fault supplied by the caller.
    # Return case: bool(self._parameter_keys(fault)) and fault.get('injectionForm') == 'module-variable'.
    # Delegates to self._parameter_keys, fault.get.
    def _is_module_parameter_fault(self, fault):
        return bool(self._parameter_keys(fault)) and fault.get("injectionForm") == "module-variable"

    # 信号绑定名称（_signal_binding_name）。
    # 参数 fault：故障。
    # 返回路径：str(fault.get('bindingObject') or fault.get('targetVariable') or '').strip().lower()。
    # Coordinate signal binding name.
    # Input fault: Fault supplied by the caller.
    # Return case: str(fault.get('bindingObject') or fault.get('targetVariable') or '').strip().lower().
    # Delegates to fault.get.
    @staticmethod
    def _signal_binding_name(fault):
        return str(
            fault.get("bindingObject")
            or fault.get("targetVariable")
            or ""
        ).strip().lower()

    # matches节点信号（_matches_node_signal）。
    # 参数 fault：故障。
    # 参数 node_id：节点标识。
    # 参数 direction：方向。
    # 参数 signal_name：信号名称。
    # 参数 is_primary：判断primary。
    # 返回路径：False。
    # 返回路径：bool(is_primary)。
    # 返回路径：target_field == f'{direction}.{normalized_name}' or self._signal_binding_name(fault) == normalized_name。
    # 分支条件：fault.get('targetId') != node_id or self._is_module_parameter_fault(fault)；满足时执行对应分支。
    # 分支条件：not target_field；满足时执行对应分支。
    # Coordinate matches node signal.
    # Input fault: Fault supplied by the caller.
    # Input node_id: Stable identifier for node.
    # Input direction: Direction supplied by the caller.
    # Input signal_name: Signal name supplied by the caller.
    # Input is_primary: Is primary supplied by the caller.
    # Return case: False.
    # Return case: the result of bool.
    # Return case: target_field == f'{direction}.{normalized_name}' or self._signal_binding_name(fault) == normalized_n.
    # Early exit when fault.get('targetId') != node_id or self._is_module_parameter_fault(fault): False.
    # Early exit when not target_field: the result of bool.
    # Delegates to fault.get, self._is_module_parameter_fault, self._signal_binding_name.
    def _matches_node_signal(self, fault, node_id, direction, signal_name, is_primary):
        if fault.get("targetId") != node_id or self._is_module_parameter_fault(fault):
            return False
        target_field = str(fault.get("targetField") or "").strip().lower()
        normalized_name = str(signal_name or "").strip().lower()
        if not target_field:
            return bool(is_primary)
        return target_field == f"{direction}.{normalized_name}" or (
            self._signal_binding_name(fault) == normalized_name
        )

    # 冻结信号值（_frozen_signal_value）。
    # 参数 fault：故障。
    # 参数 target_id：目标标识。
    # 参数 target_field：目标字段。
    # 参数 value：值。
    # 参数 cycle：cycle；默认 None。
    # 返回路径：copy.deepcopy(self.frozen_signals[key])。
    # 分支条件：key not in self.frozen_signals；满足时执行对应分支。
    # 缓存键同时包含故障标识、目标、字段和周期，避免不同注入位置共用冻结样本。
    # 首次冻结和后续读取均使用深复制，防止调用方改动缓存中的原始样本。
    # Coordinate frozen signal value.
    # Input fault: Fault supplied by the caller.
    # Input target_id: Stable identifier for target.
    # Input target_field: Target field supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Input cycle: Cycle supplied by the caller. Defaults to None.
    # Return case: the result of copy.deepcopy.
    # Updates member state: self.frozen_signals[].
    # Delegates to fault.get, copy.deepcopy.
    def _frozen_signal_value(self, fault, target_id, target_field, value, cycle=None):
        key = (str(fault.get("faultId", "")), str(target_id), str(target_field), cycle)
        if key not in self.frozen_signals:
            self.frozen_signals[key] = copy.deepcopy(value)
        return copy.deepcopy(self.frozen_signals[key])

    # zero同形（_zero_like）。
    # 参数 value：值。
    # 返回路径：result。
    # 返回路径：[FaultRuntime._zero_like(item) for item in value]。
    # 返回路径：0.0。
    # 分支条件：FaultRuntime._is_complex_envelope(value)；满足时执行对应分支。
    # 分支条件：isinstance(value, list)；满足时执行对应分支。
    # 复包络保留频率等元数据，仅清零 I/Q；普通数组递归保留形状。
    # 标量或其他值统一回退为数值零，供信号断开等路径使用。
    # Coordinate zero like.
    # Input value: Input value to normalize, inspect or transform.
    # Return case: the result value.
    # Return case: the collection built from the matching entries.
    # Return case: 0.0.
    # Updates member state: result[].
    # Early exit when isinstance(value, list): the collection built from the matching entries.
    # Delegates to FaultRuntime._is_complex_envelope, copy.deepcopy, FaultRuntime._zero_like.
    @staticmethod
    def _zero_like(value):
        if FaultRuntime._is_complex_envelope(value):
            result = copy.deepcopy(value)
            result["i"] = 0.0
            result["q"] = 0.0
            return result
        if isinstance(value, list):
            return [FaultRuntime._zero_like(item) for item in value]
        return 0.0

    # 判断复数包络（_is_complex_envelope）。
    # 参数 value：值。
    # 返回路径：False。
    # 返回路径：True。
    # 分支条件：not isinstance(value, dict)；满足时执行对应分支。
    # Determine complex envelope.
    # Input value: Input value to normalize, inspect or transform.
    # Return case: False.
    # Return case: True.
    # Early exit when not isinstance(value, dict): False.
    # Delegates to value.get.
    @staticmethod
    def _is_complex_envelope(value):
        if not isinstance(value, dict):
            return False
        try:
            float(value.get("i"))
            float(value.get("q"))
            float(value.get("referenceFrequencyHz"))
        except (TypeError, ValueError):
            return False
        return True

    # Apply the frontend layered signal subset to one complete I/Q frame.
    # 参数 fault：故障。
    # 参数 target_id：目标标识。
    # 参数 target_field：目标字段。
    # 参数 value：值。
    # 参数 time：时间。
    # 返回路径：result。
    # 返回路径：self._frozen_signal_value(fault, target_id, target_field, result)。
    # 分支条件：fault_type == 'signal_attenuation'；满足时执行对应分支。
    # 分支条件：'scale' in params；满足时执行对应分支。
    # Apply complex envelope fault.
    # Input fault: Fault supplied by the caller.
    # Input target_id: Stable identifier for target.
    # Input target_field: Target field supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Return case: the result value.
    # Return case: the result of self._frozen_signal_value.
    # Updates member state: result[].
    # Early exit when fault_type == 'signal_stuck': the result of self._frozen_signal_value.
    # Delegates to copy.deepcopy, fault.get, params.get.
    # Delegates to self._frozen_signal_value.
    def _apply_complex_envelope_fault(self, fault, target_id, target_field, value, time):
        """Apply the frontend layered signal subset to one complete I/Q frame."""
        result = copy.deepcopy(value)
        params = fault.get("parameters") or {}
        fault_type = fault.get("faultType")
        if fault_type == "signal_attenuation":
            if "scale" in params:
                scale = float(params.get("scale", 1.0))
            else:
                attenuation_db = max(0.0, float(params.get("attenuation_db", params.get("attenuationDb", 0.0))))
                scale = 10.0 ** (-attenuation_db / 20.0)
            result["i"] = float(result["i"]) * scale
            result["q"] = float(result["q"]) * scale
            return result
        if fault_type == "signal_cutoff":
            result["i"] = 0.0
            result["q"] = 0.0
            return result
        if fault_type == "signal_stuck":
            # A hold fault must retain the whole frame, including reference
            # frequency and impedance metadata, rather than one I/Q component.
            return self._frozen_signal_value(fault, target_id, target_field, result)
        return result

    # 向量注入示波器（_vector_injection_scope）。
    # 参数 fault：故障。
    # 返回路径：'item'。
    # 返回路径：'items' if scope in {'items', 'selected', 'partial'} else 'all'。
    # 分支条件：scope == 'item'；满足时执行对应分支。
    # Coordinate vector injection scope.
    # Input fault: Fault supplied by the caller.
    # Return case: 'item'.
    # Return case: 'items' or 'all'.
    # Early exit when scope == 'item': 'item'.
    # Delegates to fault.get.
    @staticmethod
    def _vector_injection_scope(fault):
        scope = str(fault.get("vectorInjectionScope", fault.get("vectorScope", ""))).strip().lower()
        if scope == "item":
            return "item"
        return "items" if scope in {"items", "selected", "partial"} else "all"

    # 向量注入索引（_vector_injection_index）。
    # 参数 fault：故障。
    # 参数 length：长度。
    # 返回路径：min(max(index, 0), max(length - 1, 0))。
    # Coordinate vector injection index.
    # Input fault: Fault supplied by the caller.
    # Input length: Length supplied by the caller.
    # Return case: the result of min.
    # Delegates to fault.get.
    @staticmethod
    def _vector_injection_index(fault, length):
        try:
            index = int(fault.get("vectorIndex", 0))
        except (TypeError, ValueError):
            index = 0
        return min(max(index, 0), max(length - 1, 0))

    # 向量注入indices（_vector_injection_indices）。
    # 参数 fault：故障。
    # 参数 length：长度。
    # 返回路径：indices。
    # 分支条件：not isinstance(raw_indices, list)；满足时执行对应分支。
    # 分支条件：index not in indices；满足时执行对应分支。
    # Coordinate vector injection indices.
    # Input fault: Fault supplied by the caller.
    # Input length: Length supplied by the caller.
    # Return case: the indices value.
    # Updates member state: indices.
    # Delegates to fault.get, indices.append.
    @classmethod
    def _vector_injection_indices(cls, fault, length):
        raw_indices = fault.get("vectorIndices")
        if not isinstance(raw_indices, list):
            raw_indices = [fault.get("vectorIndex", 0)]
        indices = []
        for raw_index in raw_indices:
            try:
                index = min(max(int(raw_index), 0), max(length - 1, 0))
            except (TypeError, ValueError):
                continue
            if index not in indices:
                indices.append(index)
        return indices

    # 应用向量故障（_apply_vector_fault）。
    # 参数 fault：故障。
    # 参数 target_id：目标标识。
    # 参数 target_field：目标字段。
    # 参数 value：值。
    # 参数 time：时间。
    # 参数 apply_item：应用项。
    # 返回路径：[apply_item(f'{target_field}[{item_index}]', item) if item_index == index else copy.deepcopy(item) for item_index, item in enumerate(value)]。
    # 返回路径：[apply_item(f'{target_field}[{item_index}]', item) if item_index in indices else copy.deepcopy(item) for item_index, item in enumerate(value)]。
    # 返回路径：[apply_item(f'{target_field}[{item_index}]', item) for item_index, item in enumerate(value)]。
    # 分支条件：scope == 'item'；满足时执行对应分支。
    # 分支条件：scope == 'items'；满足时执行对应分支。
    # Apply vector fault.
    # Input fault: Fault supplied by the caller.
    # Input target_id: Stable identifier for target.
    # Input target_field: Target field supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Input apply_item: Apply item supplied by the caller.
    # Return case: the collection built from the matching entries.
    # Delegates to fault.get, self._vector_injection_scope, self._vector_injection_index.
    # Delegates to apply_item, copy.deepcopy, self._vector_injection_indices.
    def _apply_vector_fault(self, fault, target_id, target_field, value, time, apply_item):
        # Protocol faults affect an entire transported message.  Vector
        # payloads are not independently selectable at the protocol layer.
        scope = "all" if fault.get("injectionForm") == "protocol-bus" else self._vector_injection_scope(fault)
        if scope == "item":
            index = self._vector_injection_index(fault, len(value))
            return [
                apply_item(f"{target_field}[{item_index}]", item) if item_index == index else copy.deepcopy(item)
                for item_index, item in enumerate(value)
            ]
        if scope == "items":
            indices = set(self._vector_injection_indices(fault, len(value)))
            return [
                apply_item(f"{target_field}[{item_index}]", item) if item_index in indices else copy.deepcopy(item)
                for item_index, item in enumerate(value)
            ]
        return [
            apply_item(f"{target_field}[{item_index}]", item)
            for item_index, item in enumerate(value)
        ]

    # 应用信号故障（_apply_signal_fault）。
    # 参数 fault：故障。
    # 参数 target_id：目标标识。
    # 参数 target_field：目标字段。
    # 参数 value：值。
    # 参数 time：时间。
    # 返回路径：self._apply_vector_fault(fault, target_id, target_field, value, time, lambda item_field, item: self._apply_signal_fault(fault, target_id, item_field, 。
    # 返回路径：self._apply_complex_envelope_fault(fault, target_id, target_field, value, time)。
    # 返回路径：result * float(params.get('efficiency', 1.0))。
    # 分支条件：isinstance(value, list)；满足时执行对应分支。
    # 分支条件：self._is_complex_envelope(value)；满足时执行对应分支。
    # Apply signal fault.
    # Input fault: Fault supplied by the caller.
    # Input target_id: Stable identifier for target.
    # Input target_field: Target field supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Return case: the result of self._apply_vector_fault.
    # Return case: the result of self._apply_complex_envelope_fault.
    # Return case: result * float(params.get('efficiency', 1.0)).
    # Return case: (result + float(params.get('bias', params.get('delta_p', 0.0)))) * float(params.get('scale', 1.0)).
    # Early exit when isinstance(value, list): the result of self._apply_vector_fault.
    # Early exit when self._is_complex_envelope(value): the result of self._apply_complex_envelope_fault.
    # Early exit when fault_type == 'motor_efficiency_loss': result * float(params.get('efficiency', 1.0)).
    # Delegates to self._apply_vector_fault, self._is_complex_envelope, self._apply_complex_envelope_fault.
    # Delegates to fault.get, params.get, self._bounded_noise.
    # Delegates to abs, self._frozen_signal_value.
    def _apply_signal_fault(self, fault, target_id, target_field, value, time):
        if isinstance(value, list):
            return self._apply_vector_fault(
                fault,
                target_id,
                target_field,
                value,
                time,
                lambda item_field, item: self._apply_signal_fault(fault, target_id, item_field, item, time),
            )
        if self._is_complex_envelope(value):
            return self._apply_complex_envelope_fault(
                fault, target_id, target_field, value, time
            )
        params = fault.get("parameters") or {}
        fault_type = fault.get("faultType")
        result = float(value)
        # Keep the original output-level physical fault behaviour for legacy
        # packages that do not name a concrete signal field.
        if fault_type == "motor_efficiency_loss":
            return result * float(params.get("efficiency", 1.0))
        if fault_type == "parameter_bias":
            return (result + float(params.get("bias", params.get("delta_p", 0.0)))) * float(
                params.get("scale", 1.0)
            )
        if fault_type == "parameter_step":
            return float(params.get("targetValue", params.get("target_value", params.get("value", params.get("stepValue", params.get("step_value", params.get("step", result)))))))
        if fault_type == "parameter_drift":
            start = float(fault.get("startTime", params.get("start", 0.0)))
            return result + float(params.get("rate", 0.0)) * max(0.0, time - start)
        if fault_type == "sensor_bias":
            return result + float(params.get("bias", 0.0))
        if fault_type == "signal_attenuation":
            if "scale" in params:
                return result * float(params.get("scale", 1.0))
            attenuation_db = max(0.0, float(params.get("attenuation_db", params.get("attenuationDb", 0.0))))
            return result * (10.0 ** (-attenuation_db / 20.0))
        if fault_type == "noise_increase":
            amplitude = float(params.get("amplitude", params.get("std", 0.1)))
            return result + self._bounded_noise(
                params.get("seed", 1),
                fault.get("faultId", ""),
                time,
            ) * abs(amplitude)
        if fault_type == "signal_stuck":
            if "value" in params:
                return float(params["value"])
            return self._frozen_signal_value(fault, target_id, target_field, result)
        if fault_type == "signal_cutoff":
            return 0.0
        if fault_type == "intermittent":
            start = float(fault.get("startTime", params.get("start", 0.0)))
            period = max(float(params.get("period", 1.0)), 1e-9)
            duty = min(1.0, max(0.0, float(params.get("duty", 0.5))))
            elapsed = max(0.0, time - start)
            if (elapsed % period) / period >= duty:
                return result
            mode = str(params.get("mode", "hold")).strip().lower()
            if mode in {"bias", "add"}:
                return result + float(params.get("bias", 0.0))
            if mode in {"noise", "random"}:
                amplitude = float(params.get("amplitude", params.get("std", 0.1)))
                return result + self._bounded_noise(
                    params.get("seed", 1),
                    fault.get("faultId", ""),
                    time,
                ) * abs(amplitude)
            if mode == "zero":
                return 0.0
            if mode in {"multiply", "scale"}:
                return result * float(params.get("scale", 1.0))
            cycle = int(elapsed / period)
            return self._frozen_signal_value(fault, target_id, target_field, result, cycle)
        return result

    # 应用参数故障（_apply_parameter_fault）。
    # 参数 fault：故障。
    # 参数 parameter_key：参数键。
    # 参数 target_field：目标字段。
    # 参数 value：值。
    # 参数 time：时间。
    # 返回路径：self._apply_vector_fault(fault, fault.get('targetId', ''), target_field, value, time, lambda item_field, item: self._apply_parameter_fault(fault, para。
    # 返回路径：result + float(params.get('bias', params.get('delta_p', 0.0)))。
    # 返回路径：result * float(params.get('scale', 1.0))。
    # 分支条件：isinstance(value, list)；满足时执行对应分支。
    # 分支条件：fault_type == 'parameter_bias'；满足时执行对应分支。
    # Apply parameter fault.
    # Input fault: Fault supplied by the caller.
    # Input parameter_key: Parameter key supplied by the caller.
    # Input target_field: Target field supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Return case: the result of self._apply_vector_fault.
    # Return case: result + float(params.get('bias', params.get('delta_p', 0.0))).
    # Return case: result * float(params.get('scale', 1.0)).
    # Return case: the result of float.
    # Updates member state: self.frozen_parameters.
    # Early exit when isinstance(value, list): the result of self._apply_vector_fault.
    # Early exit when fault_type == 'parameter_bias': result + float(params.get('bias', params.get('delta_p', 0.0))).
    # Early exit when fault_type == 'parameter_degradation': result * float(params.get('scale', 1.0)).
    # Delegates to self._apply_vector_fault, fault.get, params.get.
    # Delegates to self.frozen_parameters.setdefault, self._bounded_noise, abs.
    def _apply_parameter_fault(self, fault, parameter_key, target_field, value, time):
        if isinstance(value, list):
            return self._apply_vector_fault(
                fault,
                fault.get("targetId", ""),
                target_field,
                value,
                time,
                lambda item_field, item: self._apply_parameter_fault(
                    fault, parameter_key, item_field, item, time
                ),
            )
        params = fault.get("parameters") or {}
        result = float(value)
        fault_type = fault.get("faultType")
        if fault_type == "parameter_bias":
            return result + float(params.get("bias", params.get("delta_p", 0.0)))
        if fault_type == "parameter_degradation":
            return result * float(params.get("scale", 1.0))
        if fault_type == "parameter_step":
            return float(params.get("targetValue", params.get("target_value", params.get("value", params.get("stepValue", params.get("step_value", params.get("step", result)))))))
        if fault_type == "parameter_drift":
            start = float(fault.get("startTime", params.get("start", 0.0)))
            return result + float(params.get("rate", 0.0)) * max(0.0, time - start)
        if fault_type == "parameter_freeze":
            freeze_key = (str(fault.get("faultId", "")), target_field)
            return self.frozen_parameters.setdefault(freeze_key, result)
        if fault_type == "parameter_random":
            return result + self._bounded_noise(
                params.get("seed", 1),
                f"{fault.get('faultId', '')}:{target_field}",
                time,
            ) * abs(float(params.get("std", 0.0)))
        return result

    # 应用节点输入（apply_node_input）。
    # 参数 node_id：节点标识。
    # 参数 input_name：输入名称。
    # 参数 value：值。
    # 参数 time：时间。
    # 返回路径：result。
    # 分支条件：not self._is_active(fault, time)；满足时执行对应分支。
    # 分支条件：self._matches_node_signal(fault, node_id, 'inputs', input_name, False)；满足时执行对应分支。
    # Apply node input.
    # Input node_id: Stable identifier for node.
    # Input input_name: Input name supplied by the caller.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Return case: the result value.
    # Delegates to copy.deepcopy, self._is_active, self._matches_node_signal.
    # Delegates to self._apply_signal_fault.
    def apply_node_input(self, node_id, input_name, value, time):
        faults = self._target_faults(node_id)
        if self._batch_targets is not None and not faults:
            # The evaluator already allocated a private input for this edge.
            return value
        result = copy.deepcopy(value)
        for fault in faults:
            if not self._is_active(fault, time):
                continue
            if self._matches_node_signal(fault, node_id, "inputs", input_name, False):
                result = self._apply_signal_fault(
                    fault,
                    node_id,
                    f"inputs.{input_name}",
                    result,
                    time,
                )
        return result

    # bounded噪声（_bounded_noise）。
    # 参数 seed：种子。
    # 参数 fault_id：故障标识。
    # 参数 time：时间。
    # 返回路径：raw / ((1 << 64) - 1) * 2.0 - 1.0。
    # Coordinate bounded noise.
    # Input seed: Seed supplied by the caller.
    # Input fault_id: Stable identifier of the fault definition.
    # Input time: Current simulation time in seconds.
    # Return case: raw / ((1 << 64) - 1) * 2.0 - 1.0.
    # Delegates to int.from_bytes, hashlib.sha256.
    @staticmethod
    def _bounded_noise(seed, fault_id, time):
        value = f"{seed}:{fault_id}:{float(time):.10f}".encode("utf-8")
        raw = int.from_bytes(hashlib.sha256(value).digest()[:8], "big")
        return (raw / ((1 << 64) - 1)) * 2.0 - 1.0

    # 应用节点参数（apply_node_parameters）。
    # 参数 node_id：节点标识。
    # 参数 parameters：参数。
    # 参数 time：时间。
    # 返回路径：result。
    # 分支条件：fault.get('targetId') != node_id or not self._is_active(fault, time)；满足时执行对应分支。
    # 分支条件：not self._is_module_parameter_fault(fault)；满足时执行对应分支。
    # Apply node parameters.
    # Input node_id: Stable identifier for node.
    # Input parameters: Component parameter values used during this operation.
    # Input time: Current simulation time in seconds.
    # Return case: the result value.
    # Updates member state: result[].
    # Delegates to fault.get, self._is_active, self._is_module_parameter_fault.
    # Delegates to self._parameter_keys, result.get, self._apply_parameter_fault.
    def apply_node_parameters(self, node_id, parameters, time):
        result = dict(parameters or {})
        for fault in self._target_faults(node_id):
            if fault.get("targetId") != node_id or not self._is_active(fault, time):
                continue
            if not self._is_module_parameter_fault(fault):
                continue
            for parameter_key in self._parameter_keys(fault):
                value = result.get(parameter_key, 1.0)
                result[parameter_key] = self._apply_parameter_fault(
                    fault, parameter_key, f"params.{parameter_key}", value, time
                )
        return result

    # 应用节点输出（apply_node_output）。
    # 参数 node_id：节点标识。
    # 参数 value：值。
    # 参数 time：时间。
    # 参数 output_name：输出名称；默认 None。
    # 参数 is_primary：判断primary；默认 True。
    # 返回路径：result。
    # 分支条件：not self._is_active(fault, time)；满足时执行对应分支。
    # 分支条件：not self._matches_node_signal(fault, node_id, 'outputs', output_name or '', is_primary)；满足时执行对应分支。
    # Apply node output.
    # Input node_id: Stable identifier for node.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Input output_name: Output name supplied by the caller. Defaults to None.
    # Input is_primary: Is primary supplied by the caller. Defaults to True.
    # Return case: the result value.
    # Delegates to copy.deepcopy, self._is_active, self._matches_node_signal.
    # Delegates to self._apply_signal_fault.
    def apply_node_output(self, node_id, value, time, output_name=None, is_primary=True):
        result = copy.deepcopy(value)
        for fault in self._target_faults(node_id):
            if not self._is_active(fault, time):
                continue
            if not self._matches_node_signal(
                fault,
                node_id,
                "outputs",
                output_name or "",
                is_primary,
            ):
                continue
            result = self._apply_signal_fault(
                fault,
                node_id,
                f"outputs.{output_name or ''}",
                result,
                time,
            )
        return result

    # 应用连线值（apply_edge_value）。
    # 参数 edge_id：连线标识。
    # 参数 value：值。
    # 参数 time：时间。
    # 返回路径：copy.deepcopy(state['last'])。
    # 返回路径：result。
    # 分支条件：state is None；满足时执行对应分支。
    # 分支条件：edge_id in self.disconnected_edge_ids；满足时执行对应分支。
    # Apply edge value.
    # Input edge_id: Stable identifier for edge.
    # Input value: Input value to normalize, inspect or transform.
    # Input time: Current simulation time in seconds.
    # Return case: the result of copy.deepcopy.
    # Return case: the result value.
    # Updates member state: self.edge_state[], state[], state.
    # Updates member state: queue.
    # Delegates to copy.deepcopy, self.edge_state.get, self._zero_like.
    # Delegates to fault.get, self._is_active, state.get.
    # Delegates to state.setdefault, queue.append, queue.pop.
    def apply_edge_value(self, edge_id, value, time):
        result = copy.deepcopy(value)
        state = self.edge_state.get(edge_id)
        if state is None:
            state = {"last": copy.deepcopy(result)}
            self.edge_state[edge_id] = state
        if edge_id in self.disconnected_edge_ids:
            state["last"] = self._zero_like(result)
            return copy.deepcopy(state["last"])
        for fault in self._target_faults(edge_id):
            if fault.get("targetId") != edge_id or not self._is_active(fault, time):
                continue
            fault_type = fault.get("faultType")
            if fault_type == "link_loss":
                result = copy.deepcopy(state.get("last", result))
            elif fault_type == "link_delay":
                queue = state.setdefault("queue", [])
                queue.append(copy.deepcopy(result))
                delay_steps = int((fault.get("parameters") or {}).get("delaySteps", 1))
                result = queue.pop(0) if len(queue) > delay_steps else copy.deepcopy(state.get("last", result))
            else:
                result = self._apply_signal_fault(fault, edge_id, "edge", result, time)
        state["last"] = copy.deepcopy(result)
        return result

    # 收集events（collect_events）。
    # 参数 time：时间。
    # 返回路径：events。
    # 分支条件：not fault_id；满足时执行对应分支。
    # 分支条件：active and fault_id not in self.started_fault_ids；满足时执行对应分支。
    # Collect events.
    # Input time: Current simulation time in seconds.
    # Return case: the events value.
    # Updates member state: self.started_fault_ids, events, self.ended_fault_ids.
    # Delegates to fault.get, self._is_active, self.started_fault_ids.add.
    # Delegates to events.append, self.ended_fault_ids.add.
    def collect_events(self, time):
        events = []
        for fault in self.fault_instances:
            fault_id = fault.get("faultId", "")
            if not fault_id:
                continue
            active = self._is_active(fault, time)
            if active and fault_id not in self.started_fault_ids:
                self.started_fault_ids.add(fault_id)
                events.append({"time": time, "type": "fault_started", "relatedFaultId": fault_id})
            start = float(fault.get("startTime", 0.0))
            duration = float(fault.get("duration", 0.0))
            if (
                duration > 0
                and fault_id in self.started_fault_ids
                and time > start + duration
                and fault_id not in self.ended_fault_ids
            ):
                self.ended_fault_ids.add(fault_id)
                events.append({"time": time, "type": "fault_ended", "relatedFaultId": fault_id})
        return events
