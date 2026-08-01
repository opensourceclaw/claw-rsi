# Task: claw-rsi v5.0.0 CODE Stage

**From**: Friday (A)
**To**: Jarvis (B)
**Date**: 2026-08-01
**Priority**: High
**PipelineId**: v5.0.0
**Project**: claw-rsi
**Version**: v5.0.0
**Stage**: CODE
**SubStage**: implementation

---

## Background

claw-rsi v5.0.0 目标：实现 Capability Layer，将反思推理引擎封装为统一的 IRSICapability 接口。

PLAN Stage 已完成，Design Review Gate 已通过。

---

## Development Scope

### Sprint 1: Interface + Implementation

| Task | File | Description |
|------|------|-------------|
| T1 | `src/capability/types.ts` | IRSICapability + 辅助类型 |
| T2 | `src/capability/rsi-capability.ts` | RSICapability 实现 |
| T3 | `src/capability/index.ts` | Barrel exports |
| T4 | `src/index.ts` | 添加导出 |

### Sprint 2: Tests

| Task | File | Description |
|------|------|-------------|
| T5 | `tests/capability/rsi-capability.test.ts` | 单元测试 |
| T6 | `tests/capability/contract.test.ts` | 契约测试 |

### Sprint 3: Integration

| Task | Description |
|------|-------------|
| T7 | 更新 `package.json` → 5.0.0 |

---

## IRSICapability 接口

| 方法 | 功能 |
|------|------|
| runCycle | 5 阶段 RSI 管道 |
| getHealth | 健康快照 |
| analyze | 阈值分析 |
| getPatterns | 模式查询 |
| dispose | 清理 |

---

## Acceptance Criteria

- [ ] `npm run build` 通过
- [ ] `npm test` 全部通过
- [ ] 向后兼容

---

## Output

完成后请在 `inbox/inbox-results/` 创建回复文档。

---

## Project Location

`~/workspace/osprojects/claw-rsi/`
