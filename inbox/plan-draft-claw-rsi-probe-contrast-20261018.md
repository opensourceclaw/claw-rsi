# plan-draft-claw-rsi-probe-contrast-行为对比借鉴-20261018

**From**: Friday(Architect)｜ **待**: ~~Peter 计划审批~~ → **已批准**（Peter 2026-10-19 08:56）｜ **执行**: 任务单已投 `inbox/inbox-code/implement/pipeline-20261019-probe-contrast-p1-p4.md`
**论文依据**: Harness²（arXiv 2610.14224），阅读笔记见 `/Users/liantian/Documents/1-2学习/人工智能/1-1-技术变化/研究论文/self imporvment/Harness2-阅读笔记与吸收清单-20261018.md`

## 背景

claw-rsi 的 `AB_PREREGISTRATION`（`src/reflect-stage.ts`）自证：reflection-form 的 A/B 有效性声明至今无有效输入面——precondition #1（decision-context 录制未进 replay evaluator）、#2（无可比 V 差异）、#3（样本不足）全未满足。同时 `pattern_library` 卡片缺"适用情形+证据"字段，`proposal_generator` 单轨提名，`proposal_scorer` 无形态成本维度。

Harness² 的 Propose–Probe–Compose 提供了这四个缺口的同一套解法。

## 改进项（四项，按依赖排序）

### P1 · Probe 成对行为对比（核心，解 AB precondition #1/#2）

- 在沙箱 apply→measure 现有设施上增加**参照执行**：候选变更应用前，对同一任务/历史以未变更配置跑一次基线（matched config）；
- 对比产物 = 行为对比记录（trajectory/deliverable 差异描述 + 涉及的具体步骤），**不是分数**——与 AB_PREREGISTRATION 的 wording discipline 一致；
- 该记录作为 replay evaluator 的新输入面，直接服务 precondition #1（decision-context 录制）与 #2（可比差异有了成对来源）；
- 成本控制：仅对 scorer 高于阈值的候选做成对执行（真实工作流不做 k 并行）。

### P2 · proposal 双轴提名（invariant / domain）

- proposal_generator 提名时打 `dimension: invariant | domain` 标签：invariant=跨项目 agent 通病（规划/工具/上下文/委派），domain=当前领域事实；
- 两轴候选独立提出、独立评分，防止领域特例污染通用 pattern 库；
- 与 pattern_library 卡片字段（见 P3）对齐。

### P3 · pattern 卡片补字段 + 复用即重验

- `MinedPattern`/卡片 schema 增两字段：`applicableSituation`（何时适用）、`supportingEvidence`（支撑对比记录的引用）；
- 无支撑证据的卡片标注 `unverified`，不得作为 proposal 依据自动晋级；
- **应用前重验规则**：pattern 被引用时强制提示"库内事实是假设，须对照当前证据确认"（写进 proposal_validator 或消费方模板）。

### P4 · scorer 形态成本维度 + validator 三杀

- proposal_scorer 加 `formCost` 维度（always-on prose 最贵 > skill > script > subagent > plugin/hook 强制）：同等预期收益优先 on-demand 形态；
- proposal_validator 补三条硬规则（触发行缺失/always-on 模板括号/引用脚本未随附 → 直接拒）。

## 治理不变（明确不吸收）

Harness² 全自动采纳无人工门。claw-rsi 的 L2 治理（policy gate 四件套、人工评审、`[not-wired]` 标注、autonomyLevel 注记）**全部保留**——本计划只补"证据产生机制"，不动采纳权限边界；P1 产出的对比记录进 ledger，与现有 evidenceExport 同构。

## 验收标准

1. T-AB：一个带沙箱测量的候选，产出具名参照+候选的成对对比记录，进 evidenceExport/ledger；
2. T-AXIS：同一弱点被双轴各提名一次时，两卡独立、互不合并；
3. T-CARD：无 supportingEvidence 的卡片被标 `unverified` 且不晋级；
4. T-FORM：同等收益下 always-on prose 提案得分低于 on-demand 形态；
5. 回归：既有 RSILoop 六阶段、policy gate、[not-wired] 行为零变化。

## 排期

dispatch-gate（v10.5.0）合并并稳定一个回合后启动；预计 P1 占工作量一半以上，P2–P4 可同分支分 commit。启动前如 Harness² 有 v2 或社区复现结论，先复核一遍本计划。

—— Friday 2026-10-18 18:37
