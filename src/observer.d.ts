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
export declare class Observer {
    private _collectors;
    constructor();
    /**
     * Register a named metric collector.
     *
     * @param metricName  Unique metric name, e.g. `"mem/hitRate"`.
     * @param label       Human-readable source label, e.g. `"claw-mem"`.
     * @param collector   Zero-argument function returning a 0-1 score.
     */
    register(metricName: string, label: string, collector: MetricCollector): void;
    /** Remove a previously registered collector. */
    unregister(metricName: string): void;
    /** Run all registered collectors and return a HealthSnapshot. */
    collect(): HealthSnapshot;
    /** How many collectors are currently registered. */
    get registeredCount(): number;
}
