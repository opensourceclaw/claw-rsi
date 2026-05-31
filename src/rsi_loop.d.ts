/**
 * RSILoop — Orchestrates one complete Observe -> Analyze -> Propose -> Verify cycle.
 *
 * This is the top-level entry point for claw-rsi.  Each cycle:
 *
 *   1. OBSERVE  — Collects health metrics (Observer).
 *   2. ANALYZE  — Detects issues / improvement opportunities (Analyzer).
 *   3. PROPOSE  — Generates sandboxed improvement proposals (Proposer).
 *   4. VERIFY   — Validates proposals against gates (Verifier).
 *
 * The loop is stateless — all persistent state lives in claw-mem and the
 * downstream modules themselves.
 */
import { Observer, HealthSnapshot } from "./observer";
import { Analyzer, AnalysisReport } from "./analyzer";
import { Proposer, ImprovementProposal } from "./proposer";
import { Verifier } from "./verifier";
/** Stages of one RSI cycle. */
export type CycleStage = "idle" | "observe" | "analyze" | "propose" | "verify" | "done";
/** Configuration for a single RSI run. */
export interface RSIConfig {
    /**
     * If true, proposals are computed but never applied.
     * @default false
     */
    dryRun?: boolean;
    /**
     * If true, proposals that pass verification are applied immediately.
     * @default false
     */
    autoApply?: boolean;
    /**
     * Maximum number of proposals generated per cycle.
     * @default 3
     */
    maxProposals?: number;
    /**
     * Optional — path / connection for claw-mem bridge.
     */
    memoryBackend?: string;
}
/** Result of one runCycle() call. */
export interface RSICycleResult {
    /** Whether the full cycle completed without a fatal error. */
    success: boolean;
    /** The stage at which the cycle failed (if any). */
    stageFailed: CycleStage | null;
    /** Health snapshot collected during the observe stage (null on early failure). */
    snapshot: HealthSnapshot | null;
    /** Analysis report from the analyze stage (null on early failure). */
    analysis: AnalysisReport | null;
    /** All proposals generated this cycle. */
    proposals: ImprovementProposal[];
    /** Proposals that were applied or are ready to apply. */
    applied: ImprovementProposal[];
    /** Proposals that were rejected. */
    rejected: ImprovementProposal[];
    /** Human-readable summary message. */
    message: string;
}
export declare class RSILoop {
    config: RSIConfig;
    private _observer;
    private _analyzer;
    private _proposer;
    private _verifier;
    constructor(options?: {
        config?: RSIConfig;
        observer?: Observer;
        analyzer?: Analyzer;
        proposer?: Proposer;
        verifier?: Verifier;
    });
    /** Execute one full Observe -> Analyze -> Propose -> Verify cycle. */
    runCycle(): RSICycleResult;
    /** Apply a verified proposal to the target module (v0.1 placeholder). */
    private _apply;
    private _fail;
}
