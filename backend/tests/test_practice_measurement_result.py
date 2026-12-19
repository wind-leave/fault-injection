import unittest
from types import SimpleNamespace

from backend.practice import PracticeSession


class PracticeMeasurementResultTests(unittest.TestCase):
    def test_complex_envelope_samples_use_initial_export_interval_format(self):
        session = object.__new__(PracticeSession)
        session.simulation_session = SimpleNamespace(graph=SimpleNamespace(
            nodes={"rf-node": SimpleNamespace(module=None, component_id="")},
            edges=[], measurements=[], duration=6, step_size=1,
        ))
        session.troubleshooting = SimpleNamespace(d_matrix={"points": [{
            "pointId": "tp-envelope",
            "shortName": "E1",
            "pointType": "physical",
            "channel": "rf-output",
            "measurementSourceNodeId": "rf-node",
            "sourcePort": "output_envelope",
        }]})
        session._current_condition_values = lambda: {}
        a = {"i": 1, "q": 0, "referenceFrequencyHz": 10e9}
        b = {"i": 1, "q": 0.5, "referenceFrequencyHz": 10e9}
        c = {"i": 1, "q": 0.5, "referenceFrequencyHz": 11e9}
        values = [a, a, a, b, c, c]
        result = session._build_measurement_result({
            "curves": {"time": [0, 1, 2, 3, 4, 5], "channels": {}},
            "componentOutputs": {"steps": [
                {"actual": {"rf-node": {"output_envelope": value}}} for value in values
            ]},
            "metrics": {"sampleCount": 6, "done": True},
        })

        self.assertEqual(result["physicalMeasurements"][0]["samples"], [
            {"time": 0, "actual": a, "constantRangeBoundary": "start"},
            {"time": 2, "actual": a, "constantRangeBoundary": "end"},
            {"time": 3, "actual": b, "constantRangeBoundary": "single"},
            {"time": 4, "actual": c, "constantRangeBoundary": "start"},
            {"time": 5, "actual": c, "constantRangeBoundary": "end"},
        ])
        self.assertEqual(result["summary"]["sampleCount"], 6)

    def test_vector_measurement_selects_its_complex_envelope_element(self):
        session = object.__new__(PracticeSession)
        session.simulation_session = SimpleNamespace(graph=SimpleNamespace(
            nodes={"rf-node": SimpleNamespace(module=None, component_id="")},
            edges=[], measurements=[], duration=3, step_size=1,
        ))
        session.troubleshooting = SimpleNamespace(d_matrix={"points": [{
            "pointId": "tp-vector",
            "shortName": "E2",
            "pointType": "virtual",
            "channel": "rf-vector",
            "measurementSourceNodeId": "rf-node",
            "sourcePort": "output_envelope_vector",
            "vectorIndex": 1,
        }]})
        session._current_condition_values = lambda: {}
        selected = {"i": 0, "q": 1, "referenceFrequencyHz": 10e9}
        other = {"i": 1, "q": 0, "referenceFrequencyHz": 10e9}
        result = session._build_measurement_result({
            "curves": {"time": [0, 1, 2], "channels": {}},
            "componentOutputs": {"steps": [
                {"actual": {"rf-node": {"output_envelope_vector": [other, selected]}}}
                for _ in range(3)
            ]},
            "metrics": {"sampleCount": 3, "done": True},
        })

        self.assertEqual(result["virtualMeasurements"][0]["samples"], [
            {"time": 0, "actual": selected, "constantRangeBoundary": "start"},
            {"time": 2, "actual": selected, "constantRangeBoundary": "end"},
        ])



class WireEndpointMeasurementTests(unittest.TestCase):
    def make_session(self, faults=None):
        from backend.graph_compiler import compile_graph
        from backend.module_registry import ModuleRegistry
        from backend.simulation_engine import SimulationSession
        from backend.tests.fixtures import valid_package
        package = valid_package()
        package["faultInstances"] = faults if faults is not None else [{
            "faultId": "wire-fault", "targetId": "edge-sim-scope",
            "faultType": "signal_attenuation", "parameters": {"scale": 0.5}, "enabled": True,
        }]
        session = object.__new__(PracticeSession)
        session.simulation_session = SimulationSession(compile_graph(package, ModuleRegistry.from_builtin_manifest()))
        session.connection_bindings = []
        session.model_graph = package
        session.time_unit = "ms"
        session._current_condition_values = lambda: {}
        session.troubleshooting = SimpleNamespace(d_matrix={"points": [{
            "pointId": "tp", "shortName": "V1", "pointType": "virtual",
            "edgeId": "edge-sim-scope", "channel": "scope-1.ch1",
            "sourceElementName": "输出", "targetElementName": "输入",
        }]})
        return session

    def test_faulty_wire_exports_actual_values_on_each_side_and_repair_restores_legacy_record(self):
        session = self.make_session()
        result = session.simulation_session.run_actual_from_zero()
        records = session._build_measurement_result(result)["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertEqual(set(records[0]), {"pointCode", "pointId", "pointName", "channel", "hasWireFault", "source", "target"})
        self.assertTrue(records[0]["hasWireFault"])
        self.assertEqual(records[0]["source"], {"sourceDeviceId": "passthrough", "sourcePort": "socket03",
                         "sourceElementName": "输出", "samples": [
                             {"time": 0, "actual": 1.0, "constantRangeBoundary": "start"},
                             {"time": 200, "actual": 1.0, "constantRangeBoundary": "end"}]})
        self.assertEqual(records[0]["target"], {"targetDeviceId": "scope-1", "targetPort": "CH1",
                         "targetElementName": "输入", "samples": [
                             {"time": 0, "actual": 0.5, "constantRangeBoundary": "start"},
                             {"time": 200, "actual": 0.5, "constantRangeBoundary": "end"}]})
        session.simulation_session.fault_runtime.fault_instances[0]["enabled"] = False
        result = session.simulation_session.run_actual_from_zero()
        records = session._build_measurement_result(result)["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertFalse(records[0]["hasWireFault"])
        self.assertNotIn("source", records[0])
        self.assertNotIn("target", records[0])
        self.assertEqual(records[0]["samples"][0]["actual"], 1.0)

    def test_upstream_fault_does_not_mark_a_healthy_wire_as_faulty(self):
        session = self.make_session([{ "faultId": "upstream", "targetId": "sim-1",
                                      "faultType": "sensor_bias", "parameters": {"bias": 2}}])
        records = session._build_measurement_result(session.simulation_session.run_actual_from_zero())["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertFalse(records[0]["hasWireFault"])

    def test_faulty_vector_exports_each_element_and_preserves_complex_envelopes(self):
        session = self.make_session()
        source_port = session.model_graph["nodes"][1]["outputs"][0]
        target_port = session.model_graph["nodes"][2]["inputs"][0]
        source_port.update(vectorLength=2, vectorElementNames=["俯仰", "偏航"])
        target_port.update(vectorLength=2, vectorElementNames=["俯仰输入", "偏航输入"])
        point = session.troubleshooting.d_matrix["points"][0]
        point.pop("sourceElementName")
        point.pop("targetElementName")
        envelope = {"i": 1, "q": 0.5, "referenceFrequencyHz": 1e9}
        result = {"curves": {"time": [0], "channels": {}}, "componentOutputs": {"steps": [{
            "actual": {}, "edgeValues": {"edge-sim-scope": {"source": [10, envelope], "target": [5, envelope]}}
        }]}}
        records = session._build_measurement_result(result)["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["source"]["sourceElementName"], "俯仰")
        self.assertEqual(records[0]["source"]["samples"][0]["actual"], 10)
        self.assertEqual(records[0]["target"]["targetElementName"], "俯仰输入")
        self.assertEqual(records[0]["target"]["samples"][0]["actual"], 5)
        point["vectorIndex"] = 1
        records = session._build_measurement_result(result)["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["vectorIndex"], 1)
        self.assertEqual(records[0]["source"]["sourceElementName"], "偏航")
        self.assertEqual(records[0]["target"]["targetElementName"], "偏航输入")
        self.assertEqual(records[0]["source"]["samples"][0]["actual"], envelope)
        self.assertEqual(records[0]["target"]["samples"][0]["actual"], envelope)

    def test_public_wire_fault_marks_all_grouped_elements_and_uses_public_endpoints(self):
        session = self.make_session()
        session.connection_bindings = [{"sourceDeviceId": "public-source", "sourcePort": "OUT",
                                        "targetDeviceId": "public-target", "targetPort": "IN",
                                        "backingEdgeIds": ["edge-source-sim", "edge-sim-scope"]}]
        session.simulation_session.fault_runtime.fault_instances[0]["targetId"] = "edge-source-sim"
        records = session._build_measurement_result(session.simulation_session.run_actual_from_zero())["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertTrue(records[0]["hasWireFault"])
        self.assertEqual(records[0]["source"]["sourceDeviceId"], "public-source")
        self.assertEqual(records[0]["source"]["sourcePort"], "OUT")
        self.assertEqual(records[0]["source"]["samples"][0]["actual"], 0.5)
        self.assertEqual(records[0]["target"]["targetDeviceId"], "public-target")
        self.assertEqual(records[0]["target"]["targetPort"], "IN")
        self.assertEqual(records[0]["target"]["samples"][0]["actual"], 0.5)

    def test_missing_input_element_name_falls_back_to_source_and_public_ids_are_preserved(self):
        session = self.make_session()
        session.troubleshooting.d_matrix["points"][0].update(
            sourceDeviceId="public-A", sourcePort="OUT", targetDeviceId="public-B", targetPort="IN")
        session.troubleshooting.d_matrix["points"][0].pop("targetElementName")
        session.model_graph["nodes"][2]["inputs"][0].pop("elementNames")
        records = session._build_measurement_result(session.simulation_session.run_actual_from_zero())["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["source"]["sourceDeviceId"], "public-A")
        self.assertEqual(records[0]["source"]["sourcePort"], "OUT")
        self.assertEqual(records[0]["target"]["targetDeviceId"], "public-B")
        self.assertEqual(records[0]["target"]["targetPort"], "IN")
        self.assertEqual(records[0]["source"]["sourceElementName"], "输出")
        self.assertEqual(records[0]["target"]["targetElementName"], "输出")

    def test_missing_target_trace_does_not_reuse_source_value(self):
        session = self.make_session()
        result = session.simulation_session.run_actual_from_zero()
        for step in result["componentOutputs"]["steps"]:
            step.pop("edgeValues")
        records = session._build_measurement_result(result)["virtualMeasurements"]
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["source"]["samples"][0]["actual"], 1.0)
        self.assertIsNone(records[0]["target"]["samples"][0]["actual"])

if __name__ == "__main__":
    unittest.main()
