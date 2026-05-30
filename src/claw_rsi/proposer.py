"""
Proposer — Generates sandboxed improvement proposals.

Each proposal targets a specific module/behaviour and carries enough metadata
for the Verifier to validate it and for the human reviewer to approve it.
"""

from __future__ import annotations

import dataclasses
import logging
import uuid
from enum import Enum
from typing import Optional

from .analyzer import AnalysisReport, Finding, Severity

logger = logging.getLogger(__name__)


class ProposalDomain(Enum):
    """Which part of the system the proposal targets."""
    MEMORY = "memory"          # claw-mem thresholds / decay config
    COGNITION = "cognition"    # claw-cog C1/C2 thresholds
    LEARNING = "learning"      # claw-rl reward weights / skill config
    PEV_LOOP = "pev_loop"      # devclaw verify-sensor config
    GOVERNANCE = "governance"  # claw-gov rule adjustments
    UNKNOWN = "unknown"


@dataclasses.dataclass
class ImprovementProposal:
    """A single improvement proposal with full audit lineage."""
    id: str
    title: str
    domain: ProposalDomain
    description: str
    expected_impact: str
    risk_level: str  # "low" | "medium" | "high"
    source_finding: Optional[str]  # metric name that triggered this proposal

    def brief(self) -> str:
        return f"[{self.domain.value}] {self.title} (risk={self.risk_level})"


class Proposer:
    """Generates improvement proposals from an AnalysisReport.

    v0.1: simple rule-based mapping from findings → proposals.
    v1.0+ will use LLM-based proposal generation and claw-cog pattern matching.
    """

    def __init__(self) -> None:
        pass

    # ------------------------------------------------------------------
    def propose(
        self,
        report: AnalysisReport,
        max_n: int = 3,
    ) -> list[ImprovementProposal]:
        """Generate up to *max_n* proposals from the analysis report."""
        proposals: list[ImprovementProposal] = []

        # --- map findings to proposals ---
        for finding in report.findings:
            if finding.severity == Severity.LOW and len(proposals) >= max_n:
                continue
            if len(proposals) >= max_n:
                break

            proposal = self._finding_to_proposal(finding)
            if proposal is not None:
                proposals.append(proposal)

        if not proposals:
            logger.info("No proposals generated — all metrics healthy.")

        return proposals

    # ------------------------------------------------------------------
    @staticmethod
    def _finding_to_proposal(finding: Finding) -> Optional[ImprovementProposal]:
        """Map a single finding to a concrete proposal."""

        metric = finding.metric
        gap = (finding.threshold - finding.current_value) / finding.threshold

        # ---- memory: low hit rate ----
        if metric == "mem/hit_rate":
            return ImprovementProposal(
                id=uuid.uuid4().hex[:12],
                title="Reduce memory retrieval decay threshold",
                domain=ProposalDomain.MEMORY,
                description=(
                    f"Hit rate {finding.current_value:.3f} is {gap:.1%} below "
                    f"the {finding.threshold:.2f} target. Lower the LTM decay "
                    f"threshold to retain more entries and improve recall."
                ),
                expected_impact=f"Expected hit rate improvement: +{gap*0.5:.0%} to +{gap*0.8:.0%}",
                risk_level="low" if gap < 0.3 else "medium",
                source_finding=metric,
            )

        # ---- cognition: low confidence ----
        if metric == "cog/confidence":
            return ImprovementProposal(
                id=uuid.uuid4().hex[:12],
                title="Adjust C2 confidence lower-bound threshold",
                domain=ProposalDomain.COGNITION,
                description=(
                    f"Confidence {finding.current_value:.3f} is too low. "
                    f"Relax the C2 gate threshold to allow more routing decisions "
                    f"through the faster path."
                ),
                expected_impact="Reduced routing latency at the cost of slightly lower precision.",
                risk_level="medium" if gap < 0.3 else "high",
                source_finding=metric,
            )

        # ---- PEV loop: low convergence ----
        if metric == "pev/convergence":
            return ImprovementProposal(
                id=uuid.uuid4().hex[:12],
                title="Increase PEV Loop max-iterations limit",
                domain=ProposalDomain.PEV_LOOP,
                description=(
                    f"Convergence rate {finding.current_value:.3f} is low. "
                    f"Raising the iteration cap gives the loop more opportunities "
                    f"to converge before falling back to human review."
                ),
                expected_impact=f"Expected convergence: +{gap*0.3:.0%} to +{gap*0.5:.0%}",
                risk_level="medium",
                source_finding=metric,
            )

        # ---- unknown metric — generic fallback ----
        return ImprovementProposal(
            id=uuid.uuid4().hex[:12],
            title=f"Investigate {metric} degradation",
            domain=ProposalDomain.UNKNOWN,
            description=(
                f"Metric {metric} = {finding.current_value:.3f} is below its "
                f"{finding.threshold:.2f} threshold (gap={gap:.1%}). "
                f"Root cause analysis required."
            ),
            expected_impact="N/A — investigation needed.",
            risk_level="medium",
            source_finding=metric,
        )
