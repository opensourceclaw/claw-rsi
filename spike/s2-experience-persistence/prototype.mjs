/**
 * S2 spike — executable prototype: cross-run "trajectory → card → reuse
 * re-verification" loop.
 *
 * SPIKE ARTIFACT — do not merge. Run after `npm run build`:
 *   node spike/s2-experience-persistence/prototype.mjs
 *
 * Reuses the production P3 surface from dist:
 *   - PATTERN_REVERIFY_NOTICE / patternVerification (promotion semantics)
 *   - PatternLibrary (legacy facility check + reference notice)
 * The four-layer card store is intentionally a prototype shim: production
 * PatternLibrary has no persistence and no extension-card API (see report §3).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PATTERN_REVERIFY_NOTICE,
  PatternLibrary,
  patternVerification,
} from "../../dist/evolution/pattern_library.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "out");
const STORE_FILE = path.join(OUT, "cards.json");
const EVIDENCE_FILE = path.join(OUT, "evidence.json");

// ── Four-layer classification (deterministic spike rules) ───────────────────

const SIGNATURES = {
  contract: {
    content: "contract violation: tool call outside the allowed schema",
    patterns: [/unknown tool/i, /not permitted/i, /policy violation/i, /unsupported action/i],
    timing: "pre-interaction",
  },
  action: {
    content: "action realization failure: tool call missing required parameter",
    patterns: [
      /missing required parameter/i,
      /invalid arguments/i,
      /malformed json/i,
      /expected object/i,
    ],
    timing: "pre-execution",
  },
  skill: {
    content: "procedural skill missing: no applicable procedure for the task",
    patterns: [
      /no known procedure/i,
      /skill not found/i,
      /unknown procedure/i,
      /no applicable skill/i,
    ],
    timing: "task-conditioning",
  },
  trajectory: {
    content: "trajectory degradation: repeated steps or exhausted budget",
    patterns: [
      /budget exhausted/i,
      /max steps/i,
      /repeated/i,
      /stagnat/i,
      /no progress/i,
      /timeout/i,
    ],
    timing: "post-feedback",
  },
};

const LAYER_ORDER = ["contract", "action", "skill", "trajectory"];

function classify(text) {
  for (const layer of LAYER_ORDER) {
    if (SIGNATURES[layer].patterns.some((p) => p.test(text))) return layer;
  }
  return null;
}

/** Extract one candidate card per failure layer observed in a ledger entry. */
function mineLedger(entry) {
  const counts = new Map(
    LAYER_ORDER.map((layer) => [layer, { error: 0, stdout: 0 }]),
  );
  for (const e of entry.errors ?? []) {
    const layer = classify(e.error);
    if (layer) counts.get(layer).error += 1;
  }
  for (const line of entry.stdout ?? []) {
    const layer = classify(line);
    if (layer) counts.get(layer).stdout += 1;
  }

  const cards = [];
  for (const layer of LAYER_ORDER) {
    const c = counts.get(layer);
    if (c.error === 0 && c.stdout === 0) continue;
    cards.push({
      id: `${entry.runId}:${layer}`,
      type: layer,
      content: SIGNATURES[layer].content,
      source: `s2-spike:ledger-classifier@${entry.runId}`,
      frequency: c.error > 0 ? c.error : c.stdout,
      // Error-sourced signatures are stronger than stdout-only hints.
      confidence: c.error > 0 ? 0.9 : 0.6,
      firstSeen: entry.capturedAt,
      lastSeen: entry.capturedAt,
      applicableSituation: `project=${entry.project} session=${entry.session}`,
      failureLayer: layer,
      activationTiming: SIGNATURES[layer].timing,
      originRuns: [
        { runId: entry.runId, ledgerRef: entry.ledgerRef, capturedAt: entry.capturedAt },
      ],
      verification: "unverified", // origin-run provenance never promotes
    });
  }
  return cards;
}

// ── Prototype store: JSON persistence + explicit verification ───────────────

class ExperienceStore {
  constructor(cards = []) {
    this.cards = cards;
  }

  static load(file) {
    if (!fs.existsSync(file)) return new ExperienceStore();
    return new ExperienceStore(JSON.parse(fs.readFileSync(file, "utf-8")));
  }

  save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(this.cards, null, 2)}\n`, "utf-8");
  }

  /**
   * Mine + merge. Unlike the production PatternMerger, this shim unions
   * originRuns across runs — the production merger only sums frequency and
   * would silently drop the second run's provenance (report §3-B4).
   */
  ingest(entry) {
    const incoming = mineLedger(entry);
    for (const inc of incoming) {
      const cur = this.cards.find((c) => c.type === inc.type && c.content === inc.content);
      if (cur === undefined) {
        this.cards.push(inc);
        continue;
      }
      cur.frequency += inc.frequency;
      cur.confidence = Math.max(cur.confidence, inc.confidence);
      cur.lastSeen = Math.max(cur.lastSeen, inc.lastSeen);
      for (const origin of inc.originRuns) {
        if (!cur.originRuns.some((o) => o.runId === origin.runId)) cur.originRuns.push(origin);
      }
    }
    // Re-derive from supportingEvidence only; originRuns never count.
    for (const card of this.cards) card.verification = patternVerification(card);
    return incoming;
  }

  reference(id) {
    const card = this.cards.find((c) => c.id === id);
    return card === undefined ? null : { card, notice: PATTERN_REVERIFY_NOTICE };
  }

  /** Explicit verification: only a later run's evidence ref can promote. */
  verify(id, evidenceRef) {
    const card = this.cards.find((c) => c.id === id);
    if (card === undefined) return null;
    card.supportingEvidence = [...(card.supportingEvidence ?? []), evidenceRef];
    card.verificationEvidence = [...card.supportingEvidence];
    card.verification = patternVerification(card);
    card.lastValidatedAt = Date.now();
    return card;
  }

  promotable() {
    return this.cards.filter((c) => c.verification === "verified");
  }
}

// ── Existing-facility check (P3 as shipped) ─────────────────────────────────

function legacyFacilityCheck(entry) {
  const library = new PatternLibrary({ minFrequency: 1, minConfidence: 0.01, minProjects: 1 });
  // A clean trajectory: cross-project validation marks a card successful only
  // when at least one trajectory in the project completed without errors.
  library.update([
    {
      id: `traj-${entry.runId}`,
      project: entry.project,
      session: `${entry.session}-clean`,
      stdout: [...entry.stdout, "client: fetch('/api/status')", "client: import { x } from 'y'"],
      files: entry.files,
      errors: [],
      config: entry.config,
      timestamp: entry.timestamp,
    },
  ]);
  const cards = library.getAll();
  const anyCard = cards[0];
  const ref = anyCard === undefined ? null : library.reference(anyCard.id);
  return {
    minedCardCount: cards.length,
    types: [...new Set(cards.map((c) => c.type))],
    referenceNotice: ref?.notice ?? null,
    // Hazard: treating an origin-run ref as P3 evidence auto-promotes a card.
    originRunAsSupportingEvidence:
      anyCard === undefined
        ? null
        : patternVerification({ ...anyCard, supportingEvidence: [`run:${entry.runId}`] }),
  };
}

/** Live probe of the repo's real history store (no fabrication). */
function probeRealHistory() {
  const file = path.join(process.cwd(), ".devclaw", "rsi-history.json");
  if (!fs.existsSync(file)) return { exists: false };
  const records = JSON.parse(fs.readFileSync(file, "utf-8"));
  return {
    exists: true,
    file: path.relative(process.cwd(), file),
    records: records.length,
    withTrajectory: records.filter((r) => r.trajectory !== undefined).length,
  };
}

// ── Run the chain ───────────────────────────────────────────────────────────

function readLedger(name) {
  return JSON.parse(fs.readFileSync(path.join(HERE, "ledger", name), "utf-8"));
}

const runA = readLedger("run-a.json");
const runB = readLedger("run-b.json");

fs.rmSync(OUT, { recursive: true, force: true });

// Run A: mine + persist.
const storeA = ExperienceStore.load(STORE_FILE);
const minedA = storeA.ingest(runA);
storeA.save(STORE_FILE);
const afterA = storeA.cards.map((c) => ({
  id: c.id,
  type: c.type,
  verification: c.verification,
  originRuns: c.originRuns.map((o) => o.runId),
}));

// Simulated process restart: a fresh instance must see the same cards.
const storeB = ExperienceStore.load(STORE_FILE);
const restartCardCount = storeB.cards.length;

// Next run: reference a stored card BEFORE ingesting the new run.
const contractCard = storeB.cards.find((c) => c.failureLayer === "contract");
const reference = contractCard === undefined ? null : storeB.reference(contractCard.id);
const referenceSnapshot =
  reference === null
    ? null
    : {
        cardId: reference.card.id,
        verificationAtReference: reference.card.verification,
        notice: reference.notice,
      };

// Run B: recurrence merges provenance; a new skill failure appears.
const minedB = storeB.ingest(runB);
storeB.save(STORE_FILE);
const afterB = storeB.cards.map((c) => ({
  id: c.id,
  type: c.type,
  frequency: c.frequency,
  verification: c.verification,
  originRuns: c.originRuns.map((o) => o.runId),
}));

// Verification happens only with explicit later-run evidence.
const contractBeforeVerify = storeB.cards.find((c) => c.failureLayer === "contract");
const verificationEvidence = `reverify:${runB.runId}:contract-tool-schema`;
const verified = storeB.verify(contractBeforeVerify.id, verificationEvidence);
storeB.save(STORE_FILE);
const promotable = storeB.promotable().map((c) => c.id);

const evidence = {
  spike: "S2 experience persistence",
  generatedAt: new Date().toISOString(),
  runA: {
    runId: runA.runId,
    mined: minedA.map((c) => c.id),
    storedAfterRunA: afterA,
  },
  restart: {
    cardCountAfterReload: restartCardCount,
    persistedFile: path.relative(process.cwd(), STORE_FILE),
  },
  runB: {
    runId: runB.runId,
    referenceBeforeIngest: referenceSnapshot,
    mined: minedB.map((c) => c.id),
    storedAfterRunB: afterB,
  },
  verification: {
    cardId: verified?.id ?? null,
    evidence: verificationEvidence,
    verification: verified?.verification ?? null,
    promotable,
    stillUnverified: storeB.cards
      .filter((c) => c.verification === "unverified")
      .map((c) => c.id),
  },
  legacyFacility: legacyFacilityCheck(runA),
  realLedgerProbe: probeRealHistory(),
  redLine: {
    originBackedUnverifiedAfterVerification: storeB.cards.filter(
      (c) => c.originRuns.length > 0 && c.verification === "unverified",
    ).length,
    promotionInput: "supportingEvidence only",
  },
  gaps: [
    "no production ExecutionTrajectory source: rsi-history records carry no trajectory (probe above)",
    "PatternLibrary is in-memory only (no storage path) — no cross-process/cross-run persistence",
    "PatternMerger merges frequency/confidence only — incoming originRuns and evidence are dropped",
    "PatternLibrary has no verify API; verification is stamped only at store time",
    "origin-run provenance reused as supportingEvidence would auto-promote (see legacyFacility.originRunAsSupportingEvidence)",
    "skill-layer attribution is heuristic-only and needs human confirmation on ambiguous cases",
  ],
};

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(EVIDENCE_FILE, `${JSON.stringify(evidence, null, 2)}\n`, "utf-8");

console.log(JSON.stringify(evidence, null, 2));
