/**
 * claw-rsi v2.0 — Evolution types.
 *
 * EvoProposal is a separate type from ImprovementProposal (in src/proposer.ts)
 * to avoid collision with the existing proposal structure.
 */

// ---------------------------------------------------------------------------
// Core Evo types
// ---------------------------------------------------------------------------

export type EvoTarget = "mem" | "cog" | "rl" | "harness" | "protocol";

/** All EvoTarget values (runtime enumeration; single source of truth). */
export const EVO_TARGETS: readonly EvoTarget[] = ["mem", "cog", "rl", "harness", "protocol"] as const;

export type EvoAction = "tune" | "replace" | "disable" | "add" | "remove";

export type EvoRisk = "low" | "medium" | "high";

export interface EvoProposal {
  id: string;
  title: string;
  targetModule: EvoTarget;
  action: EvoAction;
  currentValue: number;
  expectedValue: number;
  risk: EvoRisk;
  rationale: string;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Gate names. v6.2.0 E2 (additive): "leakage" is the pre-evaluation critic gate
 * (design §2.3, ruling R4), ordered first in `gates[]`.
 */
export type GateName = "safety" | "plausibility" | "governance" | "leakage";

export interface GateResult {
  gate: GateName;
  passed: boolean;
  reason: string;
}

export interface ValidationResult {
  proposalId: string;
  passed: boolean;
  gates: GateResult[];
  timestamp: number;
}

// ---------------------------------------------------------------------------
// Rollback
// ---------------------------------------------------------------------------

export interface RollbackState {
  proposalId: string;
  preSnapshot: Record<string, number>;
  postSnapshot: Record<string, number>;
  regressed: boolean;
  rolledBackAt: number | null;
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export interface AuditEntry {
  proposalId: string;
  createdAt: number;
  validatedAt: number | null;
  appliedAt: number | null;
  rolledBackAt: number | null;
  validationResult: ValidationResult | null;
  rollbackState: RollbackState | null;
  finalStatus: "pending" | "validated" | "applied" | "rolled_back" | "rejected";
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

/**
 * v6.2.0 E2 (design §2.4, ruling R5 = B2') — a self-contained rejection record:
 * `proposalId` for in-process reads; `component` + `hypothesis` to join with a
 * `CandidateEvidence` row (the E1 six-tuple carries no id field). Gate/reason
 * are the decisive (first-failing) gate's structured code.
 */
export interface CandidateRejection {
  proposalId: string;
  component: ComponentTag;
  hypothesis: string;
  gate: GateName;
  reason: string;
}

export interface EvolveReport {
  proposals: EvoProposal[];
  validated: EvoProposal[];
  rejected: EvoProposal[];
  rollbacks: RollbackState[];
  auditLog: AuditEntry[];
  /**
   * v6.2.0 E2 (additive, gated by `leakageCritic`): structured rejection reasons
   * for every rejected candidate. Key omitted when the flag is off (byte-identical
   * to v6.1.0) or when there are no rejections.
   */
  rejections?: CandidateRejection[];
}

// ---------------------------------------------------------------------------
// v3.0 — Pattern Evolution types
// ---------------------------------------------------------------------------

export type MinedPatternType =
  | "api_usage"
  | "architecture"
  | "code_style"
  | "error_recovery"
  | "config_pattern";

export interface MinedPattern {
  id: string;
  type: MinedPatternType;
  content: string;
  source: string;
  frequency: number;
  confidence: number;
  firstSeen: number;
  lastSeen: number;
}

export interface ExecutionTrajectory {
  id: string;
  project: string;
  session: string;
  stdout: string[];
  files: Record<string, string>;
  errors: Array<{ error: string; context: string }>;
  config: Record<string, unknown>;
  timestamp: number;
}

export interface ProjectResult {
  project: string;
  patternId: string;
  success: boolean;
  appliedAt: number;
  metrics?: Record<string, number>;
}

export interface PatternLibraryConfig {
  jaccardThreshold?: number;
  minFrequency?: number;
  minConfidence?: number;
  minProjects?: number;
  maxPatterns?: number;
}

// ---------------------------------------------------------------------------
// v7 E1 — RRSI component taxonomy + evolution-candidate evidence six-tuple
// (design: docs/design/v7-e1-evidence-six-tuple-design.md §2.1/§2.2)
// ---------------------------------------------------------------------------

/** RRSI component taxonomy tags (closed whitelist). */
export type ComponentTag =
  | "client_tool"
  | "skill"
  | "memory"
  | "subagent"
  | "prompt"
  | "control-flow"
  | "config"
  | "output-plumbing"
  | "context-management";

/** Taxonomy whitelist — single source of truth. */
export const COMPONENT_TAGS: readonly ComponentTag[] = [
  "client_tool",
  "skill",
  "memory",
  "subagent",
  "prompt",
  "control-flow",
  "config",
  "output-plumbing",
  "context-management",
] as const;

/** Consumer-side whitelist guard. */
export function isComponentTag(x: unknown): x is ComponentTag {
  return typeof x === "string" && (COMPONENT_TAGS as readonly string[]).includes(x);
}

/**
 * EvoTarget -> ComponentTag total mapping (design §10-1; conservative default,
 * pending data backfill). rl/harness/protocol are semantic calls flagged for
 * review when E2+ data lands; extend the taxonomy, never re-map existing values.
 */
export const TARGET_TO_COMPONENT: Record<EvoTarget, ComponentTag> = {
  mem: "memory",
  cog: "context-management",
  rl: "control-flow",
  harness: "config",
  protocol: "config",
};

/**
 * Candidate cost delta — same shape as the acceptanceCost slot
 * (null = no real source, never 0).
 */
export interface CandidateCostDelta {
  tokens?: number | null;
  wallClockMs?: number | null;
}

/**
 * Evolution-candidate-level evidence six-tuple (design §2.1).
 *
 * No-fabrication field semantics (design §4):
 *  - component / hypothesis / accepted: always present (construction-guaranteed);
 *  - diffRef: omitted when the candidate has no lineage record;
 *  - scoreDelta: omitted when no measured effect, or the primary key is absent
 *    (never fabricated);
 *  - costDelta: omitted today — no per-candidate cost source exists.
 */
export interface CandidateEvidence {
  component: ComponentTag;
  hypothesis: string;
  diffRef?: string;
  scoreDelta?: number | null;
  costDelta?: CandidateCostDelta | null;
  accepted: boolean;
}
