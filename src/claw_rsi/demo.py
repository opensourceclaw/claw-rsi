"""End-to-end demo of a complete RSI cycle.

Run:  python -m src.claw_rsi.demo
"""
from __future__ import annotations

import logging

from .rsi_loop import RSIConfig, RSILoop
from .observer import Observer
from .analyzer import Analyzer
from .proposer import Proposer
from .verifier import Verifier


def demo() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)-5s %(message)s")

    # --- setup ---
    obs = Observer()
    obs.register("mem/hit_rate", "claw-mem", lambda: 0.35)
    obs.register("mem/concept_density", "claw-mem", lambda: 0.72)
    obs.register("cog/confidence", "claw-cog", lambda: 0.28)
    obs.register("cog/meta_d_prime", "claw-cog", lambda: 1.2)
    obs.register("rl/training_progress", "claw-rl", lambda: 0.65)
    obs.register("pev/convergence", "devclaw", lambda: 0.25)

    config = RSIConfig(dry_run=True, auto_apply=False, max_proposals=3)

    loop = RSILoop(
        config=config,
        observer=obs,
        analyzer=Analyzer(),
        proposer=Proposer(),
        verifier=Verifier(),
    )

    # --- run ---
    result = loop.run_cycle()

    # --- report ---
    print("\n" + "=" * 60)
    print("  claw-rsi v0.1 — RSI Cycle Report")
    print("=" * 60)
    print(f"  Status:  {'✅ SUCCESS' if result.success else '❌ FAILED'}")
    print(f"  Message: {result.message}")
    print()

    if result.snapshot:
        print("  ── Health Snapshot ──")
        print(result.snapshot.summary())
        print()

    if result.analysis:
        print(f"  ── Analysis: {result.analysis.brief()}")
        for f in result.analysis.findings:
            print(f"    {'🔴' if f.severity.name=='HIGH' else '🟡' if f.severity.name=='MEDIUM' else '🟢'} "
                  f"[{f.severity.name}] {f.metric}: {f.current_value:.3f} < {f.threshold:.2f}")
        print()

    print(f"  ── Proposals ({len(result.proposals)}) ──")
    for p in result.proposals:
        print(f"    {p.brief()}")
    print()

    if result.applied:
        print(f"  ── Applied ({len(result.applied)}) ──")
        for p in result.applied:
            print(f"    ✅ {p.id} — {p.title}")
    if result.rejected:
        print(f"  ── Rejected ({len(result.rejected)}) ──")
        for p in result.rejected:
            print(f"    ❌ {p.id} — {p.title}")
    print("=" * 60)


if __name__ == "__main__":
    demo()
