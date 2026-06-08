/**
 * Neoclaw Bridge — lazy-loads neoclaw FailureClassifier and maps
 * ClassifiedFailure → TypedFailureSignal for claw-rsi's cortex.
 *
 * Lazy loading: `require("neoclaw")` is attempted only once; after
 * failure the bridge stays in a permanently-degraded state.
 *
 * v1.1 — initial bridge for neoclaw v5.2.0 FailureClassifier.
 */

import type { TypedFailureSignal } from "./types.js";

// ---------------------------------------------------------------------------
// Lazy loader
// ---------------------------------------------------------------------------

let _neoclawModule: typeof import("neoclaw") | null = null;
let _loadAttempted = false;

function loadNeoclaw(): typeof import("neoclaw") | null {
  if (_loadAttempted) return _neoclawModule;
  _loadAttempted = true;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    _neoclawModule = require("neoclaw");
  } catch {
    // neoclaw not installed — bridge stays degraded
  }
  return _neoclawModule;
}

// ---------------------------------------------------------------------------
// NeoclawBridge
// ---------------------------------------------------------------------------

export class NeoclawBridge {
  private _classifier: InstanceType<typeof import("neoclaw").FailureClassifier> | null = null;

  constructor() {
    const mod = loadNeoclaw();
    if (mod) {
      this._classifier = new mod.FailureClassifier();
    }
  }

  /** Whether neoclaw is available and the bridge is operational. */
  get isAvailable(): boolean {
    return this._classifier !== null;
  }

  /**
   * Pull classified failures from neoclaw and map to TypedFailureSignal.
   *
   * @param since  Only return failures after this timestamp (ms).
   * @param limit  Max failures to return (default 50).
   * @returns TypedFailureSignal array (empty if neoclaw unavailable).
   */
  pullFailureSignals(since?: number, limit?: number): TypedFailureSignal[] {
    if (!this._classifier) return [];

    const recent = this._classifier.getRecentFailures(limit ?? 50) as Array<{
      category: string;
      severity: string;
      timestamp: number;
      metadata?: Record<string, unknown>;
    }>;

    const signals: TypedFailureSignal[] = [];
    for (const f of recent) {
      if (since !== undefined && f.timestamp < since) continue;
      signals.push({
        type: f.category,
        severity: f.severity as TypedFailureSignal["severity"],
        source: "neoclaw",
        agentId: f.metadata?.agentId as string | undefined,
        timestamp: f.timestamp,
        context: f.metadata,
      });
    }
    return signals;
  }

  /**
   * Get failure statistics from neoclaw's FailureClassifier.
   *
   * @returns Statistics object (null if neoclaw unavailable).
   */
  getStatistics(): Record<string, unknown> | null {
    if (!this._classifier) return null;
    return this._classifier.getStatistics();
  }
}
