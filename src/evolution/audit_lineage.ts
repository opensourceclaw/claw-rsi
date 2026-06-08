/**
 * AuditLineage — Lifecycle tracking for evolution proposals.
 *
 * Tracks each proposal through generate → validate → apply → rollback stages.
 * In-memory Map storage; persistence via claw-mem is future work.
 */

import type {
  EvoProposal,
  ValidationResult,
  RollbackState,
  AuditEntry,
} from "./types.js";

// ---------------------------------------------------------------------------
// AuditLineage
// ---------------------------------------------------------------------------

export class AuditLineage {
  private _entries: Map<string, AuditEntry> = new Map();

  /** Record proposal generation. */
  recordGeneration(proposal: EvoProposal): void {
    const entry: AuditEntry = {
      proposalId: proposal.id,
      createdAt: proposal.createdAt,
      validatedAt: null,
      appliedAt: null,
      rolledBackAt: null,
      validationResult: null,
      rollbackState: null,
      finalStatus: "pending",
    };
    this._entries.set(proposal.id, entry);
  }

  /** Record validation result. */
  recordValidation(proposalId: string, result: ValidationResult): void {
    const entry = this._entries.get(proposalId);
    if (!entry) return;

    entry.validatedAt = result.timestamp;
    entry.validationResult = result;
    entry.finalStatus = result.passed ? "validated" : "rejected";
  }

  /** Record application. */
  recordApplication(proposalId: string): void {
    const entry = this._entries.get(proposalId);
    if (!entry) return;

    entry.appliedAt = Date.now();
    if (entry.finalStatus === "validated") {
      entry.finalStatus = "applied";
    }
  }

  /** Record rollback. */
  recordRollback(proposalId: string, state: RollbackState): void {
    const entry = this._entries.get(proposalId);
    if (!entry) return;

    entry.rolledBackAt = state.rolledBackAt;
    entry.rollbackState = state;
    if (state.regressed) {
      entry.finalStatus = "rolled_back";
    }
  }

  /** Get the full lifecycle for one proposal. */
  getLineage(proposalId: string): AuditEntry | undefined {
    return this._entries.get(proposalId);
  }

  /** Get all audit entries. */
  getAllEntries(): AuditEntry[] {
    return Array.from(this._entries.values());
  }

  /** Export all entries as a serializable array. */
  export(): AuditEntry[] {
    return this.getAllEntries();
  }
}
