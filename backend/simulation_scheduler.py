"""Process-isolated reruns for practice sessions. No student data crosses the pool."""

import hashlib
import multiprocessing
import os
import pickle
import threading
from collections import OrderedDict
from concurrent.futures import Future, ProcessPoolExecutor
from concurrent.futures.process import BrokenProcessPool
from dataclasses import replace

from backend.simulation_engine import SimulationSession


def _rerun(graph_bytes):
    # Only consume internal snapshots created by this server, never request bytes.
    session = SimulationSession(pickle.loads(graph_bytes))
    result = session.run_actual_from_zero()
    # Serialize once in the worker. Each caller gets its own mutable result and
    # terminal engine state, even when it joined an in-flight computation.
    return pickle.dumps(result, protocol=5), pickle.dumps(session.create_state_snapshot(), protocol=5)


def _graph_bytes(session):
    # A restart discards all prior step state. Exclude warmed call plans (which
    # may contain Python callables) but retain the compiler's input validation.
    nodes = {}
    for node_id, node in session.graph.nodes.items():
        if node.prepared_call is not None:
            plan = node.module.prepare()
            plan.trusted_inputs = node.prepared_call.trusted_inputs
            node = replace(node, prepared_call=plan)
        nodes[node_id] = node
    graph = replace(session.graph, nodes=nodes, fault_instances=session.fault_runtime.fault_instances)
    return pickle.dumps(graph, protocol=5)


class SimulationScheduler:
    """One process pool and a byte-limited, single-flight LRU per API server."""

    def __init__(self, workers, cache_bytes):
        if not 1 <= workers <= 61 or cache_bytes < 0:
            raise ValueError("Expected 1–61 practice workers and a non-negative cache size")
        self.workers = workers
        self.cache_bytes = cache_bytes
        self._lock = threading.Lock()
        self._pool = None
        self._closed = False
        self._pending = {}
        self._cache = OrderedDict()
        self._size = 0
        self._generation = 0

    @classmethod
    def from_environment(cls):
        workers = min(24, os.cpu_count() or 1)
        return cls(int(os.getenv("GZ_PRACTICE_WORKERS") or workers),
                   int(os.getenv("GZ_PRACTICE_CACHE_MB") or 512) * 1024**2)

    def _get_or_compute(self, key, compute):
        """Coalesce identical requests, caching only immutable tuples of bytes."""
        if key is None:
            return compute()
        with self._lock:
            if self._closed:
                raise RuntimeError("Simulation scheduler has been closed")
            if key in self._cache:
                self._cache.move_to_end(key)
                return self._cache[key]
            future = self._pending.get(key)
            leader = future is None
            if leader:
                future = self._pending[key] = Future()

        if not leader:
            return future.result()
        try:
            data = compute()
        except BaseException as error:
            future.set_exception(error)
            with self._lock:
                if self._pending.get(key) is future:
                    del self._pending[key]
            raise

        future.set_result(data)
        size = sum(map(len, data))
        with self._lock:
            # A catalog reload may have detached this generation while running.
            if self._pending.get(key) is future:
                del self._pending[key]
                if size <= self.cache_bytes:
                    while self._size + size > self.cache_bytes:
                        self._size -= sum(map(len, self._cache.popitem(last=False)[1]))
                    self._cache[key] = data
                    self._size += size
        return data

    def _submit(self, graph_bytes):
        pool = None
        try:
            with self._lock:
                if self._closed:
                    raise RuntimeError("Simulation scheduler has been closed")
                if self._pool is None:
                    self._pool = ProcessPoolExecutor(
                        max_workers=self.workers, mp_context=multiprocessing.get_context("spawn")
                    )
                pool = self._pool
                future = pool.submit(_rerun, graph_bytes)
            return future.result()
        except BrokenProcessPool:
            with self._lock:
                if pool is not None and self._pool is pool:
                    self._pool = None
                    pool.shutdown(wait=False)
            raise

    def run(self, session, *, view_inputs=None, build_view=None):
        graph_bytes = _graph_bytes(session)
        share = self.cache_bytes and all(
            node.module is None or node.module.cacheable for node in session.graph.nodes.values()
        )
        key = (self._generation, hashlib.sha256(graph_bytes).digest()) if share else None
        trace, state = self._get_or_compute(key, lambda: self._submit(graph_bytes))
        session.restore_state_snapshot(pickle.loads(state))
        session.touch()
        if build_view is None:
            return self.unpack_trace(trace, session.run_id)

        # The same raw run can have different measurement points, display units
        # and console mappings. Never cache an action response or a student ID.
        view_key = (key, hashlib.sha256(pickle.dumps(view_inputs, protocol=5)).digest()) if share else None

        def project():
            return (pickle.dumps(build_view(pickle.loads(trace)), protocol=5),)

        view, = self._get_or_compute(view_key, project)
        return trace, pickle.loads(view)

    @staticmethod
    def unpack_trace(trace, run_id):
        result = pickle.loads(trace)
        result["runId"] = run_id
        return result

    def invalidate(self, *, closing=False):
        # Drop workers as well as results: the workers cache imported modules.
        with self._lock:
            if closing:
                self._closed = True
            pool, self._pool = self._pool, None
            self._generation += 1
            self._pending.clear()
            self._cache.clear()
            self._size = 0
        if pool is not None:
            pool.shutdown(wait=closing)

    def close(self):
        self.invalidate(closing=True)
