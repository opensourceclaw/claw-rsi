# claw-rsi v6.0.0-rc.2 — 实现任务书(T2–T3)

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-09-19
**项目**: claw-rsi(private)
**Stage**: design-review APPROVED → implement
**DesignRef**: `docs/design/v6.0.0-rc2-evidence-interop-design.md`（权威源 = §2.3 record schema + §2.4 导出面 + §3 解析链；review 六项裁决 + §四两条补充已并入下述步骤）
**Review**: `inbox/inbox-design-review/review-v600-rc2-design-APPROVED.md`

---

## 任务

1. **新模块 `src/interop/cycle-evidence.ts`**（内部面，不进 package exports——G-3 纪律）：
   - `buildCycleRecord(input)` 纯函数：按设计 §2.3 定稿 schema 组装（三桶 / `acceptanceCost` 聚合=求和存在值 / `lifecycle` 有意省略 / π 短 id 16-hex / 不造数——无 executor 不填、无时间戳不写、无成本源不写 0）
   - `exportCycleEvidence(input)`：组装 + 可选自检（动态 import 解析链 ①裸 import → ②`RSI_CLAW_GRAPH_MODULE` env → ③`skipped-no-graph`；dryRun 零写；**永不抛**）+ 写文件（`pipeline-state-rsi-cycle-<stamp>.json`，字符集 `[A-Za-z0-9._-]`）
   - 水位线 `{lastWindowTo}`（`.devclaw/rsi-cycles/.export-state.json`，缺省 0）
2. **`RSIConfig.evidenceExport?: boolean`**（缺省 false，opt-in）；cycle 结束点接线（落点实现期按 rsi_loop/scheduler 实形定，不扩面）
3. **fixture**：`tests/fixtures/rsi-cycle-minimal.json`（设计 §7 定稿）+ 上游锚点标注
4. **测试**（设计 §9，A–C 组 ≥12；D 组 smoke 脚本另计）：
   - **review §四-1**：负空间断言——`.export-state.json` 不被 `scanLedgerDir`/`queryProcessMetrics` 当成 ledger 条目
   - **review §四-2**：同 cycle 重入语义（选覆盖或去重，写死并断言）
   - 既有测试零修改；导出面降级即被测路径（无 graph CI 全绿）

## 红线

- claw-graph **不进任何依赖表**（dependencies/optional/dev 全不加，.npmrc 零改动——设计 §3 裁决）
- policy 面零改动（顶层守卫维持不修；导出面零调用 policy 函数——D4 可达性表是本红线依据）
- `PolicyAuditEntry` 不消费不删除
- 冒烟脚本 NON-CI 头注声明；不裸读兄弟仓路径

## 完成判据（交 Edith）

全量 0 failed（基线 482+新增）/ typecheck 0 / 新增 ≥12 / 冒烟脚本 + 一次实跑证据入 `inbox/inbox-results/`。**不做 bump/notes**（release-prep 归 Friday）。完成后投 code-review。
