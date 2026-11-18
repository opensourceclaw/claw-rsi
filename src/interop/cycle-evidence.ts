/**
 * claw-rsi v6.0.0-rc.2 — Evidence Interop: cycle run-record export (design
 * §2.3/§2.4; APPROVED 2026-09-19).
 *
 * INTERNAL SURFACE (rc.1 review G-3): this module is not exported via the
 * package `exports` map.
 *
 * Assembles one RSI cycle into a claw-graph importable run-record — the
 * executor-ledger face (subStages three-bucket shape) plus the registered
 * `acceptanceCost` slot — and writes it under `.devclaw/rsi-cycles/` (file name
 * matches the ledger scanners' `/^pipeline-state.*\.json$/` pattern) for any
 * ledger consumer to pick up.
 *
 * Discipline (design §3/§4 — load-bearing, do not weaken):
 *  - claw-graph is NOT a dependency of this repo. The optional self-verify uses
 *    a resolution chain (bare import → `RSI_CLAW_GRAPH_MODULE` → skip) and
 *    degrades to `skipped-no-graph`; environment failures never throw.
 *  - No fabrication: no executor identity, no timestamps, no cost zeros. A
 *    missing source means the field is absent (costs: explicit null only when
 *    the cycle HAD cost records but the field's source was absent — upstream
 *    "null = no real source" semantics, never 0).
 *  - This module never calls any **non-tolerant** policy function (gate/report/
 *    registry); policy data is read ONLY via the tolerant `loadPolicies`
 *    (design §4 D4 table: allowed input). The D4 top-level-guard ruling (guard
 *    stays unfixed in rc.2) relies on there being no path that feeds
 *    untyped/external data into gate/report policy functions. If a future
 *    change introduces such a call path, that ruling must be re-evaluated.
 *  - Not promised (design §6): durations are empty without real stage
 *    timestamps; π `choices` are never graphed (policy-store's own surface);
 *    stage names outside the devclaw registry fall to the `unknown` bucket;
 *    acceptanceCost = sum of *recorded* values only (full truth lives in the
 *    cost jsonl — the record carries the ref, not the promise).
 *
 * Licensed under the Apache License, Version 2.0
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import type { CycleStage, RSICycleResult } from "../rsi_loop.js";
import type { ImprovementProposal } from "../proposer.js";
import { HistoryStore } from "../history-store.js";
import { loadPolicies } from "../policy/policy-store.js";
import { loadAcceptanceCosts } from "../diagnostics/budget.js";
import { loadMeasureRuns } from "../sandbox/run-ledger.js";
import type { AdmissionResult } from "../sandbox/admission.js";
import { loadStoredPatterns, patternStorePath } from "../evolution/pattern_store.js";
import { patternVerification } from "../evolution/pattern_library.js";
import { readPredictions } from "../evolution/prediction_ledger.js";
import {
  TARGET_TO_COMPONENT,
  type ActivationTiming,
  type CandidateEvidence,
  type CandidateRejection,
  type FailureLayer,
  type OriginRunRef,
  type PruningSuggestion,
} from "../evolution/types.js";

/** Executable cycle stages, in the loop's real execution order (rsi_loop.ts runCycle). */
const CYCLE_STAGE_ORDER: CycleStage[] = ["observe", "reflect", "analyze", "propose", "verify", "evolve"];

export const CYCLE_EXPORT_RELPATH = path.join(".devclaw", "rsi-cycles");
export const EXPORT_STATE_FILE = ".export-state.json";
const TAG_SAFE = /^[A-Za-z0-9._-]+$/;

/**
 * scoreDelta primary-key priority order (design §10-4; conservative default,
 * pending data backfill). First key present in an effect record's delta wins.
 */
export const SCORE_DELTA_PRIMARY_KEYS: readonly string[] = ["healthScore", "coverageScore", "performanceScore"];

export interface CycleRecord {
  pipelineId: string;
  version: string;
  currentStage: string;
  currentSubStage: string;
  subStages: {
    CYCLE: Record<string, { status: string }>;
    PROPOSALS: Record<string, { status: string }>;
    POLICY?: Record<string, { status: string }>;
  };
  acceptanceCost?: { tokens?: number | null; wallClockMs?: number | null };
  /**
   * v7 E1 (additive, gated by `candidateEvidence`): evolution-candidate-level
   * evidence six-tuple. Key omitted when there are no candidates (empty-bucket
   * omission discipline). Unknown to claw-graph — tolerated top-level key.
   */
  candidates?: CandidateEvidence[];
  /**
   * v6.2.0 E2 (additive, same `candidateEvidence` gate): structured rejection
   * reasons (design §2.4, ruling R5 = B2'). Key omitted when empty. Unknown to
   * claw-graph — tolerated top-level key.
   */
  rejections?: CandidateRejection[];
  /**
   * v6.4.0 E4 (additive, same `candidateEvidence` gate — same rule as
   * `rejections`; the value itself is produced only under `structuralPruning`):
   * structure-pruning suggestions (design §2.2, ruling R2). Key omitted when
   * empty. Unknown to claw-graph — tolerated top-level key.
   */
  pruningSuggestions?: PruningSuggestion[];
  /**
   * S2 (additive, gated by `includeExperienceCards`): experience-card provenance
   * from `.devclaw/rsi-patterns.json`. Key omitted when the flag is off or the
   * store is empty (byte-identical exports for existing consumers).
   */
  experienceCards?: ExperienceCardEvidence[];
  /**
   * S4-M3 (additive): the environment/profile/regime annotation for this cycle.
   * Attached only when the caller supplies one — absent ⇒ byte-identical exports.
   * `regime`/`revealAt` are omitted when the source has no value.
   */
  environment?: EnvironmentAnnotation;
  /**
   * S3 (additive): drift signals from the deterministic trajectory monitors and
   * the behavioral-distribution detector. Omitted when none are supplied
   * (byte-identical exports for existing consumers).
   */
  driftSignals?: DriftSignalEvidence[];
}

/** S4-M3 — environment annotation face (all values sourced, never fabricated). */
export interface EnvironmentAnnotation {
  environment: string;
  profileRef: string;
  /** Regime id; omitted when the task source has no regime. */
  regime?: string;
  /** Epoch ms; omitted when the task source has no reveal stamp. */
  revealAt?: number;
}

/** S3 — one drift signal on the evidence export face. */
export interface DriftSignalEvidence {
  kind: string;
  /** Regime id when the signal is regime-scoped; omitted otherwise. */
  regime?: string;
  detail: string;
  observedAt: number;
}

/** S2 — evidence-export face of one persisted experience card. */
export interface ExperienceCardEvidence {
  cardId: string;
  type: string;
  failureLayer: FailureLayer;
  activationTiming?: ActivationTiming;
  originRuns: OriginRunRef[];
  verification: "verified" | "unverified";
  verificationEvidence?: string[];
  lastValidatedAt?: number;
}

/** Evidence references, passed by import callers as `gateDocs` (artifact nodes + ref provenance). */
export interface EvidenceRef {
  name: string;
  ref: string;
}

export interface BuildCycleRecordInput {
  workspace: string;
  cycle: RSICycleResult;
  stamp: string;
  window: { from: number; to: number };
  /** Record version field; defaults to this package's own version (package.json). */
  version?: string;
  /** v7 E1 — assemble the `candidates` six-tuple (default false: byte-identical to rc.3). */
  includeCandidates?: boolean;
  /** S2 — attach the persisted experience-card provenance face (default false). */
  includeExperienceCards?: boolean;
  /** S4-M3 — attach the environment annotation when supplied (absent ⇒ omitted). */
  environmentAnnotation?: EnvironmentAnnotation;
  /** S3 — drift signals to attach (absent/empty ⇒ key omitted). */
  driftSignals?: readonly DriftSignalEvidence[];
}

export interface CycleEvidenceInput {
  workspace: string;
  cycle: RSICycleResult;
  /** pipelineId / file-name stamp; defaults to now (epoch seconds). */
  stamp?: string;
  /** Injectable clock (ms epoch); default `Date.now`. */
  now?: () => number;
  /** Window override for policy/cost binding; defaults to (watermark, now]. */
  window?: { from?: number; to?: number };
  /** Assemble + verify only — no file, no state write. */
  dryRun?: boolean;
  /** v7 E1 — assemble the `candidates` six-tuple (threaded from config.candidateEvidence). */
  includeCandidates?: boolean;
  /** S2 — attach the experience-card provenance face (threaded from config.experienceCards). */
  includeExperienceCards?: boolean;
  /** S4-M3 — environment annotation (absent ⇒ key omitted). */
  environmentAnnotation?: EnvironmentAnnotation;
  /** S3 — drift signals to attach (absent/empty ⇒ key omitted). */
  driftSignals?: readonly DriftSignalEvidence[];
}

export interface CycleEvidenceResult {
  record: CycleRecord;
  pipelineId: string;
  /** Written file path; null on dryRun. */
  file: string | null;
  graphVerify: "passed" | "skipped-no-graph" | "failed" | "skipped-existing";
  verifyNote?: string;
  /** True when a record for this stamp already existed (first-wins, file untouched). */
  reused?: true;
}

// ── Version (no extra version site: read the package's own package.json) ────

let cachedVersion: string | null = null;
function packageVersion(): string {
  if (cachedVersion !== null) return cachedVersion;
  try {
    const pkg = JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url), "utf-8")) as {
      version?: string;
    };
    cachedVersion = typeof pkg.version === "string" && pkg.version.length > 0 ? pkg.version : "0.0.0";
  } catch {
    cachedVersion = "0.0.0";
  }
  return cachedVersion;
}

// ── Assembly (pure apart from tolerant store reads) ─────────────────────────

function cycleStageEntries(cycle: RSICycleResult): { entries: Record<string, { status: string }>; lastStage: string } {
  const entries: Record<string, { status: string }> = {};
  if (cycle.success) {
    for (const stage of CYCLE_STAGE_ORDER) entries[stage] = { status: "completed" };
    return { entries, lastStage: "evolve" };
  }
  const failed = cycle.stageFailed;
  const idx = failed === null ? -1 : CYCLE_STAGE_ORDER.indexOf(failed);
  if (idx >= 0) {
    for (let i = 0; i < idx; i++) entries[CYCLE_STAGE_ORDER[i]] = { status: "completed" };
    entries[failed as CycleStage] = { status: "failed" };
    return { entries, lastStage: failed as string };
  }
  // Defensive: an out-of-order failure marker (unreachable with today's _fail
  // call sites) — assert nothing about the stages preceding it.
  if (failed !== null) {
    entries[failed as string] = { status: "failed" };
    return { entries, lastStage: failed as string };
  }
  return { entries, lastStage: "observe" };
}

function proposalStatus(prop: ImprovementProposal, cycle: RSICycleResult, history: HistoryStore): string {
  const record = history.get(prop.id);
  if (record) return record.finalStatus;
  if (cycle.applied.some((p) => p.id === prop.id)) return "applied";
  if (cycle.rejected.some((p) => p.id === prop.id)) return "rejected";
  return "pending";
}

/** π short id: strip the content-address prefix (colon-free node/map names). */
function shortPolicyId(id: string): string {
  return id.startsWith("π:") ? id.slice(2) : id;
}

/**
 * v7 E1 — assemble the evolution-candidate evidence six-tuple from the cycle's
 * evolve report (design §2.4/§2.5). Iterates ALL candidates (not only validated)
 * so negative evidence (rejected candidates) is retained. Pure apart from the
 * tolerant HistoryStore read. No fabrication: fields without a source are omitted.
 */
function buildCandidates(
  cycle: RSICycleResult,
  history: HistoryStore,
  workspace: string,
): CandidateEvidence[] {
  const evolve = cycle.evolve;
  if (evolve === null) return [];
  const validated = new Set(evolve.validated.map((p) => p.id));
  // Plan A — latest measured admission per proposal (ledger is oldest → newest,
  // so the last write wins). No measured admission ⇒ no field (no fabrication).
  const admissions = new Map<string, AdmissionResult>();
  for (const run of loadMeasureRuns(workspace)) {
    if (run.outcome !== "measured" || run.contrast?.admission === undefined) continue;
    admissions.set(run.proposalId, run.contrast.admission);
  }
  const out: CandidateEvidence[] = [];
  // v6.12 (SIM §4-2): attach the pre-registered prediction + backfill from the
  // durable ledger. Absent record ⇒ no field (never fabricated).
  const predictions = readPredictions(workspace);
  for (const prop of evolve.proposals) {
    const rec = history.get(prop.id);
    const entry: CandidateEvidence = {
      component: TARGET_TO_COMPONENT[prop.targetModule],
      hypothesis: prop.rationale,
      accepted: validated.has(prop.id),
    };
    const prediction = predictions.get(prop.id);
    if (prediction !== undefined) entry.prediction = prediction;
    if (rec?.trajectory !== undefined) entry.diffRef = `rsi-history.json#${prop.id}`;
    // scoreDelta (design §4, rulings #2/#4): no effect record => no source =>
    // omit (absent). Effect record present but no primary-key value => recorded
    // without a value => explicit null (+ warning, never fabricated).
    const effect = rec?.effect;
    if (effect != null) {
      const delta = effect.delta ?? {};
      const key = SCORE_DELTA_PRIMARY_KEYS.find(
        (k) => typeof delta[k] === "number" && Number.isFinite(delta[k]),
      );
      if (key !== undefined) {
        entry.scoreDelta = delta[key];
      } else {
        entry.scoreDelta = null;
        console.warn(`[rsi] scoreDelta primary key absent for candidate ${prop.id} (recorded, no value — no fabrication)`);
      }
    }
    const admission = admissions.get(prop.id);
    if (admission !== undefined) entry.admission = admission;
    out.push(entry);
  }
  return out;
}

export function buildCycleRecord(input: BuildCycleRecordInput): CycleRecord {
  if (!TAG_SAFE.test(input.stamp)) {
    throw new RangeError(`invalid stamp ${JSON.stringify(input.stamp)}: must match ${TAG_SAFE} (file/id safe)`);
  }
  const { workspace, cycle, window } = input;
  const version = input.version ?? packageVersion();

  const { entries: cycleEntries, lastStage } = cycleStageEntries(cycle);
  const history = new HistoryStore(path.join(workspace, ".devclaw", "rsi-history.json"));

  const proposals: Record<string, { status: string }> = {};
  for (const prop of cycle.proposals) proposals[prop.id] = { status: proposalStatus(prop, cycle, history) };

  const policyEntries: Record<string, { status: string }> = {};
  const versions = loadPolicies(workspace)
    .filter((v) => v.createdAt > window.from && v.createdAt <= window.to)
    .sort((a, b) => (a.createdAt !== b.createdAt ? a.createdAt - b.createdAt : a.id < b.id ? -1 : 1));
  for (const v of versions) policyEntries[shortPolicyId(v.id)] = { status: v.status };

  const subStages: CycleRecord["subStages"] = { CYCLE: cycleEntries, PROPOSALS: proposals };
  if (Object.keys(policyEntries).length > 0) subStages.POLICY = policyEntries;

  const record: CycleRecord = {
    pipelineId: `rsi-cycle-${input.stamp}`,
    version,
    currentStage: "CYCLE",
    currentSubStage: lastStage,
    subStages,
  };

  // Cost aggregation over the window's records: present values sum; a field with
  // records but no source is an explicit null ("no real source", never 0); no
  // records at all → the whole key is absent.
  const costs = loadAcceptanceCosts(workspace).filter((c) => {
    const at = Date.parse(c.recordedAt);
    return Number.isFinite(at) && at > window.from && at <= window.to;
  });
  if (costs.length > 0) {
    const sumIfAny = (pick: (c: (typeof costs)[number]) => number | undefined): number | null => {
      const values = costs.map(pick).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      return values.length > 0 ? values.reduce((a, b) => a + b, 0) : null;
    };
    record.acceptanceCost = { tokens: sumIfAny((c) => c.tokens), wallClockMs: sumIfAny((c) => c.wallClockMs) };
  }

  // v7 E1 — candidate six-tuple (gated; absent key when off, so byte-identical).
  if (input.includeCandidates) {
    const candidates = buildCandidates(cycle, history, workspace);
    if (candidates.length > 0) record.candidates = candidates;
    // v6.2.0 E2 — structured rejection reasons (same gate; empty ⇒ key omitted).
    const rejections = cycle.evolve?.rejections;
    if (rejections !== undefined && rejections.length > 0) record.rejections = rejections;
    // v6.4.0 E4 — structure-pruning suggestions (same gate; empty ⇒ key omitted).
    const pruning = cycle.evolve?.pruningSuggestions;
    if (pruning !== undefined && pruning.length > 0) record.pruningSuggestions = pruning;
  }

  // S2 — experience-card provenance face (additive; absent when off/empty).
  if (input.includeExperienceCards) {
    const cards = loadStoredPatterns(patternStorePath(workspace))
      .filter((card) => card.failureLayer !== undefined)
      .map((card): ExperienceCardEvidence => ({
        cardId: card.id,
        type: card.type,
        failureLayer: card.failureLayer as FailureLayer,
        ...(card.activationTiming !== undefined ? { activationTiming: card.activationTiming } : {}),
        originRuns: card.originRuns ?? [],
        verification: patternVerification(card),
        ...(card.verificationEvidence !== undefined
          ? { verificationEvidence: card.verificationEvidence }
          : {}),
        ...(card.lastValidatedAt !== undefined ? { lastValidatedAt: card.lastValidatedAt } : {}),
      }));
    if (cards.length > 0) record.experienceCards = cards;
  }

  // S4-M3 — environment annotation (additive; absent when not supplied).
  if (input.environmentAnnotation !== undefined) {
    record.environment = { ...input.environmentAnnotation };
  }

  // S3 — drift signals (additive; absent when none are supplied).
  if (input.driftSignals !== undefined && input.driftSignals.length > 0) {
    record.driftSignals = [...input.driftSignals];
  }
  return record;
}

/** Evidence references for import callers (gateDocs: artifact node + ref provenance). */
export function deriveEvidenceRefs(record: CycleRecord, workspace: string): EvidenceRef[] {
  const refs: EvidenceRef[] = [];
  const history = new HistoryStore(path.join(workspace, ".devclaw", "rsi-history.json"));
  for (const proposalId of Object.keys(record.subStages.PROPOSALS)) {
    const rec = history.get(proposalId);
    if (rec?.trajectory !== undefined) {
      refs.push({ name: `${proposalId}-trajectory`, ref: `rsi-history.json#${proposalId}` });
    }
  }
  // probe-contrast P1: a sandbox-measured candidate's paired behavior contrast is
  // an evidence artifact for this cycle (new replay-evaluator input face).
  const proposalIds = new Set(Object.keys(record.subStages.PROPOSALS));
  for (const entry of loadMeasureRuns(workspace)) {
    if (entry.contrast === undefined || !proposalIds.has(entry.contrast.proposalId)) continue;
    refs.push({
      name: `${entry.contrast.proposalId}-contrast`,
      ref: `rsi-measure-runs.json#${entry.contrast.contrastId}`,
    });
  }
  const reportHashById = new Map<string, string>();
  for (const v of loadPolicies(workspace)) {
    if (v.evidence?.reportHash) reportHashById.set(shortPolicyId(v.id), v.evidence.reportHash);
  }
  for (const shortId of Object.keys(record.subStages.POLICY ?? {})) {
    const hash = reportHashById.get(shortId);
    if (hash !== undefined) refs.push({ name: `${shortId}-replay-report`, ref: `reportHash:${hash}` });
  }
  return refs;
}

// ── Optional claw-graph verification (resolution chain, never throws) ───────

interface ClawGraphModule {
  InMemoryGraphStore: new () => unknown;
  GovernedWriteGate: new (store: unknown, checker: unknown, invariants?: unknown[]) => unknown;
  DefaultPermissionChecker: new (rules: unknown[]) => unknown;
  DEFAULT_INVARIANTS?: unknown[];
  runImportPermissionRules(): unknown[];
  importRunLedger(
    store: unknown,
    gate: unknown,
    entries: Array<{ tag: string; pipelineState: unknown; gateDocs?: Array<{ name: string; ref?: string }> }>,
    opts?: { dryRun?: boolean; time?: string }
  ): { entries: Array<{ status: string; errors?: string[] }> };
}

async function loadClawGraph(): Promise<{ ok: true; module: ClawGraphModule } | { ok: false; reason: string }> {
  const bare = "claw-graph";
  try {
    return { ok: true, module: (await import(bare)) as unknown as ClawGraphModule };
  } catch (bareError) {
    const override = process.env.RSI_CLAW_GRAPH_MODULE;
    if (override !== undefined && override.length > 0) {
      try {
        return { ok: true, module: (await import(pathToFileURL(override).href)) as unknown as ClawGraphModule };
      } catch (overrideError) {
        return {
          ok: false,
          reason: `claw-graph unresolvable (bare: ${text(bareError)}; RSI_CLAW_GRAPH_MODULE: ${text(overrideError)})`,
        };
      }
    }
    return { ok: false, reason: `claw-graph unresolvable (bare: ${text(bareError)}; no RSI_CLAW_GRAPH_MODULE)` };
  }
}

function text(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function verifyRecord(
  record: CycleRecord,
  refs: EvidenceRef[],
  time: string
): Promise<{ status: "passed" | "skipped-no-graph" | "failed"; note?: string }> {
  const loaded = await loadClawGraph();
  if (!loaded.ok) return { status: "skipped-no-graph", note: loaded.reason };
  try {
    const g = loaded.module;
    const store = new g.InMemoryGraphStore();
    const gate = new g.GovernedWriteGate(
      store,
      new g.DefaultPermissionChecker(g.runImportPermissionRules()),
      g.DEFAULT_INVARIANTS ?? []
    );
    const report = g.importRunLedger(
      store,
      gate,
      [{ tag: "self-verify", pipelineState: record, gateDocs: refs }],
      { dryRun: true, time }
    );
    const entry = report.entries[0];
    if (entry.status === "planned" || entry.status === "unchanged") {
      return { status: "passed", note: `dry-run import plan ok (${entry.status})` };
    }
    return { status: "failed", note: `import plan rejected: ${entry.status}${entry.errors?.length ? ` — ${entry.errors.join("; ")}` : ""}` };
  } catch (error) {
    return { status: "failed", note: `verification threw: ${text(error)}` };
  }
}

// ── Export (assembly + optional verify + file/state write) ──────────────────

function statePath(dir: string): string {
  return path.join(dir, EXPORT_STATE_FILE);
}

function readWatermark(dir: string): number {
  try {
    const state = JSON.parse(fs.readFileSync(statePath(dir), "utf-8")) as { lastWindowTo?: unknown };
    return typeof state.lastWindowTo === "number" && Number.isFinite(state.lastWindowTo) ? state.lastWindowTo : 0;
  } catch {
    return 0;
  }
}

/**
 * Export one cycle's evidence record. Throws only on caller errors (invalid
 * stamp); every environment failure degrades (never throws).
 * Re-entry semantics: first-wins — an existing file for the same stamp is left
 * untouched (`reused: true`, no state advance).
 */
export async function exportCycleEvidence(input: CycleEvidenceInput): Promise<CycleEvidenceResult> {
  const nowMs = (input.now ?? Date.now)();
  if (!Number.isFinite(nowMs)) throw new RangeError(`now() returned a non-finite value: ${nowMs}`);
  const stamp = input.stamp ?? String(Math.floor(nowMs / 1000));
  if (!TAG_SAFE.test(stamp)) {
    throw new RangeError(`invalid stamp ${JSON.stringify(stamp)}: must match ${TAG_SAFE} (file/id safe)`);
  }

  const dir = path.join(input.workspace, CYCLE_EXPORT_RELPATH);
  const filePath = path.join(dir, `pipeline-state-rsi-cycle-${stamp}.json`);
  const watermark = readWatermark(dir);
  const from = input.window?.from ?? watermark;
  const to = input.window?.to ?? nowMs;

  const record = buildCycleRecord({
    workspace: input.workspace,
    cycle: input.cycle,
    stamp,
    window: { from, to },
    includeCandidates: input.includeCandidates,
    includeExperienceCards: input.includeExperienceCards,
    environmentAnnotation: input.environmentAnnotation,
    driftSignals: input.driftSignals,
  });
  const refs = deriveEvidenceRefs(record, input.workspace);
  const time = new Date(nowMs).toISOString();

  if (!input.dryRun && fs.existsSync(filePath)) {
    return { record, pipelineId: record.pipelineId, file: filePath, graphVerify: "skipped-existing", reused: true };
  }

  const verified = await verifyRecord(record, refs, time);
  if (input.dryRun) {
    return {
      record,
      pipelineId: record.pipelineId,
      file: null,
      graphVerify: verified.status,
      ...(verified.note !== undefined ? { verifyNote: verified.note } : {}),
    };
  }

  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(record, null, 2)}\n`, "utf-8");
  const advance = Math.max(watermark, to);
  fs.writeFileSync(statePath(dir), `${JSON.stringify({ lastWindowTo: advance }, null, 2)}\n`, "utf-8");
  return {
    record,
    pipelineId: record.pipelineId,
    file: filePath,
    graphVerify: verified.status,
    ...(verified.note !== undefined ? { verifyNote: verified.note } : {}),
  };
}
