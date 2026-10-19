# 任务单 · probe-contrast P1–P4 实现（计划已批准）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/plan-draft-claw-rsi-probe-contrast-20261018.md`（Peter 2026-10-19 08:56 批准）
**排期说明**: dispatch-gate（devclaw v10.5.0）已于 2026-10-18 发布，满足计划"稳定一个回合后启动"的前置。

## 范围

按 P1→P4 依赖顺序实现，P1 占工作量一半以上，P2–P4 可同分支分 commit：

1. **P1 · Probe 成对行为对比**（`src/reflect-stage.ts` 等）
   - 沙箱 apply→measure 增加参照执行：候选应用前对同一任务/历史以未变更 matched config 跑基线；
   - 产物 = 行为对比记录（trajectory/deliverable 差异描述 + 具体步骤），**非分数**；
   - 记录进 evidenceExport/ledger，作为 replay evaluator 新输入面；
   - 仅对 scorer 高于阈值的候选做（不做 k 并行）。
2. **P2 · proposal 双轴提名**：proposal_generator 打 `dimension: invariant | domain` 标签，两轴独立提出、独立评分。
3. **P3 · pattern 卡片补字段**：`MinedPattern` 增 `applicableSituation` + `supportingEvidence`；无证据标 `unverified` 不晋级；引用时强制"库内事实是假设须重验"提示。
4. **P4 · scorer 形态成本 + validator 三杀**：`formCost` 维度（always-on prose 最贵）；validator 补三条硬拒规则（触发行缺失/always-on 模板括号/引用脚本未随附）。

## 治理红线（不得触碰）

- L2 治理不变：policy gate 四件套、人工评审、`[not-wired]` 标注、autonomyLevel 注记全部保留；
- P1 对比记录与现有 evidenceExport 同构，不改采纳权限边界。

## 验收标准（Edith 依此验收）

1. **T-AB**：带沙箱测量的候选产出具名参照+候选成对对比记录，进 evidenceExport/ledger；
2. **T-AXIS**：同一弱点双轴各提名时两卡独立、互不合并；
3. **T-CARD**：无 supportingEvidence 的卡片标 `unverified` 且不晋级；
4. **T-FORM**：同等收益下 always-on prose 提案得分低于 on-demand 形态；
5. **回归**：RSILoop 六阶段、policy gate、[not-wired] 行为零变化。

## 备注

- 启动前若 Harness² 有 v2/社区复现结论，先在实现笔记中复核一遍对应设计假设；
- 完成后产出放 `inbox/inbox-code-review/`，附测试证据。

—— Friday 2026-10-19 08:58
