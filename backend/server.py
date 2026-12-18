# Python 模块：backend/server.py。
# 公开定义：SimulationBackendHandler、serve。
# 依赖模块：json、logging、os、threading、time、uuid、datetime、http.server、urllib.parse、urllib.request、backend.graph_compiler、backend.component_registration、backend.diagnostic_knowledge、backend.module_registry、backend.practice、backend.schemas、backend.simulation_engine。
import json
import logging
import os
import threading
import time
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from backend.graph_compiler import compile_graph
from backend.component_registration import ComponentRegistrar
from backend.diagnostic_knowledge import build_multi_fault_troubleshooting_plan
from backend.practice_target_ids import device_ids_by_node, remap_repair_path
from backend.module_registry import ModuleRegistry
from backend.practice import (
    PRACTICE_TYPE_TROUBLESHOOTING,
    PracticeSession,
    SequencePracticeSession,
    normalize_practice_type,
)
from backend.schemas import SimulationBackendError
from backend.simulation_engine import SimulationSession, run_simulation
from backend.simulation_scheduler import SimulationScheduler


# 模块配置 MAX_REQUEST_BYTES：最大值请求BYTES。
# 初始化值：1000000。
MAX_REQUEST_BYTES = 1_000_000
# 模块配置 MAX_STEP_BATCH：最大值阶跃批次。
# 初始化值：100000。
MAX_STEP_BATCH = 100_000
# 模块配置 SESSION_REAPER_INTERVAL_SECONDS：会话REAPERINTERVALSECONDS。
# 初始化值：30.0。
SESSION_REAPER_INTERVAL_SECONDS = 30.0
# 模块配置 INTERNAL_ERROR_MESSAGE：内部错误消息。
# 初始化值：'internal server error; use runId to locate the server log'。
INTERNAL_ERROR_MESSAGE = "internal server error; use runId to locate the server log"
# 模块配置 DEFAULT_PRACTICE_RESULT_CALLBACK_URL：默认实训结果CALLBACK地址。
# 初始化值：os.environ.get('PRACTICE_RESULT_CALLBACK_URL', 'http://127.0.0.1:9000/student/practice/result').strip()。
DEFAULT_PRACTICE_RESULT_CALLBACK_URL = os.environ.get(
    "PRACTICE_RESULT_CALLBACK_URL",
    "http://127.0.0.1:9000/student/practice/result",
).strip()
# 模块配置 PRACTICE_RESULT_CALLBACK_TIMEOUT_SECONDS：实训结果CALLBACKTIMEOUTSECONDS。
# 初始化值：3.0。
PRACTICE_RESULT_CALLBACK_TIMEOUT_SECONDS = 3.0


# 模块配置 logger：logger。
# 初始化值：logging.getLogger(__name__)。
logger = logging.getLogger(__name__)


# JSONbytes（_json_bytes）。
# 参数 payload：载荷。
# 返回路径：json.dumps(payload, ensure_ascii=False, allow_nan=False).encode('utf-8')。
# Coordinate json bytes.
# Input payload: Incoming request data to validate and process.
# Return case: json.dumps(payload, ensure_ascii=False, allow_nan=False).encode('utf-8').
# Delegates to json.dumps.
def _json_bytes(payload):
    return json.dumps(payload, ensure_ascii=False, allow_nan=False).encode("utf-8")


# Normalize an external practice-task identifier.
# 参数 payload：载荷。
# 参数 field：字段。
# 参数 required：必需；默认 False。
# 返回路径：''。
# 返回路径：normalized。
# 分支条件：field not in payload；满足时执行对应分支。
# 分支条件：required；满足时执行对应分支。
# 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
# Coordinate practice identity field.
# Input payload: Incoming request data to validate and process.
# Input field: Field supplied by the caller.
# Input required: Required supplied by the caller. Defaults to False.
# Return case: ''.
# Return case: the normalized value.
# Delegates to SimulationBackendError, payload.get.
# Raises SimulationBackendError('INVALID_SCHEMA', field, f'{field} must be a non-empty string or number').
def _practice_identity_field(payload, field, required=False):
    """Normalize an external practice-task identifier.

    Inspection and power-on self-test tasks require both identifiers; troubleshooting keeps them
    optional for existing clients. Supplied values are retained until submit.
    """
    if field not in payload:
        if required:
            raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be a non-empty string or number")
        return ""
    value = payload.get(field)
    if value is None or isinstance(value, bool):
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be a non-empty string or number")
    normalized = str(value).strip()
    if not normalized:
        raise SimulationBackendError("INVALID_SCHEMA", field, f"{field} must be a non-empty string or number")
    return normalized


# 仿真后端Handler（SimulationBackendHandler）。
# 继承关系：BaseHTTPRequestHandler。
# 类接口：log_message, _load_component_registry, _send_json, _external_practice_identity, _publish_practice_result, _new_id, purge_expired_sessions, _send_backend_error, _send_internal_error, _read_json, _send_not_found, _send_session_not_found。
class SimulationBackendHandler(BaseHTTPRequestHandler):
    endpoint = "/api/simulations/run"
    session_endpoint = "/api/simulations/session"
    practice_endpoint = "/api/practice/session"
    troubleshooting_plan_endpoint = "/api/troubleshooting/plan"
    component_registration_endpoint = "/api/components/register"
    component_batch_delete_endpoint = "/api/components/batch-delete"
    component_endpoint = "/api/components"
    component_registrar = ComponentRegistrar.for_persistent_storage()
    registry = ModuleRegistry.from_manifests([
        ModuleRegistry.builtin_manifest_path(),
        component_registrar.manifest_path,
    ], discover=True)
    sessions = {}
    state_lock = threading.RLock()
    sessions_lock = state_lock
    practice_sessions = {}
    practice_sessions_lock = state_lock
    _session_reservation = object()
    max_active_simulation_sessions = 100
    max_active_practice_sessions = 100
    max_response_samples = 100_000
    default_max_practice_actions = 200
    default_simulation_session_idle_timeout_seconds = 900.0
    practice_result_callback_url = DEFAULT_PRACTICE_RESULT_CALLBACK_URL

    # log消息（log_message）。
    # 参数 format：格式化。
    # 可变位置参数 args：按调用顺序收集额外输入。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate log message.
    # Input format: Format supplied by the caller.
    # Return case: None.
    def log_message(self, format, *args):
        return

    # Reload both shipped modules and the persistent custom component catalog.
    # 返回路径：ModuleRegistry.from_manifests([ModuleRegistry.builtin_manifest_path(), self.component_registrar.manifest_path], discover=True)。
    # Load component registry.
    # Return case: the result of ModuleRegistry.from_manifests.
    # Delegates to ModuleRegistry.from_manifests, ModuleRegistry.builtin_manifest_path.
    def _load_component_registry(self):
        """Reload both shipped modules and the persistent custom component catalog."""
        registry = ModuleRegistry.from_manifests([
            ModuleRegistry.builtin_manifest_path(),
            self.component_registrar.manifest_path,
        ], discover=True)
        scheduler = getattr(self.server, "simulation_scheduler", None)
        if scheduler is not None:
            scheduler.invalidate()
        return registry

    # 发送JSON（_send_json）。
    # 参数 status_code：状态代码。
    # 参数 payload：载荷。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send json.
    # Input status_code: Status code supplied by the caller.
    # Input payload: Incoming request data to validate and process.
    # Delegates to _json_bytes, self.send_response, self.send_header.
    # Delegates to self.end_headers, self.wfile.write.
    def _send_json(self, status_code, payload):
        body = _json_bytes(payload)
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # 外部实训identity（_external_practice_identity）。
    # 参数 value：值。
    # 返回路径：int(text) if text.isdigit() else text。
    # Coordinate external practice identity.
    # Input value: Input value to normalize, inspect or transform.
    # Return case: the result of int or the text value.
    # Delegates to text.isdigit.
    @staticmethod
    def _external_practice_identity(value):
        text = str(value or "").strip()
        return int(text) if text.isdigit() else text

    # publish实训结果（_publish_practice_result）。
    # 参数 session：会话。
    # 参数 result：结果。
    # 返回字段：status（状态）、reason（reason）。
    # 返回字段：status（状态）、url（地址）、reason（reason）。
    # 返回字段：status（状态）、url（地址）、httpStatus（http状态）。
    # 分支条件：not callback_url；满足时执行对应分支。
    # 分支条件：parsed.scheme not in {'http', 'https'} or not parsed.netloc；满足时执行对应分支。
    # Coordinate publish practice result.
    # Input session: Session supplied by the caller.
    # Input result: Result supplied by the caller.
    # Return case: a dictionary with status, reason.
    # Return case: a dictionary with status, url, reason.
    # Return case: a dictionary with status, url, httpStatus.
    # Updates member state: evaluation_report.
    # Early exit when not callback_url: a dictionary with status, reason.
    # Early exit when 200 <= status_code < 300: a dictionary with status, url, httpStatus.
    # Delegates to type, urlparse, logger.warning.
    # Delegates to result.get, datetime.fromtimestamp, evaluation_report.pop.
    # Delegates to self._external_practice_identity, Request, _json_bytes.
    def _publish_practice_result(self, session, result):
        callback_url = str(type(self).practice_result_callback_url or "").strip()
        if not callback_url:
            return {"status": "skipped", "reason": "callback-not-configured"}
        parsed = urlparse(callback_url)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            logger.warning("invalid practice result callback URL: %s", callback_url)
            return {"status": "failed", "url": callback_url, "reason": "invalid-callback-url"}
        evaluation_report = dict(result.get("evaluationReport") or {})
        if getattr(session, "is_sequence_practice", False):
            evaluation_report = {
                "totalScore": result["totalScore"],
                "submittedAt": datetime.fromtimestamp(session.submitted_at, tz=timezone.utc)
                .isoformat()
                .replace("+00:00", "Z"),
                "totalDurationSeconds": round(max(0.0, session.submitted_at - session.created_at)),
            }
        evaluation_report.pop("studentId", None)
        evaluation_report.pop("jobId", None)
        payload = {
            "studentId": self._external_practice_identity(session.studentid),
            "jobId": self._external_practice_identity(session.jobid),
            "evaluationReport": evaluation_report,
        }
        request = Request(
            callback_url,
            data=_json_bytes(payload),
            headers={"Content-Type": "application/json; charset=utf-8"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=PRACTICE_RESULT_CALLBACK_TIMEOUT_SECONDS) as response:
                status_code = int(getattr(response, "status", response.getcode()))
                response.read()
            if 200 <= status_code < 300:
                return {"status": "delivered", "url": callback_url, "httpStatus": status_code}
            return {"status": "failed", "url": callback_url, "httpStatus": status_code}
        except Exception as exc:
            logger.warning("failed to publish practice result to %s: %s", callback_url, exc)
            return {"status": "failed", "url": callback_url, "reason": type(exc).__name__}

    # new标识（_new_id）。
    # 参数 prefix：prefix。
    # 参数 store：store；默认 None。
    # 返回路径：candidate。
    # 分支条件：store is None or candidate not in store；满足时执行对应分支。
    # Coordinate new id.
    # Input prefix: Prefix supplied by the caller.
    # Input store: Store supplied by the caller. Defaults to None.
    # Return case: the candidate value.
    # Early exit when store is None or candidate not in store: the candidate value.
    # Delegates to uuid.uuid4.
    @staticmethod
    def _new_id(prefix, store=None):
        while True:
            candidate = f"{prefix}-{uuid.uuid4().hex}"
            if store is None or candidate not in store:
                return candidate

    # Remove expired practice sessions and idle standalone sessions.
    # 参数 now：now；默认 None。
    # 返回字段：practiceSessions（实训Sessions）、simulationSessions（仿真Sessions）。
    # 分支条件：cls.practice_sessions.get(session_id) is not session；满足时执行对应分支。
    # 分支条件：not session.is_expired(now=checked_at)；满足时执行对应分支。
    # Coordinate purge expired sessions.
    # Input now: Wall-clock timestamp override for lifecycle calculations. Defaults to None.
    # Return case: a dictionary with practiceSessions, simulationSessions.
    # Updates member state: cls.practice_sessions, cls.sessions.
    # Delegates to time.time, cls.practice_sessions.items, cls.practice_sessions.get.
    # Delegates to session.is_expired, session.close, cls.practice_sessions.pop.
    # Delegates to cls.sessions.pop, cls.practice_sessions.values, cls.sessions.items.
    @classmethod
    def purge_expired_sessions(cls, now=None):
        """Remove expired practice sessions and idle standalone sessions."""
        checked_at = time.time() if now is None else float(now)
        removed_practice = 0
        removed_simulation = 0

        with cls.state_lock:
            practice_candidates = [
                (session_id, session)
                for session_id, session in cls.practice_sessions.items()
                if session is not cls._session_reservation
            ]

        for session_id, session in practice_candidates:
            with session.lock:
                with cls.state_lock:
                    if cls.practice_sessions.get(session_id) is not session:
                        continue
                    if not session.is_expired(now=checked_at):
                        continue
                    session.close("expired", now=checked_at)
                    cls.practice_sessions.pop(session_id, None)
                    if cls.sessions.pop(session.simulation_session_id, None) is not None:
                        removed_simulation += 1
                    removed_practice += 1

        with cls.state_lock:
            bound_simulation_ids = {
                session.simulation_session_id
                for session in cls.practice_sessions.values()
                if session is not cls._session_reservation
            }
            simulation_candidates = [
                (session_id, session)
                for session_id, session in cls.sessions.items()
                if session is not cls._session_reservation
                and session_id not in bound_simulation_ids
            ]

        for session_id, session in simulation_candidates:
            with session.lock:
                with cls.state_lock:
                    if cls.sessions.get(session_id) is not session:
                        continue
                    if not session.is_expired(now=checked_at):
                        continue
                    cls.sessions.pop(session_id, None)
                    removed_simulation += 1

        return {
            "practiceSessions": removed_practice,
            "simulationSessions": removed_simulation,
        }

    # 发送后端错误（_send_backend_error）。
    # 参数 run_id：运行标识。
    # 参数 exc：exc。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send backend error.
    # Input run_id: Stable identifier for run.
    # Input exc: Exc supplied by the caller.
    # Delegates to self._send_json, exc.to_response.
    def _send_backend_error(self, run_id, exc):
        status_code = {
            "OPERATION_ID_CONFLICT": 409,
            "COMPONENT_ALREADY_REGISTERED": 409,
            "UNAUTHORIZED": 403,
        }.get(exc.error_code, 400)
        self._send_json(status_code, exc.to_response(run_id))

    # 发送内部错误（_send_internal_error）。
    # 参数 run_id：运行标识。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send internal error.
    # Input run_id: Stable identifier for run.
    # Delegates to logger.exception, urlparse, self._send_json.
    # Delegates to logger.warning.
    def _send_internal_error(self, run_id):
        logger.exception(
            "unhandled backend exception runId=%s method=%s path=%s",
            run_id,
            self.command,
            urlparse(self.path).path,
        )
        try:
            self._send_json(
                500,
                {
                    "runId": run_id,
                    "status": "error",
                    "errorCode": "INTERNAL_ERROR",
                    "field": "server",
                    "message": INTERNAL_ERROR_MESSAGE,
                },
            )
        except (BrokenPipeError, ConnectionResetError):
            logger.warning("client disconnected before error response runId=%s", run_id)

    # 读取JSON（_read_json）。
    # 返回路径：payload。
    # 分支条件：length <= 0；满足时执行对应分支。
    # 分支条件：length > MAX_REQUEST_BYTES；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Read json.
    # Return case: the payload value.
    # Delegates to self.headers.get, SimulationBackendError, self.rfile.read.
    # Delegates to json.loads, raw.decode.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'Content-Length', 'invalid Content-Length').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'request', 'request body is required').
    def _read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as exc:
            raise SimulationBackendError("INVALID_SCHEMA", "Content-Length", "invalid Content-Length") from exc
        if length <= 0:
            raise SimulationBackendError("INVALID_SCHEMA", "request", "request body is required")
        if length > MAX_REQUEST_BYTES:
            raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "request", "request body is too large")
        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise SimulationBackendError("INVALID_SCHEMA", "request", "invalid JSON") from exc
        if not isinstance(payload, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "request", "top-level JSON object is required")
        return payload

    # 发送notfound（_send_not_found）。
    # 参数 run_id：运行标识；默认 ''。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send not found.
    # Input run_id: Stable identifier for run. Defaults to ''.
    # Delegates to self._send_json.
    def _send_not_found(self, run_id=""):
        self._send_json(404, {"runId": run_id, "status": "error", "errorCode": "NOT_FOUND", "field": "path", "message": "not found"})

    # 发送会话notfound（_send_session_not_found）。
    # 参数 run_id：运行标识；默认 ''。
    # 参数 session_id：会话标识；默认 ''。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send session not found.
    # Input run_id: Stable identifier for run. Defaults to ''.
    # Input session_id: Stable identifier for session. Defaults to ''.
    # Delegates to self._send_json.
    def _send_session_not_found(self, run_id="", session_id=""):
        self._send_json(
            404,
            {
                "runId": run_id,
                "status": "error",
                "errorCode": "SESSION_NOT_FOUND",
                "field": "sessionId",
                "message": f"simulation session not found: {session_id}",
            },
        )

    # 发送实训会话notfound（_send_practice_session_not_found）。
    # 参数 run_id：运行标识；默认 ''。
    # 参数 session_id：会话标识；默认 ''。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send practice session not found.
    # Input run_id: Stable identifier for run. Defaults to ''.
    # Input session_id: Stable identifier for session. Defaults to ''.
    # Delegates to self._send_json.
    def _send_practice_session_not_found(self, run_id="", session_id=""):
        self._send_json(
            404,
            {
                "runId": run_id,
                "status": "error",
                "errorCode": "SESSION_NOT_FOUND",
                "field": "sessionId",
                "message": f"practice session not found: {session_id}",
            },
        )

    # 发送实训会话expired（_send_practice_session_expired）。
    # 参数 run_id：运行标识；默认 ''。
    # 参数 session_id：会话标识；默认 ''。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate send practice session expired.
    # Input run_id: Stable identifier for run. Defaults to ''.
    # Input session_id: Stable identifier for session. Defaults to ''.
    # Delegates to self._send_json.
    def _send_practice_session_expired(self, run_id="", session_id=""):
        self._send_json(
            410,
            {
                "runId": run_id,
                "status": "error",
                "errorCode": "SESSION_EXPIRED",
                "field": "sessionId",
                "message": f"practice session expired: {session_id}",
            },
        )

    # 会话阶跃路径（_session_step_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：session_id.strip('/')。
    # 分支条件：not path.startswith(prefix) or not path.endswith(suffix)；满足时执行对应分支。
    # Coordinate session step path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the result of session_id.strip.
    # Early exit when not path.startswith(prefix) or not path.endswith(suffix): ''.
    # Delegates to path.startswith, path.endswith, session_id.strip.
    def _session_step_path(self, path):
        prefix = f"{self.session_endpoint}/"
        suffix = "/step"
        if not path.startswith(prefix) or not path.endswith(suffix):
            return ""
        session_id = path[len(prefix):-len(suffix)]
        return session_id.strip("/")

    # 会话删除路径（_session_delete_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：session_id.strip('/')。
    # 分支条件：not path.startswith(prefix)；满足时执行对应分支。
    # Coordinate session delete path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the result of session_id.strip.
    # Early exit when not path.startswith(prefix): ''.
    # Delegates to path.startswith, session_id.strip.
    def _session_delete_path(self, path):
        prefix = f"{self.session_endpoint}/"
        if not path.startswith(prefix):
            return ""
        session_id = path[len(prefix):]
        return session_id.strip("/")

    # 实训动作路径（_practice_action_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：session_id.strip('/')。
    # 分支条件：not path.startswith(prefix) or not path.endswith(suffix)；满足时执行对应分支。
    # Coordinate practice action path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the result of session_id.strip.
    # Early exit when not path.startswith(prefix) or not path.endswith(suffix): ''.
    # Delegates to path.startswith, path.endswith, session_id.strip.
    def _practice_action_path(self, path):
        prefix = f"{self.practice_endpoint}/"
        suffix = "/action"
        if not path.startswith(prefix) or not path.endswith(suffix):
            return ""
        session_id = path[len(prefix):-len(suffix)]
        return session_id.strip("/")

    # 实训submit路径（_practice_submit_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：session_id.strip('/')。
    # 分支条件：not path.startswith(prefix) or not path.endswith(suffix)；满足时执行对应分支。
    # Coordinate practice submit path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the result of session_id.strip.
    # Early exit when not path.startswith(prefix) or not path.endswith(suffix): ''.
    # Delegates to path.startswith, path.endswith, session_id.strip.
    def _practice_submit_path(self, path):
        prefix = f"{self.practice_endpoint}/"
        suffix = "/submit"
        if not path.startswith(prefix) or not path.endswith(suffix):
            return ""
        session_id = path[len(prefix):-len(suffix)]
        return session_id.strip("/")

    # 实训状态路径（_practice_status_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：session_id.strip('/')。
    # 分支条件：not path.startswith(prefix) or not path.endswith(suffix)；满足时执行对应分支。
    # Coordinate practice status path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the result of session_id.strip.
    # Early exit when not path.startswith(prefix) or not path.endswith(suffix): ''.
    # Delegates to path.startswith, path.endswith, session_id.strip.
    def _practice_status_path(self, path):
        prefix = f"{self.practice_endpoint}/"
        suffix = "/status"
        if not path.startswith(prefix) or not path.endswith(suffix):
            return ""
        session_id = path[len(prefix):-len(suffix)]
        return session_id.strip("/")

    # 实训删除路径（_practice_delete_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：session_id。
    # 分支条件：not path.startswith(prefix)；满足时执行对应分支。
    # 分支条件：not session_id or '/' in session_id；满足时执行对应分支。
    # Coordinate practice delete path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the session id value.
    # Early exit when not path.startswith(prefix): ''.
    # Early exit when not session_id or '/' in session_id: ''.
    # Delegates to path.startswith, path[].strip.
    def _practice_delete_path(self, path):
        prefix = f"{self.practice_endpoint}/"
        if not path.startswith(prefix):
            return ""
        session_id = path[len(prefix):].strip("/")
        if not session_id or "/" in session_id:
            return ""
        return session_id

    # 组件删除路径（_component_delete_path）。
    # 参数 path：路径。
    # 返回路径：''。
    # 返回路径：module_id if module_id and '/' not in module_id else ''。
    # 分支条件：not path.startswith(prefix)；满足时执行对应分支。
    # Coordinate component delete path.
    # Input path: Path supplied by the caller.
    # Return case: ''.
    # Return case: the module id value or ''.
    # Early exit when not path.startswith(prefix): ''.
    # Delegates to path.startswith, path[].strip.
    def _component_delete_path(self, path):
        prefix = f"{self.component_endpoint}/"
        if not path.startswith(prefix):
            return ""
        module_id = path[len(prefix):].strip("/")
        return module_id if module_id and "/" not in module_id else ""

    # 校验步数（_validate_steps）。
    # 参数 payload：载荷。
    # 返回路径：steps。
    # 分支条件：isinstance(steps, bool) or not isinstance(steps, int)；满足时执行对应分支。
    # 分支条件：steps < 1 or steps > MAX_STEP_BATCH；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Validate steps.
    # Input payload: Incoming request data to validate and process.
    # Return case: the steps value.
    # Delegates to payload.get, SimulationBackendError.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'steps', 'steps must be an integer').
    # Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'steps', 'steps is outside the allowed range').
    def _validate_steps(self, payload):
        steps = payload.get("steps", 1)
        if isinstance(steps, bool) or not isinstance(steps, int):
            raise SimulationBackendError("INVALID_SCHEMA", "steps", "steps must be an integer")
        if steps < 1 or steps > MAX_STEP_BATCH:
            raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "steps", "steps is outside the allowed range")
        if steps > self.max_response_samples:
            raise SimulationBackendError("SIMULATION_LIMIT_EXCEEDED", "steps", "steps exceeds the response sample limit")
        return steps

    # 构建troubleshootingplan（_build_troubleshooting_plan）。
    # 参数 run_id：运行标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：target_fault_ids is not None；满足时执行对应分支。
    # 分支条件：not isinstance(target_fault_ids, list) or not target_fault_ids；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Build troubleshooting plan.
    # Input run_id: Stable identifier for run.
    # Input started: Started supplied by the caller.
    # Delegates to self._read_json, payload.get, SimulationBackendError.
    # Delegates to target_fault_id.strip, build_multi_fault_troubleshooting_plan, self._send_json.
    # Delegates to time.monotonic.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'targetFaultIds', 'targetFaultIds must be a non-empty array').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'targetFaultId', 'targetFaultId or targetFaultIds is required').
    def _build_troubleshooting_plan(self, run_id, started):
        payload = self._read_json()
        d_matrix = payload.get("dMatrix")
        target_fault_id = payload.get("targetFaultId")
        target_fault_ids = payload.get("targetFaultIds")
        if target_fault_ids is not None:
            if not isinstance(target_fault_ids, list) or not target_fault_ids:
                raise SimulationBackendError("INVALID_SCHEMA", "targetFaultIds", "targetFaultIds must be a non-empty array")
        elif not isinstance(target_fault_id, str) or not target_fault_id.strip():
            raise SimulationBackendError("INVALID_SCHEMA", "targetFaultId", "targetFaultId or targetFaultIds is required")
        max_steps = payload.get("maxSteps", 4)
        if isinstance(max_steps, bool) or not isinstance(max_steps, int) or not 1 <= max_steps <= 12:
            raise SimulationBackendError("INVALID_SCHEMA", "maxSteps", "maxSteps must be an integer from 1 to 12")
        normalized_target_fault_ids = target_fault_ids if target_fault_ids is not None else [target_fault_id.strip()]
        plan = build_multi_fault_troubleshooting_plan(
            d_matrix,
            normalized_target_fault_ids,
            observations=payload.get("observations"),
            max_faults=len((d_matrix or {}).get("rows") or []),
            max_steps=max_steps,
            model_graph=payload.get("modelGraph"),
        )
        # The planner already merges wires by endpoint. Publish component IDs here
        # so dynamic planning inside the simulator continues to use node IDs.
        remap_repair_path(plan, device_ids_by_node(payload.get("modelGraph")), {})
        self._send_json(
            200,
            {
                "runId": run_id,
                "status": "success",
                "plan": plan,
                "metrics": {"elapsedMs": round((time.monotonic() - started) * 1000, 3)},
            },
        )

    # 注册组件（_register_component）。
    # 参数 run_id：运行标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：required_token；满足时执行对应分支。
    # 分支条件：self.headers.get('X-GZ-Component-Registration-Token', '') != required_token；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Register component.
    # Input run_id: Stable identifier for run.
    # Input started: Started supplied by the caller.
    # Updates member state: .
    # Delegates to os.environ.get, self.headers.get, SimulationBackendError.
    # Delegates to self.component_registrar.register, self._read_json, type.
    # Delegates to self._load_component_registry, self._send_json, time.monotonic.
    # Raises SimulationBackendError('UNAUTHORIZED', 'X-GZ-Component-Registration-Token', 'invalid component registration token').
    # Raises SimulationBackendError('UNAUTHORIZED', 'client', 'component registration is limited to localhost').
    def _register_component(self, run_id, started):
        # Registration installs executable source.  Keep the endpoint local by
        # default; a deployed service can opt into a bearer-like shared token.
        required_token = os.environ.get("GZ_COMPONENT_REGISTRATION_TOKEN", "")
        client_host = self.client_address[0]
        if required_token:
            if self.headers.get("X-GZ-Component-Registration-Token", "") != required_token:
                raise SimulationBackendError("UNAUTHORIZED", "X-GZ-Component-Registration-Token", "invalid component registration token")
        elif client_host not in {"127.0.0.1", "::1"}:
            raise SimulationBackendError("UNAUTHORIZED", "client", "component registration is limited to localhost")
        component = self.component_registrar.register(self._read_json())
        type(self).registry = self._load_component_registry()
        self._send_json(
            201,
            {
                "runId": run_id,
                "status": "success",
                "component": component,
                "metrics": {"elapsedMs": round((time.monotonic() - started) * 1000, 3)},
            },
        )

    # 删除组件（_delete_component）。
    # 参数 run_id：运行标识。
    # 参数 module_id：模块标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：required_token；满足时执行对应分支。
    # 分支条件：self.headers.get('X-GZ-Component-Registration-Token', '') != required_token；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate delete component.
    # Input run_id: Stable identifier for run.
    # Input module_id: Stable identifier for module.
    # Input started: Started supplied by the caller.
    # Updates member state: .
    # Delegates to os.environ.get, self.headers.get, SimulationBackendError.
    # Delegates to self.component_registrar.unregister, type, self._load_component_registry.
    # Delegates to self._send_json, time.monotonic.
    # Raises SimulationBackendError('UNAUTHORIZED', 'X-GZ-Component-Registration-Token', 'invalid component registration token').
    # Raises SimulationBackendError('UNAUTHORIZED', 'client', 'component registration is limited to localhost').
    def _delete_component(self, run_id, module_id, started):
        required_token = os.environ.get("GZ_COMPONENT_REGISTRATION_TOKEN", "")
        client_host = self.client_address[0]
        if required_token:
            if self.headers.get("X-GZ-Component-Registration-Token", "") != required_token:
                raise SimulationBackendError("UNAUTHORIZED", "X-GZ-Component-Registration-Token", "invalid component registration token")
        elif client_host not in {"127.0.0.1", "::1"}:
            raise SimulationBackendError("UNAUTHORIZED", "client", "component registration is limited to localhost")
        component = self.component_registrar.unregister(module_id)
        type(self).registry = self._load_component_registry()
        self._send_json(
            200,
            {
                "runId": run_id,
                "status": "success",
                "component": component,
                "metrics": {"elapsedMs": round((time.monotonic() - started) * 1000, 3)},
            },
        )

    # 更新组件（_update_component）。
    # 参数 run_id：运行标识。
    # 参数 module_id：模块标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：required_token；满足时执行对应分支。
    # 分支条件：self.headers.get('X-GZ-Component-Registration-Token', '') != required_token；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Update component.
    # Input run_id: Stable identifier for run.
    # Input module_id: Stable identifier for module.
    # Input started: Started supplied by the caller.
    # Updates member state: self.component_registrar, .
    # Delegates to os.environ.get, self.headers.get, SimulationBackendError.
    # Delegates to self.component_registrar.update, self._read_json, type.
    # Delegates to self._load_component_registry, self._send_json, time.monotonic.
    # Raises SimulationBackendError('UNAUTHORIZED', 'X-GZ-Component-Registration-Token', 'invalid component registration token').
    # Raises SimulationBackendError('UNAUTHORIZED', 'client', 'component registration is limited to localhost').
    def _update_component(self, run_id, module_id, started):
        required_token = os.environ.get("GZ_COMPONENT_REGISTRATION_TOKEN", "")
        client_host = self.client_address[0]
        if required_token:
            if self.headers.get("X-GZ-Component-Registration-Token", "") != required_token:
                raise SimulationBackendError("UNAUTHORIZED", "X-GZ-Component-Registration-Token", "invalid component registration token")
        elif client_host not in {"127.0.0.1", "::1"}:
            raise SimulationBackendError("UNAUTHORIZED", "client", "component registration is limited to localhost")
        component = self.component_registrar.update(module_id, self._read_json())
        type(self).registry = self._load_component_registry()
        self._send_json(
            200,
            {
                "runId": run_id,
                "status": "success",
                "component": component,
                "metrics": {"elapsedMs": round((time.monotonic() - started) * 1000, 3)},
            },
        )

    # 删除组件集合（_delete_components）。
    # 参数 run_id：运行标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：required_token；满足时执行对应分支。
    # 分支条件：self.headers.get('X-GZ-Component-Registration-Token', '') != required_token；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate delete components.
    # Input run_id: Stable identifier for run.
    # Input started: Started supplied by the caller.
    # Updates member state: .
    # Delegates to os.environ.get, self.headers.get, SimulationBackendError.
    # Delegates to self._read_json, self.component_registrar.unregister_many, payload.get.
    # Delegates to type, self._load_component_registry, self._send_json.
    # Raises SimulationBackendError('UNAUTHORIZED', 'X-GZ-Component-Registration-Token', 'invalid component registration token').
    # Raises SimulationBackendError('UNAUTHORIZED', 'client', 'component registration is limited to localhost').
    def _delete_components(self, run_id, started):
        required_token = os.environ.get("GZ_COMPONENT_REGISTRATION_TOKEN", "")
        client_host = self.client_address[0]
        if required_token:
            if self.headers.get("X-GZ-Component-Registration-Token", "") != required_token:
                raise SimulationBackendError("UNAUTHORIZED", "X-GZ-Component-Registration-Token", "invalid component registration token")
        elif client_host not in {"127.0.0.1", "::1"}:
            raise SimulationBackendError("UNAUTHORIZED", "client", "component registration is limited to localhost")
        payload = self._read_json()
        components = self.component_registrar.unregister_many(payload.get("moduleIds"))
        type(self).registry = self._load_component_registry()
        self._send_json(
            200,
            {
                "runId": run_id,
                "status": "success",
                "components": components,
                "metrics": {"elapsedMs": round((time.monotonic() - started) * 1000, 3)},
            },
        )

    # 创建会话（_create_session）。
    # 参数 run_id：运行标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：len(self.sessions) >= self.max_active_simulation_sessions；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Create session.
    # Input run_id: Stable identifier for run.
    # Input started: Started supplied by the caller.
    # Updates member state: self.sessions[].
    # Delegates to self._read_json, compile_graph, type.
    # Delegates to SimulationBackendError, self._new_id, SimulationSession.
    # Delegates to self._send_json, time.monotonic.
    # Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'sessions', 'too many active simulation sessions').
    def _create_session(self, run_id, started):
        payload = self._read_json()
        graph = compile_graph(payload, self.registry)
        type(self).purge_expired_sessions()
        with self.sessions_lock:
            if len(self.sessions) >= self.max_active_simulation_sessions:
                raise SimulationBackendError(
                    "SIMULATION_LIMIT_EXCEEDED",
                    "sessions",
                    "too many active simulation sessions",
                )
            session_id = self._new_id("session", self.sessions)
            session = SimulationSession(
                graph,
                run_id=run_id,
                idle_timeout_seconds=self.default_simulation_session_idle_timeout_seconds,
            )
            self.sessions[session_id] = session
        self._send_json(
            200,
            {
                "runId": run_id,
                "sessionId": session_id,
                "status": "success",
                "metrics": {
                    "sampleCount": 0,
                    "stepIndex": session.step_index,
                    "time": session.current_time,
                    "done": session.done,
                    "elapsedMs": round((time.monotonic() - started) * 1000, 3),
                },
                "warnings": [],
            },
        )

    # 阶跃会话（_step_session）。
    # 参数 run_id：运行标识。
    # 参数 session_id：会话标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：not isinstance(actual_only, bool)；满足时执行对应分支。
    # 分支条件：session is self._session_reservation；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Coordinate step session.
    # Input run_id: Stable identifier for run.
    # Input session_id: Stable identifier for session.
    # Input started: Started supplied by the caller.
    # Return case: None.
    # Updates member state: result[], result[][].
    # Delegates to self._read_json, self._validate_steps, payload.get.
    # Delegates to SimulationBackendError, self.sessions.get, self._send_session_not_found.
    # Delegates to session.step, time.monotonic, self._send_json.
    # Raises SimulationBackendError('INVALID_SCHEMA', 'actualOnly', 'actualOnly must be a boolean').
    def _step_session(self, run_id, session_id, started):
        payload = self._read_json()
        steps = self._validate_steps(payload)
        actual_only = payload.get("actualOnly", False)
        if not isinstance(actual_only, bool):
            raise SimulationBackendError(
                "INVALID_SCHEMA",
                "actualOnly",
                "actualOnly must be a boolean",
            )
        with self.sessions_lock:
            session = self.sessions.get(session_id)
            if session is self._session_reservation:
                session = None
        if session is None:
            self._send_session_not_found(run_id, session_id)
            return
        with session.lock:
            with self.sessions_lock:
                if self.sessions.get(session_id) is not session:
                    self._send_session_not_found(run_id, session_id)
                    return
            result = session.step(
                steps,
                paths=("actual",) if actual_only else ("actual", "reference"),
            )
        result["sessionId"] = session_id
        result["metrics"]["elapsedMs"] = round((time.monotonic() - started) * 1000, 3)
        self._send_json(200, result)

    # 创建实训会话（_create_practice_session）。
    # 参数 run_id：运行标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：practice_type != PRACTICE_TYPE_TROUBLESHOOTING；满足时执行对应分支。
    # 分支条件：len(self.practice_sessions) >= self.max_active_practice_sessions；满足时执行对应分支。
    # 显式异常：SimulationBackendError；调用方需沿现有异常路径处理。
    # Create practice session.
    # Input run_id: Stable identifier for run.
    # Input started: Started supplied by the caller.
    # Return case: None.
    # Updates member state: self.practice_sessions[], self.practice_sessions, self.sessions[].
    # Updates member state: self.sessions, result[].
    # Delegates to self._read_json, normalize_practice_type, payload.get.
    # Delegates to _practice_identity_field, type, SimulationBackendError.
    # Delegates to self._new_id, SequencePracticeSession, session.initial_response.
    # Raises SimulationBackendError('SIMULATION_LIMIT_EXCEEDED', 'practiceSessions', 'too many active practice sessions').
    # Raises SimulationBackendError('INVALID_SCHEMA', 'simulationPackage', 'simulationPackage must be an object').
    def _create_practice_session(self, run_id, started):
        payload = self._read_json()
        practice_type = normalize_practice_type(payload.get("practiceType"))
        requires_identity = practice_type != PRACTICE_TYPE_TROUBLESHOOTING
        studentid = _practice_identity_field(payload, "studentid", required=requires_identity)
        jobid = _practice_identity_field(payload, "jobid", required=requires_identity)
        if practice_type != PRACTICE_TYPE_TROUBLESHOOTING:
            type(self).purge_expired_sessions()
            with self.state_lock:
                if len(self.practice_sessions) >= self.max_active_practice_sessions:
                    raise SimulationBackendError(
                        "SIMULATION_LIMIT_EXCEEDED",
                        "practiceSessions",
                        "too many active practice sessions",
                    )
                practice_session_id = self._new_id("practice", self.practice_sessions)
                self.practice_sessions[practice_session_id] = self._session_reservation
            try:
                session = SequencePracticeSession(
                    practice_session_id,
                    practice_type,
                    lifecycle=payload.get("lifecycle"),
                    resource_limits=payload.get("resourceLimits"),
                    default_max_actions=self.default_max_practice_actions,
                    studentid=studentid,
                    jobid=jobid,
                )
                result = session.initial_response()
            except Exception:
                with self.state_lock:
                    if self.practice_sessions.get(practice_session_id) is self._session_reservation:
                        self.practice_sessions.pop(practice_session_id, None)
                raise
            with self.state_lock:
                self.practice_sessions[practice_session_id] = session
            self._send_json(200, result)
            return
        simulation_package = payload.get("simulationPackage")
        if not isinstance(simulation_package, dict):
            raise SimulationBackendError("INVALID_SCHEMA", "simulationPackage", "simulationPackage must be an object")
        graph = compile_graph(simulation_package, self.registry)
        type(self).purge_expired_sessions()
        with self.state_lock:
            if len(self.practice_sessions) >= self.max_active_practice_sessions:
                raise SimulationBackendError(
                    "SIMULATION_LIMIT_EXCEEDED",
                    "practiceSessions",
                    "too many active practice sessions",
                )
            if len(self.sessions) >= self.max_active_simulation_sessions:
                raise SimulationBackendError(
                    "SIMULATION_LIMIT_EXCEEDED",
                    "sessions",
                    "too many active simulation sessions",
                )
            practice_session_id = self._new_id("practice", self.practice_sessions)
            simulation_session_id = self._new_id("session", self.sessions)
            self.practice_sessions[practice_session_id] = self._session_reservation
            self.sessions[simulation_session_id] = self._session_reservation
        target_fault_ids = payload.get("targetFaultIds")
        target_fault_id = payload.get("targetFaultId")
        try:
            if target_fault_ids is not None:
                if not isinstance(target_fault_ids, list) or not target_fault_ids:
                    raise SimulationBackendError(
                        "INVALID_SCHEMA",
                        "targetFaultIds",
                        "targetFaultIds must be a non-empty array",
                    )
                if not target_fault_id:
                    target_fault_id = target_fault_ids[0]
            simulation_session = SimulationSession(graph, run_id=run_id)
            render_data = payload.get("renderData")
            session = PracticeSession(
                practice_session_id,
                simulation_session_id,
                simulation_session,
                payload.get("dMatrix"),
                target_fault_id,
                target_fault_ids=target_fault_ids,
                initial_point_states=payload.get("initialPointStates"),
                initial_recommended_path=payload.get("initialRecommendedPath"),
                scoring_rules=payload.get("scoringRules"),
                lifecycle=payload.get("lifecycle"),
                action_rules=payload.get("actionRules"),
                resource_limits=payload.get("resourceLimits"),
                display_console_controls=payload.get("displayConsoleControls"),
                connection_bindings=(
                    payload.get("connectionBindings")
                    or simulation_package.get("connectionBindings")
                ),
                diagnostic_conditions=payload.get("diagnosticConditions"),
                model_graph=simulation_package,
                default_max_actions=self.default_max_practice_actions,
                studentid=studentid,
                jobid=jobid,
                display_console_devices=render_data.get("devices") if isinstance(render_data, dict) else None,
                simulation_scheduler=getattr(self.server, "simulation_scheduler", None),
            )
            result = session.initial_response()
        except Exception:
            with self.state_lock:
                if self.practice_sessions.get(practice_session_id) is self._session_reservation:
                    self.practice_sessions.pop(practice_session_id, None)
                if self.sessions.get(simulation_session_id) is self._session_reservation:
                    self.sessions.pop(simulation_session_id, None)
            raise
        with self.state_lock:
            self.sessions[simulation_session_id] = simulation_session
            self.practice_sessions[practice_session_id] = session
        result["runId"] = run_id
        result["metrics"] = {"elapsedMs": round((time.monotonic() - started) * 1000, 3)}
        self._send_json(200, result)

    # 记录实训动作（_record_practice_action）。
    # 参数 run_id：运行标识。
    # 参数 session_id：会话标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：session is self._session_reservation；满足时执行对应分支。
    # 分支条件：session is None；满足时执行对应分支。
    # Record practice action.
    # Input run_id: Stable identifier for run.
    # Input session_id: Stable identifier for session.
    # Input started: Started supplied by the caller.
    # Return case: None.
    # Updates member state: self.practice_sessions, self.sessions, result[].
    # Delegates to self._read_json, self._validate_steps, self.practice_sessions.get.
    # Delegates to self._send_practice_session_not_found, session.is_expired, session.close.
    # Delegates to self.practice_sessions.pop, self.sessions.pop, session.record_action.
    def _record_practice_action(self, run_id, session_id, started):
        payload = self._read_json()
        steps = self._validate_steps(payload)
        with self.practice_sessions_lock:
            session = self.practice_sessions.get(session_id)
            if session is self._session_reservation:
                session = None
        if session is None:
            self._send_practice_session_not_found(run_id, session_id)
            return
        with session.lock:
            with self.state_lock:
                if self.practice_sessions.get(session_id) is not session:
                    self._send_practice_session_not_found(run_id, session_id)
                    return
                if session.is_expired():
                    session.close("expired")
                    self.practice_sessions.pop(session_id, None)
                    self.sessions.pop(session.simulation_session_id, None)
                    expired = True
                else:
                    expired = False
            if not expired:
                result = session.record_action(payload, steps=steps)
        if expired:
            self._send_practice_session_expired(run_id, session_id)
            return
        if not getattr(session, "is_sequence_practice", False):
            result["runId"] = run_id
            result["metrics"] = {"elapsedMs": round((time.monotonic() - started) * 1000, 3)}
        self._send_json(200, result)

    # submit实训会话（_submit_practice_session）。
    # 参数 run_id：运行标识。
    # 参数 session_id：会话标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：session is self._session_reservation；满足时执行对应分支。
    # 分支条件：session is None；满足时执行对应分支。
    # Submit practice session.
    # Input run_id: Stable identifier for run.
    # Input session_id: Stable identifier for session.
    # Input started: Started supplied by the caller.
    # Return case: None.
    # Updates member state: self.practice_sessions, self.sessions, result[].
    # Delegates to self._read_json, self.practice_sessions.get, self._send_practice_session_not_found.
    # Delegates to session.is_expired, session.close, self.practice_sessions.pop.
    # Delegates to self.sessions.pop, session.submit, self._send_practice_session_expired.
    def _submit_practice_session(self, run_id, session_id, started):
        payload = self._read_json()
        with self.practice_sessions_lock:
            session = self.practice_sessions.get(session_id)
            if session is self._session_reservation:
                session = None
        if session is None:
            self._send_practice_session_not_found(run_id, session_id)
            return
        with session.lock:
            with self.state_lock:
                if self.practice_sessions.get(session_id) is not session:
                    self._send_practice_session_not_found(run_id, session_id)
                    return
                if session.is_expired():
                    session.close("expired")
                    self.practice_sessions.pop(session_id, None)
                    self.sessions.pop(session.simulation_session_id, None)
                    expired = True
                else:
                    expired = False
            if not expired:
                result = session.submit(payload)
                with self.state_lock:
                    if self.practice_sessions.get(session_id) is session:
                        self.practice_sessions.pop(session_id, None)
                        self.sessions.pop(session.simulation_session_id, None)
        if expired:
            self._send_practice_session_expired(run_id, session_id)
            return
        result["resultDelivery"] = self._publish_practice_result(session, result)
        self._send_json(200, result)

    # 实训状态（_practice_status）。
    # 参数 run_id：运行标识。
    # 参数 session_id：会话标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：session is self._session_reservation；满足时执行对应分支。
    # 分支条件：session is None；满足时执行对应分支。
    # Coordinate practice status.
    # Input run_id: Stable identifier for run.
    # Input session_id: Stable identifier for session.
    # Input started: Started supplied by the caller.
    # Return case: None.
    # Updates member state: self.practice_sessions, self.sessions, result[].
    # Delegates to self.practice_sessions.get, self._send_practice_session_not_found, session.is_expired.
    # Delegates to session.close, self.practice_sessions.pop, self.sessions.pop.
    # Delegates to session.status_response, self._send_practice_session_expired, time.monotonic.
    def _practice_status(self, run_id, session_id, started):
        with self.practice_sessions_lock:
            session = self.practice_sessions.get(session_id)
            if session is self._session_reservation:
                session = None
        if session is None:
            self._send_practice_session_not_found(run_id, session_id)
            return
        with session.lock:
            with self.state_lock:
                if self.practice_sessions.get(session_id) is not session:
                    self._send_practice_session_not_found(run_id, session_id)
                    return
                if session.is_expired():
                    session.close("expired")
                    self.practice_sessions.pop(session_id, None)
                    self.sessions.pop(session.simulation_session_id, None)
                    expired = True
                else:
                    expired = False
            if not expired:
                result = session.status_response()
        if expired:
            self._send_practice_session_expired(run_id, session_id)
            return
        result["runId"] = run_id
        result["metrics"] = {"elapsedMs": round((time.monotonic() - started) * 1000, 3)}
        self._send_json(200, result)

    # 删除实训会话（_delete_practice_session）。
    # 参数 run_id：运行标识。
    # 参数 session_id：会话标识。
    # 参数 started：已开始。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：session is self._session_reservation；满足时执行对应分支。
    # 分支条件：session is None；满足时执行对应分支。
    # Coordinate delete practice session.
    # Input run_id: Stable identifier for run.
    # Input session_id: Stable identifier for session.
    # Input started: Started supplied by the caller.
    # Return case: None.
    # Updates member state: self.practice_sessions, self.sessions.
    # Delegates to self.practice_sessions.get, self._send_practice_session_not_found, session.close.
    # Delegates to self.practice_sessions.pop, self.sessions.pop, self._send_json.
    # Delegates to time.monotonic.
    def _delete_practice_session(self, run_id, session_id, started):
        with self.practice_sessions_lock:
            session = self.practice_sessions.get(session_id)
            if session is self._session_reservation:
                session = None
        if session is None:
            self._send_practice_session_not_found(run_id, session_id)
            return
        with session.lock:
            with self.state_lock:
                if self.practice_sessions.get(session_id) is not session:
                    self._send_practice_session_not_found(run_id, session_id)
                    return
                lifecycle = session.close("abandoned")
                self.practice_sessions.pop(session_id, None)
                self.sessions.pop(session.simulation_session_id, None)
        self._send_json(
            200,
            {
                "runId": run_id,
                "status": "success",
                "sessionId": session.practice_session_id,
                "practiceSessionId": session.practice_session_id,
                "simulationSessionId": session.simulation_session_id,
                "lifecycle": lifecycle,
                "metrics": {"elapsedMs": round((time.monotonic() - started) * 1000, 3)},
            },
        )

    # do提交（do_POST）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：path != self.endpoint and path != self.session_endpoint and (path != self.practice_endpoint) and (path != self.troubleshooting_plan_endpoint) and (pat；满足时执行对应分支。
    # 分支条件：path == self.troubleshooting_plan_endpoint；满足时执行对应分支。
    # Coordinate do POST.
    # Return case: None.
    # Updates member state: result[][].
    # Delegates to self._new_id, urlparse, self._session_step_path.
    # Delegates to self._practice_action_path, self._practice_submit_path, self._send_not_found.
    # Delegates to time.monotonic, self._build_troubleshooting_plan, self._register_component.
    def do_POST(self):
        run_id = self._new_id("run")
        path = urlparse(self.path).path
        session_id = self._session_step_path(path)
        practice_action_session_id = self._practice_action_path(path)
        practice_submit_session_id = self._practice_submit_path(path)
        if path != self.endpoint and path != self.session_endpoint and path != self.practice_endpoint and path != self.troubleshooting_plan_endpoint and path != self.component_registration_endpoint and path != self.component_batch_delete_endpoint and not session_id and not practice_action_session_id and not practice_submit_session_id:
            self._send_not_found(run_id)
            return

        started = time.monotonic()
        try:
            if path == self.troubleshooting_plan_endpoint:
                self._build_troubleshooting_plan(run_id, started)
                return
            if path == self.component_registration_endpoint:
                self._register_component(run_id, started)
                return
            if path == self.component_batch_delete_endpoint:
                self._delete_components(run_id, started)
                return
            if path == self.practice_endpoint:
                self._create_practice_session(run_id, started)
                return
            if practice_action_session_id:
                self._record_practice_action(run_id, practice_action_session_id, started)
                return
            if practice_submit_session_id:
                self._submit_practice_session(run_id, practice_submit_session_id, started)
                return
            if path == self.session_endpoint:
                self._create_session(run_id, started)
                return
            if session_id:
                self._step_session(run_id, session_id, started)
                return
            payload = self._read_json()
            graph = compile_graph(payload, self.registry)
            result = run_simulation(graph, run_id=run_id)
            result["metrics"]["elapsedMs"] = round((time.monotonic() - started) * 1000, 3)
            self._send_json(200, result)
        except SimulationBackendError as exc:
            self._send_backend_error(run_id, exc)
        except Exception:
            self._send_internal_error(run_id)

    # do获取（do_GET）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：path == '/api/components/discovered'；满足时执行对应分支。
    # 分支条件：path == '/healthz'；满足时执行对应分支。
    # Coordinate do GET.
    # Return case: None.
    # Delegates to self._new_id, urlparse, type.
    # Delegates to self._send_json, self._practice_status_path, self._send_not_found.
    # Delegates to time.monotonic, self._practice_status, self._send_backend_error.
    def do_GET(self):
        run_id = self._new_id("run")
        path = urlparse(self.path).path
        if path == "/api/components/discovered":
            registry = type(self).registry
            self._send_json(200, {
                "status": "success", "components": registry.discovered_components,
                "errors": registry.discovery_errors,
            })
            return
        if path == "/healthz":
            self._send_json(200, {"status": "ok"})
            return
        practice_status_session_id = self._practice_status_path(path)
        if not practice_status_session_id:
            self._send_not_found(run_id)
            return
        started = time.monotonic()
        try:
            self._practice_status(run_id, practice_status_session_id, started)
        except SimulationBackendError as exc:
            self._send_backend_error(run_id, exc)
        except Exception:
            self._send_internal_error(run_id)

    # doPUT（do_PUT）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：not module_id；满足时执行对应分支。
    # Coordinate do PUT.
    # Return case: None.
    # Delegates to self._new_id, self._component_delete_path, urlparse.
    # Delegates to self._send_not_found, time.monotonic, self._update_component.
    # Delegates to self._send_backend_error, self._send_internal_error.
    def do_PUT(self):
        run_id = self._new_id("run")
        module_id = self._component_delete_path(urlparse(self.path).path)
        if not module_id:
            self._send_not_found(run_id)
            return
        started = time.monotonic()
        try:
            self._update_component(run_id, module_id, started)
        except SimulationBackendError as exc:
            self._send_backend_error(run_id, exc)
        except Exception:
            self._send_internal_error(run_id)

    # do删除（do_DELETE）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：component_module_id；满足时执行对应分支。
    # 分支条件：practice_session_id；满足时执行对应分支。
    # Coordinate do DELETE.
    # Return case: None.
    # Updates member state: self.sessions.
    # Delegates to self._new_id, urlparse, time.monotonic.
    # Delegates to self._component_delete_path, self._delete_component, self._practice_delete_path.
    # Delegates to self._delete_practice_session, self._session_delete_path, session_id.endswith.
    def do_DELETE(self):
        run_id = self._new_id("run")
        path = urlparse(self.path).path
        started = time.monotonic()
        try:
            component_module_id = self._component_delete_path(path)
            if component_module_id:
                self._delete_component(run_id, component_module_id, started)
                return
            practice_session_id = self._practice_delete_path(path)
            if practice_session_id:
                self._delete_practice_session(run_id, practice_session_id, started)
                return
            session_id = self._session_delete_path(path)
            if not session_id or session_id.endswith("/step"):
                self._send_not_found(run_id)
                return
            with self.sessions_lock:
                session = self.sessions.get(session_id)
                if session is self._session_reservation:
                    session = None
            if session is None:
                self._send_session_not_found(run_id, session_id)
                return
            with session.lock:
                with self.sessions_lock:
                    if self.sessions.get(session_id) is not session:
                        self._send_session_not_found(run_id, session_id)
                        return
                    self.sessions.pop(session_id, None)
            self._send_json(200, {"runId": run_id, "sessionId": session_id, "status": "success"})
        except SimulationBackendError as exc:
            self._send_backend_error(run_id, exc)
        except Exception:
            self._send_internal_error(run_id)


# 会话Reaper（_SessionReaper）。
# 类接口：__init__, _run, start, stop。
class _SessionReaper:
    # 初始化（__init__）。
    # 参数 handler_class：handler类。
    # 参数 interval_seconds：intervalseconds；默认 SESSION_REAPER_INTERVAL_SECONDS。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate init.
    # Input handler_class: Handler class supplied by the caller.
    # Input interval_seconds: Interval seconds expressed in seconds. Defaults to SESSION_REAPER_INTERVAL_SECONDS.
    # Updates member state: self.handler_class, self.interval_seconds, self.stop_event.
    # Updates member state: self.thread.
    # Delegates to threading.Event, threading.Thread.
    def __init__(self, handler_class, interval_seconds=SESSION_REAPER_INTERVAL_SECONDS):
        # 实例状态 self.handler_class：handler类。
        # 初始化值：handler_class。
        self.handler_class = handler_class
        # 实例状态 self.interval_seconds：intervalseconds。
        # 初始化值：interval_seconds。
        self.interval_seconds = interval_seconds
        # 实例状态 self.stop_event：停止事件。
        # 初始化值：threading.Event()。
        self.stop_event = threading.Event()
        # 实例状态 self.thread：thread。
        # 初始化值：threading.Thread(target=self._run, name='simulation-session-reaper', daemon=True)。
        self.thread = threading.Thread(target=self._run, name="simulation-session-reaper", daemon=True)

    # 运行（_run）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # 分支条件：removed['practiceSessions'] or removed['simulationSessions']；满足时执行对应分支。
    # Coordinate run.
    # Delegates to self.stop_event.wait, self.handler_class.purge_expired_sessions, logger.info.
    # Delegates to logger.exception.
    def _run(self):
        while not self.stop_event.wait(self.interval_seconds):
            try:
                removed = self.handler_class.purge_expired_sessions()
                if removed["practiceSessions"] or removed["simulationSessions"]:
                    logger.info("purged expired sessions: %s", removed)
            except Exception:
                logger.exception("failed to purge expired simulation sessions")

    # 启动（start）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate start.
    # Delegates to self.thread.start.
    def start(self):
        self.thread.start()

    # 停止（stop）。
    # 无显式返回数据；主要通过状态更新或下游调用完成处理。
    # Coordinate stop.
    # Delegates to self.stop_event.set, self.thread.join.
    def stop(self):
        self.stop_event.set()
        self.thread.join(timeout=max(1.0, self.interval_seconds + 1.0))


class SimulationHTTPServer(ThreadingHTTPServer):
    # Allow a classroom to connect simultaneously without overflowing the listen queue.
    request_queue_size = 128

    def __init__(self, address, handler=SimulationBackendHandler, *, scheduler=None):
        self.simulation_scheduler = scheduler or SimulationScheduler.from_environment()
        super().__init__(address, handler)

    def server_close(self):
        super().server_close()
        self.simulation_scheduler.close()


# serve（serve）。
# 参数 host：host；默认 '127.0.0.1'。
# 参数 port：端口；默认 8766。
# 无显式返回数据；主要通过状态更新或下游调用完成处理。
# Coordinate serve.
# Input host: Host supplied by the caller. Defaults to '127.0.0.1'.
# Input port: Port supplied by the caller. Defaults to 8766.
# Delegates to ThreadingHTTPServer, _SessionReaper, reaper.start.
# Delegates to print, server.serve_forever, reaper.stop.
# Delegates to server.server_close.
def serve(host="127.0.0.1", port=8766):
    server = SimulationHTTPServer((host, port))
    reaper = _SessionReaper(SimulationBackendHandler)
    reaper.start()
    print(f"Simulation backend listening on http://{host}:{port}")
    try:
        server.serve_forever()
    finally:
        reaper.stop()
        server.server_close()


if __name__ == "__main__":
    serve()
