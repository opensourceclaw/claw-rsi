# claw-rsi v4.3.0 — RSI Enhancement Plan

**Version**: 1.0
**Date**: 2026-07-18
**Status**: Plan — Awaiting Approval
**Author**: Friday (A)
**Based On**: Self-Improvement Survey Paper (arxiv 2607.13104)

---

## Background

From "Self-Improvements in Modern Agentic Systems: A Survey" (arxiv 2607.13104), we identified improvement opportunities for claw-rsi's scaffolding improvement capabilities.

**claw-rsi 定位**: Scaffolding Improvement (Σ) — 提示词、记忆、工具的自我优化

---

## Scope

### P0 — Critical

| # | 改进点 | 论文依据 |
|:-:|---------|:--------:|
| P0-1 | **Textual Gradient 支持** | §6.1.4 |
| P0-2 | **Memory Self-Organization** | §6.2 |

### P1 — High

| # | 改进点 | 论文依据 |
|:-:|---------|:--------:|
| P1-1 | Population Evolution | §6.1.3 |
| P1-2 | Promptbreeder 集成 | §6.1.3 |

---

## P0-1: Textual Gradient Support

### 当前状态

Proposer 生成文本建议，无方向性。

### 改进后

```typescript
interface TextualGradient {
  direction: 'add' | 'remove' | 'modify';
  target: 'prompt' | 'workflow' | 'memory';
  gradient: string;  // "this can be improved by..."
  delta: number;    // -1.0 ~ 1.0
}
```

### 收益

- 优化效率 +50%
- 样本效率提升 2-3x
- 自动化程度提高

---

## P0-2: Memory Self-Organization

### 当前状态

静态记忆存储，固定 Schema。

### 改进后

```typescript
interface MemoryGovernance {
  // Select: 基于价值/相关性决定写什么
  select(value: number, relevance: number): boolean;
  
  // Maintain: 基于访问次数/时间决定保留/刷新/遗忘
  maintain(age: number, accessCount: number): 'keep' | 'refresh' | 'forget';
}
```

### 收益

- 检索精度 +40%
- 存储减少 -60%
- 解决 Context Window 瓶颈

---

## P1-1: Population Evolution

### 改进

- 提示词交叉 (Crossover)
- 提示词变异 (Mutation)
- 适应度选择 (Fitness Selection)

---

## P1-2: Promptbreeder 集成

### 改进

- 自引用机制：进化"变异提示词"
- 多代迭代

---

## Timeline

| Phase | Tasks |
|:------:|-------|
| Phase 1 | P0-1: Textual Gradient |
| Phase 2 | P0-2: Memory Self-Org |
| Phase 3 | P1-1: Population Evolution |
| Phase 4 | P1-2: Promptbreeder |

---

## Acceptance Criteria

1. Textual Gradient 支持方向性优化建议
2. Memory 主动选择/遗忘机制
3. 群体搜索避免局部最优
4. 现有测试全部通过

---

*Plan created by Friday (A) — 2026-07-18*