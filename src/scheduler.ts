/**
 * claw-rsi v5.3.0 — RSIScheduler
 * Automatic scheduled RSI cycle trigger with effect tracking and history store.
 */

import { RSILoop } from "./rsi_loop.js";
import type { RSICycleResult } from "./rsi_loop.js";
import { exportCycleEvidence } from "./interop/cycle-evidence.js";
import { EffectTracker } from "./effect-tracker.js";
import type { EffectSummary, PrecisionFace } from "./effect-tracker.js";
import { HistoryStore } from "./history-store.js";
import type { HistoryRecord } from "./history-store.js";
import { Observer } from "./observer.js";
import type { HealthSnapshot } from "./observer.js";
import type { ImprovementProposal } from "./proposer.js";
import type { SandboxMeasureLoop } from "./sandbox/measure-loop.js";

export interface SchedulerConfig {
  intervalMs: number;
  dryRun: boolean;
  maxProposalsPerCycle: number;
  enabled: boolean;
  /** v5.6.0 — 窗口回归判定天数（透传 EffectTracker，默认 7） */
  regressionWindowDays?: number;
}

export interface SchedulerState {
  status: "idle" | "running" | "scheduled";
  lastRun: RSICycleResult | null;
  lastRunAt: number | null;
  nextRunAt: number | null;
  config: SchedulerConfig;
  effects: EffectSummary;
  historySummary: { total: number; successRate: number };
}

const DEFAULT_CONFIG: SchedulerConfig = {
  intervalMs: 6 * 60 * 60 * 1000, // 6 hours
  dryRun: true,
  maxProposalsPerCycle: 5,
  enabled: false,
};

/**
 * v5.6.0 — 从提案 regressionDeclaration 提取 PrecisionFace（适配层，独立导出供单测）。
 * ImprovementProposal 声明类型（T2 定义）此刻尚未存在，读取按运行时探测：
 * undefined（无声明/JSON 直灌缺字段）→ 单维退化判定（设计 §4.3 运行时防御同语义）。
 */
export function proposalPrecisionFace(proposal: ImprovementProposal): PrecisionFace | undefined {
  const decl = (proposal as unknown as {
    regressionDeclaration?: { touchedBehaviors: string[]; accompaniedTests: string[] };
  }).regressionDeclaration;
  if (!decl) return undefined;
  return {
    touchedBehaviors: decl.touchedBehaviors,
    regressionRisk: proposal.riskLevel,
    regressionTested: decl.accompaniedTests.length > 0,
  };
}

export class RSIScheduler {
  private loop: RSILoop;
  private config: SchedulerConfig;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastRun: RSICycleResult | null = null;
  private lastRunAt: number | null = null;
  private nextRunAt: number | null = null;
  private status: SchedulerState["status"] = "idle";
  private tracker: EffectTracker;
  private observer: Observer;
  private historyStore: HistoryStore;

  private sandboxLoop: SandboxMeasureLoop | null;

  constructor(
    loop: RSILoop,
    config?: Partial<SchedulerConfig>,
    observer?: Observer,
    shared?: { historyStore?: HistoryStore; effectTracker?: EffectTracker; sandboxLoop?: SandboxMeasureLoop },
  ) {
    this.loop = loop;
    this.config = { ...DEFAULT_CONFIG, ...config };
    // v5.6.0 T4 — 共享实例注入（capability 唯一组装点经此配对 loop 侧 ReflectStage 与
    // 调度侧效果/历史记录空间）；缺省自建（regressionWindowDays 仅对自建 tracker 生效）
    this.tracker = shared?.effectTracker ?? new EffectTracker(undefined, this.config.regressionWindowDays);
    this.observer = observer ?? new Observer();
    this.historyStore = shared?.historyStore ?? new HistoryStore();
    // v6.6.0 — 沙箱测量环（可选注入；不新增开关，随调度器 enabled 一并生效）
    this.sandboxLoop = shared?.sandboxLoop ?? null;
  }

  start(): void {
    if (!this.config.enabled) {
      throw new Error("Scheduler is not enabled. Set config.enabled=true first.");
    }
    if (this.timer) return;
    this.nextRunAt = Date.now() + this.config.intervalMs;
    this.status = "scheduled";
    this.timer = setInterval(() => {
      this.triggerNow();
    }, this.config.intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.nextRunAt = null;
    this.status = "idle";
  }

  async triggerNow(dryRun?: boolean): Promise<RSICycleResult> {
    this.status = "running";
    const prevDryRun = this.loop.config.dryRun;
    const prevMaxProposals = this.loop.config.maxProposals;

    const effectiveDryRun = dryRun ?? this.config.dryRun;
    this.loop.config.dryRun = effectiveDryRun;
    this.loop.config.maxProposals = this.config.maxProposalsPerCycle;

    // v5.2.0 — Capture before metrics for effect tracking
    let beforeSnapshot: HealthSnapshot | null = null;
    try {
      beforeSnapshot = await this.observer.collect();
    } catch {
      // Non-critical: proceed without metrics
    }

    try {
      const result = await this.loop.runCycle();
      this.lastRun = result;
      this.lastRunAt = Date.now();

      // v5.2.0 — Record effects for applied proposals
      if (!effectiveDryRun && beforeSnapshot && result.applied.length > 0) {
        try {
          const afterSnapshot = await this.observer.collect();
          for (const proposal of result.applied) {
            this.tracker.storePending(proposal.id, this.metricsFromSnapshot(beforeSnapshot));
            this.tracker.recordAfter(
              proposal.id,
              this.metricsFromSnapshot(afterSnapshot),
              proposalPrecisionFace(proposal),
            );
          }
        } catch {
          // Non-critical: effect tracking failure shouldn't break cycle
        }
      }

      // v5.3.0 — Record applied/rejected proposals to HistoryStore
      for (const proposal of [...result.applied, ...result.rejected]) {
        const effectRecords = this.tracker.getHistory(proposal.id);
        this.historyStore.record({
          proposalId: proposal.id,
          title: proposal.title,
          targetModule: proposal.domain as unknown as HistoryRecord["targetModule"], // ProposalDomain ⊄ EvoTarget：跨域承载（v5.3 既有结构）
          action: "tune",
          risk: "medium",
          finalStatus: result.applied.includes(proposal) ? "applied" : "rejected",
          effect: effectRecords.length > 0 ? effectRecords[0] : null,
          addedToQueueAt: Date.now(),
          appliedAt: result.applied.includes(proposal) ? Date.now() : null,
          verifiedAt: null,
          recordedAt: Date.now(),
        });
      }

      // v6.6.0 — Sandbox apply→measure loop (post-cycle; design §3.2/A2).
      // Ruling R7: a measure-loop failure (incl. an open breaker) must NEVER break
      // the propose cycle — it is caught here and left to the run ledger.
      if (this.sandboxLoop) {
        try {
          const candidates = this.sandboxLoop.collectCandidates();
          if (candidates.length > 0) this.sandboxLoop.runCycle(candidates);
        } catch (err) {
          const reason = err instanceof Error ? err.message : String(err);
          console.warn(`[rsi] sandbox measure loop failed (propose cycle unaffected): ${reason}`);
        }
      }

      // v6.0.0-rc.2 — Evidence Interop: export this cycle's run-record (opt-in;
      // history records were just written above so finalStatus is current;
      // never throws — degrades when claw-graph is absent).
      if (this.loop.config.evidenceExport) {
        await exportCycleEvidence({
          workspace: this.loop._divergenceLedgerWorkspace,
          cycle: result,
          includeCandidates: this.loop.config.candidateEvidence,
          includeExperienceCards: this.loop.config.experienceCards,
        });
      }

      return result;
    } finally {
      this.loop.config.dryRun = prevDryRun;
      this.loop.config.maxProposals = prevMaxProposals;
      this.status = this.timer ? "scheduled" : "idle";
      if (this.timer) {
        this.nextRunAt = Date.now() + this.config.intervalMs;
      }
    }
  }

  getStatus(): SchedulerState {
    const records = this.historyStore.getAll();
    const withEffect = records.filter(r => r.effect);
    const improved = withEffect.filter(r => r.effect!.effect === "improved").length;
    const historySummary = {
      total: records.length,
      successRate: withEffect.length > 0 ? Math.round((improved / withEffect.length) * 1000) / 1000 : 0,
    };
    return {
      status: this.status,
      lastRun: this.lastRun,
      lastRunAt: this.lastRunAt,
      nextRunAt: this.nextRunAt,
      config: { ...this.config },
      effects: this.tracker.getSummary(),
      historySummary,
    };
  }

  getEffectTracker(): EffectTracker {
    return this.tracker;
  }

  getHistory(): HistoryStore {
    return this.historyStore;
  }

  updateConfig(partial: Partial<SchedulerConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  private metricsFromSnapshot(snapshot: HealthSnapshot): Record<string, number> {
    const metrics: Record<string, number> = {};
    for (const [key, value] of Object.entries(snapshot)) {
      if (typeof value === "number") {
        metrics[key] = value;
      }
    }
    return metrics;
  }
}
