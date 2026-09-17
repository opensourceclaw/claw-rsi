/**
 * claw-rsi v6.0.0-rc.1 — Human-auditable policy lineage report (design §6; T4).
 *
 * PURE function: no fs, no clock, no implicit scanning — every input is
 * injected so the report shape itself is assertable. NO CLI is delivered
 * (design §6 ruling): callers decide how to present this.
 *
 * Every version answers, without reading code: where it came from, which
 * replay report backs it, how it differs from its parent, whether it is
 * rollback-able, and every honesty annotation ([not-wired] / [provisional] /
 * [uncalibrated-sample] / [insufficient-sample] / [unverifiable-by-replay]).
 *
 * C-4: [not-wired] is emitted for EVERY adopted version and is structurally
 * un-turn-off-able — PolicyReportInput carries no switch, and this function
 * takes no options parameter.
 */

import { DECISION_POINT_ID_LIST } from "../replay/types.js";
import type { DecisionPointId } from "../replay/types.js";
import { choiceStringsByPoint } from "./policy-registry.js";
import type { PolicyReport, PolicyReportInput, PolicyVersionRecord } from "./policy-types.js";

function diffVsParent(
  version: PolicyVersionRecord,
  parent: PolicyVersionRecord | undefined,
): { text: string } {
  if (version.parentId === null) return { text: "root of the lineage (π⁰ candidate)" };
  if (!parent) return { text: `parent ${version.parentId} not among provided versions` };
  // Same class as gate R-1 (code-review 2026-09-18): a malformed nested payload
  // (e.g. scoring-weights map missing keys) makes choiceStringsByPoint throw.
  // The report must degrade to an honest line, never crash.
  try {
    const child = choiceStringsByPoint(version.choices);
    const base = choiceStringsByPoint(parent.choices);
    const changed: DecisionPointId[] = DECISION_POINT_ID_LIST.filter((point) => child.get(point) !== base.get(point));
    return { text: changed.length === 0 ? `identical to parent ${parent.id}` : `changed vs parent ${parent.id}: ${changed.join(", ")}` };
  } catch {
    return { text: `diff vs parent ${parent.id} not computable (malformed nested payload)` };
  }
}

export function renderPolicyReport(input: PolicyReportInput): PolicyReport {
  const sorted = [...input.versions].sort((a, b) =>
    a.createdAt !== b.createdAt ? a.createdAt - b.createdAt : a.id < b.id ? -1 : 1,
  );
  const byId = new Map(sorted.map((v) => [v.id, v]));

  const markers = {
    notWired: 0,
    provisional: 0,
    uncalibratedSample: 0,
    insufficientSample: 0,
    unverifiableByReplay: 0,
  };

  const blocks: string[] = [];
  for (const version of sorted) {
    const annotations: string[] = [];
    if (version.status === "adopted") {
      annotations.push("[not-wired]");
      markers.notWired += 1;
    }
    const gate = version.gate;
    if (gate) {
      if (gate.pieces.nonDegradation.provisional) {
        annotations.push("[provisional]");
        markers.provisional += 1;
      }
      if (gate.pieces.nonDegradation.sampleAdequacy === "uncalibrated") {
        annotations.push("[uncalibrated-sample]");
        markers.uncalibratedSample += 1;
      } else if (gate.pieces.nonDegradation.sampleAdequacy === "insufficient") {
        annotations.push("[insufficient-sample]");
        markers.insufficientSample += 1;
      }
      if (gate.pieces.nonDegradation.unverifiableByReplay.length > 0) {
        annotations.push("[unverifiable-by-replay]");
        markers.unverifiableByReplay += 1;
      }
    }

    const current = version.id === input.currentPolicyId ? " (current)" : "";
    const lines: string[] = [
      `${version.id}${current} status=${version.status}${annotations.length > 0 ? ` ${annotations.join(" ")}` : ""}`,
      `  derived: ${version.derivedFrom} | parent: ${version.parentId ?? "none"} | createdAt: ${version.createdAt}`,
      `  evidence: ${version.evidence ? `report ${version.evidence.reportHash}` : "none"}`,
      `  rollback point: ${version.baseline && Object.keys(version.baseline).length > 0 ? `yes (${Object.keys(version.baseline).sort().join(", ")})` : "no"}`,
      `  gate: ${gate ? gate.decision : "not-gated"}${
        gate && gate.reasons.length > 0 ? ` — ${gate.reasons.join(" ; ")}` : ""
      }`,
      `  ${diffVsParent(version, version.parentId !== null ? byId.get(version.parentId) : undefined).text}`,
    ];
    if (version.status === "adopted") {
      lines.push(
        "  not-wired note: adoption is a governed record only — this version's π values are NOT consumed by the runtime loop in v6.0.0-rc.1",
      );
    }
    blocks.push(lines.join("\n"));
  }

  const header = [
    `Policy lineage report — ${sorted.length} version(s); current: ${input.currentPolicyId ?? "none"}`,
    "Honesty markers (bracketed tokens appear only inside version blocks): not-wired = adoption without runtime wiring · provisional = β-dependent conclusion · uncalibrated-sample = adequacy thresholds uncalibrated · insufficient-sample = no effect evidence · unverifiable-by-replay = non-replayable decision-point diff",
  ];

  return { text: `${header.join("\n")}\n\n${blocks.join("\n\n")}\n`, markers };
}
