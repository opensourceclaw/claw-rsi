/**
 * Neoclaw Bridge — lazy-loads neoclaw FailureClassifier and maps
 * ClassifiedFailure → TypedFailureSignal for claw-rsi's cortex.
 *
 * Lazy loading: `require("neoclaw")` is attempted only once; after
 * failure the bridge stays in a permanently-degraded state.
 *
 * v1.1 — initial bridge for neoclaw v5.2.0 FailureClassifier.
 */
import type { TypedFailureSignal } from "./types";
export declare class NeoclawBridge {
    private _classifier;
    constructor();
    /** Whether neoclaw is available and the bridge is operational. */
    get isAvailable(): boolean;
    /**
     * Pull classified failures from neoclaw and map to TypedFailureSignal.
     *
     * @param since  Only return failures after this timestamp (ms).
     * @param limit  Max failures to return (default 50).
     * @returns TypedFailureSignal array (empty if neoclaw unavailable).
     */
    pullFailureSignals(since?: number, limit?: number): TypedFailureSignal[];
    /**
     * Get failure statistics from neoclaw's FailureClassifier.
     *
     * @returns Statistics object (null if neoclaw unavailable).
     */
    getStatistics(): Record<string, unknown> | null;
}
