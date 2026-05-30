"""Tests for claw-rsi v0.1 prototype — Observe → Analyze → Modify → Verify cycle."""
from __future__ import annotations

import pytest

from claw_rsi import (
    RSILoop,
    RSIConfig,
    RSICycleResult,
    Observer,
    HealthSnapshot,
    Analyzer,
    AnalysisReport,
    Finding,
    Severity,
    Proposer,
    ImprovementProposal,
    ProposalDomain,
    Verifier,
    Verdict,
)


class TestObserver:
    def test_register_and_collect(self):
        obs = Observer()
        obs.register("mem/hit_rate", "claw-mem", lambda: 0.92)
        obs.register("cog/confidence", "claw-cog", lambda: 0.75)
        snapshot = obs.collect()
        assert isinstance(snapshot, HealthSnapshot)
        assert snapshot.metrics["mem/hit_rate"] == 0.92
        assert snapshot.metrics["cog/confidence"] == 0.75
        assert snapshot.module_names == {"claw-mem", "claw-cog"}

    def test_collector_failure_is_graceful(self):
        obs = Observer()
        obs.register("failing", "test", lambda: (_ for _ in ()).throw(ValueError("bug")))
        obs.register("ok", "test", lambda: 1.0)
        snapshot = obs.collect()
        assert "failing" not in snapshot.metrics
        assert snapshot.metrics["ok"] == 1.0

    def test_summary_format(self):
        obs = Observer()
        obs.register("a", "mod", lambda: 0.5)
        snapshot = obs.collect()
        summary = snapshot.summary()
        assert "mod" in summary
        assert "a" in summary
        assert "0.5000" in summary


class TestAnalyzer:
    def test_healthy_snapshot(self):
        obs = Observer()
        obs.register("mem/hit_rate", "claw-mem", lambda: 0.95)
        obs.register("cog/confidence", "claw-cog", lambda: 0.80)
        analyzer = Analyzer()
        report = analyzer.analyze(obs.collect())
        assert not report.has_issues
        assert len(report.findings) == 0

    def test_low_hit_rate(self):
        obs = Observer()
        obs.register("mem/hit_rate", "claw-mem", lambda: 0.30)
        analyzer = Analyzer(hit_rate_threshold=0.60)
        report = analyzer.analyze(obs.collect())
        assert report.has_issues
        assert any(f.metric == "mem/hit_rate" for f in report.findings)

    def test_low_confidence(self):
        obs = Observer()
        obs.register("cog/confidence", "claw-cog", lambda: 0.10)
        analyzer = Analyzer(confidence_threshold=0.40)
        report = analyzer.analyze(obs.collect())
        assert report.has_issues
        assert any(f.metric == "cog/confidence" for f in report.findings)
        assert any(f.severity == Severity.HIGH for f in report.findings)

    def test_brief_format(self):
        obs = Observer()
        obs.register("mem/hit_rate", "claw-mem", lambda: 0.10)
        analyzer = Analyzer()
        report = analyzer.analyze(obs.collect())
        brief = report.brief()
        assert "findings" in brief
        assert "high" in brief


class TestProposer:
    def test_generates_proposals_for_bad_metrics(self):
        obs = Observer()
        obs.register("mem/hit_rate", "claw-mem", lambda: 0.30)
        analyzer = Analyzer()
        report = analyzer.analyze(obs.collect())
        proposer = Proposer()
        proposals = proposer.propose(report, max_n=3)
        assert len(proposals) >= 1
        assert proposals[0].domain.value == "memory"

    def test_no_proposals_for_healthy(self):
        obs = Observer()
        obs.register("mem/hit_rate", "claw-mem", lambda: 0.95)
        analyzer = Analyzer()
        report = analyzer.analyze(obs.collect())
        proposer = Proposer()
        assert proposer.propose(report) == []

    def test_proposal_brief(self):
        obs = Observer()
        obs.register("cog/confidence", "claw-cog", lambda: 0.20)
        analyzer = Analyzer()
        report = analyzer.analyze(obs.collect())
        proposer = Proposer()
        proposals = proposer.propose(report)
        assert len(proposals) >= 1
        brief = proposals[0].brief()
        assert "cognition" in brief or "COGNITION" in brief


class TestVerifier:
    def test_passes_low_risk_proposal(self):
        prop = ImprovementProposal(
            id="test-1",
            title="Test",
            domain=ProposalDomain.MEMORY,
            description="test",
            expected_impact="+5% improvement",
            risk_level="low",
            source_finding="mem/hit_rate",
        )
        snapshot = HealthSnapshot(metrics={"mem/hit_rate": 0.30}, source_labels={"mem/hit_rate": "mem"})
        verifier = Verifier()
        verdict = verifier.verify(prop, snapshot)
        assert verdict.passed
        assert "Ready for human approval" in verdict.reason

    def test_rejects_high_risk_beyond_limit(self):
        prop = ImprovementProposal(
            id="test-2",
            title="Risky",
            domain=ProposalDomain.COGNITION,
            description="test",
            expected_impact="+50%",
            risk_level="high",
            source_finding="cog/confidence",
        )
        snapshot = HealthSnapshot(metrics={}, source_labels={})
        verifier = Verifier(max_risk_accepted="medium")
        verdict = verifier.verify(prop, snapshot)
        assert not verdict.passed
        assert "exceeds max accepted" in verdict.reason

    def test_rejects_protected_metric(self):
        prop = ImprovementProposal(
            id="test-3",
            title="Bad",
            domain=ProposalDomain.GOVERNANCE,
            description="test",
            expected_impact="+10%",
            risk_level="low",
            source_finding="gov/safety_score",
        )
        snapshot = HealthSnapshot(metrics={}, source_labels={})
        verifier = Verifier()
        verdict = verifier.verify(prop, snapshot)
        assert not verdict.passed
        assert "protected" in verdict.reason

    def test_rejects_unrealistic_claims(self):
        prop = ImprovementProposal(
            id="test-4",
            title="Hype",
            domain=ProposalDomain.MEMORY,
            description="test",
            expected_impact="++100% improvement++",
            risk_level="low",
            source_finding="mem/hit_rate",
        )
        snapshot = HealthSnapshot(metrics={}, source_labels={})
        verifier = Verifier()
        verdict = verifier.verify(prop, snapshot)
        assert not verdict.passed
        assert "unrealistic" in verdict.reason


class TestRSILoop:
    def test_healthy_cycle_produces_no_proposals(self):
        loop = RSILoop(
            config=RSIConfig(dry_run=True),
            observer=Observer(),
            analyzer=Analyzer(),
            proposer=Proposer(),
            verifier=Verifier(),
        )
        loop.observer.register("mem/hit_rate", "test", lambda: 0.95)
        loop.observer.register("cog/confidence", "test", lambda: 0.85)
        result = loop.run_cycle()
        assert result.success
        assert len(result.proposals) == 0

    def test_unhealthy_cycle_generates_proposals(self):
        loop = RSILoop(
            config=RSIConfig(dry_run=True),
            observer=Observer(),
            analyzer=Analyzer(),
            proposer=Proposer(),
            verifier=Verifier(),
        )
        loop.observer.register("mem/hit_rate", "test", lambda: 0.30)
        loop.observer.register("cog/confidence", "test", lambda: 0.20)
        result = loop.run_cycle()
        assert result.success
        assert len(result.proposals) >= 1

    def test_cycle_fails_on_observer_crash(self):
        obs = Observer()
        # Only crashed collector — no metrics collected, but observer doesn't crash.
        # Instead, test that analyzer handles empty snapshots gracefully.
        obs.register("crash", "test", lambda: (_ for _ in ()).throw(RuntimeError("boom")))
        loop = RSILoop(
            config=RSIConfig(),
            observer=obs,
            analyzer=Analyzer(),
            proposer=Proposer(),
            verifier=Verifier(),
        )
        result = loop.run_cycle()
        # Observer is resilient — empty snapshot, but cycle continues
        assert result.success
        assert result.snapshot is not None
        assert len(result.snapshot.metrics) == 0

    def test_summary_format_no_proposals(self):
        loop = RSILoop(
            config=RSIConfig(),
            observer=Observer(),
            analyzer=Analyzer(),
            proposer=Proposer(),
            verifier=Verifier(),
        )
        loop.observer.register("mem/hit_rate", "test", lambda: 0.95)
        result = loop.run_cycle()
        assert "no improvements needed" in result.summary.lower()

    def test_summary_format_with_proposals(self):
        loop = RSILoop(
            config=RSIConfig(),
            observer=Observer(),
            analyzer=Analyzer(hit_rate_threshold=0.60),
            proposer=Proposer(),
            verifier=Verifier(),
        )
        loop.observer.register("mem/hit_rate", "test", lambda: 0.30)
        result = loop.run_cycle()
        assert "proposals=" in result.summary
