// claw-rsi v6.0.0-rc.2 — Evidence Interop smoke (NON-CI — run manually).
//
// Proves the rc.2 export face end-to-end against the REAL claw-graph package:
//   exportCycleEvidence (dist build) → .devclaw/rsi-cycles/pipeline-state-*.json
//   → claw-graph scanLedgerDir (the state file must NOT become a ledger entry)
//   → importRunLedger → run root attrs verbatim (incl. tokens:null retention).
//
// Usage (claw-graph is an optional, non-declared dependency — see design §3):
//   npm run build
//   RSI_CLAW_GRAPH_MODULE=/path/to/claw-graph/dist/src/index.js \
//     node scripts/evidence-interop-smoke.mjs
// Exit: 0 = PASS · 1 = FAIL · 2 = UNAVAILABLE (claw-graph path missing/invalid)
// NOT wired into CI by design: CI has no claw-graph (the vitest suite exercises
// the degrade path; this script exercises the with-dependency path).

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";

const DIST = path.resolve(new URL("..", import.meta.url).pathname, "dist");
// Version-line agnostic (GA chore-1, ruling 0d4fefc): the ledger tag derives from
// the package's own version — assert exact equality, never a prerelease prefix.
const pkgVersion = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf-8")).version;

let failures = 0;
function check(label, ok, detail = "") {
  console.log(`  ${ok ? "PASS" : "FAIL"} — ${label}${detail ? ` ${detail}` : ""}`);
  if (!ok) failures += 1;
}
function fail(message, code = 1) {
  console.error(`\nRESULT: FAIL — ${message}`);
  process.exit(code);
}

async function main() {
  console.log("=== claw-rsi evidence interop smoke (NON-CI) ===");

  const envPath = process.env.RSI_CLAW_GRAPH_MODULE;
  if (!envPath) fail("RSI_CLAW_GRAPH_MODULE is not set (point it at claw-graph's dist entry)", 2);
  let graph;
  try {
    graph = await import(pathToFileURL(envPath).href);
  } catch (error) {
    fail(`cannot load claw-graph from ${envPath}: ${error.message}`, 2);
  }

  const { exportCycleEvidence, deriveEvidenceRefs } = await import(
    pathToFileURL(path.join(DIST, "interop", "cycle-evidence.js")).href
  );
  const { upsertPolicy } = await import(pathToFileURL(path.join(DIST, "policy", "policy-store.js")).href);
  const { initialPolicy } = await import(pathToFileURL(path.join(DIST, "policy", "policy-registry.js")).href);
  const { appendAcceptanceCost } = await import(pathToFileURL(path.join(DIST, "diagnostics", "budget.js")).href);
  const { HistoryStore } = await import(pathToFileURL(path.join(DIST, "history-store.js")).href);

  const ws = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-rc2-smoke-"));
  const NOW = 1758300000000;
  try {
    // Workspace stores: one adopted π version + one cost record (tokens source absent).
    const base = initialPolicy(1758290000000);
    upsertPolicy(ws, {
      ...base,
      id: "π:3f2a91c7d8e4b6a0",
      createdAt: 1758290000000,
      status: "adopted",
      evidence: { reportHash: "c0ffee".padEnd(64, "0") },
    });
    appendAcceptanceCost(ws, {
      cardId: "card-smoke",
      cycles: 1,
      attempts: 1,
      wallClockMs: 300000,
      recordedAt: new Date(1758295000000).toISOString(),
    });

    // One successful cycle with an applied proposal.
    const proposal = {
      id: "a1b2c3d4",
      title: "smoke proposal",
      domain: "process",
      description: "d",
      expectedImpact: "i",
      riskLevel: "low",
      sourceFinding: "f",
      regressionDeclaration: { touchedBehaviors: [], potentialRegressions: [], accompaniedTests: [] },
    };
    const cycle = {
      success: true,
      stageFailed: null,
      snapshot: null,
      analysis: null,
      proposals: [proposal],
      applied: [proposal],
      rejected: [],
      evolve: null,
      message: "smoke",
    };

    const exported = await exportCycleEvidence({ workspace: ws, cycle, stamp: "smoke-1", now: () => NOW });
    console.log(`\n[1] export: file=${exported.file}`);
    check("graphVerify passed against the real package", exported.graphVerify === "passed", `(${exported.verifyNote ?? ""})`);
    check("record acceptanceCost has tokens:null retained", JSON.stringify(exported.record.acceptanceCost) === '{"tokens":null,"wallClockMs":300000}');

    // 2. Real scanner: the state file must not become a ledger entry (review §四-1).
    const dir = path.dirname(exported.file);
    const scanned = graph.scanLedgerDir(dir);
    console.log(`\n[2] scanLedgerDir: entries=${scanned.entries.length} skipped=${scanned.skipped.length} files=${fs.readdirSync(dir).join(", ")}`);
    check("exactly one ledger entry (the cycle record)", scanned.entries.length === 1);
    check("state file not scanned as a ledger entry", !scanned.entries.some((e) => e.file.endsWith(".export-state.json")));
    check("tag equals the current package version (version-line agnostic)", scanned.entries[0]?.tag === pkgVersion, `(tag=${scanned.entries[0]?.tag}, expected=${pkgVersion})`);

    // 3. Real import with evidence refs (gateDocs → artifact nodes).
    const refs = deriveEvidenceRefs(exported.record, ws);
    console.log(`\n[3] evidenceRefs: ${JSON.stringify(refs)}`);
    const store = new graph.InMemoryGraphStore();
    const gate = new graph.GovernedWriteGate(
      store,
      new graph.DefaultPermissionChecker(graph.runImportPermissionRules()),
      graph.DEFAULT_INVARIANTS
    );
    const t0 = performance.now();
    const report = graph.importRunLedger(
      store,
      gate,
      [{ tag: "smoke", pipelineState: scanned.entries[0].pipelineState, gateDocs: refs }],
      { time: new Date(NOW).toISOString() }
    );
    const importMs = performance.now() - t0;
    // rc.3 P3 anchor — recorded only, no threshold (design §4)
    console.log(`[4] importRunLedger: status=${report.entries[0].status} nodes+=${report.totals.nodesAdded} edges+=${report.totals.edgesAdded} importMs=${importMs.toFixed(3)}`);
    check("imported", report.entries[0].status === "imported");

    const root = store.getNode("run:smoke:pipeline:rsi-cycle-smoke-1");
    console.log(`[5] run root attrs: ${JSON.stringify(root?.attrs)}`);
    check("acceptanceCost lands verbatim (tokens:null, never 0)", JSON.stringify(root?.attrs?.acceptanceCost) === '{"tokens":null,"wallClockMs":300000}');
    check("no lifecycle key (slot not applicable)", root?.attrs && !("lifecycle" in root.attrs));
    check("proposal event node present", store.getNode("run:smoke:pipeline:rsi-cycle-smoke-1:a1b2c3d4") !== undefined);
    const reportDoc = store.getNode("run:smoke:artifact:gate:3f2a91c7d8e4b6a0-replay-report");
    check("π replay-report artifact node carries the reportHash ref", reportDoc?.provenance?.source?.startsWith("reportHash:") === true);

    // 6. v7 E1 — evolution-candidate six-tuple: tolerated by the real import.
    const ws2 = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-e1-smoke-"));
    try {
      const hist = new HistoryStore(path.join(ws2, ".devclaw", "rsi-history.json"));
      hist.record({
        proposalId: "c0ffee01",
        title: "t",
        targetModule: "mem",
        action: "tune",
        risk: "low",
        finalStatus: "applied",
        effect: { proposalId: "c0ffee01", beforeMetrics: {}, afterMetrics: {}, appliedAt: 1, measuredAt: 2, effect: "improved", delta: { healthScore: 0.12 } },
        addedToQueueAt: null,
        appliedAt: null,
        verifiedAt: null,
        recordedAt: 1,
        trajectory: { annotations: [], unannotatable: [], annotatedBy: "smoke", annotatedAt: 1 },
      });
      const evo = (id, targetModule, rationale) => ({ id, title: `t-${id}`, targetModule, action: "tune", currentValue: 0.5, expectedValue: 0.55, risk: "low", rationale, createdAt: 1 });
      const cycle2 = {
        success: true,
        stageFailed: null,
        snapshot: null,
        analysis: null,
        proposals: [],
        applied: [],
        rejected: [],
        message: "e1-smoke",
        evolve: { proposals: [evo("c0ffee01", "mem", "h1"), evo("c0ffee02", "cog", "h2")], validated: [evo("c0ffee01", "mem", "h1")], rejected: [evo("c0ffee02", "cog", "h2")], rollbacks: [], auditLog: [] },
      };
      const ex2 = await exportCycleEvidence({ workspace: ws2, cycle: cycle2, stamp: "e1-smoke", now: () => NOW, includeCandidates: true });
      console.log(`\n[6] E1 export candidates: ${JSON.stringify(ex2.record.candidates)}`);
      check("candidates six-tuple present (2 rows)", Array.isArray(ex2.record.candidates) && ex2.record.candidates.length === 2);
      check("negative evidence retained (accepted:false present)", ex2.record.candidates?.some((c) => c.accepted === false) === true);
      check("scoreDelta from measured effect", ex2.record.candidates?.[0]?.scoreDelta === 0.12);
      const dir2 = path.dirname(ex2.file);
      const sc2 = graph.scanLedgerDir(dir2);
      const store2 = new graph.InMemoryGraphStore();
      const gate2 = new graph.GovernedWriteGate(store2, new graph.DefaultPermissionChecker(graph.runImportPermissionRules()), graph.DEFAULT_INVARIANTS);
      const rep2 = graph.importRunLedger(store2, gate2, [{ tag: "e1-smoke", pipelineState: sc2.entries[0].pipelineState }], { time: new Date(NOW).toISOString() });
      console.log(`[7] importRunLedger (E1 record): status=${rep2.entries[0].status} nodes+=${rep2.totals.nodesAdded} edges+=${rep2.totals.edgesAdded}`);
      check("import tolerates the top-level candidates key", rep2.entries[0].status === "imported");
      const root2 = store2.getNode("run:e1-smoke:pipeline:rsi-cycle-e1-smoke");
      check("candidates key NOT leaked into graph run-root attrs (tolerated, ignored)", root2?.attrs !== undefined && !("candidates" in root2.attrs));
    } finally {
      fs.rmSync(ws2, { recursive: true, force: true });
    }

    if (failures > 0) fail(`${failures} check(s) failed`);
    console.log("\nRESULT: PASS — evidence interop closed loop proven against the real claw-graph package");
  } finally {
    fs.rmSync(ws, { recursive: true, force: true });
  }
}

main().catch((error) => fail(error?.stack ?? String(error)));
