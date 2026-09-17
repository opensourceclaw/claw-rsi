/**
 * claw-rsi v6.0.0-rc.1 — Meta-policy acceptance gate (design §4; APPROVED).
 *
 * Pure function: evaluates one proposed policy version against the four pieces
 * (evidence / lineage / rollback point / non-degradation) and renders the
 * design's 10-row decision table. No fs, no clock, no execution — every input
 * is injected, so verdicts are reproducible and machine-checkable.
 *
 * Anti-self-certification (design §1): the evidence face is the replay
 * evaluator's fixed evaluation surface ONLY; ProposalScorer scores are never
 * evidence. Non-replayable decision-point diffs make a change unverifiable by
 * replay and can never be machine-approved. β-involved passes are provisional
 * (β is refused calibration — hard constraint c-(ii)).
 */

import { createHash } from "node:crypto";
import { evaluateReplay } from "../replay/evaluator.js";
import type { ReplayCandidate, ReplayEvaluationReport } from "../replay/evaluator.js";
import { NON_REPLAYABLE_DECISION_POINTS } from "../replay/evaluator.js";
import type { AcceptanceCost } from "../diagnostics/budget.js";
import { DECISION_POINT_ID_LIST } from "../replay/types.js";
import type { DecisionPointId } from "../replay/types.js";
import { choiceStringsByPoint, policyIdOf, validatePolicyChoices } from "./policy-registry.js";
import type { PolicyGateVerdict, PolicyVersionRecord, SampleAdequacy } from "./policy-types.js";

/**
 * I-2 (task constraint): the EXPLICIT whitelist of report fields participating
 * in the evidence hash (design §4.1-①). `bestCandidateId` and `warnings` are
 * report-only and MUST NOT influence the hash.
 */
export const POLICY_REPORT_HASH_FIELDS = ["terms", "missing", "candidates", "deltaVsCurrent"] as const;

/** sha256 over the canonical projection of the whitelisted report fields. */
export function reportHashOf(report: ReplayEvaluationReport): string {
  const projection: Record<string, unknown> = {};
  for (const field of POLICY_REPORT_HASH_FIELDS) {
    projection[field] = report[field];
  }
  return createHash("sha256").update(JSON.stringify(projection)).digest("hex");
}

export interface PolicyGateInput {
  /** The proposed version (status "proposed"); evidence.reportHash must be set for a pass. */
  candidate: PolicyVersionRecord;
  /** Id of the currently adopted policy (the report's baseline candidate row). */
  currentPolicyId: string;
  /** All known versions (the candidate's ancestry must resolve inside this set). */
  versions: readonly PolicyVersionRecord[];
  /** The replay report being submitted as evidence. */
  report: ReplayEvaluationReport;
  /** The exact candidate specs used for the report (needed for replay verification). */
  candidates: readonly ReplayCandidate[];
  /** Reproducibility inputs (same face as the report). */
  records: readonly unknown[];
  costRecords?: readonly AcceptanceCost[];
  betas?: { cost?: number; throughput?: number };
  /** Rollback-point metrics (metrics of the pre-change policy); null = missing. */
  baseline: Record<string, number> | null;
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

export function evaluatePolicyChange(input: PolicyGateInput): PolicyGateVerdict {
  const reasons: string[] = [];
  let severity = 0; // 0 admissible, 1 review, 2 rejected
  const raise = (level: 1 | 2, reason: string): void => {
    severity = Math.max(severity, level);
    reasons.push(reason);
  };

  // ── Integrity of the candidate's identity/choices (folded into #1) ──
  // R-1 (review 2026-09-18): malformed NESTED payloads (e.g. a scoring-weights
  // map missing keys) pass isDecisionChoice but fail canonicalization (NaN) —
  // that must REJECT via row #1, never crash the gate. The gate's contract is
  // to render a verdict, not to throw.
  const shape = validatePolicyChoices(input.candidate.choices);
  let idOk = false;
  let idReason: string | undefined;
  if (shape.ok) {
    try {
      idOk = policyIdOf(input.candidate.choices) === input.candidate.id;
    } catch (error) {
      idReason = `canonicalization failed (malformed nested payload): ${
        error instanceof Error ? error.message : String(error)
      }`;
    }
  }

  // ── ②/① Lineage (design §4.1-②) ──
  const byId = new Map(input.versions.map((v) => [v.id, v]));
  const chain: string[] = [input.candidate.id];
  let lineageOk = false;
  let lineageReason: string | undefined;
  if (!shape.ok) {
    lineageReason = `invalid choice set: ${shape.reason}`;
  } else if (idReason !== undefined) {
    lineageReason = idReason;
  } else if (!idOk) {
    lineageReason = "candidate id does not match its content address (π ≠ hash(choices))";
  } else if (input.candidate.parentId === null) {
    lineageReason = "candidate is a lineage root; a policy change must descend from π⁰";
  } else {
    lineageOk = true;
    const seen = new Set<string>([input.candidate.id]);
    let cursor: string | null = input.candidate.parentId;
    while (cursor !== null) {
      if (seen.has(cursor)) {
        lineageOk = false;
        lineageReason = `lineage cycle detected at ${cursor}`;
        break;
      }
      seen.add(cursor);
      chain.push(cursor);
      const record = byId.get(cursor);
      if (!record) {
        lineageOk = false;
        lineageReason = `lineage broken: parent ${cursor} not found among known versions`;
        break;
      }
      cursor = record.parentId;
    }
  }
  if (!lineageOk) raise(2, `#1 lineage: ${lineageReason}`);

  // ── ① Evidence (design §4.1-①; replay verification) ──
  const stated = input.candidate.evidence?.reportHash ?? null;
  const givenHash = reportHashOf(input.report);
  const recomputed = evaluateReplay({
    records: input.records,
    ...(input.costRecords !== undefined ? { costRecords: input.costRecords } : {}),
    candidates: input.candidates,
    currentCandidateId: input.currentPolicyId,
    ...(input.betas !== undefined ? { betas: input.betas } : {}),
  });
  const recomputedHash = reportHashOf(recomputed);
  const recomputable = stated !== null && recomputedHash === stated;
  const evidenceOk = recomputable && givenHash === stated;
  let evidenceReason: string | undefined;
  if (stated === null) evidenceReason = "candidate carries no evidence.reportHash";
  else if (!recomputable) evidenceReason = "report is not reproducible: recomputed hash differs from the stated hash";
  else if (givenHash !== stated) evidenceReason = "submitted report does not match the stated evidence hash";
  if (!evidenceOk) raise(2, `#2 evidence: ${evidenceReason}`);

  // ── ③ Rollback point (design §4.1-③) ──
  const parent = input.candidate.parentId !== null ? byId.get(input.candidate.parentId) : undefined;
  const rollbackOk = input.baseline !== null && Object.keys(input.baseline).length > 0 && parent !== undefined;
  let rollbackReason: string | undefined;
  if (input.baseline === null || Object.keys(input.baseline).length === 0) {
    rollbackReason = "no baseline metrics (rollback point) provided";
  } else if (parent === undefined) {
    rollbackReason = "parent version not found among known versions (cannot restore)";
  }
  if (!rollbackOk) raise(2, `#3 rollback point: ${rollbackReason}`);

  // ── ④ Non-degradation (design §4.1-④ + C-1 caliber) ──
  const currentPolicy = byId.get(input.currentPolicyId);
  const candidateRow = input.report.candidates.find((c) => c.candidateId === input.candidate.id);
  const currentRow = input.report.candidates.find((c) => c.candidateId === input.currentPolicyId);
  // R-1 (review 2026-09-18): a stored CURRENT policy with a malformed nested
  // payload (e.g. a scoring-weights map missing keys) makes choiceStringsByPoint
  // throw (NaN canonicalization). An uncomputable pairwise diff must degrade to
  // #4 (not comparable → review), never crash the gate.
  let diffComputable = currentPolicy !== undefined;
  let diffReason =
    currentPolicy !== undefined ? undefined : "the current policy is not among known versions";
  let unverifiableByReplay: DecisionPointId[] = [];
  if (shape.ok && currentPolicy) {
    try {
      const points: DecisionPointId[] = [];
      const candidatePoints = choiceStringsByPoint(input.candidate.choices);
      const currentPoints = choiceStringsByPoint(currentPolicy.choices);
      for (const point of DECISION_POINT_ID_LIST) {
        if (!NON_REPLAYABLE_DECISION_POINTS.includes(point)) continue;
        if (candidatePoints.get(point) !== currentPoints.get(point)) points.push(point);
      }
      unverifiableByReplay = points;
    } catch {
      diffComputable = false;
      diffReason = "the pairwise diff could not be computed (malformed nested payload in the compared policies)";
    }
  }
  const comparable =
    diffComputable &&
    candidateRow !== undefined &&
    currentRow !== undefined &&
    candidateRow.v !== null &&
    currentRow.v !== null;
  const deltaVsCurrent =
    comparable && candidateRow && currentRow ? round6((candidateRow.v as number) - (currentRow.v as number)) : null;
  const betaFreeMargin =
    candidateRow && currentRow && candidateRow.quality !== null && currentRow.quality !== null
      ? round6(candidateRow.quality - currentRow.quality)
      : null;

  // C-1 caliber: structural floor reads n_eval; the statistical tier is registered
  // as { n_eval ≥ MIN_EVAL, n_raw ≥ MIN_RAW } with values deliberately NOT invented
  // (same discipline as β) — hence "uncalibrated" while thresholds are unregistered.
  const nEval = input.report.terms.quality.evaluated;
  const nRaw = input.report.terms.quality.evaluated + input.report.terms.quality.excluded;
  const sampleAdequacy: SampleAdequacy = nEval === 0 ? "insufficient" : "uncalibrated";
  // Implementation-period correction to the approved table's #9/#10 inequality
  // (flagged in the receipt): β-independence means the β-FREE margin alone
  // accounts for the whole claimed delta (betaFreeMargin >= deltaVsCurrent).
  // The literal `betaFreeMargin < 0` could never fire for the current
  // evaluator (the quality face is candidate-independent → margin 0), which
  // would leave throughput-driven passes unflagged — contradicting hard
  // constraint c-(ii)「改善依赖 β 项的策略变更 → provisional + 人工可审」.
  const provisional = deltaVsCurrent !== null && betaFreeMargin !== null && betaFreeMargin < deltaVsCurrent;

  let nonDegradationReason: string | undefined;
  if (!comparable) {
    nonDegradationReason = `not comparable: ${
      diffComputable ? "candidate/current rows missing from the report, or V is null" : diffReason
    } (not-determinable ≠ pass)`;
    raise(1, `#4 non-degradation: ${nonDegradationReason}`);
  }
  if (unverifiableByReplay.length > 0) {
    raise(
      1,
      `#5 non-degradation: diffs on non-replayable decision points (${unverifiableByReplay.join(", ")}) cannot be proven by replay`,
    );
  }
  if (sampleAdequacy === "insufficient") {
    raise(2, "#6 sample: no effect-carrying evidence (n_eval = 0) — insufficient, hard reject");
  } else if (sampleAdequacy === "uncalibrated") {
    raise(1, "#7 sample: adequacy thresholds uncalibrated — cannot auto-admit (never a pass)");
  }
  if (comparable && deltaVsCurrent !== null && deltaVsCurrent < 0) {
    raise(2, `#8 non-degradation: V degrades vs current policy (delta = ${deltaVsCurrent})`);
  }
  if (comparable && deltaVsCurrent !== null && deltaVsCurrent >= 0 && provisional) {
    nonDegradationReason = `pass relies on uncalibrated β terms (β-free margin ${betaFreeMargin} < delta ${deltaVsCurrent})`;
    raise(1, `#9 non-degradation: ${nonDegradationReason} — provisional`);
  }

  const decision: PolicyGateVerdict["decision"] =
    severity === 2 ? "rejected" : severity === 1 ? "requires-human-review" : "admissible";

  return {
    policyId: input.candidate.id,
    parentId: input.candidate.parentId,
    pieces: {
      evidence: {
        ok: evidenceOk,
        reportHash: stated,
        recomputable,
        ...(evidenceReason !== undefined ? { reason: evidenceReason } : {}),
      },
      lineage: {
        ok: lineageOk,
        chain,
        ...(lineageReason !== undefined ? { reason: lineageReason } : {}),
      },
      rollbackPoint: {
        ok: rollbackOk,
        baseline: input.baseline,
        ...(rollbackReason !== undefined ? { reason: rollbackReason } : {}),
      },
      nonDegradation: {
        comparable,
        deltaVsCurrent,
        betaFreeMargin,
        unverifiableByReplay,
        provisional,
        sampleAdequacy,
        ...(nonDegradationReason !== undefined ? { reason: nonDegradationReason } : {}),
      },
    },
    decision,
    reasons,
  };
}
