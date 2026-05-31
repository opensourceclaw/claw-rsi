# claw-rsi v2.0 — Auto-Fix

> **时间窗**: 2026 Q3-Q4
> **依赖**: claw-mem v5.0.0 ✅, claw-cog v5.0.0 ✅, claw-rl v5.0.0 ✅, claw-gov v5.0.0 ✅
> **消费方**: neoclaw, devclaw

---

## 概述

v2.0 将 claw-rsi 从"观测仪表盘"升级为"自动修复引擎"。

**关键约束**：只改 Harness（工具/提示/重试逻辑），不改 Weights（权重更新属于 claw-rl）。

### 架构关系（纠正后）

```
claw-rsi v2.0 (Self-Improvement Engine)
  │
  ├── 采集 → cortex/failure_aggregator.ts (v1.0 已有)
  ├── 分析 → cortex/improvement_scorer.ts (v1.0 已有)
  ├── 生成 → evolution/proposal_generator.ts (v2.0 新增)
  ├── 验证 → evolution/proposal_validator.ts (v2.0 新增)
  │              └── claw-gov L1-L6 门控
  ├── 应用 → 输出改进提案给上层应用
  │              ├── neoclaw: 策略调整建议
  │              └── devclaw: 配置/工具/重试逻辑优化
  └── 回滚 → evolution/auto_rollback.ts (v2.0 新增)
                   └── claw-mem: 存储基线 + 审计谱系
```

## 核心能力

| 能力 | 说明 | 论文参考 |
|:-----|:------|:---------|
| **改进提案生成** | 基于健康指标自动生成策略/配置改进提案 | SIA (Harness 更新) |
| **沙箱验证** | 在隔离沙箱中验证提案，通过 claw-gov 门控 | SAHOO (GDI) |
| **自动回滚** | 改进导致指标下降时自动回退到基线 | SAHOO (约束不变性) |
| **提案审计谱系** | 每次改进提案的完整谱系记录 | claw-mem Provenance |

## 交付物

- [ ] `evolution/proposal_generator.ts` — 改进提案生成
- [ ] `evolution/proposal_validator.ts` — 沙箱验证 + SAHOO GDI
- [ ] `evolution/auto_rollback.ts` — 自动回滚
- [ ] `evolution/audit_lineage.ts` — 提案谱系记录

## 验证指标

| 指标 | 目标 |
|:-----|:----:|
| 提案接受率 | ≥60%（通过治理门控的比例）|
| 自动回滚率 | ≤10%（回滚占总改进比例）|

## 参考论文

- **SIA** (arXiv 2605.27276) — Self-Improving AI with Harness & Weight Updates
- **SAHOO** (ICLR 2026 RSI Workshop) — Goal Drift Index + 约束不变性检查
