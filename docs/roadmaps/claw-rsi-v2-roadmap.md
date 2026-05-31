# claw-rsi v2.0 — Auto-Fix

> **对齐**: devclaw v5.2.0 (Self-Evolving Engineer) — **核心依赖**
> **时间窗**: 2026 Q4
> **依赖**: devclaw v5.2.0, claw-gov v5.0.0 ✅, 以及所有 v1.0 依赖

---

## 概述

v2.0 是 claw-rsi 的核心阶段。devclaw v5.2.0 (Self-Evolving Engineer) 需要 RSI 引擎来驱动自我进化。这不是一个附加功能——**RSI 是 v5.2.0 的核心依赖**。

**关键约束**：v2.0 只改 Harness（工具/提示/重试逻辑），不改 Weights（权重更新）。SIA 论文证明双轨最佳，但 Weights 更新属于 claw-rl 的 RL 管线。

## 核心能力

| 能力 | 说明 | 论文参考 |
|:-----|:------|:---------|
| **改进提案生成** | 基于健康指标自动生成策略/配置改进提案 | SIA（Harness 更新）|
| **沙箱验证** | 改进提案在隔离环境中验证后通过门控 | PEV Loop（已有）|
| **自动回滚** | 改进导致指标下降时自动回退 | SAHOO（GDI）|
| **提案审计谱系** | 每次改进提案记录完整谱系（谁提议/基线/结果）| claw-mem Provenance|

## 对齐 devclaw v5.2.0

```
devclaw v5.2.0 Self-Evolving Engineer
  │
  ├── core: claw-rsi v2.0
  │     ├── 采集执行数据
  │     ├── 分析失败模式
  │     ├── 生成改进提案
  │     ├── claw-gov L1-L6 门控
  │     └── 通过则应用 / 失败则回滚
  │
  ├── safety: SAHOO-style Goal Drift Index (claw-gov L6)
  └── verification: NSRSA-style 符号验证门控 (devclaw Verify)
```

## 架构关系

```
devclaw v5.2.0 PEV Loop (元层面)
  │
  ├── Plan: claw-rsi 分析仪表盘 → 生成改进提案
  ├── Execute: 在沙箱中应用改进
  ├── Verify: TestRunner + PolicyComplianceSensor + GDI
  └── 回馈: 通过→合并 / 失败→回滚+记录
```

## 交付物

- [ ] `evolution/proposal_generator.ts` — 改进提案生成
- [ ] `evolution/proposal_validator.ts` — 沙箱验证 + SAHOO GDI 集成
- [ ] `evolution/auto_rollback.ts` — 自动回滚
- [ ] `evolution/audit_lineage.ts` — 提案谱系记录
- [ ] claw-gov L6 集成：改进提案的伦理合规门控

## 验证指标

| 指标 | 目标 |
|:-----|:----:|
| 提案接受率 | ≥60%（通过治理门控的比例）|
| 自动回滚率 | ≤10%（回滚占总改进比例）|
| SWE-bench 趋势 | 持续上升（每次发版后记录）|

## 参考论文

- **SIA** (arXiv 2605.27276) — Self-Improving AI with Harness & Weight Updates
- **SAHOO** (ICLR 2026 RSI Workshop) — Goal Drift Index + 约束不变性检查
- **NSRSA** (arXiv 2603.21558) — 符号验证门控数据质量
