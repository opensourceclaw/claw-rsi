# claw-rsi v5.0.0 PRD — Capability Layer 迁移

**Author**: Jarvis (B) · **Date**: 2026-08-01 · **Status**: PLAN

---

## 1. Background

claw-rsi v4.2.0 通过 `RSILoop` 类暴露 5 阶段反思管道（Observe→Analyze→Propose→Verify→Evolve），无标准化 capability 接口。OpenClaw Runtime 需要 `IRSICapability` 统一调用。

## 2. Goal

将 RSILoop 封装为 `IRSICapability` 接口。

## 3. Requirements

| 方法 | 来源 | 描述 |
|------|------|------|
| `runCycle()` | RSILoop.runCycle | 执行完整 RSI 周期 |
| `getHealth()` | Observer.collect | 健康快照 |
| `analyze(snapshot?)` | Analyzer | 阈值分析 |
| `getPatterns()` | PatternLibrary | 模式查询 |
| `dispose()` | — | 资源清理 |

```typescript
interface IRSICapability {
  readonly name: "rsi";
  runCycle(): Promise<RSICycleResult>;
  getHealth(): Promise<HealthSnapshot>;
  analyze(snapshot?: HealthSnapshot): Promise<AnalysisReport>;
  getPatterns(): Promise<PatternSummary[]>;
  dispose(): Promise<void>;
}
```

## 4. Scope

- **Core**: RSILoop.runCycle — 完整 5 阶段管道
- **Observability**: getHealth + analyze
- **Patterns**: getPatterns from PatternLibrary
- **Internal**: Collectors, Evolution sub-modules, Verifier, Proposer

## 5. Backward Compatibility

All v4.2.0 exports preserved. No breaking changes.

## 6. Acceptance

- [ ] IRSICapability interface defined
- [ ] RSICapabilityAdapter implemented
- [ ] `npm run build` + `npm test` pass
