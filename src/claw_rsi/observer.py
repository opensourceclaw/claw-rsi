"""
Observer — Collects cross-module health snapshots.

v0.1 prototype: uses a registry of pluggable metric collectors.  Real
integrations with claw-mem / claw-cog / claw-rl will be wired in v1.0.
"""

from __future__ import annotations

import dataclasses
import logging
from typing import Callable, Optional

logger = logging.getLogger(__name__)

# A collector is any callable that returns a dict of metric → value.
MetricCollector = Callable[[], dict[str, float]]


@dataclasses.dataclass
class HealthSnapshot:
    """Immutable snapshot of all collected health metrics at one point in time."""
    metrics: dict[str, float]
    source_labels: dict[str, str]  # metric_name → module label, e.g. "mem/hit_rate"

    @property
    def module_names(self) -> set[str]:
        return {v.split("/")[0] for v in self.source_labels.values()}

    def summary(self) -> str:
        lines = []
        for key, val in sorted(self.metrics.items()):
            label = self.source_labels.get(key, "?")
            lines.append(f"  {label:32s} {key:20s} = {val:.4f}")
        return "\n".join(lines)


class Observer:
    """Gathers health metrics from all registered collectors.

    Usage::

        obs = Observer()
        obs.register("mem/hit_rate", lambda: 0.92)
        snapshot = obs.collect()
    """

    def __init__(self) -> None:
        self._collectors: dict[str, tuple[str, MetricCollector]] = {}
        # ^ metric_name → (label, callable)

    def register(self, metric_name: str, label: str, collector: MetricCollector) -> None:
        """Register a metric collector.

        Args:
            metric_name: Unique name, e.g. ``"mem/hit_rate"``.
            label:       Human-readable source label, e.g. ``"claw-mem"``.
            collector:   Zero-argument callable returning a float.
        """
        if metric_name in self._collectors:
            logger.warning("Overwriting metric %s", metric_name)
        self._collectors[metric_name] = (label, collector)

    def unregister(self, metric_name: str) -> None:
        self._collectors.pop(metric_name, None)

    # ------------------------------------------------------------------
    def collect(self) -> HealthSnapshot:
        """Run all registered collectors and return a snapshot."""
        metrics: dict[str, float] = {}
        labels: dict[str, str] = {}
        failures = 0

        for name, (label, collector) in self._collectors.items():
            try:
                metrics[name] = collector()
                labels[name] = label
            except Exception as exc:
                logger.warning("Collector %s (%s) failed: %s", name, label, exc)
                failures += 1

        if failures:
            logger.warning("%d/%d collectors failed", failures, len(self._collectors))

        return HealthSnapshot(metrics=metrics, source_labels=labels)

    @property
    def registered_count(self) -> int:
        return len(self._collectors)
