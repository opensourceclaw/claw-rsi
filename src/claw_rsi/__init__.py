# ClawRSI — Recursive Self-Improvement Engine
#
# v0.1.0 — Prototype: proof-of-concept for Observe-Analyze-Modify-Verify cycle.
#             The engine that makes devclaw evolve itself.

from .rsi_loop import RSILoop, RSIConfig, RSICycleResult
from .observer import Observer, HealthSnapshot
from .analyzer import Analyzer, AnalysisReport, Finding, Severity
from .proposer import Proposer, ImprovementProposal, ProposalDomain
from .verifier import Verifier, Verdict

__all__ = [
    "RSILoop",
    "RSIConfig",
    "RSICycleResult",
    "Observer",
    "HealthSnapshot",
    "Analyzer",
    "AnalysisReport",
    "Finding",
    "Severity",
    "Proposer",
    "ImprovementProposal",
    "ProposalDomain",
    "Verifier",
    "Verdict",
]

__version__ = "0.1.0"
