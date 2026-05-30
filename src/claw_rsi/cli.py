"""CLI entry point for claw-rsi (v0.1 prototype).

Usage::

    claw-rsi cycle           # Run one RSI cycle
    claw-rsi status          # Show registered collectors & previous results
"""
from __future__ import annotations

import logging
import sys

from .rsi_loop import RSIConfig, RSILoop


def main() -> int:
    """Minimal CLI for v0.1 prototype."""
    logging.basicConfig(
        level=logging.INFO,
        format="%(levelname)-5s %(name)s: %(message)s",
    )

    if len(sys.argv) < 2:
        print("Usage: claw-rsi [cycle|status]")
        return 1

    command = sys.argv[1]

    if command == "cycle":
        return _run_cycle()
    elif command == "status":
        print("claw-rsi v0.1.0 prototype")
        print("Registered modules: observer, analyzer, proposer, verifier")
        return 0
    else:
        print(f"Unknown command: {command}")
        return 1


def _run_cycle() -> int:
    config = RSIConfig(dry_run=True, auto_apply=False)
    loop = RSILoop(config=config)
    result = loop.run_cycle()
    print(result.summary)
    return 0 if result.success else 1
