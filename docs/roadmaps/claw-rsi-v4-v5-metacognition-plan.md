# claw-rsi v4.x + v5.x 迭代计划 - 元认知协同

**规划时间**: 2026-06-11
**版本范围**: v4.x - v5.x
**Author**: Friday
**协同项目**: claw-ctx, claw-cog, claw-rl

---

## 概述

claw-rsi 在元认知架构中负责 **模式层面的元认知** (Pattern-Level Metacognition)，即"什么模式是对的"。

配合 claw-ctx 的 PredictionEngine 和 MCE，形成完整的模式识别协同。

---

## v4.x 迭代计划

### v4.1.0 - 与 claw-ctx v5.0.0 协同

**协同对象**: claw-ctx v5.0.0 (Cross-Domain Intelligence)

| 功能 | 说明 | 状态 |
|------|------|------|
| PatternQueryAPI | 模式查询API服务化 | ⏳ |
| CrossDomainPatterns | 跨域模式识别 | ⏳ |

---

## v5.x 迭代计划

### v5.0.0 - MCE 集成 (与 claw-ctx v6.0.0 协同)

**Milestone**: M2 - Active Cognition

| 功能 | 说明 | 协同 |
|------|------|------|
| PatternEvolution | 模式演化（与 MCE 集成） | claw-ctx v6.0.0 |
| SkillPatternMiner | 技能模式挖掘 | claw-rl v6.0.0 |
| ContextPatternAnalyzer | 上下文模式分析 | claw-cog v6.0.0 |

### v5.1.0 - Intent Engineering 支持

**协同对象**: claw-ctx v7.0.0 (Enterprise)

| 功能 | 说明 | 协同 |
|------|------|------|
| GoalPatternMatcher | 目标模式匹配 | claw-ctx v7.0.0 |
| ValuePatternExtractor | 价值模式提取 | claw-gov |

---

## 元认知协同架构

```
claw-rsi v5.x
    │
    ├── PatternMiner (from v3.0)
    │       ↓
    │   PredictionEngine ──→ claw-ctx v5.0.0 (ContextPredictor)
    │
    ├── PatternMerger
    │       ↓
    │   MCE Integration ──→ claw-ctx v6.0.0 (SkillCrossover)
    │         │
    │         └──→ claw-rl (Meta-Learning)
    │
    └── PatternLibrary
            ↓
        Intent Engineering ──→ claw-ctx v7.0.0 (GoalAlignValidator)
                  │
                  └──→ claw-gov (ValueHierarchy)
```

---

## 版本依赖

```
claw-rsi v4.x → v5.x
├── v4.1.0: claw-ctx >= v5.0.0
├── v5.0.0: claw-ctx >= v6.0.0, claw-rl >= v6.0.0, claw-cog >= v6.0.0
└── v5.1.0: claw-ctx >= v7.0.0, claw-gov >= v7.0.0
```

---

## 论文参考

| 论文 | 应用于 |
|------|--------|
| 2601.21557 - Meta Context Engineering | v5.0.0 MCE 集成 |
| 2603.09619v2 - Context Engineering: Corporate | v5.1.0 Intent Engineering |

---

## 更新日志

- 2026-06-11: Initial metacognition coordination plan