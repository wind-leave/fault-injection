# Python 模块：backend/module_registry.py。
# 公开定义：clear_module_call_cache、RegisteredModule、PreparedModuleCall、ModuleRegistry。
# 依赖模块：importlib、inspect、json、copy、functools、dataclasses、pathlib、backend.schemas。
import importlib
import inspect
import json
import copy
from functools import lru_cache
from dataclasses import dataclass
from pathlib import Path

from backend.schemas import SimulationBackendError, ensure_number, ensure_signal_value


# 模块配置 _MODULE_CALL_CACHE_GENERATION：模块CALL缓存GENERATION。
# 初始化值：0。
_MODULE_CALL_CACHE_GENERATION = 0


# Resolve a registered entry once instead of once per simulation sample.
# 参数 import_path：导入路径。
# 参数 entry_function：条目函数。
# 返回路径：entry。
# 分支条件：not callable(entry)；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Load module entry.
# Input import_path: Import path supplied by the caller.
# Input entry_function: Entry function supplied by the caller.
# Return case: the entry value.
# Delegates to importlib.import_module, callable, SimulationBackendError.
# Delegates to lru_cache.
# Raises SimulationBackendError('MODULE_SIGNATURE_MISMATCH', 'pythonBinding.entryFunction', f'entry function not found: {entry_fu.
@lru_cache(maxsize=256)
def _load_module_entry(import_path, entry_function):
    """Resolve a registered entry once instead of once per simulation sample."""
    module = importlib.import_module(import_path)
    entry = getattr(module, entry_function, None)
    if not callable(entry):
        raise SimulationBackendError(
            "MODULE_SIGNATURE_MISMATCH",
            "pythonBinding.entryFunction",
            f"entry function not found: {entry_function}",
        )
    return entry


# Cache inspected function arguments for modules without ``**kwargs``.
# 参数 entry：条目。
# 返回路径：None。
# 返回路径：frozenset((name for name, parameter in signature.parameters.items() if parameter.kind in (inspect.Parameter.POSITIONAL_OR_KEYWORD, parameter.KEYWORD_O。
# 分支条件：any((parameter.kind == inspect.Parameter.VAR_KEYWORD for parameter in parameters))；满足时执行对应分支。
# Coordinate accepted call arguments.
# Input entry: Entry supplied by the caller.
# Return case: None.
# Return case: the result of frozenset.
# Early exit when any((parameter.kind == inspect.Parameter.VAR_KEYWORD for parameter in parameters)): None.
# Delegates to inspect.signature, signature.parameters.values, frozenset.
# Delegates to signature.parameters.items, lru_cache.
@lru_cache(maxsize=256)
def _accepted_call_arguments(entry):
    """Cache inspected function arguments for modules without ``**kwargs``."""
    try:
        signature = inspect.signature(entry)
    except (TypeError, ValueError):
        return None
    parameters = signature.parameters.values()
    if any(parameter.kind == inspect.Parameter.VAR_KEYWORD for parameter in parameters):
        return None
    return frozenset(
        name
        for name, parameter in signature.parameters.items()
        if parameter.kind in (inspect.Parameter.POSITIONAL_OR_KEYWORD, parameter.KEYWORD_ONLY)
    )


# Forget cached entries after a custom component is changed or removed.
# 无显式返回数据；主要通过状态更新或下游调用完成处理。
# Clear module call cache.
# Delegates to _load_module_entry.cache_clear, _accepted_call_arguments.cache_clear.
def clear_module_call_cache():
    """Forget cached entries after a custom component is changed or removed."""
    global _MODULE_CALL_CACHE_GENERATION
    _MODULE_CALL_CACHE_GENERATION += 1
    _load_module_entry.cache_clear()
    _accepted_call_arguments.cache_clear()


# Registered模块（RegisteredModule）。
# 类接口：prepare, call, _normalize_result, _filter_call_kwargs, _resolve_parameters。
@dataclass(frozen=True)
class RegisteredModule:
    module_id: str
    import_path: str
    entry_function: str
    inputs: tuple
    outputs: tuple
    parameters: dict
    cacheable: bool = False

    # Create one reusable call plan for a simulation node.
    # 返回路径：PreparedModuleCall(self)。
    # Coordinate prepare.
    # Return case: the result of PreparedModuleCall.
    # Delegates to PreparedModuleCall.
    def prepare(self):
        """Create one reusable call plan for a simulation node."""
        return PreparedModuleCall(self)

    # call（call）。
    # 参数 inputs：输入集合。
    # 参数 parameters：参数。
    # 参数 time：时间；默认 None。
    # 参数 dt：dt；默认 None。
    # 参数 state：状态；默认 None。
    # 返回路径：self._normalize_result(result, state)。
    # Coordinate call.
    # Input inputs: Named component inputs for the current sample.
    # Input parameters: Component parameter values used during this operation.
    # Input time: Current simulation time in seconds. Defaults to None.
    # Input dt: Simulation interval in seconds for this sample. Defaults to None.
    # Input state: Mutable state owned by the current session or component. Defaults to None.
    # Return case: the result of self._normalize_result.
    # Updates member state: kwargs.
    # Delegates to self._resolve_parameters, _load_module_entry, ensure_signal_value.
    # Delegates to inputs.get, kwargs.update, self._filter_call_kwargs.
    # Delegates to entry, self._normalize_result.
    def call(self, inputs, parameters, *, time=None, dt=None, state=None):
        resolved_parameters = self._resolve_parameters(parameters or {})
        entry = _load_module_entry(self.import_path, self.entry_function)

        kwargs = {name: ensure_signal_value(inputs.get(name, 0.0), f"inputs.{name}") for name in self.inputs}
        kwargs.update(resolved_parameters)
        kwargs = self._filter_call_kwargs(entry, kwargs, {
            "time": time,
            "dt": dt,
            "state": dict(state or {}),
        })
        result = entry(**kwargs)
        return self._normalize_result(result, state)

    # 规范化结果（_normalize_result）。
    # 参数 result：结果。
    # 参数 state：状态。
    # 返回字段：outputs（输出集合）、state（状态）、middleVars（中间变量集合）。
    # 分支条件：not isinstance(result, dict)；满足时执行对应分支。
    # 分支条件：not isinstance(output_source, dict)；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Normalize result.
    # Input result: Result supplied by the caller.
    # Input state: Mutable state owned by the current session or component.
    # Return case: a dictionary with outputs, state, middleVars.
    # Delegates to SimulationBackendError, result.get, ensure_signal_value.
    # Delegates to output_source.get, middle_vars.items.
    # Raises SimulationBackendError('MODULE_SIGNATURE_MISMATCH', 'moduleResult', 'module result must be an output mapping').
    # Raises SimulationBackendError('MODULE_SIGNATURE_MISMATCH', 'moduleResult.outputs', 'module outputs must be a mapping').
    def _normalize_result(self, result, state):
        if not isinstance(result, dict):
            raise SimulationBackendError("MODULE_SIGNATURE_MISMATCH", "moduleResult", "module result must be an output mapping")
        output_source = result.get("outputs") if "outputs" in result else result
        if not isinstance(output_source, dict):
            raise SimulationBackendError("MODULE_SIGNATURE_MISMATCH", "moduleResult.outputs", "module outputs must be a mapping")
        next_state = result.get("state", state or {}) if "outputs" in result else (state or {})
        if next_state is None:
            next_state = {}
        if not isinstance(next_state, dict):
            raise SimulationBackendError("MODULE_SIGNATURE_MISMATCH", "moduleResult.state", "module state must be a mapping")
        middle_vars = result.get("middleVars", {}) if "outputs" in result else {}
        if middle_vars is None:
            middle_vars = {}
        if not isinstance(middle_vars, dict):
            raise SimulationBackendError("MODULE_SIGNATURE_MISMATCH", "moduleResult.middleVars", "module middleVars must be a mapping")
        return {
            "outputs": {name: ensure_signal_value(output_source.get(name, 0.0), f"outputs.{name}") for name in self.outputs},
            "state": dict(next_state),
            "middleVars": {name: ensure_signal_value(value, f"middleVars.{name}") for name, value in middle_vars.items()},
        }

    # 滤波callkwargs（_filter_call_kwargs）。
    # 参数 entry：条目。
    # 参数 kwargs：kwargs。
    # 参数 context：上下文。
    # 返回路径：candidates。
    # 返回路径：{key: value for key, value in candidates.items() if key in accepted}。
    # 分支条件：value is not None and key not in candidates；满足时执行对应分支。
    # 分支条件：accepted is None；满足时执行对应分支。
    # Filter call kwargs.
    # Input entry: Entry supplied by the caller.
    # Input kwargs: Kwargs supplied by the caller.
    # Input context: Context supplied by the caller.
    # Return case: the candidates value.
    # Return case: the collection built from the matching entries.
    # Updates member state: candidates[].
    # Early exit when accepted is None: the candidates value.
    # Delegates to context.items, _accepted_call_arguments, candidates.items.
    def _filter_call_kwargs(self, entry, kwargs, context):
        candidates = dict(kwargs)
        for key, value in context.items():
            if value is not None and key not in candidates:
                candidates[key] = value
        accepted = _accepted_call_arguments(entry)
        if accepted is None:
            return candidates
        return {key: value for key, value in candidates.items() if key in accepted}

    # 解析参数（_resolve_parameters）。
    # 参数 parameters：参数。
    # 返回路径：resolved。
    # 分支条件：is_vector and spec.get('vectorLength') is not None and (len(numeric) != int(spec['vectorLength']))；满足时执行对应分支。
    # 分支条件：minimum is not None and any((item < float(minimum) for item in values))；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Resolve parameters.
    # Input parameters: Component parameter values used during this operation.
    # Return case: the resolved value.
    # Updates member state: resolved[].
    # Delegates to self.parameters.items, parameters.get, spec.get.
    # Delegates to ensure_signal_value, ensure_number, SimulationBackendError.
    # Raises SimulationBackendError('PARAM_OUT_OF_RANGE', f'parameters.{name}', f'{name} has an invalid vector length').
    # Raises SimulationBackendError('PARAM_OUT_OF_RANGE', f'parameters.{name}', f'{name} is below minimum').
    def _resolve_parameters(self, parameters):
        resolved = {}
        for name, spec in self.parameters.items():
            value = parameters.get(name, spec.get("default", 0.0))
            is_vector = str(spec.get("dataType", spec.get("type", "number"))).lower() == "vector"
            numeric = ensure_signal_value(value, f"parameters.{name}") if is_vector else ensure_number(value, f"parameters.{name}")
            if is_vector and spec.get("vectorLength") is not None and len(numeric) != int(spec["vectorLength"]):
                raise SimulationBackendError("PARAM_OUT_OF_RANGE", f"parameters.{name}", f"{name} has an invalid vector length")
            minimum = spec.get("min")
            maximum = spec.get("max")
            values = numeric if is_vector else [numeric]
            if minimum is not None and any(item < float(minimum) for item in values):
                raise SimulationBackendError("PARAM_OUT_OF_RANGE", f"parameters.{name}", f"{name} is below minimum")
            if maximum is not None and any(item > float(maximum) for item in values):
                raise SimulationBackendError("PARAM_OUT_OF_RANGE", f"parameters.{name}", f"{name} is above maximum")
            allowed_values = spec.get("enum")
            if allowed_values is not None and any(item not in {float(allowed) for allowed in allowed_values} for item in values):
                raise SimulationBackendError("PARAM_OUT_OF_RANGE", f"parameters.{name}", f"{name} is not an allowed value")
            resolved[name] = numeric
        return resolved


# Reuse entry, signature, and unchanged parameter validation per node.
# 类接口：__init__, call。
class PreparedModuleCall:
    """Reuse entry, signature, and unchanged parameter validation per node."""

    # 初始化（__init__）。
    # 参数 module：模块。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input module: Module supplied by the caller.
    # Updates member state: self.module, self.trusted_inputs, self._supplied_names.
    # Updates member state: self._generation, self._entry, self._accepted.
    # Updates member state: self._parameters_snapshot, self._resolved_parameters.
    # Delegates to frozenset.
    def __init__(self, module):
        # 实例状态 self.module：模块。
        # 初始化值：module。
        self.module = module
        # Set by the graph compiler only when every connected input comes
        # from a declared, validated output port.
        # 实例状态 self.trusted_inputs：trusted输入集合。
        # 初始化值：False。
        self.trusted_inputs = False
        # 实例状态 self._supplied_names：supplied名称集合。
        # 初始化值：frozenset(module.inputs) | frozenset(module.parameters)。
        self._supplied_names = frozenset(module.inputs) | frozenset(module.parameters)
        # 实例状态 self._generation：generation。
        # 初始化值：-1。
        self._generation = -1
        # 实例状态 self._entry：条目。
        # 初始化值：None。
        self._entry = None
        # 实例状态 self._accepted：accepted。
        # 初始化值：None。
        self._accepted = None
        # 实例状态 self._parameters_snapshot：参数快照。
        # 初始化值：None。
        self._parameters_snapshot = None
        # 实例状态 self._resolved_parameters：解析后的参数。
        # 初始化值：None。
        self._resolved_parameters = None

    # call（call）。
    # 参数 inputs：输入集合。
    # 参数 parameters：参数。
    # 参数 time：时间；默认 None。
    # 参数 dt：dt；默认 None。
    # 参数 state：状态；默认 None。
    # 参数 validated_inputs：validated输入集合；默认 False。
    # 返回路径：self.module._normalize_result(result, state)。
    # 分支条件：self._generation != _MODULE_CALL_CACHE_GENERATION；满足时执行对应分支。
    # 分支条件：self._parameters_snapshot is None or source_parameters != self._parameters_snapshot；满足时执行对应分支。
    # Coordinate call.
    # Input inputs: Named component inputs for the current sample.
    # Input parameters: Component parameter values used during this operation.
    # Input time: Current simulation time in seconds. Defaults to None.
    # Input dt: Simulation interval in seconds for this sample. Defaults to None.
    # Input state: Mutable state owned by the current session or component. Defaults to None.
    # Input validated_inputs: Validated inputs supplied by the caller. Defaults to False.
    # Return case: the result of self.module._normalize_result.
    # Updates member state: self._entry, self._accepted, self._generation.
    # Updates member state: self._resolved_parameters, self._parameters_snapshot, kwargs[].
    # Delegates to _load_module_entry, _accepted_call_arguments, self.module._resolve_parameters.
    # Delegates to copy.deepcopy, inputs.get, ensure_signal_value.
    # Delegates to self._resolved_parameters.items, self._entry, self.module._normalize_result.
    def call(self, inputs, parameters, *, time=None, dt=None, state=None, validated_inputs=False):
        if self._generation != _MODULE_CALL_CACHE_GENERATION:
            self._entry = _load_module_entry(self.module.import_path, self.module.entry_function)
            self._accepted = _accepted_call_arguments(self._entry)
            self._generation = _MODULE_CALL_CACHE_GENERATION

        source_parameters = parameters or {}
        if self._parameters_snapshot is None or source_parameters != self._parameters_snapshot:
            self._resolved_parameters = self.module._resolve_parameters(source_parameters)
            self._parameters_snapshot = copy.deepcopy(source_parameters)

        accepted = self._accepted
        kwargs = {}
        for name in self.module.inputs:
            value = inputs.get(name, 0.0)
            if not validated_inputs:
                value = ensure_signal_value(value, f"inputs.{name}")
            if accepted is None or name in accepted:
                kwargs[name] = value
        for name, value in self._resolved_parameters.items():
            if accepted is None or name in accepted:
                # The old call path normalized vector parameters on every
                # invocation, so a component must not mutate the cached copy.
                kwargs[name] = copy.deepcopy(value) if isinstance(value, (list, dict)) else value

        for name, value in (("time", time), ("dt", dt), ("state", dict(state or {}))):
            if value is not None and name not in self._supplied_names and (accepted is None or name in accepted):
                kwargs[name] = value

        result = self._entry(**kwargs)
        return self.module._normalize_result(result, state)


# 模块注册表（ModuleRegistry）。
# 类接口：__init__, from_builtin_manifest, builtin_manifest_path, from_manifest, from_manifests, require。
class ModuleRegistry:
    # 初始化（__init__）。
    # 参数 modules：模块集合。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input modules: Modules supplied by the caller.
    # Updates member state: self.modules, self.discovered_components, self.discovery_errors.
    def __init__(self, modules):
        # 实例状态 self.modules：模块集合。
        # 初始化值：{module.module_id: module for module in modules}。
        self.modules = {module.module_id: module for module in modules}
        # 实例状态 self.discovered_components：discovered组件集合。
        # 初始化值：[]。
        self.discovered_components = []
        # 实例状态 self.discovery_errors：discovery错误集合。
        # 初始化值：[]。
        self.discovery_errors = []

    # 从内置manifest（from_builtin_manifest）。
    # 返回路径：cls.from_manifest(cls.builtin_manifest_path())。
    # Coordinate from builtin manifest.
    # Return case: the result of cls.from_manifest.
    # Delegates to cls.from_manifest, cls.builtin_manifest_path.
    @classmethod
    def from_builtin_manifest(cls):
        return cls.from_manifest(cls.builtin_manifest_path())

    # 内置manifest路径（builtin_manifest_path）。
    # 返回路径：Path(__file__).parent / 'builtin_modules' / 'manifest.json'。
    # Coordinate builtin manifest path.
    # Return case: Path(__file__).parent / 'builtin_modules' / 'manifest.json'.
    # Delegates to Path.
    @staticmethod
    def builtin_manifest_path():
        return Path(__file__).parent / "builtin_modules" / "manifest.json"

    # 从manifest（from_manifest）。
    # 参数 manifest_path：manifest路径。
    # 返回路径：cls.from_manifests([manifest_path])。
    # Coordinate from manifest.
    # Input manifest_path: Manifest path supplied by the caller.
    # Return case: the result of cls.from_manifests.
    # Delegates to cls.from_manifests.
    @classmethod
    def from_manifest(cls, manifest_path):
        return cls.from_manifests([manifest_path])

    # Build a registry from the immutable built-ins and persistent custom manifests.
    # 参数 manifest_paths：manifestpaths。
    # 参数 discover：发现；默认 False。
    # 返回路径：registry。
    # 分支条件：not isinstance(manifest_modules, list)；满足时执行对应分支。
    # 分支条件：not isinstance(item, dict) or not isinstance(item.get('moduleId'), str)；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate from manifests.
    # Input manifest_paths: Manifest paths supplied by the caller.
    # Input discover: Discover supplied by the caller. Defaults to False.
    # Return case: the registry value.
    # Updates member state: module_ids, modules, registry.modules[].
    # Updates member state: registry.discovered_components, registry.discovery_errors.
    # Delegates to Path, json.loads, manifest_path.read_text.
    # Delegates to data.get, SimulationBackendError, item.get.
    # Delegates to module_ids.add, modules.append, RegisteredModule.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'manifest.modules', 'manifest modules must be an array').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'manifest.modules', 'each manifest module must have a moduleId').
    @classmethod
    def from_manifests(cls, manifest_paths, *, discover=False):
        """Build a registry from the immutable built-ins and persistent custom manifests."""
        modules = []
        module_ids = set()
        for manifest_path in manifest_paths:
            manifest_path = Path(manifest_path)
            data = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest_modules = data.get("modules", [])
            if not isinstance(manifest_modules, list):
                raise SimulationBackendError("INVALID_SCHEMA", "manifest.modules", "manifest modules must be an array")
            for item in manifest_modules:
                if not isinstance(item, dict) or not isinstance(item.get("moduleId"), str):
                    raise SimulationBackendError("INVALID_SCHEMA", "manifest.modules", "each manifest module must have a moduleId")
                module_id = item["moduleId"]
                if module_id in module_ids:
                    raise SimulationBackendError("INVALID_SCHEMA", "manifest.modules", f"duplicate moduleId: {module_id}")
                module_ids.add(module_id)
                modules.append(
                    RegisteredModule(
                        module_id=module_id,
                        import_path=item["importPath"],
                        entry_function=item.get("entryFunction", "process"),
                        inputs=tuple(item.get("inputs", [])),
                        outputs=tuple(item.get("outputs", [])),
                        parameters=item.get("parameters", {}),
                        cacheable=item["importPath"].startswith("backend.builtin_modules."),
                    )
                )
        registry = cls(modules)
        if discover:
            from backend.component_discovery import discover_components

            replaceable_modules = {
                module.module_id: module for module in modules
                if module.import_path.startswith("backend.builtin_modules.")
            }
            records, components, errors = discover_components(module_ids, replaceable_modules=replaceable_modules)
            for item in records:
                registry.modules[item["moduleId"]] = RegisteredModule(
                    module_id=item["moduleId"], import_path=item["importPath"],
                    entry_function=item["entryFunction"], inputs=tuple(item["inputs"]),
                    outputs=tuple(item["outputs"]), parameters=item["parameters"],
                    cacheable=item["moduleId"] in replaceable_modules,
                )
            registry.discovered_components = components
            registry.discovery_errors = errors
        return registry

    # require（require）。
    # 参数 module_id：模块标识。
    # 参数 field：字段；默认 'pythonBinding.moduleId'。
    # 返回路径：module。
    # 分支条件：not module；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate require.
    # Input module_id: Stable identifier for module.
    # Input field: Field supplied by the caller. Defaults to 'pythonBinding.moduleId'.
    # Return case: the module value.
    # Delegates to self.modules.get, SimulationBackendError.
    # Raises SimulationBackendError('MODULE_NOT_WHITELISTED', field, f'moduleId {module_id} is not registered on backend').
    def require(self, module_id, field="pythonBinding.moduleId"):
        module = self.modules.get(module_id)
        if not module:
            raise SimulationBackendError("MODULE_NOT_WHITELISTED", field, f"moduleId {module_id} is not registered on backend")
        return module
