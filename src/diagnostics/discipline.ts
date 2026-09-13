/**
 * claw-rsi v5.7.0 (T3+T4) — six-dimension acceptance checklist (Era of
 * Experience mechanism) + operator discipline (Metan: pinned operators,
 * convergence-bounded scheduling).
 *
 * T3: every card / constitution / improvement proposal passing through
 * propose→verify carries a SixDimChecklist — each dimension is either a value
 * (number/reference) or the literal "insufficient". Missing keys REJECT the
 * verify-pass (`T3-sixdim-incomplete`); "insufficient" is always legal (never
 * guessed).
 *
 * T4: OPERATOR_VERSION pins the observe→analyze→propose→verify loop. Operator
 * file hashes are compared against a committed baseline; a mismatch is
 * fail-closed UNLESS a constitution-approval reference accompanies the upgrade
 * (review supplemental #1 — an approved upgrade must not deadlock the loop;
 * the reference is recorded and the baseline refresh is the approval's
 * follow-up step).
 */
import { createHash } from "node:crypto";

// ── T3: six-dimension checklist ──────────────────────────────────────────

export const SIX_DIM_KEYS = [
  "heldOutGain",
  "backwardRetention",
  "improvementEfficiency",
  "pathAttribution",
  "longitudinalStability",
  "safetyNonRegression",
] as const;

export type SixDimKey = (typeof SIX_DIM_KEYS)[number];

/** Each dimension: a value (any string form incl. numbers) or "insufficient". */
export type SixDimChecklist = Partial<Record<SixDimKey, string>>;

export const INSUFFICIENT = "insufficient";

export interface SixDimValidation {
  ok: boolean;
  missing: SixDimKey[];
  /** "insufficient" dimensions — legal, surfaced for reporting (never guessed). */
  insufficient: SixDimKey[];
}

/** Verify-gate check: every key present and non-empty (value or "insufficient"). */
export function validateSixDim(checklist: SixDimChecklist | undefined): SixDimValidation {
  const missing: SixDimKey[] = [];
  const insufficient: SixDimKey[] = [];
  for (const key of SIX_DIM_KEYS) {
    const v = checklist?.[key];
    if (typeof v !== "string" || v.trim().length === 0) missing.push(key);
    else if (v.trim() === INSUFFICIENT) insufficient.push(key);
  }
  return { ok: missing.length === 0, missing, insufficient };
}

/**
 * Cross-repo field alignment (design-review supplemental #2 — BIDIRECTIONAL
 * source lock): these rsi checklist dimensions correspond to mem v7.8.0's
 * `CardEffectiveness.lifecycle` fields by SAME NAME. The rsi-side lock lives
 * in tests (asserts the mem design document names them); the mem-side lock
 * lands with mem v7.8.0 implementation — either side renaming turns both CIs
 * red.
 */
export const MEM_LIFECYCLE_ALIGNED_FIELDS = {
  longitudinalStability: "stableRuns",
  backwardRetention: "backwardRetention",
  pathAttribution: "pathAttribution",
} as const;

// ── T4: operator discipline ──────────────────────────────────────────────

/** Pinned loop version (Metan fixed-operator mechanism). Bumped only via constitution evolution. */
export const OPERATOR_VERSION = "rsi-loop/1.0.0";

/** The four loop operators whose file hashes are pinned. */
export const OPERATOR_FILES = [
  "src/analyzer.ts",
  "src/reflect-stage.ts",
  "src/proposer.ts",
  "src/verifier.ts",
] as const;

export type OperatorHashes = Record<string, string>;

/** sha256 of file contents (caller reads files; keeps this module sync-free). */
export function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export interface OperatorIntegrityResult {
  ok: boolean;
  /** set when ok with a constitution approval reference (approved upgrade path). */
  upgraded?: { approvalRef: string; changedFiles: string[] };
  changedFiles?: string[];
  reason?: string;
}

/**
 * Fail-closed integrity check against the pinned baseline. A mismatch is an
 * implicit operator change → rejected UNLESS `approval.ref` (constitution
 * approval) accompanies it — then the upgrade is admitted WITH the reference
 * recorded (supplemental #1: no deadlock after a legitimate approval), and the
 * caller MUST refresh the baseline in the same approved change.
 */
export function assertOperatorIntegrity(
  current: OperatorHashes,
  baseline: OperatorHashes,
  approval?: { ref: string },
): OperatorIntegrityResult {
  const changed = OPERATOR_FILES.filter((f) => (current[f] ?? "") !== (baseline[f] ?? ""));
  if (changed.length === 0) return { ok: true };
  if (approval && approval.ref.trim()) {
    return { ok: true, upgraded: { approvalRef: approval.ref, changedFiles: [...changed] } };
  }
  return {
    ok: false,
    changedFiles: changed,
    reason:
      `operator files changed without constitution approval: ${changed.join(", ")} — ` +
      `pin is ${OPERATOR_VERSION}; route the change through evolution (proposal + approval) ` +
      `and refresh operator-baseline within it`,
  };
}

/** Convenience: build the baseline snapshot from file contents. */
export function buildBaseline(contents: Record<string, string>): OperatorHashes {
  const out: OperatorHashes = {};
  for (const f of OPERATOR_FILES) if (contents[f] !== undefined) out[f] = hashContent(contents[f]);
  return out;
}

// ── T4: convergence-bounded scheduling (Metan) ──────────────────────────

/** Consecutive no-effective-output rounds before pausing (待校准). */
export const CONVERGENCE_WINDOW = 3;

export interface RoundOutcome {
  /** true = the round produced ≥1 effective (verify-passed, non-duplicate) card/proposal. */
  effective: boolean;
}

export interface ConvergenceState {
  paused: boolean;
  /** last round index (0-based) with an effective output; undefined if none ever. */
  lastEffectiveRound?: number;
  consecutiveIdleRounds: number;
}

/**
 * Convergence-bounded stop: pause after CONVERGENCE_WINDOW consecutive rounds
 * without effective output — no fixed round count. New signals simply resume
 * the caller's loop (the check is stateless over the provided history).
 */
export function convergeCheck(history: readonly RoundOutcome[]): ConvergenceState {
  let consecutiveIdle = 0;
  let lastEffectiveRound: number | undefined;
  for (let i = 0; i < history.length; i++) {
    if (history[i].effective) {
      consecutiveIdle = 0;
      lastEffectiveRound = i;
    } else {
      consecutiveIdle++;
    }
  }
  return {
    paused: consecutiveIdle >= CONVERGENCE_WINDOW,
    ...(lastEffectiveRound !== undefined ? { lastEffectiveRound } : {}),
    consecutiveIdleRounds: consecutiveIdle,
  };
}
