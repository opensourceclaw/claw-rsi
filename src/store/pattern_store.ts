/** claw-rsi v4.1.0 — PatternStore: pattern persistence via claw-mem */
import { getMemoryManager, type MemoryManager } from "claw-mem";
import type { MinedPattern, MinedPatternType } from "../evolution/types.js";

export interface PatternMemory {
  id: string;
  type: MinedPatternType;
  content: string;
  source: string;
  frequency: number;
  confidence: number;
  firstSeen: number;
  lastSeen: number;
  createdAt: string;
  updatedAt: string;
}

export interface PatternQuery {
  type?: MinedPatternType;
  project?: string;
  minConfidence?: number;
  minFrequency?: number;
  limit?: number;
  offset?: number;
}

export interface PatternListResponse {
  total: number;
  limit: number;
  offset: number;
  patterns: MinedPattern[];
}

export interface CrossDomainMatch {
  id?: number;
  patternA: string;
  patternB: string;
  domainA: string;
  domainB: string;
  similarity: number;
  matchedAt?: number;
}

export interface StoreStats {
  totalPatterns: number;
  crossDomainCount: number;
  byType: Record<string, number>;
  byProject: Record<string, number>;
  avgConfidence: number;
  lastMinedAt?: string;
}

export class PatternStore {
  private mm: MemoryManager;
  private idx: Map<string, PatternMemory> = new Map();
  private crossDomainMatches: CrossDomainMatch[] = [];
  private queryLog: Array<{ query: string; count: number; ts: number }> = [];

  constructor(_dbPath?: string) {
    this.mm = getMemoryManager();
  }

  // ── CRUD ─────────────────────────────────────────────────

  insertBatch(patterns: MinedPattern[]): number {
    const now = new Date().toISOString();
    let count = 0;
    for (const p of patterns) {
      const record: PatternMemory = {
        id: p.id,
        type: p.type,
        content: p.content,
        source: p.source,
        frequency: p.frequency,
        confidence: p.confidence,
        firstSeen: p.firstSeen,
        lastSeen: p.lastSeen,
        createdAt: now,
        updatedAt: now,
      };
      this.idx.set(p.id, record);
      this.mm.store(p.content, "semantic", [p.type, `source:${p.source}`], {
        id: p.id,
        type: p.type,
        source: p.source,
        frequency: p.frequency,
        confidence: p.confidence,
        firstSeen: p.firstSeen,
        lastSeen: p.lastSeen,
      });
      count++;
    }
    return count;
  }

  getById(id: string): MinedPattern | null {
    const r = this.idx.get(id);
    return r ? this.toPattern(r) : null;
  }

  query(filters: PatternQuery = {}): PatternListResponse {
    let results = [...this.idx.values()];

    if (filters.type) results = results.filter((r) => r.type === filters.type);
    if (filters.project) results = results.filter((r) => r.source === filters.project);
    if (filters.minConfidence !== undefined) { const mc = filters.minConfidence; results = results.filter((r) => r.confidence >= mc); }
    if (filters.minFrequency !== undefined) { const mf = filters.minFrequency; results = results.filter((r) => r.frequency >= mf); }

    results.sort((a, b) => b.confidence - a.confidence || b.frequency - a.frequency);

    const total = results.length;
    const offset = filters.offset ?? 0;
    const limit = filters.limit ?? 20;
    results = results.slice(offset, offset + limit);

    return { total, limit, offset: offset, patterns: results.map((r) => this.toPattern(r)) };
  }

  search(keyword: string, filters?: { type?: MinedPatternType; project?: string }): MinedPattern[] {
    // Use claw-mem semantic search + in-memory filter
    const memResults = this.mm.search(keyword, "semantic", 50);
    const matched = new Set<string>();
    const patterns: MinedPattern[] = [];

    for (const mr of memResults) {
      const id = (mr as any).id || (mr.metadata as any)?.id;
      if (id && this.idx.has(id) && !matched.has(id)) {
        matched.add(id);
        const p = this.idx.get(id)!;
        if (filters?.type && p.type !== filters.type) continue;
        if (filters?.project && p.source !== filters.project) continue;
        patterns.push(this.toPattern(p));
      }
    }

    // Also search in-memory content for keyword match
    const kw = keyword.toLowerCase();
    for (const [, p] of this.idx) {
      if (matched.has(p.id)) continue;
      if (p.content.toLowerCase().includes(kw) || p.type.includes(kw)) {
        if (filters?.type && p.type !== filters.type) continue;
        if (filters?.project && p.source !== filters.project) continue;
        matched.add(p.id);
        patterns.push(this.toPattern(p));
      }
    }

    return patterns.slice(0, 50);
  }

  update(id: string, updates: Partial<MinedPattern>): boolean {
    const existing = this.idx.get(id);
    if (!existing) return false;
    if (updates.confidence !== undefined) existing.confidence = updates.confidence;
    if (updates.frequency !== undefined) existing.frequency = updates.frequency;
    if (updates.lastSeen !== undefined) existing.lastSeen = updates.lastSeen;
    existing.updatedAt = new Date().toISOString();
    this.idx.set(id, existing);
    return true;
  }

  delete(id: string): boolean {
    return this.idx.delete(id);
  }

  // ── Aggregation ──────────────────────────────────────────

  getStats(): StoreStats {
    const total = this.idx.size;
    const cross = this.crossDomainMatches.length;
    let sumConf = 0;
    const byType: Record<string, number> = {};
    const byProject: Record<string, number> = {};
    let maxLastSeen = 0;

    for (const r of this.idx.values()) {
      sumConf += r.confidence;
      byType[r.type] = (byType[r.type] ?? 0) + 1;
      byProject[r.source] = (byProject[r.source] ?? 0) + 1;
      if (r.lastSeen > maxLastSeen) maxLastSeen = r.lastSeen;
    }

    return {
      totalPatterns: total,
      crossDomainCount: cross,
      byType,
      byProject,
      avgConfidence: total > 0 ? sumConf / total : 0,
      lastMinedAt: maxLastSeen > 0 ? new Date(maxLastSeen).toISOString() : undefined,
    };
  }

  countByType(): Record<string, number> {
    const m: Record<string, number> = {};
    for (const r of this.idx.values()) {
      m[r.type] = (m[r.type] ?? 0) + 1;
    }
    return m;
  }

  countByProject(): Record<string, number> {
    const m: Record<string, number> = {};
    for (const r of this.idx.values()) {
      m[r.source] = (m[r.source] ?? 0) + 1;
    }
    return m;
  }

  count(): Promise<number> {
    return Promise.resolve(this.idx.size);
  }

  // ── Cross-domain ─────────────────────────────────────────

  insertCrossDomain(matches: CrossDomainMatch[]): number {
    let count = 0;
    for (const m of matches) {
      this.crossDomainMatches.push({ ...m, matchedAt: m.matchedAt ?? Date.now() });
      count++;
    }
    return count;
  }

  getCrossDomain(minSimilarity = 0.7): CrossDomainMatch[] {
    return this.crossDomainMatches.filter((m) => m.similarity >= minSimilarity);
  }

  getAllPatterns(): MinedPattern[] {
    return [...this.idx.values()].map((r) => this.toPattern(r));
  }

  recordQuery(query: string, count: number): void {
    this.queryLog.push({ query: query.slice(0, 200), count, ts: Date.now() });
    if (this.queryLog.length > 1000) this.queryLog = this.queryLog.slice(-500);
  }

  close(): void {
    // claw-mem manages its own lifecycle
  }

  // ── internal ─────────────────────────────────────────────

  private toPattern(r: PatternMemory): MinedPattern {
    return {
      id: r.id,
      type: r.type,
      content: r.content,
      source: r.source,
      frequency: r.frequency,
      confidence: r.confidence,
      firstSeen: r.firstSeen,
      lastSeen: r.lastSeen,
    };
  }
}
