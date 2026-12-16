"""Regression tests for the copyable V2 template. No deployed components are changed."""
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import component_discovery
from backend.graph_compiler import compile_graph
from backend.module_registry import ModuleRegistry, clear_module_call_cache
from backend.schemas import SimulationBackendError
from backend.simulation_engine import run_simulation
from backend.tests.fixtures import valid_package


MODULE = "simulation_component_template_v2"
SOURCE = Path(__file__).resolve().parents[2] / "docs" / "创建仿真组件模板说明" / f"{MODULE}.py"


class TemplateV2Tests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        folder = Path(temp.name) / "template_v2_test_components"
        folder.mkdir()
        (folder / "__init__.py").touch()
        (folder / SOURCE.name).write_bytes(SOURCE.read_bytes())
        sys.path.insert(0, temp.name)
        self.addCleanup(sys.path.remove, temp.name)
        self.addCleanup(sys.modules.pop, folder.name, None)
        self.addCleanup(sys.modules.pop, f"{folder.name}.{MODULE}", None)
        self.addCleanup(clear_module_call_cache)
        with patch.object(component_discovery, "COMPONENT_DIRECTORY", folder), \
                patch.object(component_discovery, "COMPONENT_PACKAGE", folder.name):
            self.registry = ModuleRegistry.from_manifests([ModuleRegistry.builtin_manifest_path()], discover=True)
        self.assertEqual(self.registry.discovery_errors, [])
        self.definition, = self.registry.discovered_components
        self.module = self.registry.require(MODULE)
        sample = {"i": 1, "q": -2, "referenceFrequencyHz": 1000, "unit": "V", "impedanceOhm": 50}
        self.values = {
            "scalar_in": 1.0, "vector_in": [0, 1, -2, 3], "enable_in": 0,
            "envelope_in": sample, "envelopes_in": [dict(sample, i=i) for i in range(4)],
        }

    def test_ports_and_parameters(self):
        c = self.definition
        self.assertFalse(c["requiresPower"])
        ports = c["inputs"] + c["outputs"]
        for key in ("portId", "varName"):
            self.assertEqual(len({p[key] for p in ports}), 9)
        self.assertEqual(len({(p["side"], p["sidePosition"]) for p in ports}), 9)
        for p in ports:
            names = p["vectorElementNames"] if "vectorLength" in p else p["elementNames"]
            self.assertEqual(len(names), p.get("vectorLength", 1))
        self.assertEqual({p["type"] for p in c["parameters"]}, {"number", "integer"})
        for params in ({"gain": 11}, {"mode": 2}, {"external_enable": -1}):
            with self.assertRaises(SimulationBackendError):
                self.module.call(self.values, params)

    def test_defaults_and_preserved_metadata(self):
        result = self.module.call(self.values, {})
        out = result["outputs"]
        self.assertEqual(out["scalar_out"], 2)
        self.assertEqual(out["vector_out"], [0, 2, -4, 6])
        self.assertEqual(out["envelope_out"], dict(self.values["envelope_in"], i=2, q=-4))
        self.assertEqual(out["envelopes_out"], [
            dict(sample, i=2*i, q=-4) for i, sample in enumerate(self.values["envelopes_in"])
        ])

    def test_control_and_state(self):
        call = self.module.prepare().call
        params = {"mode": 0, "initial_count": 8, "external_enable": 1}
        paused = call(self.values, params)
        self.assertEqual(paused["state"]["count"], 8)
        self.assertEqual(paused["outputs"]["vector_out"], [0]*4)
        self.assertEqual([v["q"] for v in paused["outputs"]["envelopes_out"]], [0]*4)
        active = call(dict(self.values, enable_in=0.5), params, state=paused["state"], time=1.0, dt=0.1)
        self.assertEqual(active["outputs"]["envelopes_out"], self.values["envelopes_in"])
        self.assertEqual(active["middleVars"]["step_size"], 0.1)
        self.assertEqual(active["state"]["count"], 9)
        again = call(dict(self.values, enable_in=1), params, state=active["state"])
        self.assertEqual(again["state"]["count"], 10)

    def test_simulation_with_optional_supply(self):
        def exported(ports):
            return [dict(port, id=port["portId"], name=port["varName"]) for port in ports]

        for supply, expected in (("off", 2), (None, 0), (12, 0), (28, 2)):
            with self.subTest(supply=supply):
                package = valid_package()
                node = package["nodes"][1]
                node["pythonBinding"]["moduleId"] = MODULE
                node["inputs"] = exported(self.definition["inputs"])
                node["outputs"] = exported(self.definition["outputs"])
                if supply != "off":
                    node["powerInputs"] = [{"name": "supply", "voltage": "28V", "supplyType": "DC"}]
                    if supply:
                        package["nodes"].append({
                            "id": "power", "type": "signal_source",
                            "parameters": {"value": supply}, "outputs": [{"name": "dc", "supplyType": "DC"}],
                        })
                        package["edges"].append({
                            "id": "supply", "sourceNodeId": "power", "sourcePortIndex": 0,
                            "targetNodeId": node["id"], "targetPortIndex": len(node["inputs"]), "lineType": "power",
                        })
                package["reportedNodeIds"] = [node["id"]]
                result = run_simulation(compile_graph(package, self.registry))
                for step in result["componentOutputs"]["steps"]:
                    outputs = step["actual"][node["id"]]
                    self.assertEqual(outputs["scalar_out"], expected)
                    self.assertEqual(len(outputs["envelopes_out"]), 4)
