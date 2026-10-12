/**
 * claw-rsi v6.5.0 — repeatable-evaluation baseline harness: bootstrap calibrator.
 *
 * Turns the DESIGN constant δ (`NOISE_FLOOR_DELTA = 0.02`) into a resample-model
 * estimate: resample a FIXED history window n times, re-run the PURE replay
 * evaluator (β frozen), and take the spread of the resulting V distribution.
 *
 * HONESTY (design §2.3, ruling R1): the output is SYNTHETIC-MODEL noise
 * (`calibrationSource: "resample-model"`), NEVER observed noise. A perturbation
 * may only change WHICH existing observations are drawn — never what they mean
 * (task / caliber / β / semantics frozen; design §2.4).
 *
 * PURE MODULE: no fs / no child_process / no Date / no Math.random / no
 * process.env. Determinism is by construction — a fixed seedSet yields a
 * byte-identical δ (ruling R3/§2.5). Ledger I/O lives in calibration-ledger.ts.
 *
 * design: docs/design/baseline-harness-design.md
 * rulings: inbox/inbox-design-review/friday-designreview-baselineharness-20261013.md
 */

import type { AcceptanceCost } from "../diagnostics/budget.js";
import { evaluateReplay } from "./evaluator.js";
import type { CostCaliber, ReplayCandidate } from "./evaluator.js";

// ---------------------------------------------------------------------------
// §4 constant face — all "conservative default, pending data backfill"
// ---------------------------------------------------------------------------

/**
 * n — resample count. Replay evaluation is a pure function with zero execution
 * cost (ms-scale), so a large n is cheap. Conservative default, pending data backfill.
 */
export const CALIBRATION_N_DEFAULT = 1000;

/**
 * Block length for the primary block bootstrap (design §2.3, ruling R2). The
 * history is a time series; plain (i.i.d.) bootstrap underestimates variance
 * under autocorrelation, so a block resample preserving short-range dependence
 * is the primary face and plain is a sensitivity control. Conservative default.
 */
export const CALIBRATION_BLOCK_LENGTH_DEFAULT = 5;

/**
 * Fixed seedSet base (ruling R3/§2.5): the calibration PROCESS itself must be
 * reproducible — same seedSet ⇒ byte-identical δ. NOT a measured value; a caller
 * may override for sensitivity runs.
 */
export const CALIBRATION_SEED_DEFAULT = 0x9e3779b9;

/**
 * Minimum samples required to emit a calibration estimate for a caliber (ruling
 * R6). Below it the caliber is recorded `insufficient` and the DESIGN constant +
 * degraded behavior is kept. Conservative default, pending data backfill.
 */
export const CALIBRATION_MIN_SAMPLES = 30;

/** Resample-model provenance tag — synthetic-model noise, never observed noise (ruling R1). */
export const RESAMPLE_MODEL_SOURCE = "resample-model" as const;
/** Observed provenance tag — the only source that clears `deltaCalibrated` (ruling R1). */
export const OBSERVED_SOURCE = "observed" as const;

export type CalibrationSource = typeof RESAMPLE_MODEL_SOURCE | typeof OBSERVED_SOURCE;

// ---------------------------------------------------------------------------
// Deterministic PRNG (inlined — zero new dependencies, ruling §4.3)
// ---------------------------------------------------------------------------

/** mulberry32 — small, deterministic, seedable. Fixed seedSet ⇒ reproducible draws. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Resampling (design §2.4 — only WHICH observations are drawn may change)
// ---------------------------------------------------------------------------

/** Plain (i.i.d.) bootstrap: draw `items.length` records with replacement. */
export function resamplePlain<T>(items: readonly T[], rng: () => number): T[] {
  const n = items.length;
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(items[Math.floor(rng() * n)]);
  return out;
}

/**
 * Block bootstrap: draw ceil(n/blockLength) contiguous blocks with replacement
 * and concatenate, truncated to the original length. Preserves short-range
 * dependence (ruling R2 — the primary face).
 */
export function resampleBlock<T>(items: readonly T[], blockLength: number, rng: () => number): T[] {
  const n = items.length;
  const len = Math.max(1, Math.floor(blockLength));
  const blocks = Math.max(1, Math.ceil(n / len));
  const out: T[] = [];
  for (let b = 0; b < blocks; b++) {
    const start = Math.floor(rng() * n);
    for (let k = 0; k < len; k++) out.push(items[(start + k) % n]);
  }
  return out.slice(0, n);
}

// ---------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

function mean(xs: readonly number[]): number {
  let sum = 0;
  for (const x of xs) sum += x;
  return xs.length > 0 ? sum / xs.length : 0;
}

/** Sample standard deviation (n−1 denominator). <2 points ⇒ 0. */
function sampleStd(xs: readonly number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const m = mean(xs);
  let acc = 0;
  for (const x of xs) acc += (x - m) * (x - m);
  return Math.sqrt(acc / (n - 1));
}

/** Linear-interpolation quantile over an ascending-sorted array (deterministic). */
function quantile(sorted: readonly number[], q: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0];
  const pos = q * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  const frac = pos - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

export interface SpreadStat {
  /** Sample standard deviation of the resampled V distribution. */
  std: number;
  /** Half the 5–95 percentile band: (p95 − p5) / 2. */
  quantileBand: number;
  /** max(std, quantileBand) — conservative "wide over narrow" (ruling R3). */
  spread: number;
}

function spreadOf(values: readonly number[]): SpreadStat {
  if (values.length === 0) return { std: 0, quantileBand: 0, spread: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const std = sampleStd(values);
  const quantileBand = (quantile(sorted, 0.95) - quantile(sorted, 0.05)) / 2;
  return { std: round6(std), quantileBand: round6(quantileBand), spread: round6(Math.max(std, quantileBand)) };
}

/** Conservative max across candidates: std / quantileBand / spread each taken independently (ruling R3 — wide over narrow). */
function aggregateSpread(vs: ReadonlyMap<string, readonly number[]>): SpreadStat {
  let std = 0;
  let quantileBand = 0;
  let spread = 0;
  for (const values of vs.values()) {
    const s = spreadOf(values);
    if (s.std > std) std = s.std;
    if (s.quantileBand > quantileBand) quantileBand = s.quantileBand;
    if (s.spread > spread) spread = s.spread;
  }
  return { std, quantileBand, spread };
}

// ---------------------------------------------------------------------------
// Calibrator (design §2.5)
// ---------------------------------------------------------------------------

export interface CalibrationInput {
  /** Fixed history window (raw records; the evaluator validates). */
  records: readonly unknown[];
  /** Acceptance-cost records (budget.ts face) for ONE caliber — never mixed. */
  costRecords?: readonly AcceptanceCost[];
  candidates: readonly ReplayCandidate[];
  currentCandidateId?: string;
  /** β is FROZEN across resamples (design §2.4 — β jitter is an illegal perturbation). */
  betas?: { cost?: number; throughput?: number };
  n?: number;
  blockLength?: number;
  seed?: number;
}

export interface CalibrationResult {
  calibrationSource: typeof RESAMPLE_MODEL_SOURCE;
  n: number;
  blockLength: number;
  seedSet: number;
  window: { size: number };
  costCaliber: CostCaliber;
  /** Primary (block bootstrap) spread, conservative max across candidates. */
  blockSpread: SpreadStat;
  /** Sensitivity control (plain bootstrap) spread, conservative max across candidates (ruling R2). */
  plainSpread: SpreadStat;
  /** δ_calib = max over both sampling methods and both metrics (conservative, rulings R2/R3). */
  deltaCalib: number;
}

function detectCaliber(costRecords: readonly AcceptanceCost[]): CostCaliber {
  if (costRecords.length === 0) return null;
  const allHaveTokens = costRecords.every(
    (record) => typeof record.tokens === "number" && Number.isFinite(record.tokens),
  );
  return allHaveTokens ? "host-tokens" : "rsi-native";
}

function collectVs(
  records: readonly unknown[],
  input: CalibrationInput,
  n: number,
  seed: number,
  blockLength: number,
  useBlock: boolean,
): Map<string, number[]> {
  const byCandidate = new Map<string, number[]>();
  if (records.length === 0) return byCandidate;
  const rng = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const window = useBlock
      ? resampleBlock(records, blockLength, rng)
      : resamplePlain(records, rng);
    const report = evaluateReplay({
      records: window,
      costRecords: input.costRecords,
      candidates: input.candidates,
      currentCandidateId: input.currentCandidateId,
      betas: input.betas,
    });
    for (const score of report.candidates) {
      if (score.v === null) continue;
      const bucket = byCandidate.get(score.candidateId);
      if (bucket === undefined) byCandidate.set(score.candidateId, [score.v]);
      else bucket.push(score.v);
    }
  }
  return byCandidate;
}

/**
 * Calibrate δ by resampling the fixed history window (design §2.5). Block
 * bootstrap is primary; plain bootstrap is the sensitivity control (ruling R2);
 * δ = max of both methods' conservative spreads (ruling R3). Deterministic:
 * same input + same seed ⇒ byte-identical result.
 */
export function calibrateReplay(input: CalibrationInput): CalibrationResult {
  const n = Math.max(1, Math.floor(input.n ?? CALIBRATION_N_DEFAULT));
  const blockLength = Math.max(1, Math.floor(input.blockLength ?? CALIBRATION_BLOCK_LENGTH_DEFAULT));
  const seed = input.seed ?? CALIBRATION_SEED_DEFAULT;

  const plainVs = collectVs(input.records, input, n, seed, blockLength, false);
  const blockVs = collectVs(input.records, input, n, seed + 1, blockLength, true);

  const plainSpread = aggregateSpread(plainVs);
  const blockSpread = aggregateSpread(blockVs);
  const deltaCalib = round6(Math.max(plainSpread.spread, blockSpread.spread));

  return {
    calibrationSource: RESAMPLE_MODEL_SOURCE,
    n,
    blockLength,
    seedSet: seed,
    window: { size: input.records.length },
    costCaliber: detectCaliber(input.costRecords ?? []),
    blockSpread,
    plainSpread,
    deltaCalib,
  };
}
