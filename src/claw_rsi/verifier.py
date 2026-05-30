"""
Verifier — Validates improvement proposals before they are applied.

v0.1 prototype: simple rule-based verification with three gates:
  1. Safety gate  — rejects proposals that touch protected metrics.
  2. Plausibility gate  — rejects proposals with unrealistic expected impact.
  3. Regression gate  — estimates whether the change could backfire.

v1.0+ will delegate to claw-gov L1-L6 and run sandboxed PEV Loop simulations.
"""

from __future__ import annotations

import dataclasses
import logging
from typing import Optional

from .observer import HealthSnapshot
from .proposer import ImprovementProposal, ProposalDomain

logger = logging.getLogger(__name__)


@dataclasses.dataclass
class Verdict:
    """Result of verifying a single proposal."""
    passed: bool
    reason: str
    details: Optional[dict] = None


# Metrics that are protected (cannot be modified by RSI).
PROTECTED_METRICS: frozenset[str] = frozenset({
    "gov/safety_score",
    "gov/compliance_score",
})


class Verifier:
    """Verifies improvement proposals.

    Args:
        auto_approve_domains: Domains that skip human review (v0.1: empty).
        max_risk_accepted:    Highest risk level allowed ("low" | "medium" | "high").
    """

    def __init__(
        self,
        auto_approve_domains: Optional[set[ProposalDomain]] = None,
        max_risk_accepted: str = "medium",
    ) -> None:
        self._auto_approve = auto_approve_domains or set()
        self._max_risk = max_risk_accepted

    # ------------------------------------------------------------------
    def verify(
        self,
        proposal: ImprovementProposal,
        snapshot: HealthSnapshot,
    ) -> Verdict:
        """Run all verification gates against the proposal.

        Returns PASS if all gates pass, REJECT with reason otherwise.
        """
        # --- Gate 1: Safety ---
        if proposal.source_finding in PROTECTED_METRICS:
            return Verdict(
                passed=False,
                reason=f"Proposal targets protected metric '{proposal.source_finding}'.",
            )

        # --- Gate 2: Risk level ---
        risk_rank = {"low": 0, "medium": 1, "high": 2}
        max_rank = risk_rank.get(self._max_risk, 1)
        prop_rank = risk_rank.get(proposal.risk_level, 2)
        if prop_rank > max_rank:
            return Verdict(
                passed=False,
                reason=(
                    f"Risk level '{proposal.risk_level}' exceeds "
                    f"max accepted '{self._max_risk}'."
                ),
            )

        # --- Gate 3: Plausibility (v0.1 heuristic) ---
        # Check for unrealistically high impact claims.
        if "++" in proposal.expected_impact or "100%" in proposal.expected_impact:
            return Verdict(
                passed=False,
                reason="Expected impact contains unrealistic claims.",
            )

        # --- Gate 4: Auto-approve for whitelisted domains ---
        if proposal.domain in self._auto_approve:
            return Verdict(
                passed=True,
                reason=f"Auto-approved domain: {proposal.domain.value}.",
            )

        # --- Default: mark as accepted but pending human review ---
        return Verdict(
            passed=True,
            reason="Passed all gates. Ready for human approval.",
        )
