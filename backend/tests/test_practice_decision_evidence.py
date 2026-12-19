import unittest
from copy import deepcopy
from unittest.mock import patch

from backend.diagnostic_knowledge import build_fault_candidates, iter_fault_combinations
from backend.graph_compiler import compile_graph
from backend.practice import PracticeSession
from backend.server import SimulationBackendHandler
from backend.simulation_engine import SimulationSession
from backend.tests.fixtures import valid_package
from backend.tests.test_server import (
    d_matrix_with_physical_and_virtual_points,
    d_matrix_with_rankable_virtual_points,
)


def ambiguous_matrix(virtual=False):
    matrix = d_matrix_with_rankable_virtual_points() if virtual else d_matrix_with_physical_and_virtual_points()
    matrix["rows"] = matrix["rows"][:2]
    component, wire = matrix["rows"]
    wire["cells"][:3] = deepcopy(component["cells"][:3])
    return matrix


def make_practice(matrix, *fault_ids, **options):
    package = valid_package()
    faults = {
        "target-fault": ("sim-1", "sensor_bias", {"bias": 1.0}),
        "controller-fault": ("edge-sim-scope", "signal_attenuation", {"scale": 0.5}),
    }
    package["faultInstances"] = []
    for fault_id in fault_ids:
        target, kind, parameters = faults[fault_id]
        package["faultInstances"].append({
            "faultId": fault_id, "targetId": target, "faultType": kind, "parameters": parameters,
            "enabled": True, "startTime": 0, "duration": 0.3,
        })
    simulation = SimulationSession(compile_graph(package, SimulationBackendHandler.registry), run_id="local")
    session = PracticeSession(
        "p", "s", simulation, matrix, fault_ids[0], target_fault_ids=list(fault_ids), model_graph=package, **options,
    )
    session.initial_response()
    return session


def replace_component(session, operation_id="replace"):
    session.record_action({
        "operationId": operation_id,
        "actionType": "replaceComponent",
        "target": {"type": "component", "id": "passthrough"},
    })


class PracticeDecisionEvidenceTests(unittest.TestCase):
    def test_four_fault_limit_keeps_all_library_rows_and_reuses_the_same_evidence(self):
        matrix = ambiguous_matrix()
        for index in range(4):
            row = deepcopy(matrix["rows"][0])
            row.update(faultId=f"extra-{index}")
            matrix["rows"].append(row)
        session = make_practice(matrix, "target-fault")
        self.assertEqual(session.max_candidate_fault_count, 4)
        self.assertEqual(len(build_fault_candidates(matrix)), 56)
        session._index_diagnostic_knowledge_graph()
        with patch("backend.practice.iter_fault_combinations", wraps=iter_fault_combinations) as search:
            reference = session._build_decision_reference()
            self.assertEqual(len(reference["candidateFaultCombinations"]), 56)
            self.assertEqual(len(reference["candidateFaultIds"]), 6)
            self.assertEqual(max(map(len, reference["candidateFaultCombinations"])), 4)
            session._candidate_fault_id_combinations_from_current_evidence()
            self.assertEqual(search.call_count, 1)
            replace_component(session)
            self.assertEqual(search.call_count, 2)
            self.assertEqual(session._build_decision_reference()["recommendedActionSet"], [])

    def test_pruning_respects_masking_mutex_and_missing_measurements(self):
        rows = [{"faultId": name} for name in ("a", "b", "c")]
        signatures = {"a": {"P": True, "Q": True}, "b": {"P": False}, "c": {"P": False, "Q": False}}
        rules = [{"type": "masks", "faultIds": ["a", "b"], "pointIds": ["P"]},
                 {"type": "mutex", "faultIds": ["b", "c"]}]
        evidence = {"P": False, "Q": True}
        combos = iter_fault_combinations(rows, signatures, evidence, rules)
        self.assertEqual([[r["faultId"] for r in combo] for combo in combos], [["b"], ["a", "b"]])

    def test_changed_condition_reindexes_detection_and_invalidates_the_old_reading(self):
        matrix = ambiguous_matrix(virtual=True)
        key = "component:source-1:value"
        point = next(p for p in matrix["points"] if p["shortName"] == "V1")
        point.update(conditionKeys=[key], detectabilityRules=[
            {"faultId": "target-fault", "when": {key: 1}, "detectable": True},
            {"faultId": "target-fault", "when": {key: 2}, "detectable": False},
        ])
        session = make_practice(
            matrix, "target-fault",
            display_console_controls=[{"displayConsoleId": "console-1", "targetComponentId": "source-1",
                                       "parameterKeys": ["value"]}],
            diagnostic_conditions=[{"key": key, "componentId": "source-1", "parameterKey": "value",
                                    "options": [1, 2], "currentValue": 1}],
        )
        session.record_action({"operationId": "measure", "actionType": "measurePoint",
                               "componentId": "passthrough", "portId": "socket03", "elementName": "输出"})
        self.assertIn("V1", session._known_point_observations())
        session.record_action({"operationId": "adjust", "actionType": "adjustDisplayConsoleParameter",
                               "target": {"type": "displayConsole", "id": "console-1"},
                               "componentId": "source-1", "parameter": "value", "value": 2})
        self.assertNotIn("V1", session._known_point_observations())
        self.assertEqual(session._expected_information_gain("V1"), 0)
        self.assertEqual(len(session._candidate_fault_combinations_from_current_evidence()), 3)

    def test_public_wire_is_counted_and_replaced_once_across_backing_edges(self):
        matrix = ambiguous_matrix()
        row = matrix["rows"][0]
        del row["targetNodeId"]
        row.update(targetKind="edge", targetEdgeId="edge-source-sim")
        binding = {
            "sourceDeviceId": "source-1", "sourcePort": "out", "targetDeviceId": "scope-1",
            "targetPort": "CH1", "backingEdgeIds": ["edge-source-sim", "edge-sim-scope"],
        }
        session = make_practice(matrix, "controller-fault", connection_bindings=[binding])
        actions = session._build_decision_reference()["recommendedActionSet"]
        self.assertEqual(len(actions), 1)
        self.assertEqual(actions[0]["target"], {"type": "wire", "id": "edge-source-sim"})
        self.assertEqual(actions[0]["supportingCombinationCount"], 3)
        self.assertEqual(actions[0]["candidateSupportRatio"], 1)
        self.assertCountEqual(actions[0]["faultIds"], ["target-fault", "controller-fault"])
        session.record_action({"operationId": "wire", "actionType": "replaceWire", "target": actions[0]["target"]})
        self.assertEqual(session.dynamic_reference_history[-1]["matchResult"]["score"], 1.0)
        self.assertEqual(session._enabled_fault_ids(), set())
        self.assertEqual(session._build_troubleshooting_state()["status"], "resolved")

    def test_ranking_merges_duplicates_without_collapsing_distinct_points_or_settings(self):
        session = make_practice(ambiguous_matrix(), "target-fault")
        measure = {"actionType": "measurePoint", "pointCode": "V1", "priority": 80}
        control = {"actionType": "adjustDisplayConsoleParameter", "componentId": "sim-1",
                   "parameter": "gain", "value": 2, "priority": 65}
        repair = {"actionType": "replaceComponent", "target": {"id": "sim-1"}, "priority": 50,
                  "faultIds": ["a"], "safetyPrerequisites": [{"type": "powerOff", "required": True}]}
        actions = session._rank_reference_actions([
            measure, {**measure, "priority": 90}, {**measure, "pointCode": "V2"},
            control, control, {**control, "value": 3}, repair,
            {**repair, "target": {"id": "passthrough"}, "faultIds": ["b"],
             "priority": 92, "safetyPrerequisites": []},
        ])
        self.assertEqual([a["rank"] for a in actions], [1, 2, 3, 4, 5])
        self.assertEqual(actions[0]["faultIds"], ["a", "b"])
        self.assertEqual(actions[0]["safetyPrerequisites"], repair["safetyPrerequisites"])
        self.assertEqual(actions[1]["priority"], 90)

    def test_same_evidence_same_score_even_when_final_answer_differs(self):
        references = []
        for fault_id in ("target-fault", "controller-fault"):
            session = make_practice(ambiguous_matrix(), fault_id)
            with patch.object(session, "_continuous_dynamic_path", side_effect=AssertionError("private path")):
                replace_component(session)
            reference = session.dynamic_reference_history[0]["referenceBeforeAction"]
            references.append(reference)
            self.assertNotIn("continuousPath", reference)
            self.assertNotIn("nextContinuousAction", reference)
            actions = reference["recommendedActionSet"]
            self.assertCountEqual([a["actionType"] for a in actions], ["replaceComponent", "replaceWire"])
            self.assertEqual([a["recommendationTier"] for a in actions], ["optimal", "optimal"])

            report = session.submit({"finalTargetIds": ["passthrough"]})["evaluationReport"]
            self.assertEqual(report["stepEvaluations"][0]["decisionScore"], 1.0)
            self.assertEqual(report["targetConclusion"]["correct"], fault_id == "target-fault")
            self.assertEqual(report["initialOptimalPath"]["faultId"], fault_id)
        self.assertEqual(references[0], references[1])

    def test_two_measurements_then_equally_supported_component_earns_full_score(self):
        matrix = ambiguous_matrix(virtual=True)
        # Each normal reading rules out one alternative, leaving indistinguishable
        # component, wire and combined faults. Both repairs have 2/3 support.
        for row in matrix["rows"]:
            for cell in row["cells"][-2:]:
                cell.update(detectable=False, value=0)
        for index, code in enumerate(("V1", "V2")):
            alternative = deepcopy(matrix["rows"][index])
            alternative["faultId"] = f"alternative-{code}"
            cell = next(cell for cell in alternative["cells"] if cell["pointCode"] == code)
            cell.update(detectable=True, value=1)
            matrix["rows"].append(alternative)
        session = make_practice(matrix, "target-fault")
        session.record_action({"operationId": "v1", "actionType": "measurePoint",
                               "componentId": "passthrough", "portId": "socket03", "elementName": "输出"})
        session.record_action({"operationId": "v2", "actionType": "measurePoint",
                               "componentId": "scope-3", "portId": "CH1", "elementName": "输入"})
        replace_component(session)
        report = session.submit({"finalTargetIds": ["passthrough"]})["evaluationReport"]
        steps = report["stepEvaluations"]
        self.assertEqual([step["earnedDecisionPoints"] for step in steps], [10, 10, 10])
        self.assertEqual(steps[-1]["bestAvailableDecisionScore"], 1.0)
        self.assertEqual(steps[-1]["studentRating"]["level"], "optimal")
        self.assertEqual(steps[-1]["deductedDecisionPoints"], 0)
        self.assertEqual(steps[-1]["deductionReasons"], [])
        self.assertEqual(report["totalScore"], 100)

    def test_partial_support_still_costs_points_when_measurement_can_distinguish_faults(self):
        session = make_practice(ambiguous_matrix(virtual=True), "target-fault")
        replace_component(session)
        step = session.submit({"finalTargetIds": ["passthrough"]})["evaluationReport"]["stepEvaluations"][0]
        self.assertEqual(step["decisionScore"], 0.7)
        self.assertIn("PREMATURE_REPAIR", {reason["code"] for reason in step["deductionReasons"]})

    def test_less_supported_repair_still_costs_points_without_more_measurements(self):
        matrix = ambiguous_matrix()
        alternative = deepcopy(matrix["rows"][1])
        alternative["faultId"] = "another-wire-fault"
        matrix["rows"].append(alternative)
        session = make_practice(matrix, "target-fault")
        replace_component(session)
        step = session.submit({"finalTargetIds": ["passthrough"]})["evaluationReport"]["stepEvaluations"][0]
        self.assertEqual(step["systemRecommendedAction"]["actionType"], "replaceWire")
        self.assertEqual(step["bestAvailableDecisionScore"], 1.0)
        self.assertEqual(step["decisionScore"], 0.7)
        self.assertEqual([reason["code"] for reason in step["deductionReasons"]], ["LOW_TARGET_SUPPORT"])

    def test_measurement_is_preferred_until_repair_target_is_known(self):
        session = make_practice(ambiguous_matrix(virtual=True), "controller-fault")
        session.record_action({
            "operationId": "measure", "actionType": "measurePoint",
            "componentId": "passthrough", "portId": "socket03", "elementName": "输出",
        })
        record = session.dynamic_reference_history[0]
        before = record["referenceBeforeAction"]["recommendedActionSet"]
        self.assertEqual(before[0]["pointCode"], "V1")
        self.assertEqual(before[0]["recommendationTier"], "optimal")
        after = record["referenceAfterAction"]
        self.assertEqual(after["candidateFaultIds"], ["controller-fault"])
        self.assertEqual(after["recommendedActionSet"][0]["actionType"], "replaceWire")
        self.assertEqual(after["recommendedActionSet"][0]["recommendationTier"], "optimal")
        session.record_action({
            "operationId": "wire", "actionType": "replaceWire",
            "target": {"type": "wire", "id": "edge-sim-scope"},
        })
        wire = session.dynamic_reference_history[-1]
        self.assertEqual(wire["matchResult"]["score"], 1.0)
        self.assertEqual(wire["referenceAfterAction"]["recommendedActionSet"], [])

    def test_recovery_allows_retest_before_another_repair(self):
        matrix = ambiguous_matrix(virtual=True)
        for cell in matrix["rows"][1]["cells"][:3]:
            cell.update(detectable=False, value=0)
        session = make_practice(matrix, "target-fault", "controller-fault")
        replace_component(session)
        after = session.dynamic_reference_history[-1]["referenceAfterAction"]
        self.assertEqual(after["candidateFaultIds"], ["controller-fault"])
        self.assertEqual(after["recommendedActionSet"][0]["pointCode"], "V2")
        state = session._build_troubleshooting_state()
        self.assertEqual(state["status"], "pendingVerification")
        self.assertEqual(state["nextContinuousAction"]["actionType"], "measurePoint")
        self.assertEqual([step["action"] for step in state["continuousPath"]["steps"]], ["measure"])
        self.assertEqual(after["recommendedActionSet"][0]["recommendationTier"], "optimal")
        self.assertTrue(all(a["actionType"] == "measurePoint" for a in after["recommendedActionSet"]))
        session.record_action({
            "operationId": "retest", "actionType": "measurePoint",
            "componentId": "scope-3", "portId": "CH1", "elementName": "输入",
        })
        after_retest = session.dynamic_reference_history[-1]["referenceAfterAction"]
        self.assertEqual(session.dynamic_reference_history[-1]["matchResult"]["score"], 1.0)
        self.assertEqual(after_retest["recommendedActionSet"][0]["actionType"], "replaceWire")
        self.assertEqual(after_retest["diagnosisStatus"], "inProgress")

    def test_shared_repair_target_is_optimal_even_with_distinguishable_faults(self):
        matrix = ambiguous_matrix(virtual=True)
        row = matrix["rows"][1]
        del row["targetEdgeId"]
        row.update(targetKind="node", targetNodeId="sim-1")
        session = make_practice(matrix, "target-fault")
        replace_component(session)
        actions = session.dynamic_reference_history[0]["referenceBeforeAction"]["recommendedActionSet"]
        repairs = [action for action in actions if action["actionType"] == "replaceComponent"]
        self.assertEqual(len(repairs), 1)
        self.assertEqual(repairs[0]["candidateSupportRatio"], 1.0)
        self.assertEqual(repairs[0]["recommendationTier"], "optimal")

    def test_recovery_does_not_reintroduce_ruled_out_repairs(self):
        session = make_practice(ambiguous_matrix(), "target-fault")
        replace_component(session)
        after = session.dynamic_reference_history[0]["referenceAfterAction"]
        self.assertEqual(after["candidateFaultIds"], [])
        self.assertEqual(after["recommendedActionSet"], [])
        self.assertEqual(after["diagnosisStatus"], "resolved")
        self.assertIsNone(session._build_dynamic_reference()["nextContinuousAction"])
        replace_component(session, "repeat")
        self.assertEqual(session.dynamic_reference_history[-1]["matchResult"]["score"], 0)

    def test_same_remaining_evidence_after_effective_and_ineffective_replacement(self):
        references = []
        for fault_ids in [("controller-fault",), ("target-fault", "controller-fault")]:
            matrix = ambiguous_matrix(virtual=True)
            matrix["rows"][1]["cells"] = deepcopy(matrix["rows"][0]["cells"])
            session = make_practice(matrix, *fault_ids)
            session.record_action({
                "operationId": "measure", "actionType": "measurePoint",
                "componentId": "passthrough", "portId": "socket03", "elementName": "输出",
            })
            self.assertTrue(session.virtual_measurements)
            replace_component(session)
            self.assertEqual(session.virtual_measurements, [])
            after = session.dynamic_reference_history[-1]["referenceAfterAction"]
            self.assertEqual(after["candidateFaultIds"], ["controller-fault"])
            self.assertEqual(after["recommendedActionSet"][0]["actionType"], "replaceWire")
            references.append(after)
        self.assertEqual(references[0], references[1])
