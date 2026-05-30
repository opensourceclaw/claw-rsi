"""
RSILoop — Orchestrates one complete Observe → Analyze → Modify → Verify cycle.

This is the top-level entry point for claw-rsi.  Each cycle:

  1. OBSERVE  — Collects cross-module health snapshots (mem, cog, rl …)
  2. ANALYZE  — Detects failure patterns / improvement opportunities
  3. MODIFY   — Generates sandboxed improvement proposals
  4. VERIFY   — Validates proposals via claw-gov / sandbox; applies or rolls back

The loop is stateless — all persistent state lives in claw-mem (trajectory
store) and the downstream modules themselves.
"""

from __future__ import annotations

import dataclasses
import enum
import logging
from typing import Optional

from .observer import HealthSnapshot, Observer
from .analyzer import AnalysisReport, Analyzer
from .proposer import ImprovementProposal, Proposer
from .verifier import Verdict, Verifier

logger = logging.getLogger(__name__)


class CycleStage(enum.Enum):
    """Stages of one RSI cycle."""
    IDLE = "idle"
    OBSERVE = "observe"
    ANALYZE = "analyze"
    MODIFY = "modify"
    VERIFY = "verify"
    DONE = "done"


@dataclasses.dataclass
class RSIConfig:
    """Configuration for a single RSI run.

    Attributes:
        dry_run:    If True, proposals are computed but never applied.
        auto_apply: If True, proposals that pass verification are applied
                    immediately (only safe when all verification gates pass).
                    v0.1 defaults to False — always require human approval.
        max_proposals: Maximum number of proposals generated per cycle.
        memory_backend: Optional — path / connection for claw-mem bridge.
    """
    dry_run: bool = False
    auto_apply: bool = False
    max_proposals: int = 3
    memory_backend: Optional[str] = None


@dataclasses.dataclass
class RSICycleResult:
    """Result of one run_cycle() call."""
    success: bool
    stage_failed: Optional[CycleStage]
    snapshot: Optional[HealthSnapshot]
    analysis: Optional[AnalysisReport]
    proposals: list[ImprovementProposal]
    applied: list[ImprovementProposal]
    rejected: list[ImprovementProposal]
    message: str

    @property
    def summary(self) -> str:
        n = len(self.proposals)
        a = len(self.applied)
        r = len(self.rejected)
        stats = f"proposals={n} applied={a} rejected={r}"
        if not self.success:
            return f"FAILED at {self.stage_failed.value}: {self.message}"
        if n == 0:
            return f"OK — no improvements needed. [{stats}]"
        return f"OK — {a}/{n} proposals applied. [{stats}]"


class RSILoop:
    """Top-level RSI orchestrator.

    Usage::

        loop = RSILoop(config=RSIConfig(dry_run=False))
        result = loop.run_cycle()
        print(result.summary)
    """

    def __init__(
        self,
        config: Optional[RSIConfig] = None,
        observer: Optional[Observer] = None,
        analyzer: Optional[Analyzer] = None,
        proposer: Optional[Proposer] = None,
        verifier: Optional[Verifier] = None,
    ) -> None:
        self.config = config or RSIConfig()
        self.observer = observer or Observer()
        self.analyzer = analyzer or Analyzer()
        self.proposer = proposer or Proposer()
        self.verifier = verifier or Verifier()

    # ------------------------------------------------------------------
    def run_cycle(self) -> RSICycleResult:
        """Execute one full Observe → Analyze → Modify → Verify cycle.

        Returns an :class:`RSICycleResult` with full audit trail.
        """
        # ---- OBSERVE -------------------------------------------------
        logger.info("RSI cycle — stage: OBSERVE")
        snapshot: HealthSnapshot
        try:
            snapshot = self.observer.collect()
        except Exception as exc:
            return self._fail(CycleStage.OBSERVE, str(exc))

        # ---- ANALYZE -------------------------------------------------
        logger.info("RSI cycle — stage: ANALYZE")
        analysis: AnalysisReport
        try:
            analysis = self.analyzer.analyze(snapshot)
        except Exception as exc:
            return self._fail(CycleStage.ANALYZE, str(exc))

        # ---- MODIFY --------------------------------------------------
        logger.info("RSI cycle — stage: MODIFY")
        proposals: list[ImprovementProposal]
        try:
            proposals = self.proposer.propose(analysis, max_n=self.config.max_proposals)
        except Exception as exc:
            return self._fail(CycleStage.MODIFY, str(exc))

        if not proposals:
            return RSICycleResult(
                success=True,
                stage_failed=None,
                snapshot=snapshot,
                analysis=analysis,
                proposals=[],
                applied=[],
                rejected=[],
                message="No improvement proposals generated.",
            )

        # ---- VERIFY --------------------------------------------------
        logger.info(f"RSI cycle — stage: VERIFY  ({len(proposals)} proposals)")
        applied: list[ImprovementProposal] = []
        rejected: list[ImprovementProposal] = []
        for prop in proposals:
            try:
                verdict = self.verifier.verify(prop, snapshot)
            except Exception as exc:
                logger.warning("Verification crashed for %s: %s", prop.id, exc)
                rejected.append(prop)
                continue

            if verdict.passed:
                if self.config.dry_run:
                    logger.info("  [dry-run] would apply  %s", prop.id)
                elif self.config.auto_apply:
                    self._apply(prop)
                    applied.append(prop)
                    logger.info("  [applied] %s", prop.id)
                else:
                    # v0.1 default: human-review gate
                    logger.info("  [pending-human] %s", prop.id)
                    applied.append(prop)  # counted as "ready to apply"
            else:
                rejected.append(prop)
                logger.info("  [rejected] %s — %s", prop.id, verdict.reason)

        return RSICycleResult(
            success=True,
            stage_failed=None,
            snapshot=snapshot,
            analysis=analysis,
            proposals=proposals,
            applied=applied,
            rejected=rejected,
            message=f"Cycle complete. {len(applied)}/{len(proposals)} proposals ready.",
        )

    # ------------------------------------------------------------------
    def _apply(self, proposal: ImprovementProposal) -> None:
        """Apply a verified proposal to the target module.

        v0.1: placeholder — real integration with claw-gov / pev-loop
        happens in v1.0+.
        """
        logger.info("Applying proposal %s: %s", proposal.id, proposal.title)

    # ------------------------------------------------------------------
    @staticmethod
    def _fail(stage: CycleStage, reason: str) -> RSICycleResult:
        logger.error("RSI cycle FAILED at %s: %s", stage.value, reason)
        return RSICycleResult(
            success=False,
            stage_failed=stage,
            snapshot=None,
            analysis=None,
            proposals=[],
            applied=[],
            rejected=[],
            message=reason,
        )
