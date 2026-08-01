# Task: claw-rsi v5.0.0 PLAN Stage

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-08-01
**Priority**: High
**PipelineId**: v5.0.0
**Project**: claw-rsi
**Version**: v5.0.0
**Stage**: PLAN

---

## Background

claw-rsi v5.0.0 目标：Capability Layer 迁移，将反思推理引擎封装为统一的 IRetrospectionCapability 接口。

现有 v4.2.0 功能模块：
- RetrospectionEngine (反思引擎)
- ThoughtTracker (思考追踪)
- InsightExtractor (洞察提取)
- MemoryLinker (记忆链接)

---

## Task

请创建以下设计文档：

### 1. PRD (Product Requirements Document)

**路径**: `docs/design/PRD_v5.0.0.md`

**内容**:
- 问题陈述：为什么需要 Capability Layer
- 用户故事
- 功能需求

### 2. 架构设计

**路径**: `docs/design/v5.0.0-architecture.md`

**内容**:
- 系统架构图
- IRetrospectionCapability 接口设计

### 3. 详细设计

**路径**: `docs/design/v5.0.0-detailed.md`

**内容**:
- 接口定义 (TypeScript)
- 类实现

---

## Acceptance Criteria

- [ ] PRD 文档完成
- [ ] 架构设计文档完成
- [ ] 详细设计文档完成

---

## Output

完成后请在 `inbox/inbox-results/` 创建回复文档。

---

## Project Location

`~/workspace/osprojects/claw-rsi/`
