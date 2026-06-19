/** claw-rsi v4.1.0 — CrossDomainPatterns: 跨域模式识别 */
import { PatternStore, type CrossDomainMatch } from "../store/pattern_store.js";
import type { MinedPattern, MinedPatternType } from "../evolution/types.js";

export interface CrossDomainConfig {
  minSimilarity: number;
  minProjects: number;
  types: MinedPatternType[];
}

export interface CrossDomainResult {
  id: string;
  patternA: MinedPattern;
  patternB: MinedPattern;
  domainA: string;
  domainB: string;
  similarity: number;
  sharedKeywords: string[];
}

const DEFAULT_CONFIG: CrossDomainConfig = {
  minSimilarity: 0.7,
  minProjects: 2,
  types: ["api_usage", "architecture", "code_style", "error_recovery", "config_pattern"],
};

function uid(): string {
  return `cd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export class CrossDomainPatterns {
  private store: PatternStore;
  private config: CrossDomainConfig;

  constructor(store: PatternStore, config?: Partial<CrossDomainConfig>) {
    this.store = store;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  async findCrossDomain(): Promise<CrossDomainResult[]> {
    const patterns = this.store.getAllPatterns();
    if (patterns.length === 0) return [];

    // Group by type
    const byType = new Map<MinedPatternType, MinedPattern[]>();
    for (const p of patterns) {
      if (!this.config.types.includes(p.type)) continue;
      const list = byType.get(p.type) ?? [];
      list.push(p);
      byType.set(p.type, list);
    }

    const results: CrossDomainResult[] = [];
    const seen = new Set<string>();

    for (const [, typePatterns] of byType) {
      // Group by project within type
      const byProject = new Map<string, MinedPattern[]>();
      for (const p of typePatterns) {
        const list = byProject.get(p.source) ?? [];
        list.push(p);
        byProject.set(p.source, list);
      }

      const projects = [...byProject.keys()];
      if (projects.length < this.config.minProjects) continue;

      // Compare each project pair
      for (let i = 0; i < projects.length; i++) {
        for (let j = i + 1; j < projects.length; j++) {
          const projA = projects[i]!;
          const projB = projects[j]!;
          const patternsA = byProject.get(projA)!;
          const patternsB = byProject.get(projB)!;

          for (const a of patternsA) {
            for (const b of patternsB) {
              const pairKey = [a.id, b.id].sort().join("|");
              if (seen.has(pairKey)) continue;
              seen.add(pairKey);

              const similarity = CrossDomainPatterns.jaccardSimilarity(a.content, b.content);
              if (similarity >= this.config.minSimilarity) {
                results.push({
                  id: uid(),
                  patternA: a,
                  patternB: b,
                  domainA: projA,
                  domainB: projB,
                  similarity,
                  sharedKeywords: CrossDomainPatterns.extractSharedKeywords(a.content, b.content),
                });
              }
            }
          }
        }
      }
    }

    // Persist matches
    if (results.length > 0) {
      const matches: CrossDomainMatch[] = results.map((r) => ({
        patternA: r.patternA.id,
        patternB: r.patternB.id,
        domainA: r.domainA,
        domainB: r.domainB,
        similarity: r.similarity,
        matchedAt: Date.now(),
      }));
      this.store.insertCrossDomain(matches);
    }

    return results.sort((a, b) => b.similarity - a.similarity);
  }

  async findMatches(patternId: string): Promise<CrossDomainResult[]> {
    const all = await this.findCrossDomain();
    return all.filter((r) => r.patternA.id === patternId || r.patternB.id === patternId);
  }

  static extractKeywords(content: string): string[] {
    const words = content.toLowerCase().split(/[\s,;:.!?(){}\[\]<>"'\n\r\t]+/);
    const stopWords = new Set(["the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "to", "for", "of", "with", "and", "or", "not", "be", "has", "have"]);
    const seen = new Set<string>();
    const result: string[] = [];
    for (const w of words) {
      if (w.length < 3 || stopWords.has(w) || seen.has(w)) continue;
      seen.add(w);
      result.push(w);
    }
    return result.slice(0, 10);
  }

  static extractSharedKeywords(a: string, b: string): string[] {
    const kwA = new Set(CrossDomainPatterns.extractKeywords(a));
    return CrossDomainPatterns.extractKeywords(b).filter((k) => kwA.has(k));
  }

  static jaccardSimilarity(a: string, b: string): number {
    const wordsA = new Set(CrossDomainPatterns.extractKeywords(a));
    const wordsB = new Set(CrossDomainPatterns.extractKeywords(b));
    if (wordsA.size === 0 && wordsB.size === 0) return 1;
    const intersection = [...wordsA].filter((w) => wordsB.has(w)).length;
    const union = new Set([...wordsA, ...wordsB]).size;
    return union === 0 ? 0 : intersection / union;
  }
}
