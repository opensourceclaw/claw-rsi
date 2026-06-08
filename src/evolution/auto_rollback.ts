/**
 * AutoRollback — Regression detection for evolution proposals.
 *
 * Detection-only: saves pre-apply baselines, compares post-apply snapshots,
 * and flags regressions. Actual rollback is the consumer's responsibility.
 */

import type { EvoProposal, RollbackState } from "./types.js";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RollbackConfig {
  /** Threshold for flagging regression (default 0.05 = 5%). */
  regressionThreshold?: number;
}

/**
 * Optional external baseline store interface.
 * Future integration point for claw-mem persistence.
 */
export interface BaselineStore {
  save(proposalId: string, metrics: Record<string, number>): void;
  load(proposalId: string): Record<string, number> | undefined;
  clear(proposalId: string): void;
}

// ---------------------------------------------------------------------------
// In-memory store
// ---------------------------------------------------------------------------

class MemoryBaselineStore implements BaselineStore {
  private _store = new Map<string, Record<string, number>>();

  save(proposalId: string, metrics: Record<string, number>): void {
    this._store.set(proposalId, { ...metrics });
  }

  load(proposalId: string): Record<string, number> | undefined {
    return this._store.get(proposalId);
  }

  clear(proposalId: string): void {
    this._store.delete(proposalId);
  }
}

// ---------------------------------------------------------------------------
// AutoRollback
// ---------------------------------------------------------------------------

export class AutoRollback {
  private _config: Required<RollbackConfig>;
  private _store: BaselineStore;

  constructor(config?: RollbackConfig, store?: BaselineStore) {
    this._config = {
      regressionThreshold: config?.regressionThreshold ?? 0.05,
    };
    this._store = store ?? new MemoryBaselineStore();
  }

  /**
   * Save pre-apply metric baseline for a proposal.
   */
  saveBaseline(proposal: EvoProposal, snapshot: Record<string, number>): void {
    this._store.save(proposal.id, snapshot);
  }

  /**
   * Compare current snapshot against saved baseline.
   * Returns RollbackState with regression flag.
   */
  checkRegression(
    proposal: EvoProposal,
    currentSnapshot: Record<string, number>,
  ): RollbackState {
    const baseline = this._store.load(proposal.id);

    if (!baseline) {
      return {
        proposalId: proposal.id,
        preSnapshot: {},
        postSnapshot: { ...currentSnapshot },
        regressed: false,
        rolledBackAt: null,
      };
    }

    let regressed = false;

    for (const [metric, currentValue] of Object.entries(currentSnapshot)) {
      const baselineValue = baseline[metric];
      if (baselineValue === undefined) continue;

      const drop = baselineValue - currentValue;
      const dropRatio = baselineValue > 0 ? drop / baselineValue : 0;

      if (dropRatio > this._config.regressionThreshold) {
        regressed = true;
        break;
      }
    }

    return {
      proposalId: proposal.id,
      preSnapshot: { ...baseline },
      postSnapshot: { ...currentSnapshot },
      regressed,
      rolledBackAt: regressed ? Date.now() : null,
    };
  }
}
