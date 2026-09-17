/**
 * claw-rsi v5.3.0 — HistoryStore
 * Unified persistent store combining EffectRecord + AuditEntry + QueueEntry data.
 */

import * as fs from "fs";
import * as path from "path";
import type { EffectRecord } from "./effect-tracker.js";
import type { QueueEntry, ProposalStatus } from "./proposal-queue.js";
import type { EvoAction, EvoRisk, EvoTarget } from "./evolution/types.js";
import type { DecisionTrajectory } from "./replay/types.js";

export interface HistoryRecord {
  proposalId: string;
  title: string;
  targetModule: EvoTarget;
  action: EvoAction;
  risk: EvoRisk;
  /** Final lifecycle status from ProposalQueue */
  finalStatus: ProposalStatus;
  /** Effect tracking data (if available) */
  effect: EffectRecord | null;
  /** Queue entry metadata */
  addedToQueueAt: number | null;
  appliedAt: number | null;
  verifiedAt: number | null;
  recordedAt: number;
  /**
   * v6.0.0-beta.1 (additive): decision-trajectory annotation (design §3.1).
   * Optional — undefined means "unannotated" (all pre-v6 records). Read paths
   * never fill it with defaults; the replay module treats stored history as
   * read-only (design §3.2).
   */
  trajectory?: DecisionTrajectory;
}

export interface HistoryQuery {
  proposalId?: string;
  targetModule?: EvoTarget;
  action?: EvoAction;
  risk?: EvoRisk;
  effect?: "improved" | "regressed" | "neutral";
  finalStatus?: ProposalStatus;
  fromTime?: number;
  toTime?: number;
}

const DEFAULT_PRUNE_AGE_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

export class HistoryStore {
  private records: HistoryRecord[] = [];
  private storagePath: string;

  constructor(storagePath?: string) {
    this.storagePath = storagePath ?? path.join(process.cwd(), ".devclaw", "rsi-history.json");
    this.load();
  }

  record(entry: HistoryRecord): void {
    const now = Date.now();
    const resolved = { ...entry, recordedAt: entry.recordedAt || now };
    const idx = this.records.findIndex(r => r.proposalId === entry.proposalId);
    if (idx >= 0) {
      this.records[idx] = { ...this.records[idx], ...resolved };
    } else {
      this.records.push(resolved);
    }
    this.persist();
  }

  query(filter: HistoryQuery): HistoryRecord[] {
    let results = [...this.records];
    if (filter.proposalId) results = results.filter(r => r.proposalId === filter.proposalId);
    if (filter.targetModule) results = results.filter(r => r.targetModule === filter.targetModule);
    if (filter.action) results = results.filter(r => r.action === filter.action);
    if (filter.risk) results = results.filter(r => r.risk === filter.risk);
    if (filter.effect) results = results.filter(r => r.effect?.effect === filter.effect);
    if (filter.finalStatus) results = results.filter(r => r.finalStatus === filter.finalStatus);
    if (filter.fromTime) results = results.filter(r => r.recordedAt >= filter.fromTime!);
    if (filter.toTime) results = results.filter(r => r.recordedAt <= filter.toTime!);
    return results;
  }

  getAll(): HistoryRecord[] {
    return [...this.records];
  }

  get(proposalId: string): HistoryRecord | undefined {
    return this.records.find(r => r.proposalId === proposalId);
  }

  prune(maxAgeMs: number = DEFAULT_PRUNE_AGE_MS): number {
    const cutoff = Date.now() - maxAgeMs;
    const before = this.records.length;
    this.records = this.records.filter(r => r.recordedAt >= cutoff);
    const removed = before - this.records.length;
    if (removed > 0) this.persist();
    return removed;
  }

  persist(): void {
    const dir = path.dirname(this.storagePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.storagePath, JSON.stringify(this.records, null, 2), "utf-8");
  }

  load(): void {
    try {
      if (fs.existsSync(this.storagePath)) {
        this.records = JSON.parse(fs.readFileSync(this.storagePath, "utf-8"));
      }
    } catch { this.records = []; }
  }
}
