import {
  ExecutionTrajectory,
  MinedPattern,
  MinedPatternType,
} from "./types.js";

// ---------------------------------------------------------------------------
// PatternMiner — Extract usage, architecture, style, error, and config patterns
// from a set of execution trajectories.
// ---------------------------------------------------------------------------

export interface PatternMinerConfig {
  minFrequency?: number;
  minConfidence?: number;
}

const DEFAULT_MIN_FREQUENCY = 2;
const DEFAULT_MIN_CONFIDENCE = 0.3;

function makeId(): string {
  return Math.random().toString(16).slice(2, 14);
}

export class PatternMiner {
  private minFrequency: number;
  private minConfidence: number;

  constructor(config?: PatternMinerConfig) {
    this.minFrequency = config?.minFrequency ?? DEFAULT_MIN_FREQUENCY;
    this.minConfidence = config?.minConfidence ?? DEFAULT_MIN_CONFIDENCE;
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  mine(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    if (trajectories.length === 0) return [];

    const raw: MinedPattern[] = [
      ...this._extractApiPatterns(trajectories),
      ...this._extractArchitecturePatterns(trajectories),
      ...this._extractCodeStylePatterns(trajectories),
      ...this._extractErrorRecoveryPatterns(trajectories),
      ...this._extractConfigPatterns(trajectories),
    ];

    // Filter by thresholds
    const filtered = raw.filter(
      (p) => p.frequency >= this.minFrequency && p.confidence >= this.minConfidence,
    );

    // Deduplicate by content — keep the entry with highest frequency
    const dedupMap = new Map<string, MinedPattern>();
    for (const p of filtered) {
      const existing = dedupMap.get(p.content);
      if (!existing || p.frequency > existing.frequency) {
        dedupMap.set(p.content, p);
      } else if (existing && existing.frequency === p.frequency) {
        // Tie — merge confidence
        dedupMap.set(p.content, {
          ...existing,
          confidence: Math.max(existing.confidence, p.confidence),
        });
      }
    }

    return Array.from(dedupMap.values()).sort(
      (a, b) => b.frequency - a.frequency,
    );
  }

  // -----------------------------------------------------------------------
  // 1. API usage patterns
  // -----------------------------------------------------------------------

  private _extractApiPatterns(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    const total = trajectories.length;
    const now = Date.now();

    // Collect API call mentions grouped by function name
    const apiCounts = new Map<string, number>();
    const firstSeenMap = new Map<string, number>();

    // Patterns to detect in stdout lines
    const apiPatterns: Array<{ regex: RegExp; label: (match: string) => string }> = [
      { regex: /fetch\s*\(/g, label: () => "uses fetch() API" },
      { regex: /axios\s*\./g, label: () => "uses axios HTTP client" },
      { regex: /import\s+\{/g, label: () => "uses ES module imports" },
      { regex: /require\s*\(/g, label: () => "uses CommonJS require()" },
      { regex: /\.get\s*\(/g, label: () => "uses HTTP GET" },
      { regex: /\.post\s*\(/g, label: () => "uses HTTP POST" },
      { regex: /\.put\s*\(/g, label: () => "uses HTTP PUT" },
      { regex: /\.delete\s*\(/g, label: () => "uses HTTP DELETE" },
      { regex: /new\s+Promise/g, label: () => "uses Promise constructor" },
      { regex: /async\s+function/g, label: () => "uses async functions" },
      { regex: /await\s+/g, label: () => "uses await keyword" },
      { regex: /\.then\s*\(/g, label: () => "uses .then() chaining" },
      { regex: /\.catch\s*\(/g, label: () => "uses .catch() error handling" },
      { regex: /WebSocket/g, label: () => "uses WebSocket API" },
      { regex: /console\.log/g, label: () => "uses console.log()" },
      { regex: /JSON\.(parse|stringify)/g, label: (m) => `uses JSON.${m.includes("parse") ? "parse" : "stringify"}()` },
    ];

    for (const traj of trajectories) {
      for (const line of traj.stdout) {
        for (const { regex, label: getLabel } of apiPatterns) {
          const matches = line.match(regex);
          if (!matches) continue;

          // For the JSON pattern we need to handle the variable label
          // So we call getLabel for each match
          for (const m of matches) {
            const key = getLabel(m);
            apiCounts.set(key, (apiCounts.get(key) ?? 0) + 1);
            if (!firstSeenMap.has(key)) {
              firstSeenMap.set(key, traj.timestamp);
            }
          }
        }
      }
    }

    // Convert to MinedPattern[]
    const patterns: MinedPattern[] = [];
    for (const [content, count] of apiCounts) {
      if (count < this.minFrequency) continue;
      patterns.push({
        id: makeId(),
        type: "api_usage",
        content,
        source: "pattern_miner:api_usage",
        frequency: count,
        confidence: count / total,
        firstSeen: firstSeenMap.get(content) ?? now,
        lastSeen: now,
      });
    }

    return patterns;
  }

  // -----------------------------------------------------------------------
  // 2. Architecture patterns
  // -----------------------------------------------------------------------

  private _extractArchitecturePatterns(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    const total = trajectories.length;
    const now = Date.now();

    // Detect patterns in the file keys (file paths) of each trajectory
    const archCounts = new Map<string, number>();
    const firstSeenMap = new Map<string, number>();

    const archDetectors: Array<{
      name: string;
      detect: (files: Record<string, string>) => boolean;
    }> = [
      {
        name: "uses src/ layout",
        detect: (files) => Object.keys(files).some((f) => f.startsWith("src/")),
      },
      {
        name: "test file alongside source",
        detect: (files) =>
          Object.keys(files).some((f) => f.includes(".test.") || f.includes(".spec.")),
      },
      {
        name: "uses dist/ or build/ output directory",
        detect: (files) =>
          Object.keys(files).some((f) => f.startsWith("dist/") || f.startsWith("build/")),
      },
      {
        name: "includes configuration files in project root",
        detect: (files) =>
          Object.keys(files).some(
            (f) =>
              f === "tsconfig.json" ||
              f === "package.json" ||
              f === ".eslintrc.js" ||
              f === "vite.config.ts" ||
              f === "next.config.js",
          ),
      },
      {
        name: "separates types into dedicated file",
        detect: (files) =>
          Object.keys(files).some((f) => f.includes("types") || f.includes("interfaces")),
      },
      {
        name: "uses index.js/ts barrel exports",
        detect: (files) =>
          Object.keys(files).some((f) => f.endsWith("/index.ts") || f.endsWith("/index.js")),
      },
      {
        name: "has nested directory structure >2 levels",
        detect: (files) =>
          Object.keys(files).some((f) => (f.match(/\//g)?.length ?? 0) >= 2),
      },
      {
        name: "includes Dockerfile or container config",
        detect: (files) =>
          Object.keys(files).some(
            (f) => f === "Dockerfile" || f.includes("docker-compose") || f.includes("Dockerfile"),
          ),
      },
      {
        name: "includes CI/CD configuration",
        detect: (files) =>
          Object.keys(files).some(
            (f) =>
              f.includes(".github/workflows") ||
              f.includes(".gitlab-ci") ||
              f.includes(".circleci"),
          ),
      },
      {
        name: "uses .env or environment configuration",
        detect: (files) =>
          Object.keys(files).some((f) => f.includes(".env") || f.includes("config")),
      },
    ];

    for (const traj of trajectories) {
      for (const detector of archDetectors) {
        if (detector.detect(traj.files)) {
          archCounts.set(detector.name, (archCounts.get(detector.name) ?? 0) + 1);
          if (!firstSeenMap.has(detector.name)) {
            firstSeenMap.set(detector.name, traj.timestamp);
          }
        }
      }
    }

    const patterns: MinedPattern[] = [];
    for (const [content, count] of archCounts) {
      if (count < this.minFrequency) continue;
      patterns.push({
        id: makeId(),
        type: "architecture",
        content,
        source: "pattern_miner:architecture",
        frequency: count,
        confidence: count / total,
        firstSeen: firstSeenMap.get(content) ?? now,
        lastSeen: now,
      });
    }

    return patterns;
  }

  // -----------------------------------------------------------------------
  // 3. Code style patterns
  // -----------------------------------------------------------------------

  private _extractCodeStylePatterns(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    const total = trajectories.length;
    const now = Date.now();

    const styleCounts = new Map<string, number>();
    const firstSeenMap = new Map<string, number>();

    for (const traj of trajectories) {
      const allLines = [...traj.stdout, ...Object.values(traj.files)];

      let constCount = 0;
      let letCount = 0;
      let arrowFnCount = 0;
      let functionDeclCount = 0;
      let semicolonCount = 0;
      let noSemicolonCount = 0;
      let singleQuoteCount = 0;
      let doubleQuoteCount = 0;
      let templateLiteralCount = 0;
      let typeAnnotationCount = 0;
      let interfaceCount = 0;
      let typeAliasCount = 0;
      let classCount = 0;
      let exportDefaultCount = 0;
      let namedExportCount = 0;
      let earlyReturnCount = 0;
      let destructuringCount = 0;
      let spreadOpCount = 0;
      let optionalChainingCount = 0;
      let nullishCoalescingCount = 0;

      for (const line of allLines) {
        // Count declarations
        const constMatches = line.match(/\bconst\s/g);
        if (constMatches) constCount += constMatches.length;
        const letMatches = line.match(/\blet\s/g);
        if (letMatches) letCount += letMatches.length;

        // Arrow functions vs function declarations
        const arrowMatches = line.match(/=>/g);
        if (arrowMatches) arrowFnCount += arrowMatches.length;
        const funcDeclMatches = line.match(/\bfunction\s+\w+/g);
        if (funcDeclMatches) functionDeclCount += funcDeclMatches.length;

        // Semicolons
        const semicolonMatches = line.match(/;\s*$/gm);
        if (semicolonMatches) semicolonCount += semicolonMatches.length;
        const noSemiLine = line.trim().replace(/\/\/.*/, "");
        if (noSemiLine.length > 0 && !noSemiLine.endsWith(";") && !noSemiLine.endsWith("{") && !noSemiLine.endsWith("}") && !noSemiLine.endsWith("(") && !noSemiLine.endsWith(")")) {
          noSemicolonCount++;
        }

        // Quotes
        const sq = line.match(/'/g);
        if (sq) singleQuoteCount += sq.length;
        const dq = line.match(/"/g);
        if (dq) doubleQuoteCount += dq.length;

        // Template literals
        const tl = line.match(/\$\{/g);
        if (tl) templateLiteralCount += tl.length;

        // TypeScript features
        const ta = line.match(/:\s*\w+/g);
        if (ta) typeAnnotationCount += ta.length;
        const iface = line.match(/\binterface\s+\w+/g);
        if (iface) interfaceCount += iface.length;
        const talias = line.match(/\btype\s+\w+\s*=/g);
        if (talias) typeAliasCount += talias.length;

        // Class usage
        const cls = line.match(/\bclass\s+\w+/g);
        if (cls) classCount += cls.length;

        // Export patterns
        const ed = line.match(/\bexport\s+default\b/g);
        if (ed) exportDefaultCount += ed.length;
        const ne = line.match(/\bexport\s+(const|function|class|interface|type)\b/g);
        if (ne) namedExportCount += ne.length;

        // Modern JS
        const er = line.match(/\bif\s*\([^)]+\)\s*\{?\s*return\b/g);
        if (er) earlyReturnCount += er.length;
        const destr = line.match(/[{,]\s*\w+\s*:/g);
        if (destr) destructuringCount += destr.length;
        const spread = line.match(/\.\.\.\w+/g);
        if (spread) spreadOpCount += spread.length;

        // Optional chaining & nullish coalescing
        const oc = line.match(/\?\./g);
        if (oc) optionalChainingCount += oc.length;
        const nc = line.match(/\?\?/g);
        if (nc) nullishCoalescingCount += nc.length;
      }

      // Aggregate decisions into patterns
      if (constCount > 0 && letCount > 0) {
        const ratio = constCount / (constCount + letCount);
        if (ratio > 0.8) {
          const key = "strongly prefers const over let (ratio > 0.8)";
          styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
          if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
        }
      } else if (constCount > 0 && letCount === 0) {
        const key = "uses const exclusively, no let declarations";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (arrowFnCount > 0 && functionDeclCount > 0) {
        const ratio = arrowFnCount / (arrowFnCount + functionDeclCount);
        if (ratio > 0.7) {
          const key = "prefers arrow functions over function declarations";
          styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
          if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
        }
      }

      if (singleQuoteCount > doubleQuoteCount && (singleQuoteCount > 0 || doubleQuoteCount > 0)) {
        const key = "prefers single quotes over double quotes";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      } else if (doubleQuoteCount > singleQuoteCount) {
        const key = "prefers double quotes over single quotes";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (templateLiteralCount > 0) {
        const key = "uses template literals for string interpolation";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (interfaceCount > 0) {
        const key = "uses interface declarations";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (typeAliasCount > 0) {
        const key = "uses type aliases";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (namedExportCount > exportDefaultCount && namedExportCount > 0) {
        const key = "prefers named exports over default exports";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (destructuringCount > 0) {
        const key = "uses destructuring assignment";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (spreadOpCount > 0) {
        const key = "uses spread operator";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (optionalChainingCount > 0) {
        const key = "uses optional chaining (?.)";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (nullishCoalescingCount > 0) {
        const key = "uses nullish coalescing (??)";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }

      if (classCount > 0) {
        const key = "uses class declarations";
        styleCounts.set(key, (styleCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) firstSeenMap.set(key, traj.timestamp);
      }
    }

    const patterns: MinedPattern[] = [];
    for (const [content, count] of styleCounts) {
      if (count < this.minFrequency) continue;
      patterns.push({
        id: makeId(),
        type: "code_style",
        content,
        source: "pattern_miner:code_style",
        frequency: count,
        confidence: count / total,
        firstSeen: firstSeenMap.get(content) ?? now,
        lastSeen: now,
      });
    }

    return patterns;
  }

  // -----------------------------------------------------------------------
  // 4. Error recovery patterns
  // -----------------------------------------------------------------------

  private _extractErrorRecoveryPatterns(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    const now = Date.now();

    // Count total errors across all trajectories for confidence denominator
    const allErrorEntries: Array<{ error: string; context: string; timestamp: number }> = [];
    for (const traj of trajectories) {
      for (const err of traj.errors) {
        allErrorEntries.push({ ...err, timestamp: traj.timestamp });
      }
    }

    const totalErrorCount = allErrorEntries.length;
    if (totalErrorCount === 0) return [];

    // Group errors by keyword families
    const errorFamilies: Array<{
      keywords: string[];
      label: string;
    }> = [
      { keywords: ["not found", "ENOENT", "Cannot find", "does not exist"], label: "file not found errors" },
      { keywords: ["undefined", "is not defined", "Cannot read property", "Cannot read properties"], label: "reference/undefined errors" },
      { keywords: ["TypeError", "type error"], label: "type errors" },
      { keywords: ["SyntaxError", "Unexpected token", "unexpected identifier"], label: "syntax errors" },
      { keywords: ["NetworkError", "network", "ECONNREFUSED", "ETIMEDOUT", "socket"], label: "network/connection errors" },
      { keywords: ["timeout", "TimedOut", "ETIMEDOUT"], label: "timeout errors" },
      { keywords: ["permission", "EACCES", "EACCESS", "forbidden", "403"], label: "permission/access errors" },
      { keywords: ["not a function", "is not a function"], label: "type coercion / call errors" },
      { keywords: ["Duplicate", "already exists", "conflict"], label: "duplicate/conflict errors" },
      { keywords: ["out of memory", "heap", "allocation failed"], label: "memory errors" },
      { keywords: ["ECONNRESET", "connection reset"], label: "connection reset errors" },
      { keywords: ["JSON", "parse", "Unexpected token"], label: "JSON parse errors" },
    ];

    const familyCounts = new Map<string, number>();
    const recoveryCounts = new Map<string, number>();
    const firstSeenMap = new Map<string, number>();

    for (const entry of allErrorEntries) {
      const lower = entry.error.toLowerCase();
      for (const family of errorFamilies) {
        const matched = family.keywords.some((kw) => lower.includes(kw.toLowerCase()));
        if (matched) {
          familyCounts.set(family.label, (familyCounts.get(family.label) ?? 0) + 1);
          if (!firstSeenMap.has(family.label)) {
            firstSeenMap.set(family.label, entry.timestamp);
          }
          // Check if recovery context exists (non-empty context indicates recovery code)
          if (entry.context.trim().length > 0) {
            recoveryCounts.set(family.label, (recoveryCounts.get(family.label) ?? 0) + 1);
          }
          break; // count each error only once
        }
      }
    }

    const patterns: MinedPattern[] = [];
    for (const [content, count] of familyCounts) {
      if (count < this.minFrequency) continue;
      const recoveryCount = recoveryCounts.get(content) ?? 0;
      patterns.push({
        id: makeId(),
        type: "error_recovery",
        content: `recovers from ${content}`,
        source: "pattern_miner:error_recovery",
        frequency: recoveryCount, // frequency reflects how often recovery was applied
        confidence: totalErrorCount > 0 ? recoveryCount / totalErrorCount : 0,
        firstSeen: firstSeenMap.get(content) ?? now,
        lastSeen: now,
      });
    }

    return patterns;
  }

  // -----------------------------------------------------------------------
  // 5. Config patterns
  // -----------------------------------------------------------------------

  private _extractConfigPatterns(trajectories: ExecutionTrajectory[]): MinedPattern[] {
    const total = trajectories.length;
    const now = Date.now();

    const configKeyCounts = new Map<string, number>();
    const firstSeenMap = new Map<string, number>();

    for (const traj of trajectories) {
      for (const key of Object.keys(traj.config)) {
        configKeyCounts.set(key, (configKeyCounts.get(key) ?? 0) + 1);
        if (!firstSeenMap.has(key)) {
          firstSeenMap.set(key, traj.timestamp);
        }
      }
    }

    const patterns: MinedPattern[] = [];
    for (const [key, count] of configKeyCounts) {
      if (count < this.minFrequency) continue;
      patterns.push({
        id: makeId(),
        type: "config_pattern",
        content: `config key: ${key}`,
        source: "pattern_miner:config",
        frequency: count,
        confidence: count / total,
        firstSeen: firstSeenMap.get(key) ?? now,
        lastSeen: now,
      });
    }

    return patterns;
  }
}
