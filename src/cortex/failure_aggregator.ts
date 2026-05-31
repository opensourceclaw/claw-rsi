/**
 * Failure Aggregator — aggregates failure signals across sessions.
 *
 * Pure-logic module (no external deps).  Accepts typed failure signals
 * and produces a ranked frequency report + trend analysis.
 *
 * v1.0 — simple heuristic aggregation, no LLM.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FailureTrend = "up" | "down" | "stable";

export interface FailureSignal {
  /** Failure type / category label */
  type: string;
  /** Occurrence count in the reporting window */
  count: number;
  /** Direction of the count trend vs previous window */
  trend: FailureTrend;
  /** Optional severity hint */
  severity?: "low" | "medium" | "high" | "critical";
}

export interface AggregatedFailure {
  /** Failure type */
  type: string;
  /** Total count across all sessions */
  totalCount: number;
  /** Number of sessions reporting this failure */
  sessionCount: number;
  /** Predominant trend */
  trend: FailureTrend;
  /** Aggregated severity (highest reported) */
  maxSeverity: "low" | "medium" | "high" | "critical";
  /** Frequency rank (1 = most frequent) */
  rank: number;
}

export interface AggregationReport {
  /** All aggregated failures, sorted by totalCount descending */
  failures: AggregatedFailure[];
  /** Total number of distinct failure types */
  totalTypes: number;
  /** Total failure occurrences across all types */
  totalOccurrences: number;
  /** Number of types with upward trend */
  trendingUp: number;
  /** Top-N recommendations based on frequency + severity */
  topIssues: string[];
  /** Timestamp of this aggregation */
  timestamp: number;
}

// ---------------------------------------------------------------------------
// Severity weights for prioritisation
// ---------------------------------------------------------------------------

const SEVERITY_WEIGHT: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function maxSeverity(
  a: "low" | "medium" | "high" | "critical",
  b: "low" | "medium" | "high" | "critical",
): "low" | "medium" | "high" | "critical" {
  return (SEVERITY_WEIGHT[a] >= SEVERITY_WEIGHT[b]) ? a : b;
}

function predominantTrend(trends: FailureTrend[]): FailureTrend {
  const up = trends.filter((t) => t === "up").length;
  const down = trends.filter((t) => t === "down").length;
  if (up > down) return "up";
  if (down > up) return "down";
  return "stable";
}

// ---------------------------------------------------------------------------
// FailureAggregator
// ---------------------------------------------------------------------------

export class FailureAggregator {
  /**
   * Aggregate failure signals from multiple sessions into a ranked report.
   *
   * @param signals  Flat list of failure signals (can span multiple sessions).
   * @returns AggregationReport sorted by totalCount descending.
   */
  aggregate(signals: FailureSignal[]): AggregationReport {
    if (signals.length === 0) {
      return {
        failures: [],
        totalTypes: 0,
        totalOccurrences: 0,
        trendingUp: 0,
        topIssues: [],
        timestamp: Date.now(),
      };
    }

    // Group by type
    const groups = new Map<string, { total: number; sessions: number; trends: FailureTrend[]; severity: string }>();

    for (const s of signals) {
      const entry = groups.get(s.type) || { total: 0, sessions: 0, trends: [], severity: "low" };
      entry.total += s.count;
      entry.sessions += 1;
      entry.trends.push(s.trend);
      entry.severity = s.severity
        ? maxSeverity(entry.severity as "low" | "medium" | "high" | "critical", s.severity)
        : entry.severity;
      groups.set(s.type, entry);
    }

    // Build aggregated list
    const failures: AggregatedFailure[] = [];
    for (const [type, g] of groups) {
      failures.push({
        type,
        totalCount: g.total,
        sessionCount: g.sessions,
        trend: predominantTrend(g.trends),
        maxSeverity: g.severity as AggregatedFailure["maxSeverity"],
        rank: 0, // filled below
      });
    }

    // Sort: totalCount descending, then severity weight as tiebreaker
    failures.sort((a, b) => {
      if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount;
      return (SEVERITY_WEIGHT[b.maxSeverity] || 0) - (SEVERITY_WEIGHT[a.maxSeverity] || 0);
    });

    // Assign ranks
    for (let i = 0; i < failures.length; i++) {
      failures[i].rank = i + 1;
    }

    // Compute summary fields
    const totalOccurrences = failures.reduce((s, f) => s + f.totalCount, 0);
    const trendingUp = failures.filter((f) => f.trend === "up").length;

    // Top issues: highest-ranked with upward trend or critical/high severity
    const topIssues = failures
      .filter((f) => f.trend === "up" || f.maxSeverity === "critical" || f.maxSeverity === "high")
      .slice(0, 5)
      .map((f) => {
        const trendArrow = f.trend === "up" ? "↑" : f.trend === "down" ? "↓" : "→";
        return `[${f.rank}] ${f.type}: ${f.totalCount} occurrences, ${trendArrow} trend (${f.maxSeverity})`;
      });

    return {
      failures,
      totalTypes: failures.length,
      totalOccurrences,
      trendingUp,
      topIssues,
      timestamp: Date.now(),
    };
  }

  /**
   * Merge two aggregation reports (e.g. from different time windows).
   */
  merge(a: AggregationReport, b: AggregationReport): AggregationReport {
    const allSignals: FailureSignal[] = [
      ...a.failures.map((f) => ({
        type: f.type,
        count: f.totalCount,
        trend: f.trend,
        severity: f.maxSeverity,
      })),
      ...b.failures.map((f) => ({
        type: f.type,
        count: f.totalCount,
        trend: f.trend,
        severity: f.maxSeverity,
      })),
    ];
    return this.aggregate(allSignals);
  }
}
