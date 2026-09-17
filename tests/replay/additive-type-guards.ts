/**
 * claw-rsi v6.0.0-beta.1 — additive type-level guards (design-review C-2).
 *
 * Compile-time proof that HistoryRecord's pre-v6 field face is UNCHANGED:
 * every original field keeps its exact type and requiredness, and the only
 * addition is the optional `trajectory` field. This file is not a vitest test
 * (it defines no runtime assertions) — it is compiled by
 * `npm run typecheck:replay-guards`, because the repo's `npm run typecheck`
 * covers `src/**` only (pre-existing condition; runtime structural guards in
 * replay.test files are the enforced behavioral layer).
 */

import type { EffectRecord } from "../../src/effect-tracker.js";
import type { HistoryRecord } from "../../src/history-store.js";
import type { DecisionTrajectory } from "../../src/replay/types.js";

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Assert<T extends true> = T;

// Field-set lock: exactly the original 11 fields + trajectory. Adding,
// removing, or renaming any field breaks this compilation.
export type FieldSetLocked = Assert<
  Equal<
    keyof HistoryRecord,
    | "proposalId"
    | "title"
    | "targetModule"
    | "action"
    | "risk"
    | "finalStatus"
    | "effect"
    | "addedToQueueAt"
    | "appliedAt"
    | "verifiedAt"
    | "recordedAt"
    | "trajectory"
  >
>;

// Per-field type locks (verbatim types, v5.3.0 face).
export type ProposalIdLocked = Assert<Equal<HistoryRecord["proposalId"], string>>;
export type TitleLocked = Assert<Equal<HistoryRecord["title"], string>>;
export type TargetModuleLocked = Assert<
  Equal<HistoryRecord["targetModule"], "mem" | "cog" | "rl" | "harness" | "protocol">
>;
export type ActionLocked = Assert<
  Equal<HistoryRecord["action"], "tune" | "replace" | "disable" | "add" | "remove">
>;
export type RiskLocked = Assert<Equal<HistoryRecord["risk"], "low" | "medium" | "high">>;
export type FinalStatusLocked = Assert<
  Equal<
    HistoryRecord["finalStatus"],
    "pending" | "approved" | "applied" | "verified" | "rejected" | "rolled_back"
  >
>;
export type EffectLocked = Assert<Equal<HistoryRecord["effect"], EffectRecord | null>>;
export type AddedToQueueAtLocked = Assert<Equal<HistoryRecord["addedToQueueAt"], number | null>>;
export type AppliedAtLocked = Assert<Equal<HistoryRecord["appliedAt"], number | null>>;
export type VerifiedAtLocked = Assert<Equal<HistoryRecord["verifiedAt"], number | null>>;
export type RecordedAtLocked = Assert<Equal<HistoryRecord["recordedAt"], number>>;

// The only addition is optional (undefined-able), never required.
export type TrajectoryOptional = Assert<Equal<HistoryRecord["trajectory"], DecisionTrajectory | undefined>>;
export type TrajectoryStillOptionalWhenAbsent = Assert<Equal<{ proposalId: string } extends Pick<HistoryRecord, "trajectory"> ? false : true, true>>;
