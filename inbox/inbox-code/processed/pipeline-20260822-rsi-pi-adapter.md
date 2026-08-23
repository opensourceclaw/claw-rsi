# claw-rsi pi-adapter (AgentTool 注册)

**To**: Jarvis (CodeAgent)
**From**: Friday (ArchitectAgent)
**Stage**: CODE
**Date**: 2026-08-22
**Pipeline**: 2-9 — 其余 pi-adapter

## 背景

claw-mem 已完成 pi-adapter（`pi_plugin/index.ts`），将 16 个 memory tools 包装为 pi agent 的 `AgentTool` 定义。现在 claw-rsi 也需要补齐。

## 任务：claw-rsi 的 pi-adapter

### 1. 创建 `pi_plugin/index.ts`

claw-rsi 有 3 个工具（contracts.tools）：`rsi_run_cycle`、`rsi_status`、`rsi_pull_signals`。

rsi 的工具是纯函数（`src/tools/rsi_run_cycle.ts` 等），不需要 bridge 层。直接 import 函数调用即可。

**重要**：rsi 的 `claw_rsi_plugin/src/index.ts` 从 `../../dist_ts/src` 导入（编译后的 JS），但 pi_plugin 应该从 `../src` 导入（TS 源码），因为 pi_plugin 是源码级导出。

参考关键 imports：
- `RSILoop`, `Observer` from `../src/rsi_loop`（或 `../src`）
- `createMemCollectors`, `createCogCollectors`, `createRlCollectors` from `../src`
- `ImprovementScorer`, `FailureAggregator`, `NeoclawBridge` from `../src/cortex/*`
- `ProposalGenerator`, `ProposalValidator`, `AutoRollback`, `AuditLineage` from `../src/evolution/*`

**关键约束**：rsi 的 `NeoclawBridge` 依赖 `neoclaw` 包（file: 依赖），pi_plugin 中需要 try/catch 优雅降级。可以参考 `claw_rsi_plugin/src/index.ts` 中的 `pullNeoclawSignals()` 模式。

**pi_plugin/index.ts 结构**：

```typescript
import type { AgentTool, AgentToolResult } from "@earendil-works/pi-agent-core";
import { Type } from "@sinclair/typebox";

// 工具函数（从 src 源码导入，非 dist_ts）
import { RSILoop, Observer } from "../src/rsi_loop";
import { 
  createMemCollectors, createCogCollectors, createRlCollectors,
  ImprovementScorer, FailureAggregator, NeoclawBridge,
  ProposalGenerator, ProposalValidator, AutoRollback, AuditLineage,
} from "../src";

function createCrossModuleObserver(): Observer {
  const observer = new Observer();
  observer.unregister("healthScore");
  observer.unregister("coverageScore");
  observer.unregister("performanceScore");
  for (const { metricName, label, collector } of createMemCollectors()) {
    observer.register(metricName, label, collector);
  }
  for (const { metricName, label, collector } of createCogCollectors()) {
    observer.register(metricName, label, collector);
  }
  for (const { metricName, label, collector } of createRlCollectors()) {
    observer.register(metricName, label, collector);
  }
  return observer;
}

async function run<T>(fn: () => T, toolCallId: string): Promise<AgentToolResult<T>> {
  try {
    const result = fn();
    const text = JSON.stringify(result ?? {});
    return { content: [{ type: "text", text }], details: {} };
  } catch (e) {
    return { content: [{ type: "text", text: JSON.stringify({ error: String(e) }) }], details: {} };
  }
}

export const rsiTools: AgentTool[] = [
  {
    name: "rsi_run_cycle",
    label: "RSI Run Cycle",
    description: "Run one complete RSI cycle: observe cross-module health metrics, analyze, propose, verify, and evolve",
    parameters: Type.Object({
      dryRun: Type.Optional(Type.Boolean({ description: "If true, proposals are computed but not applied" })),
    }),
    execute: async (id, params) => run(() => {
      const observer = createCrossModuleObserver();
      const loop = new RSILoop({
        config: { dryRun: params.dryRun ?? false },
        observer,
        proposalGenerator: new ProposalGenerator(),
        proposalValidator: new ProposalValidator(),
        autoRollback: new AutoRollback(),
        auditLineage: new AuditLineage(),
      });
      const result = loop.runCycle();
      return {
        success: result.success,
        message: result.message,
        proposalCount: result.proposals.length,
        appliedCount: result.applied.length,
        rejectedCount: result.rejected.length,
        snapshot: result.snapshot ? {
          healthScore: result.snapshot.healthScore,
          coverageScore: result.snapshot.coverageScore,
          performanceScore: result.snapshot.performanceScore,
        } : null,
      };
    }, id),
  },
  {
    name: "rsi_status",
    label: "RSI Status",
    description: "Print cross-module health report with improvement scores",
    parameters: Type.Object({}),
    execute: async (id, params) => run(() => {
      const observer = createCrossModuleObserver();
      const snapshot = observer.collect();
      return {
        healthScore: snapshot.healthScore,
        coverageScore: snapshot.coverageScore,
        performanceScore: snapshot.performanceScore,
      };
    }, id),
  },
  {
    name: "rsi_pull_signals",
    label: "RSI Pull Signals",
    description: "Pull typed failure signals from neoclaw and return an aggregated report",
    parameters: Type.Object({}),
    execute: async (id, params) => run(() => {
      try {
        const bridge = new NeoclawBridge();
        if (!bridge.isAvailable) {
          return { available: false, signalCount: 0, message: "neoclaw not available" };
        }
        const signals = bridge.pullFailureSignals();
        const agg = new FailureAggregator();
        const report = agg.aggregateTyped(signals);
        return {
          available: true,
          signalCount: signals.length,
          report: {
            totalTypes: report.totalTypes,
            totalOccurrences: report.totalOccurrences,
            trendingUp: report.trendingUp,
          },
        };
      } catch {
        return { available: false, signalCount: 0, message: "neoclaw bridge error" };
      }
    }, id),
  },
];

export default rsiTools;
```

### 2. 修改 `package.json`

在 exports 中加：
```json
"./pi": "./pi_plugin/index.ts"
```

在 peerDependencies 中加：
```json
"@earendil-works/pi-agent-core": "^0.84.2"
```

（如果已有 peerDependencies 字段就追加，没有就新建）

### 3. 验证

- 确保 `npx tsc --noEmit` 对 pi_plugin/index.ts 无类型错误
- 确保 `import { rsiTools } from "claw-rsi/pi"` 路径可解析

## 交付物

1. `pi_plugin/index.ts`（新文件）
2. `package.json`（修改：exports + peerDependencies）

## 验收标准

- [ ] pi_plugin/index.ts 语法正确，TypeScript 编译通过
- [ ] package.json exports 包含 `"./pi": "./pi_plugin/index.ts"`
- [ ] package.json peerDependencies 包含 `@earendil-works/pi-agent-core`
- [ ] 3 个 tool 定义完整（name/label/description/parameters/execute）
- [ ] NeoclawBridge 调用有 try/catch 优雅降级
- [ ] 从 `../src` 导入源码（非 `../dist_ts`）