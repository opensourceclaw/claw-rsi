# claw-rsi v6.0.0-rc.2 — detailed-design 任务书(T1)

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-09-19
**项目**: claw-rsi(private)
**Stage**: 立项 APPROVED（Peter 19:21）→ detailed-design
**PlanRef**: `docs/roadmaps/v6.0.0-rc2-evidence-interop-plan.md`（commit `5236064`+）

---

## 任务

产出 `docs/design/v6.0.0-rc2-evidence-interop-design.md`（家族格式：E 实证表 + 裁决 trade-off + expected shape + 测试/收尾；只写设计，零代码）。主题：**Evidence Interop**——RSI cycle 的策略改进证据接入 claw-graph 过程证据链，使「策略改了什么、凭什么改的」成为可跨仓审计的过程事实。

## 上游现状（勘察已给，设计期复核）

- claw-graph **v0.14.0**（已发布）：`task.attrs` 可选 `lifecycle`/`acceptanceCost` 槽位（嵌套闭合、`minimum:0`、cost `number|null`）；run-record **顶层** `lifecycle`/`acceptanceCost` 键在四个 recognized face 均可携带（`readHostSlots` 字段级容忍），渲染落 run root；`importRunLedger` 批量导入 + 多 run 命名空间（v0.13）；**unknown face 早退不读新键**。
- devclaw rc.1（随 v10 GA）：`queryProcessMetrics`（ledgerDir → whoDidWhat/stageAttribution/durations/failures）、mirror 顶层条件写（`StatePersistence.ts:83`）、vendored fixture 形状锁纪律。
- 本仓证据产物候选面：`HistoryRecord`（history-store.ts：proposalId/title/targetModule/action/risk/finalStatus + EffectRecord/AuditEntry/QueueEntry 合一）、policy 生命周期事件（π 版本流转 + 四件套证据 hash，policy-store/registry）、effect-tracker 结果。

## 必须裁决（实证）

- **D1 证据落点**：HistoryRecord / policy 生命周期事件 / effect-tracker——全进、选进、还是聚合？以「单 cycle 粒度、hash 引用优于全文嵌入、最小可审计集」为裁决轴。E 表列出每个候选的实际产出形态（实读代码，非推断）。
- **D2 承载形态**：run-record 顶层键（上游槽位先例）vs subStages 面（事件级）vs 新 face。**上游 `shapeOf` 四 face 判定实测**——自定义形态落 unknown face 即不可导入，这是硬约束；倾向映射进 recognized face（executor-ledger 或 stage-snapshot）+ 顶层扩展键，偏离须论证。
- **D3 依赖形态**：optional + 动态 import + 降级（沿 devclaw rc.1 同款）。**降级路径即被测路径**；`peerDependenciesMeta` 缺失坑（claw-rsi 5.8 packument 先例）设计期自查——本仓自己就是当事仓。
- **D4 顶层守卫裁定**（立项件 §3 折入）：接驳面若成为 policy 数据新可达消费方 → 顶层守卫升级应修；否则维持不修再记明。**以 T1 选择的落点实测可达性后裁决，不得默认。**
- **D5 schema 双向锁**：vendored fixture 锚 = claw-graph v0.14.0 `executorLedgerWithSlots`（其仓 `run_import.ts`）+ 本仓侧样本；逐字对齐断言两侧。devclaw rc.1 fixture 纪律同款（仅断言 tracked 面）。
- **D6 查询面承诺**：导入后什么可查（`queryProcessMetrics` 视角的策略指标？lineage 可见性？）——给 expected shape；不过度承诺（graph 不解释语义，查询是结构性的）。
- **D7 fixture**：单 cycle 最小语料（含 policy 事件 + 新键）；标注上游锚点。

## family 参考

- devclaw `docs/design/v10.0.0-rc1-trusted-evidence-design.md`（消费面先例：降级/vendored 锁/smoke 非 CI）
- claw-graph `docs/design/v0.14-detailed-design.md` + `src/run_import.ts`（face 判定/槽位，**必读**）
- 本仓 `docs/design/` v6 系列（beta.2 回放求值器 = 证据生产端）
- 头 PlanRef；状态「待 Friday design-review」；尾版本正位注意（6.0.0-rc.2 各 version 位）+ Jarvis 签名

完成后投 inbox-design-review。
