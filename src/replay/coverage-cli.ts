/**
 * claw-rsi v6.0.0-beta.1 — runnable replay-coverage entry (design §4.2, OQ-2).
 *
 * Usage: node dist/replay/coverage-cli.js [historyFile]
 * Default historyFile: .devclaw/rsi-history.json. Strictly read-only: the file
 * is opened for reading, never written (design §3.2 / review C-3).
 */

import * as fs from "fs";
import * as path from "path";
import { pathToFileURL } from "url";
import { computeReplayCoverage } from "./coverage.js";

export function runCoverageCli(
  argv: readonly string[],
  write: (chunk: string) => void = (chunk) => process.stdout.write(chunk),
): number {
  const file = argv[2] ?? path.join(process.cwd(), ".devclaw", "rsi-history.json");
  try {
    const raw: unknown = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : [];
    const records = Array.isArray(raw) ? raw : [];
    write(`${JSON.stringify(computeReplayCoverage(records), null, 2)}\n`);
    return 0;
  } catch (error) {
    write(`${JSON.stringify({ error: error instanceof Error ? error.message : String(error) })}\n`);
    return 1;
  }
}

const invokedDirectly =
  typeof process.argv[1] === "string" && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) {
  process.exitCode = runCoverageCli(process.argv);
}
