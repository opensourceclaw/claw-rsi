"""
Analyzer — Detects failure patterns and improvement opportunities.

v0.1 prototype: applies simple rule-based heuristics to the health snapshot.
v1.0+ will incorporate claw-cog's metacognitive signals (meta-d', M-ratio)
and claw-rl's training-curve analysis.
"""

from __future__ import annotations

import dataclasses
import enum
import logging
from typing import Optional

from .observer import HealthSnapshot

logger = logging.getLogger(__name__)


class Severity(enum.Enum):
    """How urgent a finding is."""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


@dataclasses.dataclass
class Finding:
    """A single finding — either a problem or an opportunity."""
    metric: str
    current_value: float
    threshold: float
    message: str
    severity: Severity


@dataclasses.dataclass
class AnalysisReport:
    """Output of one analysis pass."""
    findings: list[Finding]
    summary_text: str

    @property
    def has_issues(self) -> bool:
        return any(
            f.severity in (Severity.HIGH, Severity.MEDIUM)
            for f in self.findings
        )

    @property
    def high_count(self) -> int:
        return sum(1 for f in self.findings if f.severity == Severity.HIGH)

    def brief(self) -> str:
        low = sum(1 for f in self.findings if f.severity == Severity.LOW)
        med = sum(1 for f in self.findings if f.severity == Severity.MEDIUM)
        high = sum(1 for f in self.findings if f.severity == Severity.HIGH)
        total = len(self.findings)
        severity_str = ""
        if high:
            severity_str += f" {high} high"
        if med:
            severity_str += f" {med} medium"
        if low:
            severity_str += f" {low} low"
        return f"{total} findings ({severity_str.strip()}): {self.summary_text}"


class Analyzer:
    """Analyzes a HealthSnapshot and produces an AnalysisReport.

    Default thresholds (can be overridden per instance):
        hit_rate_low    = 0.60   — retrieval hit rate below this is problematic
        confidence_low  = 0.40   — cog confidence below this needs attention
        convergence_low = 0.30   — PEV loop convergence rate too low
    """

    def __init__(
        self,
        hit_rate_threshold: float = 0.60,
        confidence_threshold: float = 0.40,
        convergence_threshold: float = 0.30,
    ) -> None:
        self._thresholds = {
            "mem/hit_rate": hit_rate_threshold,
            "cog/confidence": confidence_threshold,
            "pev/convergence": convergence_threshold,
        }
        self._custom_rules: list = []

    def add_rule(self, rule) -> None:
        """Add a custom analysis rule (v0.1 placeholder for plugin system)."""
        self._custom_rules.append(rule)

    # ------------------------------------------------------------------
    def analyze(self, snapshot: HealthSnapshot) -> AnalysisReport:
        """Run analysis rules against the snapshot."""
        findings: list[Finding] = []

        for metric, value in snapshot.metrics.items():
            # --- threshold-based checks ---
            if metric in self._thresholds:
                threshold = self._thresholds[metric]
                if value < threshold:
                    # severity proportional to gap
                    gap = (threshold - value) / threshold
                    if gap > 0.5:
                        severity = Severity.HIGH
                    elif gap > 0.25:
                        severity = Severity.MEDIUM
                    else:
                        severity = Severity.LOW

                    findings.append(Finding(
                        metric=metric,
                        current_value=value,
                        threshold=threshold,
                        message=(
                            f"{metric} = {value:.3f} is below threshold "
                            f"{threshold:.2f} (gap={gap:.1%})"
                        ),
                        severity=severity,
                    ))

        # --- summary ---
        high = sum(1 for f in findings if f.severity == Severity.HIGH)
        med = sum(1 for f in findings if f.severity == Severity.MEDIUM)
        parts = []
        if high:
            parts.append(f"{high} high-severity")
        if med:
            parts.append(f"{med} medium-severity")
        if not findings:
            summary = "All metrics healthy."
        else:
            summary = f"{len(findings)} issue{'s' if len(findings)!=1 else ''} detected: {'; '.join(parts)}."

        return AnalysisReport(findings=findings, summary_text=summary)
