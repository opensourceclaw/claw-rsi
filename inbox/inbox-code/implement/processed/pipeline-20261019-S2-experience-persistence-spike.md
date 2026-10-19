# 任务单 · S2 经验持久化 spike（L3 技术底座，roadmap 已批准）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/plan-draft-claw-rsi-L3-to-L4-roadmap-20261019.md` S2（Peter 20:54 批准整份 roadmap）
**性质**: **spike——产出是报告，不进 main**（工作分支/本地即可）

## 验证目标

"trajectory→卡片→复用重验"**跨 run 自动回路**的可行性：一次 run 的执行轨迹能否被自动提炼为 pattern 卡片（带 unverified 降级与重验提示），并在下一次 run 中被检索、引用、验证。

## 已有设施（不重建）

- probe-contrast P3 卡片：`MinedPattern` + `supportingEvidence`/`verification`/`promotable()`/`reference()` 重验提示
- run ledger：完整 trajectory 已落账
- 精读依据：`精读-Life-Harness-2605.22166` §3——失败归因四分类（contract/skill/action/trajectory-regulation）作卡片 type 扩展 schema

## Spike 内容

1. 设计卡片 type 四分类扩展的最小 schema 草案（Life-Harness 四层）；
2. 原型链路：从一份真实（或高保真合成）run ledger 轨迹 → miner 提炼候选卡片（带 origin-run 引用，backlog-E 的 provenance 语义）→ 落 unverified → 下一次 run 中 reference() 触发重验提示 → 验证后转 verified 的流转；
3. 记录链路中的断点/缺失设施/人工介入点；
4. 可行性裁决：全自动 / 半自动（人工确认卡片）/ 不可行，三选一给证据。

## 产出

`inbox/inbox-results/spike-report-experience-persistence-202610XX.md`：
- 原型代码位置（分支/本地，不合并）
- 上述四点的结论
- 若可行：立项建议（范围+工作量估计）

**红线**: autonomyLevel 恒 L1-L2；卡片不得自动晋级（unverified 路径必须保留）。

—— Friday 2026-10-19 20:58
