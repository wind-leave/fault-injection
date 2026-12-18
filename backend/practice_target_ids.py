"""Translate repair targets at API boundaries, keeping the simulation graph unchanged."""

from collections import Counter


def device_ids_by_node(model_graph):
    """Use the exporter's choice when present, and infer unique IDs for older packages."""
    graph = model_graph if isinstance(model_graph, dict) else {}
    nodes = graph.get("nodes") or graph.get("modelNodes") or []
    candidates = {}
    for node in nodes:
        if not isinstance(node, dict) or not node.get("id"):
            continue
        binding = node.get("pythonBinding") or {}
        module_id = binding.get("moduleId") if isinstance(binding, dict) else None
        candidate = node.get("publicDeviceId") or module_id or node.get("componentId")
        if not candidate and node.get("type") == "simulation_block":
            candidate = node.get("templateId")
        candidates[node["id"]] = str(candidate or "").strip()
    counts = Counter(candidates.values())
    return {
        node_id: candidate if candidate and counts[candidate] == 1 and candidate not in candidates else node_id
        for node_id, candidate in candidates.items()
    }


def remap_repair_step(step, device_ids, wire_ids):
    """Mutate only repair fields on a response or a private copy of an authored path."""
    if not isinstance(step, dict):
        return
    action = step.get("actionType") or step.get("action")
    if action not in ("replaceComponent", "replaceWire"):
        return
    ids = device_ids if action == "replaceComponent" else wire_ids
    target = step.get("target")
    old_id = (target.get("id") if isinstance(target, dict) else None) or step.get("targetId")
    if not isinstance(old_id, str) or old_id not in ids:
        return
    new_id = ids[old_id]
    if isinstance(target, dict):
        target["id"] = new_id
    if "targetId" in step:
        step["targetId"] = new_id
    if step.get("id") == f"{action}-{old_id}":
        step["id"] = f"{action}-{new_id}"


def remap_repair_path(path, device_ids, wire_ids):
    if isinstance(path, dict):
        for field in ("steps", "keySteps", "confirmedRepairTargets"):
            if isinstance(path.get(field), list):
                for step in path[field]:
                    remap_repair_step(step, device_ids, wire_ids)
