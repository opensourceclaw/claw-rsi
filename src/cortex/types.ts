/**
 * Shared types for cortex modules.
 *
 * v1.1 — extracted shared types (FailureTrend, FailureSeverityLevel)
 *        and TypedFailureSignal for neoclaw bridge integration.
 */

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

export type FailureTrend = "up" | "down" | "stable";
export type FailureSeverityLevel = "low" | "medium" | "high" | "critical";

// ---------------------------------------------------------------------------
// Typed Failure Signal (neoclaw-compatible)
// ---------------------------------------------------------------------------

export interface TypedFailureSignal {
  /** Failure type (e.g. "timeout", "routing_miss") */
  type: string;
  /** Severity level */
  severity: FailureSeverityLevel;
  /** Source system (e.g. "neoclaw") */
  source: string;
  /** Optional agent identifier */
  agentId?: string;
  /** Event timestamp (ms) */
  timestamp: number;
  /** Optional context metadata */
  context?: Record<string, unknown>;
}
