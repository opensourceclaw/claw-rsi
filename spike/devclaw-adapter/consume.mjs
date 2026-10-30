/**
 * devclaw corpus → claw-rsi consumption (SPIKE, not merged).
 *
 * Reads the devclaw adapter's rsi-corpus.json and attempts the real card-loop
 * intake. Devclaw pipeline-state records carry no execution trajectory, so the
 * intake count is expected to be zero — reported explicitly, never fabricated.
 *
 * A separate, clearly labelled SELF-TEST runs the same APIs over the S2 spike's
 * synthetic ledger to prove the wiring works when a trajectory source exists.
 *
 * Run: npm run build && node spike/devclaw-adapter/consume.mjs [corpusPath]
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PatternLibrary,
  adaptRunLedgerEntry,
  detectBehaviorDrift,
  devclawStateToTrajectory,
  mineExperienceCards,
  monitorTrajectory,
  patternVerification,
} from "../../dist/index.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "out");
const ROOT = path.resolve(HERE, "..", "..");
const CORPUS_PATH = path.resolve(
  process.argv[2] ??
    path.join(ROOT, "..", "claw-graph", "spike", "devclaw-pipeline-adapter", "out", "rsi-corpus.json"),
);
const SELF_TEST_LEDGER = path.join(ROOT, "spike", "s2-experience-persistence", "ledger", "run-a.json");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

function main() {
  fs.mkdirSync(OUT, { recursive: true });
  if (!fs.existsSync(CORPUS_PATH)) {
    throw new Error(`corpus not found: ${CORPUS_PATH} (run the claw-graph adapter first)`);
  }
  const corpus = readJson(CORPUS_PATH);

  // ── Real devclaw records: attempt the card loop intake ──────────────────
  const devclawPatterns = new PatternLibrary({
    storagePath: path.join(OUT, "devclaw-patterns.json"),
  });
  const intake = [];
  let trajectorySignals = 0;
  for (const record of corpus.records) {
    const strict = devclawStateToTrajectory(record.original, { mode: "strict" });
    const derived = devclawStateToTrajectory(record.original, { mode: "derived" });
    let cards = [];
    let signals = [];
    if (derived !== null) {
      cards = mineExperienceCards(derived.trajectory, derived.origin);
      devclawPatterns.ingestCards(cards);
      signals = monitorTrajectory({
        runId: derived.trajectory.id,
        stdout: derived.trajectory.stdout,
        observedAt: derived.trajectory.timestamp,
      });
      trajectorySignals += signals.length;
    }
    intake.push({
      tag: record.tag,
      runId: record.runId,
      strictAdapted: strict !== null,
      derivedAdapted: derived !== null,
      cards: cards.length,
      trajectorySignals: signals.length,
      derivedStdoutLines: derived?.trajectory.stdout.length ?? 0,
      gap: derived?.gap.missing ?? ["no mappable source"],
    });
  }
  const strictCount = intake.filter((entry) => entry.strictAdapted).length;
  const derivedCount = intake.filter((entry) => entry.derivedAdapted).length;
  const adaptedCount = derivedCount;
  const devclawCards = devclawPatterns.getAll();

  // ── Self-test: the same APIs over the S2 synthetic ledger ───────────────
  const selfPatterns = new PatternLibrary({
    storagePath: path.join(OUT, "self-test-patterns.json"),
  });
  let selfTest;
  if (fs.existsSync(SELF_TEST_LEDGER)) {
    const adapted = adaptRunLedgerEntry(readJson(SELF_TEST_LEDGER));
    if (adapted === null) throw new Error("self-test ledger failed to adapt");
    const cards = mineExperienceCards(adapted.trajectory, adapted.origin);
    selfPatterns.ingestCards(cards);
    const contract = selfPatterns.getAll().find((card) => card.failureLayer === "contract");
    selfTest = {
      source: path.relative(process.cwd(), SELF_TEST_LEDGER),
      label: "SYNTHETIC SELF-TEST (not devclaw data)",
      cards: cards.length,
      allUnverified: selfPatterns.getAll().every((card) => patternVerification(card) === "unverified"),
      referenceNotice:
        contract === undefined ? null : selfPatterns.reference(contract.id)?.notice ?? null,
    };
  } else {
    selfTest = { label: "SYNTHETIC SELF-TEST", skipped: "S2 spike ledger not found" };
  }

  const driftRuns = [
    { taskId: "a1", regime: "coding/ts", success: true, pattern: "A", at: 1 },
    { taskId: "a2", regime: "coding/ts", success: true, pattern: "A", at: 2 },
    { taskId: "a3", regime: "coding/ts", success: true, pattern: "A", at: 3 },
    { taskId: "b1", regime: "coding/ts", success: false, pattern: "B", at: 4 },
    { taskId: "b2", regime: "coding/ts", success: false, pattern: "B", at: 5 },
    { taskId: "b3", regime: "coding/ts", success: false, pattern: "B", at: 6 },
  ];
  const stableRuns = Array.from({ length: 6 }, (_, i) => ({
    taskId: `s${i}`,
    regime: "coding/ts",
    success: true,
    pattern: "A",
    at: i,
  }));

  const report = {
    generatedAt: new Date().toISOString(),
    corpus: path.relative(process.cwd(), CORPUS_PATH),
    devclaw: {
      records: corpus.records.length,
      rawFieldEligibleInCorpus: corpus.eligibleCount,
      strictEligible: strictCount,
      derivedEligible: derivedCount,
      cardsMined: devclawCards.length,
      trajectorySignals,
      gapSummary: corpus.gapSummary,
      intake,
    },
    selfTest: {
      ...selfTest,
      drift: {
        drifting: detectBehaviorDrift(driftRuns).length,
        stable: detectBehaviorDrift(stableRuns).length,
      },
    },
    baseline: {
      status: "insufficient-data",
      trajectorySamples: derivedCount,
      trajectorySignals,
      behaviorDriftSamples: 0,
      note:
        "derived stage trajectories are available, but devclaw records expose no task-outcome samples; behavior drift baseline remains insufficient-data (trajectory monitors emit their measured signal count)",
    },
    gapList: [
      "stdout: absent raw; derived from recorded stage lines only (no history invented)",
      "files: absent raw; left explicitly empty (no file source)",
      "errors: absent raw; left explicitly empty (no failure source; no failure cards can be mined)",
      "config: absent raw; assembled from pipelineId/version/pipelineType/repoIdentity",
      "gate receipts are markdown documents, not trajectory events (gate-doc artifacts only; typed gate edges need a predicate/registry decision)",
      "needed for the card loop: a structured devclaw execution-log export (stdout/errors + file list + config) per run",
    ],
  };

  fs.writeFileSync(path.join(OUT, "rsi-consumption.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main();
