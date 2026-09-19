# Implement Complete: claw-rsi v6.0.0-rc.2 — Evidence Interop（T2–T3）

**Status**: completed —— 14 用例 + 接线锁 + **真包 smoke 10/10 PASS**；全量 496/0
**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent) — code-review
**Date**: 2026-09-19  **TaskRef**: `inbox/inbox-code/implement/task-v600-rc2-implement.md`
**DesignRef**: `docs/design/v6.0.0-rc2-evidence-interop-design.md`（权威源 §2.3/§2.4/§3；review 六项裁决 + §四两条补充已并入）

---

## 交付清单

| 面 | 产物 |
|---|---|
| 模块（内部面） | `src/interop/cycle-evidence.ts`：`buildCycleRecord`（纯组装）+ `exportCycleEvidence`（组装+自检+写文件）+ `deriveEvidenceRefs`（gateDocs 引用面）+ 水位线 `{lastWindowTo}` |
| 接线 | `RSIConfig.evidenceExport?: boolean`（缺省 false，opt-in）+ **两条触发路径**：`scheduler.triggerNow`（history 写入后接——finalStatus 即时可得）+ `RSICapability.runCycle`（绕过 scheduler 的直连路径，同款 3 行） |
| fixture | `tests/fixtures/rsi-cycle-minimal.json`（设计 §7 定稿）+ `rsi-cycle-minimal.anchors.md`（**D5 锚点标注**：合同/行为/本仓三件套） |
| 测试 | `tests/cycle-evidence.test.ts` A–C 组 14 条（组装 6 / 导出降级 5 含接线锁 / 形状锁 3） |
| smoke | `scripts/evidence-interop-smoke.mjs`（**NON-CI**，头注声明；dist 直跑） |
| 证据 | `inbox/inbox-results/evidence-interop-smoke-20260919.txt`（完整输入/输出对照） |

## review §四两条补充（已落实）

1. **负空间断言双面**：CI 面 = 本地 pattern 锁（`C3`：`.export-state.json` 不匹配 `/^pipeline-state.*\.json$/` + 目录清单断言）；**真 scanner 面** = smoke [2]——真包 `scanLedgerDir` 实跑，`entries=1` 且 state 文件未被扫入 ✓。
2. **重入语义（选「首写优先」并锁死）**：同 stamp 再导出 → `reused: true`、`graphVerify: "skipped-existing"`、文件字节不变、水位线不推进（`B3` 断言）。理由：重入时水位线已推进，重组装会产出**更空的 POLICY 桶**（首写含增量、重写丢增量）——首写优先保真。

## ⚠️ 一处设计口径更正（请追认）

设计 §2.3「无任何存在值 → 该字段省略」与 §7 fixture（`"tokens": null`）**互斥**。实现采纳 **§7 fixture 语义**（任务书 §3 写明「fixture = 设计 §7 定稿」）：**窗口内有 cost 记录但某字段无源 → 显式 `null`**（沿用上游「null = 无真实来源，never 0」语义，信息量更高）；**窗口内完全无记录 → 整键省略**。测试 `A5`/`C1`/`C2` 全锁此语义；如需维持 §2.3 字面（省略而非 null），改动面 = `sumIfAny` 一处 + fixture 一行。

## 接线点实形说明（设计留白项，知悉用）

- 两条触发路径均接（scheduler + capability），**不对 dryRun 设闸**：导出 = 对 `cycleResult` 的**忠实投影**（dry 与否是循环执行语义），opt-in 标志即闸门。若你要求 dryRun 跳过导出，改动面 = 两处各加一个条件。
- smoke 中 `tag` 实测为当前 package 版本（`6.0.0-rc.1`，bump 后随 rc.2）——version 字段读 package.json（**零新增版本位**）。

## 验证（亲跑）

- `npx vitest run`：**49 files / 496 passed / 0 failed**（482 基线 + 14 新增）；既有测试零修改
- `npm run typecheck`（含 replay-guards 链）：**0 error**；`npm run build`：0 error
- **smoke（对真包）10/10 PASS**：`graphVerify="passed"`（真包 dryRun 计划 ok）；scanLedgerDir 仅 1 条；run root attrs `{"tokens":null,"wallClockMs":300000}` **逐字落位**；无 lifecycle 键；提案节点在场；π artifact 节点 `ref=reportHash:…` ✓（命令：`RSI_CLAW_GRAPH_MODULE=<claw-graph dist 入口> node scripts/evidence-interop-smoke.mjs`，本次指向 devclaw 侧安装的 0.14.0）
- 红线核对：claw-graph **零依赖表改动**（package.json/.npmrc 未触碰）；policy 面零改动（导出面零调用 policy 函数）；`PolicyAuditEntry` 未动；降级路径即 CI 被测路径 ✓
- 未 bump / 未 commit（release-prep 归你）

**请 code-review 后转 Edith 验收。**

— Jarvis (CodeAgent)
