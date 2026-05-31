"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.RSILoop = void 0;
const observer_1 = require("./observer");
const analyzer_1 = require("./analyzer");
const proposer_1 = require("./proposer");
const verifier_1 = require("./verifier");
// ---------------------------------------------------------------------------
// RSILoop
// ---------------------------------------------------------------------------
class RSILoop {
    config;
    _observer;
    _analyzer;
    _proposer;
    _verifier;
    constructor(options) {
        this.config = {
            dryRun: false,
            autoApply: false,
            maxProposals: 3,
            ...(options?.config ?? {}),
        };
        this._observer = options?.observer ?? new observer_1.Observer();
        this._analyzer = options?.analyzer ?? new analyzer_1.Analyzer();
        this._proposer = options?.proposer ?? new proposer_1.Proposer();
        this._verifier = options?.verifier ?? new verifier_1.Verifier();
    }
    /** Execute one full Observe -> Analyze -> Propose -> Verify cycle. */
    runCycle() {
        // ---- OBSERVE ---------------------------------------------------------
        let snapshot;
        try {
            snapshot = this._observer.collect();
        }
        catch (err) {
            return this._fail("observe", err);
        }
        // ---- ANALYZE ---------------------------------------------------------
        let analysis;
        try {
            analysis = this._analyzer.analyze(snapshot);
        }
        catch (err) {
            return this._fail("analyze", err);
        }
        // ---- PROPOSE ---------------------------------------------------------
        let proposals;
        try {
            proposals = this._proposer.propose(analysis, this.config.maxProposals ?? 3);
        }
        catch (err) {
            return this._fail("propose", err);
        }
        if (proposals.length === 0) {
            return {
                success: true,
                stageFailed: null,
                snapshot,
                analysis,
                proposals: [],
                applied: [],
                rejected: [],
                message: "No improvement proposals generated.",
            };
        }
        // ---- VERIFY ----------------------------------------------------------
        const applied = [];
        const rejected = [];
        for (const prop of proposals) {
            let verdict;
            try {
                verdict = this._verifier.verify(prop, snapshot);
            }
            catch {
                rejected.push(prop);
                continue;
            }
            if (verdict.passed) {
                if (this.config.dryRun) {
                    // Dry-run: count as applied (simulated) but don't actually apply.
                    applied.push(prop);
                }
                else if (this.config.autoApply) {
                    this._apply(prop);
                    applied.push(prop);
                }
                else {
                    // Default: human-review gate — mark as ready.
                    applied.push(prop);
                }
            }
            else {
                rejected.push(prop);
            }
        }
        return {
            success: true,
            stageFailed: null,
            snapshot,
            analysis,
            proposals,
            applied,
            rejected,
            message: `Cycle complete. ${applied.length}/${proposals.length} proposals ready.`,
        };
    }
    // ------------------------------------------------------------------------
    // Internal helpers
    // ------------------------------------------------------------------------
    /** Apply a verified proposal to the target module (v0.1 placeholder). */
    _apply(_proposal) {
        // v0.1: no-op.  Real integration with claw-gov / PEV-Loop in v1.0+.
    }
    _fail(stage, err) {
        const reason = err instanceof Error ? err.message : String(err);
        return {
            success: false,
            stageFailed: stage,
            snapshot: null,
            analysis: null,
            proposals: [],
            applied: [],
            rejected: [],
            message: reason,
        };
    }
}
exports.RSILoop = RSILoop;
