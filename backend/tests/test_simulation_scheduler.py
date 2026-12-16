import json
import threading
import unittest
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from http.client import HTTPConnection
from unittest.mock import patch

from backend.graph_compiler import compile_graph
from backend.practice import PracticeSession
from backend.schemas import SimulationBackendError
from backend.server import SimulationBackendHandler, SimulationHTTPServer
from backend.simulation_engine import SimulationSession
from backend.simulation_scheduler import SimulationScheduler
from backend.tests.fixtures import valid_package
from backend.tests.test_server import d_matrix_with_physical_and_virtual_points


def make_session(value=1.0, step=0.1):
    package = valid_package()
    package["nodes"][0]["parameters"]["value"] = value
    package["simulationConfig"]["stepSize"] = step
    return SimulationSession(compile_graph(package, SimulationBackendHandler.registry), run_id="local")


class SchedulerTests(unittest.TestCase):
    def setUp(self):
        self.scheduler = SimulationScheduler(2, 8 * 1024**2)
        self.addCleanup(self.scheduler.close)

    def test_equivalent_reruns_keep_independent_state_and_traces(self):
        expected = make_session()
        expected_result = expected.run_actual_from_zero()
        first, second = make_session(), make_session()
        first.step()
        self.assertEqual(self.scheduler.run(first), expected_result)
        second.run_id = "other"
        second_result = self.scheduler.run(second)
        self.assertEqual(second_result, {**expected_result, "runId": "other"})
        self.assertEqual(len(self.scheduler._cache), 1)
        self.assertTrue(second.done)
        self.assertEqual(second.previous_values, expected.previous_values)
        second_result["curves"]["time"].clear()
        second.previous_values.clear()
        self.assertEqual(first.previous_values, expected.previous_values)
        self.assertEqual(self.scheduler.run(first), expected_result)
        self.assertEqual(self.scheduler.run(make_session(3.0)), make_session(3.0).run_actual_from_zero())
        self.assertEqual(len(self.scheduler._cache), 2)

    def test_error_is_not_cached_and_pool_remains_usable(self):
        broken = make_session(step=1e-10)
        with self.assertRaises(SimulationBackendError) as error:
            self.scheduler.run(broken)
        self.assertEqual(error.exception.error_code, "SIMULATION_LIMIT_EXCEEDED")
        self.assertEqual(broken.step_index, 0)
        self.assertFalse(self.scheduler._cache)
        self.assertFalse(self.scheduler._pending)
        self.assertEqual(self.scheduler.run(make_session()), make_session().run_actual_from_zero())

    def test_cache_limit_and_catalog_reload(self):
        self.scheduler.run(make_session())
        self.scheduler.cache_bytes = self.scheduler._size
        self.scheduler.run(make_session(2.0))
        self.assertEqual(len(self.scheduler._cache), 1)
        self.scheduler.invalidate()
        self.assertFalse(self.scheduler._cache)
        self.scheduler.cache_bytes = 1
        self.scheduler.run(make_session())
        self.assertFalse(self.scheduler._cache)

    def test_twenty_different_inputs_match_separate_serial_runs(self):
        sessions = [make_session(float(value)) for value in range(1, 21)]
        with ThreadPoolExecutor(max_workers=20) as clients:
            results = list(clients.map(self.scheduler.run, sessions))
        for value, result in enumerate(results, 1):
            self.assertEqual(result, make_session(float(value)).run_actual_from_zero())

    def test_shared_trace_uses_each_sessions_units_and_rolls_back_only_failed_action(self):
        def create(unit):
            package = valid_package()
            package["simulationConfig"]["timeUnit"] = unit
            return PracticeSession(
                unit, "sim-" + unit, make_session(), d_matrix_with_physical_and_virtual_points(),
                "target-fault", model_graph=package, simulation_scheduler=self.scheduler,
            )

        first, second = create("s"), create("ms")
        action = {"actionType": "replaceComponent", "target": {"type": "component", "id": "sim-1"}}
        first_view = first.record_action(action)["simulationResult"]
        with patch.object(second, "_build_measurement_result", side_effect=RuntimeError("view failed")):
            with self.assertRaisesRegex(RuntimeError, "view failed"):
                second.record_action(action)
        self.assertFalse(second.student_actions)
        self.assertIsNone(second.latest_simulation_result)
        self.assertEqual(second.simulation_session.step_index, 0)
        self.assertEqual(len(first.student_actions), 1)
        self.assertTrue(first.simulation_session.done)
        second_view = second.record_action(action)["simulationResult"]
        self.assertEqual(first_view["physicalMeasurements"][0]["samples"][-1]["time"], 0.2)
        self.assertEqual(second_view["physicalMeasurements"][0]["samples"][-1]["time"], 200)
        first_view["physicalMeasurements"].clear()
        self.assertTrue(create("s").record_action(action)["simulationResult"]["physicalMeasurements"])

    def test_twenty_students_share_only_the_calculation(self):
        class Handler(SimulationBackendHandler):
            sessions = {}
            practice_sessions = {}
            practice_result_callback_url = ""

        server = SimulationHTTPServer(("127.0.0.1", 0), Handler, scheduler=self.scheduler)
        self.addCleanup(server.server_close)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.shutdown)

        def post(path, data):
            connection = HTTPConnection("127.0.0.1", server.server_port, timeout=20)
            try:
                connection.request("POST", "/api/practice/session" + path, json.dumps(data))
                response = connection.getresponse()
                body = json.loads(response.read())
                self.assertEqual(response.status, 200, body)
                return body
            finally:
                connection.close()

        package = valid_package()
        package["faultInstances"] = [{
            "faultId": "fault-bias", "faultType": "sensor_bias", "targetId": "sim-1",
            "enabled": True, "startTime": 0.0, "duration": 0.3, "parameters": {"bias": 0.5},
        }]
        barrier = threading.Barrier(20, timeout=15)

        def student(index):
            created = post("", {
                "studentid": f"student-{index}", "jobid": "same-job",
                "simulationPackage": package, "dMatrix": d_matrix_with_physical_and_virtual_points(),
                "targetFaultId": "target-fault",
            })
            sid = created["practiceSessionId"]
            if index % 2:
                post(f"/{sid}/action", {
                    "operationId": "measure", "actionType": "measurePoint",
                    "componentId": "sim-1", "portId": "socket03", "elementName": "输出",
                })
            barrier.wait()
            action = {"operationId": "shared-op", "actionType": "replaceComponent",
                      "target": {"type": "component", "id": "sim-1"}}
            response = post(f"/{sid}/action", action)
            self.assertEqual(response["sessionId"], sid)
            self.assertEqual(response["simulationSessionId"], created["simulationSessionId"])
            self.assertEqual(response["simulationResult"], post(f"/{sid}/action", action)["simulationResult"])
            self.assertEqual(Handler.practice_sessions[sid].latest_simulation_result["sessionId"],
                             created["simulationSessionId"])
            report = post(f"/{sid}/submit", {
                "finalTargetIds": ["source-1" if index % 2 else "sim-1"]
            })["evaluationReport"]
            self.assertEqual(report["studentId"], f"student-{index}")
            self.assertEqual(report["targetConclusion"]["correct"], index % 2 == 0)
            self.assertEqual(len(report["stepEvaluations"]), 1 + index % 2)
            return sid, report["totalScore"], response["simulationResult"]

        submit = ProcessPoolExecutor.submit
        with patch.object(ProcessPoolExecutor, "submit", autospec=True, side_effect=submit) as submissions:
            with ThreadPoolExecutor(max_workers=20) as clients:
                results = list(clients.map(student, range(20)))
            self.assertEqual(submissions.call_count, 1)
        self.assertEqual(len({sid for sid, _, _ in results}), 20)
        self.assertGreater(results[0][1], results[1][1])
        for i, (_, score, result) in enumerate(results):
            self.assertEqual(score, results[i % 2][1])
            self.assertEqual(result, results[0][2])
        self.assertFalse(Handler.practice_sessions)
        self.assertFalse(Handler.sessions)
