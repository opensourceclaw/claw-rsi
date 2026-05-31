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

export interface GateResult {
  gate: "safety" | "plausibility" | "governance";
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

export interface EvolveReport {
  proposals: EvoProposal[];
  validated: EvoProposal[];
  rejected: EvoProposal[];
  rollbacks: RollbackState[];
  auditLog: AuditEntry[];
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
