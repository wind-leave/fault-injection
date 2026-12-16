# Python 模块：backend/schemas.py。
# 公开定义：SimulationBackendError、ensure_mapping、ensure_list、ensure_number、ensure_rf_complex_envelope、ensure_rf_complex_envelope_batch、ensure_signal_value、normalize_port_data_type、validate_ports、validate_power_ports、ensure_sign_sequence、validate_numeric_parameters、validate_sum_block_parameters、validate_executable_package。
# 依赖模块：math。
import math


# 模块配置 SUPPORTED_NODE_TYPES：支持的节点类型集合。
# 初始化值：{'signal_source', 'flow_block', 'simulation_block', 'gain_block', 'sum_block', 'mux_block', 'instrument_scope', 'instrument_spectrum', 'instrument_log。
SUPPORTED_NODE_TYPES = {
    "signal_source",
    "flow_block",
    "simulation_block",
    "gain_block",
    "sum_block",
    "mux_block",
    "instrument_scope",
    "instrument_spectrum",
    "instrument_logger",
    "instrument_multimeter",
    "display_console",
    "subsystem_block",
}

# 模块配置 LIMITS：限制集合。
# 初始化值：{'max_duration': 1000.0, 'min_step_size': 1e-14, 'max_step_size': 1.0, 'max_nodes': 200, 'max_edges': 400, 'max_faults': 50, 'max_measurement_points':。
LIMITS = {
    "max_duration": 1000.0,
    # 0.01 ps supports a 10 THz carrier with ten samples per cycle.
    "min_step_size": 1e-14,
    "max_step_size": 1.0,
    "max_nodes": 200,
    "max_edges": 400,
    "max_faults": 50,
    "max_measurement_points": 100,
}


# 仿真后端错误（SimulationBackendError）。
# 继承关系：Exception。
# 类接口：__init__, to_response。
class SimulationBackendError(Exception):
    # 初始化（__init__）。
    # 参数 error_code：错误代码。
    # 参数 field：字段。
    # 参数 message：消息。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input error_code: Error code supplied by the caller.
    # Input field: Field supplied by the caller.
    # Input message: Message supplied by the caller.
    # Updates member state: self.error_code, self.field, self.message.
    # Delegates to super.
    def __init__(self, error_code, field, message):
        super().__init__(message)
        # 实例状态 self.error_code：错误代码。
        # 初始化值：error_code。
        self.error_code = error_code
        # 实例状态 self.field：字段。
        # 初始化值：field。
        self.field = field
        # 实例状态 self.message：消息。
        # 初始化值：message。
        self.message = message

    def __reduce__(self):
        # ProcessPoolExecutor must reconstruct the same public error in the API process.
        return type(self), (self.error_code, self.field, self.message)

    # 转换为响应（to_response）。
    # 参数 run_id：运行标识；默认 ''。
    # 返回字段：runId（运行标识）、status（状态）、errorCode（错误代码）、field（字段）、message（消息）。
    # Coordinate to response.
    # Input run_id: Stable identifier for run. Defaults to ''.
    # Return case: a dictionary with runId, status, errorCode, field, message.
    def to_response(self, run_id=""):
        return {
            "runId": run_id,
            "status": "error",
            "errorCode": self.error_code,
            "field": self.field,
            "message": self.message,
        }


# 确保映射（ensure_mapping）。
# 参数 value：值。
# 参数 field：字段。
# 返回路径：value。
# 分支条件：not isinstance(value, dict)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure mapping.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the value value.
# Delegates to SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must be an object').
def ensure_mapping(value, field):
    if not isinstance(value, dict):
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be an object")
    return value


# 确保列表（ensure_list）。
# 参数 value：值。
# 参数 field：字段。
# 返回路径：value。
# 分支条件：not isinstance(value, list)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure list.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the value value.
# Delegates to SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must be an array').
def ensure_list(value, field):
    if not isinstance(value, list):
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be an array")
    return value


# 确保数值（ensure_number）。
# 参数 value：值。
# 参数 field：字段。
# 返回路径：float(value)。
# 分支条件：isinstance(value, bool) or not isinstance(value, (int, float)) or (not math.isfinite(float(value)))；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure number.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the result of float.
# Delegates to math.isfinite, SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must be a finite number').
def ensure_number(value, field):
    if type(value) is float and math.isfinite(value):
        return value
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(float(value)):
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be a finite number")
    return float(value)


# Validate one JSON-safe I/Q sample and its RF frequency context.
# 参数 value：值。
# 参数 field：字段。
# 返回路径：normalized。
# 分支条件：i_value is None；满足时执行对应分支。
# 分支条件：q_value is None；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure rf complex envelope.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the normalized value.
# Updates member state: normalized[].
# Delegates to ensure_mapping, value.get, SimulationBackendError.
# Delegates to ensure_number, value[].strip.
# Raises SimulationBackendError('INVALID_SCHEMA', f'{field}.i', 'I component is required').
# Raises SimulationBackendError('INVALID_SCHEMA', f'{field}.q', 'Q component is required').
def ensure_rf_complex_envelope(value, field):
    """Validate one JSON-safe I/Q sample and its RF frequency context."""
    ensure_mapping(value, field)
    i_value = value.get("i", value.get("re"))
    q_value = value.get("q", value.get("im"))
    if i_value is None:
        raise SimulationBackendError("INVALID_SCHEMA", f"{field}.i", "I component is required")
    if q_value is None:
        raise SimulationBackendError("INVALID_SCHEMA", f"{field}.q", "Q component is required")
    if "referenceFrequencyHz" not in value:
        raise SimulationBackendError(
            "INVALID_SCHEMA",
            f"{field}.referenceFrequencyHz",
            "referenceFrequencyHz is required",
        )
    reference_frequency = ensure_number(value["referenceFrequencyHz"], f"{field}.referenceFrequencyHz")
    if reference_frequency < 0.0:
        raise SimulationBackendError(
            "INVALID_SCHEMA",
            f"{field}.referenceFrequencyHz",
            "referenceFrequencyHz must be non-negative",
        )
    normalized = {
        "i": ensure_number(i_value, f"{field}.i"),
        "q": ensure_number(q_value, f"{field}.q"),
        "referenceFrequencyHz": reference_frequency,
    }
    if "impedanceOhm" in value:
        impedance = ensure_number(value["impedanceOhm"], f"{field}.impedanceOhm")
        if impedance <= 0.0:
            raise SimulationBackendError("INVALID_SCHEMA", f"{field}.impedanceOhm", "impedanceOhm must be positive")
        normalized["impedanceOhm"] = impedance
    if "unit" in value:
        if not isinstance(value["unit"], str) or not value["unit"].strip():
            raise SimulationBackendError("INVALID_SCHEMA", f"{field}.unit", "unit must be a non-empty string")
        normalized["unit"] = value["unit"].strip()
    return normalized


# Validate a non-empty collection of independent RF I/Q frames.
# 参数 value：值。
# 参数 field：字段。
# 返回路径：[ensure_rf_complex_envelope(item, f'{field}[{index}]') for index, item in enumerate(value)]。
# 分支条件：not value；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure rf complex envelope batch.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the collection built from the matching entries.
# Delegates to ensure_list, SimulationBackendError, ensure_rf_complex_envelope.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must not be an empty envelope collection').
def ensure_rf_complex_envelope_batch(value, field):
    """Validate a non-empty collection of independent RF I/Q frames."""
    ensure_list(value, field)
    if not value:
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must not be an empty envelope collection")
    return [
        ensure_rf_complex_envelope(item, f"{field}[{index}]")
        for index, item in enumerate(value)
    ]


# Validate a scalar, numeric vector, RF frame, or collection of RF frames.
# 参数 value：值。
# 参数 field：字段。
# 返回路径：ensure_rf_complex_envelope(value, field)。
# 返回路径：ensure_rf_complex_envelope_batch(value, field)。
# 返回路径：[ensure_number(item, f'{field}[{index}]') for index, item in enumerate(value)]。
# 分支条件：isinstance(value, dict)；满足时执行对应分支。
# 分支条件：isinstance(value, list)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure signal value.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the result of ensure_rf_complex_envelope.
# Return case: the result of ensure_rf_complex_envelope_batch.
# Return case: the collection built from the matching entries.
# Return case: the result of ensure_number.
# Early exit when isinstance(value, dict): the result of ensure_rf_complex_envelope.
# Early exit when all((isinstance(item, dict) for item in value)): the result of ensure_rf_complex_envelope_batch.
# Delegates to ensure_rf_complex_envelope, SimulationBackendError, ensure_rf_complex_envelope_batch.
# Delegates to ensure_number.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must not be an empty vector').
def ensure_signal_value(value, field):
    """Validate a scalar, numeric vector, RF frame, or collection of RF frames."""
    if type(value) is float and math.isfinite(value):
        return value
    if isinstance(value, dict):
        return ensure_rf_complex_envelope(value, field)
    if isinstance(value, list):
        if not value:
            raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must not be an empty vector")
        # Normalized vectors still need finite checks and independent ownership.
        # Construct indexed error paths only for values requiring normalization.
        for item in value:
            if type(item) is not float or not math.isfinite(item):
                break
        else:
            return value.copy()
        if all(isinstance(item, dict) for item in value):
            return ensure_rf_complex_envelope_batch(value, field)
        return [ensure_number(item, f"{field}[{index}]") for index, item in enumerate(value)]
    return ensure_number(value, field)


# 规范化端口数据类型（normalize_port_data_type）。
# 参数 value：值。
# 返回路径：'scalar'。
# 返回路径：'vector'。
# 返回路径：'rf_complex_envelope'。
# 分支条件：text in {'scalar', '标量', 'float', 'number'}；满足时执行对应分支。
# 分支条件：text in {'vector', '向量'}；满足时执行对应分支。
# Normalize port data type.
# Input value: Input value to normalize, inspect or transform.
# Return case: 'scalar'.
# Return case: 'vector'.
# Return case: 'rf_complex_envelope'.
# Return case: the text value.
# Early exit when text in {'scalar', '标量', 'float', 'number'}: 'scalar'.
# Early exit when text in {'vector', '向量'}: 'vector'.
# Early exit when text in {'rf_complex_envelope', 'rf-complex-envelope', 'rfcomplexenvelope', '复数包络', '射频复数包络'}: 'rf_complex_envelope'.
def normalize_port_data_type(value):
    text = str(value or "scalar").strip().lower()
    if text in {"scalar", "标量", "float", "number"}:
        return "scalar"
    if text in {"vector", "向量"}:
        return "vector"
    if text in {"rf_complex_envelope", "rf-complex-envelope", "rfcomplexenvelope", "复数包络", "射频复数包络"}:
        return "rf_complex_envelope"
    return text


# 校验端口集合（validate_ports）。
# 参数 value：值。
# 参数 field：字段。
# 返回路径：ports。
# 分支条件：data_type not in {'scalar', 'vector', 'rf_complex_envelope'}；满足时执行对应分支。
# 分支条件：data_type == 'vector'；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Validate ports.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the ports value.
# Delegates to ensure_list, ensure_mapping, normalize_port_data_type.
# Delegates to port.get, SimulationBackendError, ensure_number.
# Raises SimulationBackendError('INVALID_SCHEMA', f'{field}[{index}].dataType', 'only scalar, vector, and rf_complex_envelope por.
# Raises SimulationBackendError('INVALID_SCHEMA', f'{field}[{index}].vectorLength', 'vectorLength must be an integer from 1 to 10.
def validate_ports(value, field):
    ports = ensure_list(value or [], field)
    for index, port in enumerate(ports):
        ensure_mapping(port, f"{field}[{index}]")
        data_type = normalize_port_data_type(port.get("dataType", port.get("type", "scalar")))
        if data_type not in {"scalar", "vector", "rf_complex_envelope"}:
            raise SimulationBackendError("INVALID_SCHEMA", f"{field}[{index}].dataType", "only scalar, vector, and rf_complex_envelope ports are supported")
        if data_type == "vector":
            length = port.get("vectorLength", port.get("length"))
            if isinstance(length, bool) or not isinstance(length, int) or not 1 <= length <= 1024:
                raise SimulationBackendError(
                    "INVALID_SCHEMA",
                    f"{field}[{index}].vectorLength",
                    "vectorLength must be an integer from 1 to 1024",
                )
        if data_type == "rf_complex_envelope":
            if "vectorLength" in port:
                length = port["vectorLength"]
                if isinstance(length, bool) or not isinstance(length, int) or not 1 <= length <= 1024:
                    raise SimulationBackendError(
                        "INVALID_SCHEMA",
                        f"{field}[{index}].vectorLength",
                        "vectorLength must be an integer from 1 to 1024",
                    )
            if "referenceFrequencyHz" in port:
                reference_frequency = ensure_number(port["referenceFrequencyHz"], f"{field}[{index}].referenceFrequencyHz")
                if reference_frequency < 0.0:
                    raise SimulationBackendError("INVALID_SCHEMA", f"{field}[{index}].referenceFrequencyHz", "referenceFrequencyHz must be non-negative")
            if "impedanceOhm" in port:
                impedance = ensure_number(port["impedanceOhm"], f"{field}[{index}].impedanceOhm")
                if impedance <= 0.0:
                    raise SimulationBackendError("INVALID_SCHEMA", f"{field}[{index}].impedanceOhm", "impedanceOhm must be positive")
    return ports


# 校验功率端口集合（validate_power_ports）。
# 参数 value：值。
# 参数 field：字段。
# 返回路径：ports。
# Validate power ports.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the ports value.
# Delegates to ensure_list, ensure_mapping.
def validate_power_ports(value, field):
    ports = ensure_list(value or [], field)
    for index, port in enumerate(ports):
        ensure_mapping(port, f"{field}[{index}]")
    return ports


# 模块配置 SIGNAL_SOURCE_TEXT_PARAMETERS：信号源文本参数。
# 初始化值：{'signalDomain', 'waveType', 'outputFormat', 'rfModulation'}。
SIGNAL_SOURCE_TEXT_PARAMETERS = {"signalDomain", "waveType", "outputFormat", "rfModulation"}


# 确保符号序列（ensure_sign_sequence）。
# 参数 value：值。
# 参数 field：字段。
# 返回路径：value。
# 分支条件：not isinstance(value, list)；满足时执行对应分支。
# 分支条件：item not in {'+', '-'}；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Ensure sign sequence.
# Input value: Input value to normalize, inspect or transform.
# Input field: Field supplied by the caller.
# Return case: the value value.
# Delegates to SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must be an array').
# Raises SimulationBackendError('INVALID_SCHEMA', f'{field}[{index}]', f"{field}[{index}] must be '+' or '-'").
def ensure_sign_sequence(value, field):
    if not isinstance(value, list):
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be an array")
    for index, item in enumerate(value):
        if item not in {"+", "-"}:
            raise SimulationBackendError("INVALID_SCHEMA", f"{field}[{index}]", f"{field}[{index}] must be '+' or '-'")
    return value


# 校验数值参数（validate_numeric_parameters）。
# 参数 parameters：参数。
# 参数 field：字段。
# 参数 text_parameters：文本参数；默认 None。
# 参数 complex_envelope_parameters：复数包络参数；默认 None。
# 返回路径：{}。
# 返回路径：parameters。
# 分支条件：parameters is None；满足时执行对应分支。
# 分支条件：key in allowed_text and isinstance(value, str)；满足时执行对应分支。
# Validate numeric parameters.
# Input parameters: Component parameter values used during this operation.
# Input field: Field supplied by the caller.
# Input text_parameters: Text parameters supplied by the caller. Defaults to None.
# Input complex_envelope_parameters: Complex envelope parameters supplied by the caller. Defaults to None.
# Return case: a dictionary with .
# Return case: the parameters value.
# Early exit when parameters is None: a dictionary with .
# Delegates to ensure_mapping, parameters.items, ensure_rf_complex_envelope.
# Delegates to ensure_rf_complex_envelope_batch, ensure_signal_value, ensure_number.
def validate_numeric_parameters(parameters, field, text_parameters=None, complex_envelope_parameters=None):
    if parameters is None:
        return {}
    ensure_mapping(parameters, field)
    allowed_text = set(text_parameters or ())
    allowed_complex_envelopes = set(complex_envelope_parameters or ())
    for key, value in parameters.items():
        if key in allowed_text and isinstance(value, str):
            continue
        if key in allowed_complex_envelopes and isinstance(value, dict):
            ensure_rf_complex_envelope(value, f"{field}.{key}")
            continue
        if key in allowed_complex_envelopes and isinstance(value, list):
            ensure_rf_complex_envelope_batch(value, f"{field}.{key}")
            continue
        if isinstance(value, list):
            ensure_signal_value(value, f"{field}.{key}")
            continue
        ensure_number(value, f"{field}.{key}")
    return parameters


# 校验唯一标识集合（_validate_unique_ids）。
# 参数 items：项集合。
# 参数 collection：集合。
# 参数 key：键。
# 参数 default_factory：默认工厂；默认 None。
# 无显式返回数据；主要通过状态更新或下游调用完成处理。
# 分支条件：value is None and default_factory is not None；满足时执行对应分支。
# 分支条件：not isinstance(value, str) or not value.strip()；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Validate unique ids.
# Input items: Items supplied by the caller.
# Input collection: Collection supplied by the caller.
# Input key: Key supplied by the caller.
# Input default_factory: Default factory supplied by the caller. Defaults to None.
# Updates member state: seen[].
# Delegates to ensure_mapping, item.get, default_factory.
# Delegates to value.strip, SimulationBackendError.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{key} is required').
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'duplicate {key}: {value}; first declared at {collection}[{seen[value]}.
def _validate_unique_ids(items, collection, key, default_factory=None):
    seen = {}
    for index, item in enumerate(items):
        ensure_mapping(item, f"{collection}[{index}]")
        value = item.get(key)
        if value is None and default_factory is not None:
            value = default_factory(item, index)
        field = f"{collection}[{index}].{key}"
        if not isinstance(value, str) or not value.strip():
            raise SimulationBackendError("INVALID_SCHEMA", field, f"{key} is required")
        if value in seen:
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                field,
                f"duplicate {key}: {value}; first declared at {collection}[{seen[value]}].{key}",
            )
        seen[value] = index


# 校验sum块参数（validate_sum_block_parameters）。
# 参数 parameters：参数。
# 参数 field：字段。
# 返回路径：{}。
# 返回路径：parameters。
# 分支条件：parameters is None；满足时执行对应分支。
# 分支条件：key == 'signs'；满足时执行对应分支。
# Validate sum block parameters.
# Input parameters: Component parameter values used during this operation.
# Input field: Field supplied by the caller.
# Return case: a dictionary with .
# Return case: the parameters value.
# Early exit when parameters is None: a dictionary with .
# Delegates to ensure_mapping, parameters.items, ensure_sign_sequence.
# Delegates to ensure_number.
def validate_sum_block_parameters(parameters, field):
    if parameters is None:
        return {}
    ensure_mapping(parameters, field)
    for key, value in parameters.items():
        if key == "signs":
            ensure_sign_sequence(value, f"{field}.{key}")
            continue
        ensure_number(value, f"{field}.{key}")
    return parameters


# 校验可执行包（validate_executable_package）。
# 参数 package：包。
# 返回路径：package。
# 分支条件：package.get('schemaVersion') != 1；满足时执行对应分支。
# 分支条件：duration <= 0 or duration > LIMITS['max_duration']；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Validate executable package.
# Input package: Package supplied by the caller.
# Return case: the package value.
# Delegates to ensure_mapping, package.get, SimulationBackendError.
# Delegates to ensure_number, config.get, ensure_list.
# Delegates to _validate_unique_ids, node.get, validate_ports.
# Raises SimulationBackendError('INVALID_SCHEMA', 'schemaVersion', 'schemaVersion must be 1').
# Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'simulationConfig.duration', 'duration is outside the allowed range'.
def validate_executable_package(package):
    ensure_mapping(package, "request")
    if package.get("schemaVersion") != 1:
        raise SimulationBackendError("INVALID_SCHEMA", "schemaVersion", "schemaVersion must be 1")

    config = ensure_mapping(package.get("simulationConfig"), "simulationConfig")
    duration = ensure_number(config.get("duration"), "simulationConfig.duration")
    step_size = ensure_number(config.get("stepSize"), "simulationConfig.stepSize")
    if duration <= 0 or duration > LIMITS["max_duration"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "simulationConfig.duration", "duration is outside the allowed range")
    if step_size < LIMITS["min_step_size"] or step_size > LIMITS["max_step_size"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "simulationConfig.stepSize", "stepSize is outside the allowed range")
    # Avoid rejecting an exact boundary such as 0.1 s / 1 µs because of a
    # tiny floating-point remainder (for example, 100000.00000000001).
    nodes = ensure_list(package.get("nodes"), "nodes")
    edges = ensure_list(package.get("edges"), "edges")
    faults = ensure_list(package.get("faultInstances", []), "faultInstances")
    measurement_points = ensure_list(package.get("measurementPoints", []), "measurementPoints")
    reported_node_ids = ensure_list(package.get("reportedNodeIds", []), "reportedNodeIds")

    if len(nodes) > LIMITS["max_nodes"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "nodes", "too many nodes")
    if len(edges) > LIMITS["max_edges"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "edges", "too many edges")
    if len(faults) > LIMITS["max_faults"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "faultInstances", "too many fault instances")
    if len(measurement_points) > LIMITS["max_measurement_points"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "measurementPoints", "too many measurement points")
    if len(reported_node_ids) > LIMITS["max_nodes"]:
        raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "reportedNodeIds", "too many reported node ids")

    _validate_unique_ids(nodes, "nodes", "id")
    _validate_unique_ids(
        edges,
        "edges",
        "id",
        default_factory=lambda _item, index: f"edge-{index}",
    )
    _validate_unique_ids(
        measurement_points,
        "measurementPoints",
        "id",
        default_factory=lambda item, _index: f"{item.get('scopeNodeId')}.ch1",
    )
    _validate_unique_ids(faults, "faultInstances", "faultId")
    for index, node_id in enumerate(reported_node_ids):
        if not isinstance(node_id, str) or not node_id:
            raise SimulationBackendError("INVALID_SCHEMA", f"reportedNodeIds[{index}]", "reported node id must be a non-empty string")

    for index, node in enumerate(nodes):
        ensure_mapping(node, f"nodes[{index}]")
        node_id = node.get("id")
        if not isinstance(node_id, str) or not node_id:
            raise SimulationBackendError("INVALID_SCHEMA", f"nodes[{index}].id", "node id is required")
        node_type = node.get("type")
        if node_type not in SUPPORTED_NODE_TYPES:
            raise SimulationBackendError("UNSUPPORTED_NODE_TYPE", f"nodes[{index}].type", f"unsupported node type: {node_type}")
        validate_ports(node.get("inputs", []), f"nodes[{index}].inputs")
        validate_ports(node.get("outputs", []), f"nodes[{index}].outputs")
        if node_type == "simulation_block":
            validate_power_ports(node.get("powerInputs", []), f"nodes[{index}].powerInputs")
            validate_power_ports(node.get("powerOutputs", []), f"nodes[{index}].powerOutputs")
        if node_type == "sum_block":
            validate_sum_block_parameters(node.get("parameters", {}), f"nodes[{index}].parameters")
        else:
            text_parameters = SIGNAL_SOURCE_TEXT_PARAMETERS if node_type == "signal_source" else None
            source_has_rf_complex_output = node_type == "signal_source" and any(
                normalize_port_data_type(port.get("dataType", port.get("type", "scalar"))) == "rf_complex_envelope"
                for port in node.get("outputs", [])
                if isinstance(port, dict)
            )
            validate_numeric_parameters(
                node.get("parameters", {}),
                f"nodes[{index}].parameters",
                text_parameters,
                complex_envelope_parameters={"value"} if source_has_rf_complex_output else None,
            )

    return package
