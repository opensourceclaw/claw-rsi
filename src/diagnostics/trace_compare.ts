/**
 * claw-rsi v5.7.0 (T1) — state-level reference-trace comparison for
 * root-cause diagnostics (design §2; HarnessEvolve mechanism, no borrowed
 * numbers).
 *
 * HONEST SCOPE (design-review ruling #1): no token-level LLM traces exist in
 * this workspace (measured 2026-09-13) — this module rebuilds MINIMAL
 * STATE-LEVEL traces from pipeline-state subStageHistory + substage reports
 * and answers "WHICH step first diverged from an approved reference run", not
 * "why" at token level. When no qualified reference exists the legacy
 * v5.6.0 clustering stays the MAIN path (degradation warn
 * `trace-reference-absent`; `extractErrorPatterns` untouched — frozen).
 *
 * Trace sources (both optional, at least one required):
 *  - pipeline-state JSON: subStageHistory {from, to, timestamp} chain
 *  - substage acceptance reports (markdown) — step-conclusion anchors
 * `outcome` is ALWAYS caller-supplied (the host's acceptance semantics);
 * rsi never judges run success (same discipline as claw-graph/rl).
 *
 * Dual gates (design §2.2): quality (leak + prompt-bloat) and performance
 * (`DIAG_MODE_ENABLED=false` until the avoidance-rate gate passes; held-out
 * 20% for mode comparison). All thresholds 待校准.
 */
import { createHash } from "node:crypto";

// ── Registry order (aligned with claw-graph evidence_bundle SUBSTAGE_REGISTRY
//    — 27 items, definition order; source-lock test asserts set-equality). ──
export const SUBSTAGE_ORDER: readonly string[] = [
  "requirements", "architecture", "iteration-planning", "detailed-design",
  "design-review", "implementation", "code-review", "unit-test",
  "build-compile", "integration-test", "security-scan", "testing",
  "e2e-scenarios", "performance-test", "acceptance", "git-commit",
  "release-approval", "github-release", "npm-publish", "deploy",
  "deploy-verify", "operate", "health-check", "observe", "metrics-collect",
  "govern", "rsi-trigger",
];

// ── Tunables (待校准 — design §2.2) ──────────────────────────────────────
/** Diagnostic-mode master switch: OFF until the performance gate passes on a
 *  full observation window (ruling #2 — conservative enable). */
export const DIAG_MODE_ENABLED = false;
/** Diagnosis prompt bloat gate: context above this gets truncated keeping the
 *  divergence neighborhood. */
export const DIAG_PROMPT_MAX_CHARS = 4000;
/** Held-out fraction for mode comparison (reproducible by seed). */
export const HELD_OUT_FRACTION = 0.2;

// ── Types ────────────────────────────────────────────────────────────────

export interface TraceStep {
  substage: string;
  /** ms epoch when the step transitioned in (pipeline-state timestamp). */
  at?: number;
  gatePassed?: boolean;
}

export interface RunTrace {
  runId: string;
  /** Caller-supplied acceptance semantics — rsi never judges this itself. */
  outcome: "passed" | "failed";
  steps: TraceStep[];
  /** Rebuild sources (provenance, audit-replayable). */
  sourceFiles: string[];
}

export interface TraceDivergence {
  /** First diverging substage (registry-order aligned); null = isomorphic. */
  divergedAt: string | null;
  failedStep?: TraceStep;
  referenceStep?: TraceStep;
  kind: "step-missing" | "gate-differ" | "order-differ";
}

export interface TraceSource {
  /** Parsed pipeline-state object (subStageHistory face). */
  pipelineState?: Record<string, unknown>;
  /** Acceptance report paths (markdown anchors; content not parsed this version). */
  reportPaths?: string[];
}

// ── Rebuild ──────────────────────────────────────────────────────────────

/**
 * Rebuild a state-level run trace. Requires `outcome` (caller-supplied) and a
 * pipeline-state carrying a non-empty subStageHistory; reportPaths ride along
 * as provenance anchors. Returns null (degrade) when the state face is absent
 * — never synthesizes steps.
 */
export function rebuildTrace(
  runId: string,
  outcome: "passed" | "failed",
  source: TraceSource,
): RunTrace | null {
  const history = source.pipelineState?.subStageHistory;
  if (!Array.isArray(history) || history.length === 0) return null;
  const steps: TraceStep[] = [];
  for (const entry of history) {
    const e = entry as { from?: unknown; to?: unknown; timestamp?: unknown; gatePassed?: unknown };
    if (typeof e.to !== "string" || e.to.length === 0) continue;
    steps.push({
      substage: e.to,
      ...(typeof e.timestamp === "number" ? { at: e.timestamp } : {}),
      ...(typeof e.gatePassed === "boolean" ? { gatePassed: e.gatePassed } : {}),
    });
  }
  if (steps.length === 0) return null;
  return {
    runId,
    outcome,
    steps,
    sourceFiles: [...(source.reportPaths ?? [])],
  };
}

// ── First divergence ─────────────────────────────────────────────────────

const orderOf = (substage: string): number => {
  const reg = SUBSTAGE_ORDER.indexOf(substage);
  // Unregistered names trail after the whole registry, in first-appearance order.
  return reg === -1 ? SUBSTAGE_ORDER.length : reg;
};

/**
 * First structural divergence between a failed run and an approved reference
 * run, aligned in registry definition order. Null = isomorphic (honest empty —
 * no invented causes). Classes: step-missing (a side lacks a step),
 * gate-differ (same step, different gatePassed), order-differ (same steps,
 * different relative order).
 */
export function findFirstDivergence(failed: RunTrace, reference: RunTrace): TraceDivergence | null {
  const failedBySub = new Map(failed.steps.map((s) => [s.substage, s]));
  const refBySub = new Map(reference.steps.map((s) => [s.substage, s]));
  const subs = [...new Set([...failedBySub.keys(), ...refBySub.keys()])].sort((a, b) => {
    const oa = orderOf(a);
    const ob = orderOf(b);
    if (oa !== ob) return oa - ob;
    // unregistered names: first-appearance order within each run, failed first
    const fa = failed.steps.findIndex((s) => s.substage === a);
    const fb = reference.steps.findIndex((s) => s.substage === b);
    return (fa === -1 ? 999 : fa) - (fb === -1 ? 999 : fb);
  });

  const aligned: Array<{ substage: string; failed?: TraceStep; reference?: TraceStep }> = [];
  for (const sub of subs) {
    aligned.push({ substage: sub, failed: failedBySub.get(sub), reference: refBySub.get(sub) });
  }
  // order-differ pre-check: identical substage SETS but different sequence
  const failedSeq = failed.steps.map((s) => s.substage).join("\u0001");
  const refSeq = reference.steps.map((s) => s.substage).join("\u0001");
  const sameSet = failedBySub.size === refBySub.size && [...failedBySub.keys()].every((k) => refBySub.has(k));
  if (sameSet && failedSeq !== refSeq) {
    // position-wise comparison: the first slot where the two sequences disagree
    const len = Math.min(failed.steps.length, reference.steps.length);
    for (let i = 0; i < len; i++) {
      if (failed.steps[i].substage !== reference.steps[i].substage) {
        return {
          divergedAt: failed.steps[i].substage,
          failedStep: failed.steps[i],
          referenceStep: reference.steps[i],
          kind: "order-differ",
        };
      }
    }
  }

  for (const entry of aligned) {
    if (entry.failed && entry.reference) {
      // gate-differ requires BOTH sides to carry a gate verdict — an absent
      // verdict is unknown, not a difference (never guessed)
      const fg = entry.failed.gatePassed;
      const rg = entry.reference.gatePassed;
      if (fg !== undefined && rg !== undefined && fg !== rg) {
        return {
          divergedAt: entry.substage,
          failedStep: entry.failed,
          referenceStep: entry.reference,
          kind: "gate-differ",
        };
      }
      continue;
    }
    // one side lacks the step entirely — the divergence point is whichever
    // side HAS the step (divergedAt names the step, never null)
    const present = entry.failed ?? entry.reference!;
    return {
      divergedAt: present.substage,
      ...(entry.failed ? { failedStep: entry.failed } : {}),
      ...(entry.reference ? { referenceStep: entry.reference } : {}),
      kind: "step-missing",
    };
  }
  return null;
}

// ── Root-cause trigger upgrade ───────────────────────────────────────────

/**
 * Root-cause-anchored trigger: replaces the v5.6.0 threshold-template with a
 * divergence-anchored context (step anchor + reference anchor + finding
 * summary). Still an HONEST state-level statement — never claims token-level
 * causality (ruling #1 wording boundary).
 */
export function buildRootCauseTrigger(
  divergence: TraceDivergence,
  referenceRunId: string,
  findingSummary: string,
): string {
  const step = divergence.divergedAt ?? "<unaligned>";
  return (
    `${step} 步骤后出现差异（对照验收通过的 run ${referenceRunId} 在同一步骤通过；` +
    `state-level first-divergence）：${findingSummary}`
  );
}

// ── Dual gates (design §2.2) ─────────────────────────────────────────────

/**
 * Quality gate: (1) leak check — the reference run's resolution text must NOT
 * appear in the diagnosis context; (2) bloat gate — context over
 * DIAG_PROMPT_MAX_CHARS is truncated KEEPING the divergence neighborhood
 * (caller passes the neighborhood window; truncation marks `[truncated]`).
 * Returns the (possibly truncated) context, or null on leak.
 */
export function passesQualityGate(
  context: string,
  referenceResolution: string,
): { ok: true; context: string } | { ok: false; reason: "leak" } {
  if (referenceResolution && context.includes(referenceResolution)) return { ok: false, reason: "leak" };
  if (context.length <= DIAG_PROMPT_MAX_CHARS) return { ok: true, context };
  const keep = context.slice(0, DIAG_PROMPT_MAX_CHARS);
  return { ok: true, context: `${keep}\n[truncated ${context.length - DIAG_PROMPT_MAX_CHARS} chars]` };
}

export interface ModeStats {
  /** avoidance evidence: hits where the diagnosed problem did not recur. */
  avoided: number;
  hits: number;
}

/**
 * Performance gate (ruling #2): the new diagnostic mode may enable only when
 * its avoidance rate is not below the legacy baseline's. Undefined legacy
 * stats (no baseline yet) → not enabled (conservative).
 */
export function evaluatePerformanceGate(
  enabled: boolean,
  newMode: ModeStats,
  legacyBaseline?: ModeStats,
): boolean {
  if (!enabled) return false;
  const newRate = newMode.hits + newMode.avoided > 0 ? newMode.avoided / (newMode.hits + newMode.avoided) : 0;
  if (!legacyBaseline || legacyBaseline.hits + legacyBaseline.avoided === 0) return false;
  const legacyRate = legacyBaseline.avoided / (legacyBaseline.hits + legacyBaseline.avoided);
  return newRate >= legacyRate;
}

/**
 * Held-out assignment (reproducible): sha256(seed) first byte % 5 === 0 →
 * held-out (≈20%). Same seed always lands in the same bucket.
 */
export function assignHeldOut(seed: string): boolean {
  return createHash("sha256").update(seed).digest()[0] % 5 === 0;
}

/**
 * Degradation warn marker (the MAIN path per §1.1 measurement): emitted by the
 * caller when no qualified reference run exists; legacy clustering proceeds.
 */
export const TRACE_REFERENCE_ABSENT = "trace-reference-absent";
