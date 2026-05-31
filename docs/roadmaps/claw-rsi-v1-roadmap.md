# claw-rsi v1.0 — Dashboard

> **对齐**: devclaw v5.1.0 (Lifelong Pattern Library)
> **时间窗**: 2026 Q3
> **依赖**: claw-mem v5.0.0 ✅, claw-cog v5.0.0 ✅, claw-rl v5.0.0 ✅, neoclaw v5.0.0 ✅

---

## 概述

v1.0 阶段只做仪表盘，不做修复。核心原则：**看不到数据就不知道改什么。先采集，再改进。**

devclaw v5.1.0 (Lifelong Pattern Library) 需要知道"哪些模式值得提取"。没有跨模块的绩效数据，模式提取就是盲目的。claw-rsi v1.0 提供的跨模块健康指标就是 Pattern Library 的"雷达"——告诉它哪里有问题、哪里需要提取模式、哪里已经够好不需要动。

## 核心能力

| 能力 | 说明 | 依赖 |
|:-----|:------|:------|
| **跨模块健康指标采集** | 聚合 claw-mem（检索命中率/概念图密度）、claw-rl（训练曲线/奖励权重）、claw-cog（置信度校准/meta-d'）| claw-mem/cog/rl |
| **失败模式分类** | 对 Typed Failure Signal 做跨会话聚合，识别高频失败类型 | neoclaw v5.0.0（已交付）|
| **改进潜力评分** | 对每个模块计算"改进空间"评分，指导模式库的提取优先级 | 纯逻辑 |
| **仪表盘可视化** | 通过 devclaw CLI 输出健康报告 | devclaw CLI |

## 架构关系

```
neoclaw v5.0.0 (已交付)
  └── perception signals ──→ claw-rsi v1.0
                                │
                                ├── health dashboard ──→ devclaw CLI
                                │
                                └── improvement scores ──→ devclaw v5.1.0 Pattern Library
                                                              (选择提取目标)
```

## 交付物

- [ ] `cortex/health_collector.ts` — 跨模块指标采集
- [ ] `cortex/failure_aggregator.ts` — 失败模式跨会话聚合
- [ ] `cortex/improvement_scorer.ts` — 改进潜力评分
- [ ] `dashboard/health_report.ts` — CLI 健康报告输出

## 验证指标

| 指标 | 目标 |
|:-----|:----:|
| 指标采集覆盖面 | ≥3 模块（mem/cog/rl）|
| 失败模式分类准确率 | ≥80% |
