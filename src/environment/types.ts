/**
 * claw-rsi S4-M1 — Environment abstraction types (design §1/§3/§6,
 * design-review APPROVED 2026-10-19 with five rulings).
 *
 * The Environment interface has three faces — task supply, measure, recovery —
 * and is deliberately environment-agnostic: contrast building, effect labelling,
 * run-ledger writes and admission stay in the orchestrator. Only the lifecycle
 * and measurement I/O belong here.
 *
 * Governance red lines (design §8):
 *  - no autonomyLevel field/switch anywhere;
 *  - task supply carries NO permissions (runtime guard below);
 *  - recovery covers data primitives only (no fault-recovery engine);
 *  - the cost gate is an interface slot with a disabled default.
 */

import type { CandidatePayload } from "../sandbox/payload.js";

// ---------------------------------------------------------------------------
// §1 — Identity, regimes, capabilities
// ---------------------------------------------------------------------------

export type EnvironmentKind = "workspace" | "container" | "actions-runner" | "benchmark";

export interface EnvironmentCapabilities {
  readonly taskSupply: boolean;
  readonly pairedMeasure: boolean;
  readonly recovery: ReadonlyArray<RecoveryScope>;
  readonly costMetering: "none" | "wall-clock" | "host-tokens";
  /** Isolation strength: worktree < container < external process. */
  readonly isolation: "worktree" | "container" | "external";
  readonly regimes: boolean;
}

export interface RegimeLabel {
  /** Stable regime id, e.g. `coding/typescript`. */
  readonly id: string;
  readonly source: "declared" | "derived";
  /** Derived labels only; declared labels omit it (no fabricated confidence). */
  readonly confidence?: number;
}

export interface RevealStamp {
  /** Epoch ms at which the evaluation signal genuinely became available. */
  readonly at: number;
  /** Basis note, e.g. `test-result-committed` / `market-resolved`. */
  readonly basis: string;
}

// ---------------------------------------------------------------------------
// §1 — Face 1: task supply
// ---------------------------------------------------------------------------

/**
 * A task envelope. Deliberately has NO permission/grant/credential fields: task
 * supply must not carry authority (design §6/§8). Credentials live in the
 * environment configuration, injected by the host — never in a task.
 */
export interface TaskEnvelope<TInput = unknown> {
  readonly taskId: string;
  readonly input: TInput;
  readonly regime: RegimeLabel | null;
  readonly reveal: RevealStamp | null;
  readonly difficulty?: number;
  readonly origin: { readonly source: string; readonly ref: string };
}

export interface TaskQuery {
  readonly limit: number;
  /** Only tasks with `reveal.at <= notBefore` (temporal-reveal gate). */
  readonly notBefore?: number;
  readonly regime?: string;
}

export interface TaskSupplyFace {
  nextTasks(query: TaskQuery): Promise<TaskEnvelope[]>;
}

/**
 * Forbidden permission-bearing keys. Matching is case-insensitive and recursive
 * over the whole envelope, so a credential cannot ride along inside `input`.
 */
export const TASK_FORBIDDEN_PERMISSION_KEYS: readonly string[] = [
  "permissions",
  "grants",
  "credentials",
  "secrets",
  "token",
  "apikey",
];

/**
 * Hard guard: throws when the envelope carries any forbidden permission key.
 * Call at every task-supply ingress. False positives are accepted by design —
 * a task that needs a credential-shaped field must be reshaped by the source.
 */
export function assertTaskCarriesNoPermissions(task: TaskEnvelope): void {
  const forbidden = new Set(TASK_FORBIDDEN_PERMISSION_KEYS);
  const walk = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      value.forEach((entry, i) => walk(entry, `${path}[${i}]`));
      return;
    }
    if (value === null || typeof value !== "object") return;
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (forbidden.has(key.toLowerCase())) {
        throw new RangeError(
          `task envelope carries forbidden permission key at ${path}.${key} — task supply must not carry permissions`,
        );
      }
      walk(entry, `${path}.${key}`);
    }
  };
  walk(task, "$");
}

// ---------------------------------------------------------------------------
// §1 — Face 2: measure
// ---------------------------------------------------------------------------

export interface PrepareInput {
  readonly runId: string;
  readonly base:
    | { readonly kind: "sha"; readonly sha: string }
    | { readonly kind: "image"; readonly image: string };
  /** Same contract as the existing CandidatePayload (reused, not rebuilt). */
  readonly candidate?: CandidatePayload;
  readonly profile: HarnessProfile;
}

export interface MeasureHandle {
  readonly runId: string;
  readonly envId: string;
  readonly profileRef: string;
  /** Opaque reference — no host absolute path is promised. */
  readonly workDirRef: string;
}

export interface MeasureSpec {
  /** Workspace uses the `{jsonOutputFile}` token contract. */
  readonly command: string;
  readonly timeoutMs: number;
  /** k trials; `k > 1` yields `Measurement.repeatSamples` for δ_observed (S3). */
  readonly repeats: number;
  readonly artifacts: {
    readonly jsonOutputFile?: string;
    readonly coverageSummaryFile?: string;
  };
  readonly primaryMetric: string;
  readonly metricSchema: ReadonlyArray<{
    readonly key: string;
    readonly direction: "lower" | "higher";
  }>;
}

export interface MeasureRequest {
  readonly task: TaskEnvelope;
  readonly spec: MeasureSpec;
  readonly side: "reference" | "candidate";
}

export interface Measurement {
  readonly taskId: string;
  readonly runId: string;
  readonly envId: string;
  readonly profileRef: string;
  readonly regime: RegimeLabel | null;
  /** null = no source; never filled with 0. Median across repeats when k > 1. */
  readonly metrics: Readonly<Record<string, number>> | null;
  /**
   * S3 (additive) — per-metric samples when `repeats > 1` (the δ_observed
   * source). Absent for a single measurement (never fabricated).
   */
  readonly repeatSamples?: Readonly<Record<string, ReadonlyArray<number>>>;
  readonly cost: {
    readonly wallClockMs: number;
    /** null = no source (E1 discipline). */
    readonly tokens: number | null;
    readonly caliber: "rsi-native" | "host-tokens" | null;
  };
  /** Trajectory ledger ref (four-layer §4 consumer); null when no source. */
  readonly traceRef: string | null;
  readonly outcome: "measured" | "failed";
  readonly error?: string;
  readonly measuredAt: number;
  readonly revealAt: number | null;
}

export interface MeasureFace {
  prepare(input: PrepareInput): Promise<MeasureHandle>;
  applyCandidate(handle: MeasureHandle, candidate: CandidatePayload): Promise<void>;
  measure(handle: MeasureHandle, request: MeasureRequest): Promise<Measurement>;
  teardown(handle: MeasureHandle): Promise<void>;
}

// ---------------------------------------------------------------------------
// §1 — Face 3: recovery (data primitives only)
// ---------------------------------------------------------------------------

export type RecoveryScope = "workdir" | "profile-store" | "ledger-snapshot";

export interface RecoveryPoint {
  readonly id: string;
  readonly envId: string;
  readonly scope: RecoveryScope;
  readonly ref: string;
  readonly createdAt: number;
}

export interface RestoreResult {
  readonly restored: boolean;
  readonly scope: RecoveryScope;
  readonly pointId: string;
  readonly detail?: string;
}

export interface RecoveryFace {
  snapshot(scope: RecoveryScope): Promise<RecoveryPoint>;
  restore(point: RecoveryPoint): Promise<RestoreResult>;
}

// ---------------------------------------------------------------------------
// §1 — Composition
// ---------------------------------------------------------------------------

export interface Environment {
  readonly id: string;
  readonly kind: EnvironmentKind;
  capabilities(): EnvironmentCapabilities;
  readonly tasks: TaskSupplyFace;
  readonly measure: MeasureFace;
  readonly recovery: RecoveryFace;
}

// ---------------------------------------------------------------------------
// §3 — Harness profiles + routing (AAH lesson)
// ---------------------------------------------------------------------------

export type SurfaceKind = "contract" | "skill" | "action" | "trajectory";

export interface HarnessProfile {
  readonly profileId: string;
  readonly version: string;
  readonly contentHash: string;
  /**
   * S4-M3 (additive) — regime ids this profile serves (routing labels). Absent
   * ⇒ no regime claim; routing falls back to the default profile.
   */
  readonly regimeTags?: ReadonlyArray<string>;
  readonly surfaces: {
    readonly contract: {
      readonly directives: ReadonlyArray<{ id: string; text: string; origin: string }>;
    };
    readonly skill: {
      readonly skills: ReadonlyArray<{ cardId: string; version: string; applicability: string }>;
    };
    readonly action: {
      readonly validators: ReadonlyArray<{
        id: string;
        schemaRef: string;
        policy: "block" | "normalize";
      }>;
    };
    readonly trajectory: {
      readonly monitors: ReadonlyArray<{
        id: string;
        detector: "repeat" | "stagnation" | "budget";
        budget?: number;
      }>;
    };
  };
  readonly provenance: {
    readonly originRuns: ReadonlyArray<string>;
    readonly evidenceRefs: ReadonlyArray<string>;
    readonly createdAt: number;
  };
}

export interface ProfileSummary {
  /** `profileId@version`. */
  readonly profileRef: string;
  readonly contentHash: string;
  readonly regimeTags: ReadonlyArray<string>;
}

export interface ProfileRegistry {
  /** Immutable: registering the same profileId@version twice must be rejected. */
  register(profile: HarnessProfile): void;
  get(profileId: string, version: string): HarnessProfile | null;
  list(): ReadonlyArray<ProfileSummary>;
}

export interface ProfileRouter {
  /** Minimal routing seam; agentic routing is explicitly out of S4. */
  route(task: TaskEnvelope, profiles: ReadonlyArray<ProfileSummary>): Promise<string>;
}

// ---------------------------------------------------------------------------
// §6 — Cost gate interface slot (RRSI §1.2 F)
// ---------------------------------------------------------------------------

/**
 * First version is wall-clock only (design-review ruling 5); `tokens` stays
 * null rather than 0 when the host provides no source. Cross-caliber
 * comparison is deferred until host token reporting matures.
 */
export interface CostGateInput {
  readonly deltaS: number;
  /** Relative cost change (Ĉ′−Ĉ)/Ĉ, wall-clock caliber in v1. */
  readonly deltaCost: number;
  /** Beta0: tolerated cost with no gain. */
  readonly beta0: number;
  /** Beta1: cost percentage exchangeable per unit of gain. */
  readonly beta1: number;
}

export type CostGateDecision =
  | { readonly admitted: true; readonly reason: "within-envelope" | "disabled" }
  | { readonly admitted: false; readonly reason: "cost-exceeds"; readonly excess: number };

export interface CostGate {
  evaluate(input: CostGateInput): CostGateDecision;
}

/** Default interface slot: disabled, always passes. Enabling is an S3 decision. */
export const DISABLED_COST_GATE: CostGate = {
  evaluate: () => ({ admitted: true, reason: "disabled" }),
};

// ---------------------------------------------------------------------------
// Measurement equivalence (design-review ruling 2)
// ---------------------------------------------------------------------------

export type MetricKind = "integer" | "continuous" | "coverage";

export type MetricComparison = "equal" | "within-tolerance" | "mismatch" | "not-comparable";

/** Default relative tolerance for continuous metrics (±2%). */
export const EQUIVALENCE_TOLERANCE_DEFAULT = 0.02;

/**
 * Compare one metric across environments (conformance only — never a runtime
 * scoring rule):
 *  - integer counts must match exactly;
 *  - continuous metrics may declare a relative tolerance (default ±2%);
 *  - coverage is NOT comparable across environments (toolchain differences are
 *    part of the environment itself).
 */
export function compareMetric(
  kind: MetricKind,
  reference: number,
  candidate: number,
  relativeTolerance: number = EQUIVALENCE_TOLERANCE_DEFAULT,
): MetricComparison {
  if (!Number.isFinite(reference) || !Number.isFinite(candidate)) return "not-comparable";
  if (kind === "coverage") return "not-comparable";
  if (reference === candidate) return "equal";
  if (kind === "integer") return "mismatch";
  if (!Number.isFinite(relativeTolerance) || relativeTolerance < 0) return "mismatch";
  const base = Math.abs(reference);
  if (base === 0) return "mismatch";
  return Math.abs(candidate - reference) <= base * relativeTolerance
    ? "within-tolerance"
    : "mismatch";
}
