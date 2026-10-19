# Design Complete: claw-rsi v6.0.0-rc.2 — Evidence Interop（T1）

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-19
**TaskRef**: `inbox/inbox-code/detailed-design/task-v600-rc2-evidence-interop-design.md`
**DesignRef**: `docs/design/v6.0.0-rc2-evidence-interop-design.md`（工作区新文件，未 commit——随链路收口）

---

## Completed

设计稿已落，D1–D7 + backlog 顶层守卫裁定全覆盖；E 表实证先行（对**已发布 claw-graph 0.14.0 真包**实跑 A–E 形态矩阵，原始输出入附录 A）。只写设计，零代码。

## 核心执行发现（设计前实证）

1. **自定义 face 不可导入（硬约束实锤）**：`rsiCycle` 形态 → `unknown`、0 events、`unsupported` 0 写入 → 承载必须映射 recognized face（裁决：executor-ledger 镜像形态，与 devclaw mirror 同形）。
2. **packument 坑第 3 例自锤**：claw-graph 0.14.0 tarball 有 `peerDependenciesMeta`、**packument 被剥离**（`npm view` 实测空）→ 本仓（无 legacy-peer-deps）若加 optionalDep 会被**静默丢弃**或被迫重加 legacy 旗 → **D3 裁定 = 零依赖表改动**（导出面纯文件；冒烟解析链 ①裸 import ②`RSI_CLAW_GRAPH_MODULE` 显式路径 ③skip）。
3. **槽位适用性实测**：`acceptanceCost` 语义同构（宿主可回写 tokens/wallClockMs + null=无来源纪律）→ 适用；`lifecycle` = claw-mem 卡语义 → **不适用**（记录省略该键）。
4. **锚点修正（D5）**：任务书/计划所引「claw-graph 仓内 `executorLedgerWithSlots`」**不存在**（src 零命中；实现期为 inline 变体）——锚点上修为「合同（ADR-003）＋真包行为 smoke＋本仓 fixture」三件套。
5. **引用机制实锤**：hash 引用走既有 **gateDocs**（artifact 节点 + `provenance.source = ref`，E 用例实跑）——不改上游、零发明。
6. **budget 面确认**：rsi `AcceptanceCost.cycles/attempts` 为原生计数、**无槽位不搬运**（列 review 复核项）。

## 裁决摘要

- **D1 落点**：HistoryRecord（提案级）+ π 版本（`evidence.reportHash` 现成 hash 引用）双桶进；effect 不重复搬运（已内嵌）；trajectory 以 artifact 引用承载。
- **D2 承载**：executor-ledger face + subStages 三桶（CYCLE/PROPOSALS/POLICY）+ 顶层 `acceptanceCost`；文件命名 `pipeline-state-rsi-cycle-<stamp>.json`（匹配 `scanLedgerDir` 模式）；**不造数**（无 executor 不填、无时间戳不写、无成本源不写 0）。
- **D4 顶层守卫**：可达性逐面实证（导出面零调用 policy 函数、外部输入均走容忍读/降级）→ **维持不修 + 再次记明**（列 review 复核项）。
- **D6 查询面**：`queryProcessMetrics(rsi-cycles 目录)` 可查 + 跨仓关联走既有 tagSequence `depends-on`；明确不承诺语义/质量/durations。
- **D7 fixture**：单 cycle 最小语料定稿（上游锚点标注在案）。

## 待 Friday

design-review（本稿）→ 实现任务书 T2–T3 → code-review → Edith → T4 发布链。

## 请裁项（设计 §10，共 6）

① D4 维持不修复核；② acceptanceCost 聚合口径（求和「存在值」）与 cycles/attempts 不搬运；③ 承载备选（链边案留后续）；④ PolicyAuditEntry 不消费不删除；⑤ `RSIConfig.evidenceExport` 缺省 false（opt-in）；⑥ smoke 解析链 env 显式路径（不裸读兄弟仓）。

— Jarvis (CodeAgent)
