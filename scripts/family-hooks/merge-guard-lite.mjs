#!/usr/bin/env node
// merge-guard-lite — line-anchored ACCEPTED-receipt coverage check.
//
// Ported from devclaw 6e3cd3e9 (src/gate/MergeGuard.ts). Zero dependencies.
// Semantics (equivalence locks §C):
//   - verdict counts only as a line's own conclusion: fenced blocks and
//     blockquotes are skipped, emphasis/bullets stripped, verdict anchored
//     at line start with the (?!\w) boundary (ACCEPTED-WITH-FINDINGS passes;
//     acceptedfoo / UNACCEPTED do not)
//   - Status / task_status of BLOCKED or REJECTED vetoes the file
//   - the pushed head must appear as a full 40-char sha (short shas never
//     match); the sha may sit in the receipt body OR its filename
//   - case-insensitive sha matching; direct children of the results dir only
//     (never descends into processed/)
//
// Usage: node merge-guard-lite.mjs <full-40-char-sha> [--dir <results-dir>]
// Exit:  0 covered / 1 not covered / 2 usage error.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SHA_ANYWHERE_RE = /(?<![0-9a-f])[0-9a-f]{40}(?![0-9a-f])/gi;
const CANDIDATE_RE = /^(?:receipt-.*\.md|回执-.*\.md)$/i;

function readableLines(content) {
  const out = [];
  let fenced = false;
  for (const raw of content.split(/\r?\n/)) {
    if (/^\s*(?:```|~~~)/.test(raw)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const trimmed = raw.trim();
    if (trimmed.startsWith(">")) continue;
    out.push(
      trimmed
        .replace(/^#{1,6}\s+/, "")
        .replace(/^[-*]\s+/, "")
        .replace(/^\*{1,3}|^_{1,3}|^`+/, "")
        // Strip emphasis asterisks/backticks only — underscores are legal in
        // field names (task_status must not become taskstatus).
        .replace(/[*`]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    );
  }
  return out;
}

function hasAcceptedVerdict(content) {
  return readableLines(content).some((line) => /^verdict\s*:\s*accepted(?!\w)/i.test(line));
}

function statusVetoes(content) {
  return readableLines(content).some((line) => {
    const m = /^(?:task_)?status\s*:\s*(\S+)/i.exec(line);
    if (m === null) return false;
    const value = m[1].toUpperCase();
    return value.startsWith("BLOCKED") || value.startsWith("REJECTED");
  });
}

function main(argv) {
  const sha = (argv[0] ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{40}$/.test(sha)) {
    console.error("usage: merge-guard-lite.mjs <full-40-char-sha> [--dir <results-dir>]");
    return 2;
  }
  const dirIdx = argv.indexOf("--dir");
  const dir = dirIdx >= 0 ? argv[dirIdx + 1] : "inbox/inbox-results";

  let names;
  try {
    names = readdirSync(dir);
  } catch {
    console.error(`[merge-guard-lite] results dir unreadable: ${dir}`);
    return 1;
  }

  const candidates = names.filter((n) => CANDIDATE_RE.test(n) && !n.includes("/"));
  for (const name of candidates) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (!st.isFile()) continue; // direct children only — never descend
    let content;
    try {
      content = readFileSync(full, "utf8");
    } catch {
      continue;
    }
    if (statusVetoes(content)) {
      console.error(`[merge-guard-lite] ${name}: STATUS-VETO`);
      continue;
    }
    if (!hasAcceptedVerdict(content)) {
      console.error(`[merge-guard-lite] ${name}: NO-VERDICT`);
      continue;
    }
    const haystack = `${name}\n${content}`; // a sha in the filename counts too
    const shas = (haystack.match(SHA_ANYWHERE_RE) ?? []).map((s) => s.toLowerCase());
    if (!shas.includes(sha)) {
      console.error(`[merge-guard-lite] ${name}: SHA-MISMATCH`);
      continue;
    }
    console.error(`[merge-guard-lite] covered by ${name}`);
    return 0;
  }
  console.error(`[merge-guard-lite] no ACCEPTED receipt covers ${sha} in ${dir}`);
  return 1;
}

process.exit(main(process.argv.slice(2)));
