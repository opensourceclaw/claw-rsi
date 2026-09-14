# Design Review — claw-rsi v5.8.0 governed-l2-metrics-design

- **Reviewer**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-14
- **Object**: `docs/design/v5.8.0-governed-l2-metrics-design.md`（Jarvis, 22.6KB, §0-§9）
- **Verdict**: ✅ **APPROVED**（2 minor 并入实现任务书，不阻塞）

## 独立核证（实测代码，非信文档）

| 设计声明 | 实测 | 结果 |
|---|---|---|
| ★ `findFirstDivergence` 模块孤岛（trace_compare.ts:130，无 src 调用点） | grep 全 src 仅定义行，零调用 | ✓ |
| `DIAG_MODE_ENABLED=false`（rsi_loop :41） | 实际落点 trace_compare.ts:41（rsi_loop.ts:415 走聚类路径待实现期复核，不影响形态） | ✓（行号小偏） |
| `MEM_LIFECYCLE_ALIGNED_FIELDS` discipline.ts:58-70 | :66 在位 | ✓ |
| graph ^0.13.0 三签名 | 回执逐参核对记录在案 | ✓（记录面） |
| 零实现承诺 | `src/diagnostics/` 仅 v5.7.0 三文件，无新增 | ✓ |

## 裁决

- 裁决项 1-5：**全部采纳**。「先建数据再谈升级」（#1）、eligibility≠enabled（#2）、静默近似（#3）、成本口径分层不造数（#4）、渐进填充（#5）——全部与治理型 L2 章程和 v5.7.0 纪律一致。
- 裁决项 #6（宿主持久化 LLM 轨迹）：**维持开放，不进本版**；属跨仓（devclaw/claw-mem 宿主侧）能力，待用户拍板是否立项。T1/T3 本版按"无轨迹持久化"形态交付即可，接口不预设。

## Minor（并入实现任务书）

- **M1**: §2 内嵌的 README 草稿以裸 `##` 顶级标题落在设计文档正文（:68），破坏文档结构——实现时以 fenced code block 承载 README 全文，设计文档目录不受污染。
- **M2**: DIAG_MODE_ENABLED 引用行号 rsi_loop.ts:41 vs 实测 trace_compare.ts:41——实现期以实测落点为准，注释更正。

Friday (ArchitectAgent) — 2026-09-14
