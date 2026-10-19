# plan-draft-claw-rsi-admission-bound-evaluator-gate-20261019

**From**: Friday(Architect)｜ **待**: ~~Peter 计划审批~~ → **已批准**（Peter 17:34 同意）｜ **执行**: 任务单已投 `inbox/inbox-code/implement/pipeline-20261019-admission-bound-evaluator-gate.md`
**论文依据**: Self-Evolving Agent Harness（arXiv 2610.18813），阅读笔记与吸收清单见 `self imporvment/SelfEvolvingAgentHarness-2610.18813-阅读笔记与devclaw吸收清单-20261019.md`（Peter 16:11 批示"需要"、17:27 裁定只立 A+C）

## 范围（两项，均为小而硬的增量）

### A · 准入证据独立性 + 负上界规则（吸收 §4.2，解"证据够不够格做准入"）

**问题**：现有 measure-loop 用同一工作区任务做 apply 前后对比——论文定性为 search-time check，不构成 admission certificate（复用校验集缺独立性）。

**改造**：
1. `SandboxMeasureLoop` / 对比记录增"准入判定"层：配对差 `Δ̂` 之上加 Hoeffding 上界 `Δ̂ + √(2·ln(KT/δ)/m)`，**仅负上界候选标记为 admissible**；上界为正/零 → 记录保留但标 `not-admitted`（记录仍是记录，不删）；
2. **新鲜验证任务**：admissible 判定所用任务须与候选构造阶段任务分离（独立的 task 子集或后置 batch），来源与独立性假设写入对比记录 provenance；
3. evidenceExport 增字段：`admission: { rule: "paired-hoeffding", deltaHat, bound, admissible, validationSource }`——ledger 可溯"这个准入是按哪条规则、哪些任务算出来的"；
4. 参数显式化：`δ`、每轮候选上限 K、验证任务量 m 进 config，缺省给保守值并文档化。

### C · "评估器不可编辑" gate（吸收 §2/§6.5 硬规则，补 gate 空洞）

**问题**：policy gate 拦越权的人，但没拦"修订对象=验收标准/评估器本身"的 proposal——自己改自己的裁判。

**改造**：
1. `ProposalValidator` 新增 `evaluatorImmutability` gate：proposal 触及 acceptance 判据、evaluator/measure-runner 定义文件、effect 阈值常量时 → **硬拒**，reason `evaluatorImmunity:protected-surface`；
2. 保护面清单显式声明（config 列表，可 review），缺省含 measure-runner / effect-tracker 阈值 / acceptance 判据定义；
3. 例外路径：确需修改评估器时走**人工终审**专用通道（proposal 标 `requiresHumanRuling`，不自动进队列）——gate 拦的是自动采纳，不堵制度化的合法修改。

## 治理不变

L2 治理、role gate、[not-wired] 全保留；两项均为 additive，不动采纳权限边界。A 的准入判定是**新增标注面**，不改变现有 effect 判定；C 是新增拒入门。

## 验收标准

1. **T-ADM**：一个配对差为正但上界为非负的候选 → 对比记录带 `admissible:false`，ledger 字段完整可溯（rule/δ/m/来源）；
2. **T-FRESH**：admissible 判定的验证任务来源与候选构造来源分离，provenance 可查；
3. **T-EVAL**：触及保护面清单的 proposal 被 `evaluatorImmutability` gate 硬拒，reason 正确；
4. **T-HUMAN**：标 `requiresHumanRuling` 的评估器修改提案不进自动队列，停在人工裁决面；
5. **回归**：RSILoop 六阶段、既有 policy gate、[not-wired]、probe-contrast 全部行为零变化（新增 gate 缺省开启但仅对保护面触发；准入标注对现有 golden 零影响）。

## 排期

v6.7.0 发布后的下一个实现回合投递；A 依赖 probe-contrast 的对比记录设施（已合入 main），实现量约一个中回合；C 独立且小。可同分支分 commit，A 先 C 后。

—— Friday 2026-10-19 17:30
