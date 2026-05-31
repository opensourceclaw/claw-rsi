/**
 * Observer — Collects health metrics from registered metric collectors.
 *
 * v0.1 ships with three built-in collectors (healthScore, coverageScore,
 * performanceScore) whose values are simulated.  v1.0 will wire real
 * integrations with claw-mem / claw-cog / claw-rl health endpoints.
 */

/** A collector is any synchronous function returning a 0-1 score. */
export type MetricCollector = () => number;

/** Immutable snapshot of all collected health metrics at one point in time. */
export interface HealthSnapshot {
  /** Overall system health (0 = degraded, 1 = healthy). */
  healthScore: number;

  /** Test / behaviour coverage (0 = none, 1 = full). */
  coverageScore: number;

  /** Runtime performance score (0 = slow, 1 = optimal). */
  performanceScore: number;

  /** Human-readable source labels keyed by metric name. */
  sourceLabels: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Default collectors
// ---------------------------------------------------------------------------

function defaultHealthCollector(): number {
  return 0.85 + Math.random() * 0.15; // 0.85 – 1.00
}

function defaultCoverageCollector(): number {
  return 0.70 + Math.random() * 0.30; // 0.70 – 1.00
}

function defaultPerformanceCollector(): number {
  return 0.75 + Math.random() * 0.25; // 0.75 – 1.00
}

// ---------------------------------------------------------------------------
// Observer
// ---------------------------------------------------------------------------

export class Observer {
  private _collectors: Map<string, { label: string; collector: MetricCollector }>;

  constructor() {
    this._collectors = new Map();
    // Register the three built-in metrics.
    this.register("healthScore", "system", defaultHealthCollector);
    this.register("coverageScore", "system", defaultCoverageCollector);
    this.register("performanceScore", "system", defaultPerformanceCollector);
  }

  /**
   * Register a named metric collector.
   *
   * @param metricName  Unique metric name, e.g. `"mem/hitRate"`.
   * @param label       Human-readable source label, e.g. `"claw-mem"`.
   * @param collector   Zero-argument function returning a 0-1 score.
   */
  register(metricName: string, label: string, collector: MetricCollector): void {
    this._collectors.set(metricName, { label, collector });
  }

  /** Remove a previously registered collector. */
  unregister(metricName: string): void {
    this._collectors.delete(metricName);
  }

  /** Run all registered collectors and return a HealthSnapshot. */
  collect(): HealthSnapshot {
    const scores: Record<string, number> = {};
    const sourceLabels: Record<string, string> = {};
    let failures = 0;

    for (const [name, { label, collector }] of this._collectors) {
      try {
        scores[name] = Math.max(0, Math.min(1, collector()));
        sourceLabels[name] = label;
      } catch {
        failures++;
      }
    }

    if (failures > 0) {
      // Fall back to zero for failed collectors.
    }

    return {
      healthScore: scores.healthScore ?? 0,
      coverageScore: scores.coverageScore ?? 0,
      performanceScore: scores.performanceScore ?? 0,
      sourceLabels,
    };
  }

  /** How many collectors are currently registered. */
  get registeredCount(): number {
    return this._collectors.size;
  }
}
