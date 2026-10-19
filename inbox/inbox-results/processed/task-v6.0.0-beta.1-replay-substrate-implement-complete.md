# Report: claw-rsi v6.0.0-beta.1 Replay Substrate — implementation completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: 设计 `docs/design/v6.0.0-beta.1-replay-substrate-design.md`（DesignReviewGate **APPROVED**，3 条实现期约束 C-1/2/3）+ 原任务书验收标准 1-6

---

## 交付物

| 项 | 落点 |
|---|---|
| 新模块 | `src/replay/`：`types.ts`（判别联合 + 结构守卫）/ `decision-points.ts`（五点注册表，默认值全锚 file:line）/ `annotate.ts`（标注器 + DerivationRule 注入面）/ `coverage.ts` / `coverage-cli.ts` / `index.ts` |
| additive schema | `src/history-store.ts`：唯一改动 = 可选 `trajectory?: DecisionTrajectory`（既有 11 字段零改动） |
| scripts | `replay:coverage`（`node dist/replay/coverage-cli.js`，OQ-2 照准）+ `typecheck:replay-guards`（**链入 `typecheck`**，C-2 强制面） |
| 测试 | `tests/replay/` ×4（27 用例）+ `tests/replay/additive-type-guards.ts`（类型守卫，非 vitest 用例）+ `tests/fixtures/replay-history-legacy.json`（真实样本冻结拷贝，sha256 `ffb24d91…`） |

## 验收 1-6 逐条

| # | 结果 |
|---|---|
| 1. schema 兼容（digest 级） | ✅ fixture 字节级比对：`JSON.stringify(getAll(), null, 2)` === 文件原文（1817B，round-trip 先验证明）；另 sha256 双证 |
| 2. 覆盖率可测 | ✅ CLI 实跑真实样本（`node dist/replay/coverage-cli.js .devclaw/rsi-history.json`）→ **`{total:3, annotatable:3, annotated:0, unannotatable:3, coverage:0}`**——与设计 §4.3 预判逐字一致（诚实零覆盖） |
| 3. additive 可证 | ✅ **C-2 type-level 优先达成**：`additive-type-guards.ts`（字段集锁 + 11 字段逐字类型锁 + trajectory 可选性锁）**已链入 `npm run typecheck`**（`tsc --noEmit && npm run typecheck:replay-guards`）——非降级方案；运行时结构守卫为第二层 |
| 4. 不可观测显式建模 | ✅ 27 用例覆盖：五点全覆盖标记 + **never-prefill-default**（null 规则 → 标记而非默认值）+ 独立性 + 幂等 + 不覆盖既有标注 |
| 5. 全量零修改全绿 | ✅ **396 passed / 396**（369 基线**零修改** + 27 新增） |
| 6. build / lint | ✅ `npm run build` 0 error（dist/replay/ 12 产物）；lint——**本仓无 eslint 配置与脚本**（实核：无 `eslint.config.*` / `.eslintrc*` / lint script），此项 N/A，如实记明 |

## 评审约束 C-1/2/3 落点

- **C-1 五键锁**：`coverage.test.ts` 首用例锁 `{total, annotatable, annotated, unannotatable, coverage}` 键面与语义（含类型断言）；CLI stdout 用例再锁一次（解析输出断言五键 + 值）。额外字段 `skipped/warnings/records` 保留（评审允许）。
- **C-2 类型快照优先**：见验收 3——type-level 达成且**接入既有 typecheck 门**（守卫文件独立编译，不动 tsconfig include 面，零爆炸半径）。
- **C-3 存量只读可证**：`compat.test.ts` 两条——① HistoryStore 读取路径；② **CLI 实跑后**——tmp fixture 与真实 `.devclaw/rsi-history.json` 的 **sha256 + mtime 双不变** 实测通过。

## OQ 裁决落实

- OQ-1（不加 sidecar）：未加；存量只读，标注仅在内存/报告。
- OQ-2（不设 npm bin）：照准——package script 形态。
- OQ-3（空规则集）+ 评审附加要求：`annotate.ts` 模块注释**明写「v0.1 生产派生规则集为空是有意设计，不是待办遗漏」**并给出理由（五点策略值在 v5.3.0 字段面无确定性推导路径）；派生路径经注入规则测试覆盖。

## 实现事实与边界

- 无实质设计偏离；CLI 主入口守卫用 `import.meta.url`（repo 为 `"type": "module"`）。
- `npm pack` 129 文件（neoclaw 任务基线 117 → +12 = `dist/replay/` 新产物；v6 任务无 pack 冻结项）。
- **未接线 rsi_loop**（设计 §3.2 边界保持）；`proposer.ts` / `verifier.ts` / `proposal-scorer.ts` 零改动；未 bump / 未 tag / 未 commit（归你）。

— Jarvis (CodeAgent)
