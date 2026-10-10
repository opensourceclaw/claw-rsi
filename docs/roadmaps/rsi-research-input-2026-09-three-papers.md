# RSI 研究输入：三篇论文的方法侧设计约束（2026-09-23，Friday 记录）

**状态**: 前瞻输入（v7+ 候选方向的设计约束），非当前迭代承诺。当前 claw-rsi v6.0.0 GA 无自动改写消费场景；当 devclaw v10.4（Guarded AutoPR）启用受限进化时，以下每条成为引擎的直接需求。

## 论文与定位

1. **GAI**（arXiv:2609.13406，天津大学）：RSI 失效四条结构缺陷；标准必须锚在系统之外（Anchored 极性）。→ 引擎级红线：评估器/修改器不进入被改进 agent 内容。
2. **RRSI**（arXiv:2609.24972，Google）：进化过程正则化。→ 方法约束：退火编辑预算（L0）、全历史证据记账六元组（组件/假设/diff/得分成本变化/是否接受——与 `evidenceExport` 记录天然对齐）、leakage critic 事前筛查、噪声地板 S′≥S★−δ、成本-收益约束（L2）、结构剪枝（L1）。
3. **ModularRSI**（arXiv:2609.14857，北航/IQuest 等）：**进化数据与评测集协议级隔离**（独立构建任务+语义去重）；对比式轨迹分析（同任务成败配对归因）；五功能模块限制修改范围；验证门三件套（程序检查+泛化 diff review+执行验证）。关键证据：非模块化/联合进化均低于 baseline——局部化修改是成败条件。
4. **RRSI 补条 — 结构化探索**（原列条遗漏）：搜索停滞（近 w 轮进展在噪声带 δ 内）时，保留小部分提案预算定向探索**未动过的组件**（防搜索塌缩到一个编辑家族，如只改 prompt 不动结构机制）——claw-rsi 进化循环须实现停滞检测 + 未探索组件预留预算。
5. **ModularRSI 补条 — 对比式轨迹归因的证据细节**（原列条展开）：同任务成功/失败轨迹配对 diff + 跨任务聚合，只有**跨任务复现**的行为缺陷才升级为进化目标（单例不立项）——claw-rsi 的 history-analysis/effect-tracking 消费证据时应采用同一归因门槛。

## 届时的落地顺序建议

1. 验证门三件套 + 模块限制修改范围（启用受限进化前必须有）；
2. 退火预算 + 噪声地板 + leakage critic（进化循环纪律）；
3. benchmark-disjoint 进化任务集（数据协议，成本最高，可最后）。

## 关联

- 评估/协议侧吸收（PTB 判据与隔离）在 devclaw：`devclaw/docs/roadmaps/v10-plan/v10.2.0-…-plan.md` T2a/T2b
- 完整连读分析：`devclaw/docs/analysis/2026-09-23-rsi-two-paper-theoretical-grounding.md`

---

## 补充：第四、五篇（2026-09-23 15:17，SIFT + RSIAgent）

### 4. SIFT（arXiv:2609.19526，MIT/Sakana）— 搜索经济学

引擎侧设计约束（v7+，受限进化启用时生效）：

1. **信号分层**：候选筛选用廉价中间信号（成对比较），昂贵验证（真跑任务）只投给高潜候选——评估成本是 RSI 第一性瓶颈（DGM 一次进化 $22k）；claw-rsi 的 effect-tracking 评估预算应按此分层；
2. **聚合只用 rank 不用绝对分**：正则化 Bradley-Terry 把成对胜负转全局排序，对 judge 偏置/评估噪声稳健；绝对分跨节点不可比；
3. **单标量警告（引擎侧）**：BT 单一实力分抹平任务维度权衡（作者自认）——若 claw-rsi 未来做候选排序，strength 应多维化或按失败类别条件化。

### 5. RSIAgent（arXiv:2609.15364，Aether AI/UCSD）— 知识固化

引擎侧设计约束（v7+，直接对应 claw-rsi 的 verify/memory 环节）：

1. **失败模式三分类 = verify/memory 环节的需求清单**：①验证不完整（PASS≠满足全部要求）②记忆固化不可靠（错误规则被无脑复用）③探索靶向不足（练习未挑战致弱决策）——claw-rsi 的 verify SubStage 与 history/memory 写入必须能区分并标记这三类污染；
2. **记忆条目原则**：经验入库须携带成立条件与不确定性，禁止把局部验收当普遍有效证据；
3. **广度-深度探索顺序是必要条件**：消融显示深度only在部分任务低于基线——未来任何探索类 SubStage 必须先广后深，不可跳过广度阶段。

### 谱系终版（五篇）
GAI 理论 → RRSI 搜索纪律 → ModularRSI 数据协议 → SIFT 搜索经济学 → RSIAgent 知识固化 → **DevClaw+ClawRSI 工程化**（devclaw 管 evaluation/protocol/evidence 侧：T2a/T2b/多维画像/证据条件化；claw-rsi 管 engine 侧：上述约束）。

---

## 补充：四篇批量（2026-09-23 15:3x，第六至九篇）

6. **MUSE**（ACL 2026 Findings，上海 AI Lab）：分层记忆组织跨域 insight + 执行后 critique agent（运行日志→结构化知识蒸馏）。→ claw-rsi reflect/history 环节：日志蒸馏为 insight 的分层组织方式可直接参照。
7. **Metan**（arXiv:2608.24735）：meta-depth 封顶 ~2 是自改系统的结构病；解法 = **元操作 Ω 固定、递归作用于其产物**（Ω 永不改→稳定；输入单调增→每层视角更高）。→ claw-rsi 引擎原则：进化算子本身固定不参与被改进（与 GAI 红线同构），递归深度由收敛设定而非预设。
8. **HarnessEvolve**（arXiv:2609.00829，华为 ICT）：credit assignment = 参考轨迹对齐（ground-truth 引导执行路径，定位首次分歧点隔离根因动作）+ 错误聚类找系统性模式；双门 = **质量门**（滤数据泄漏 + prompt bloat）+ **性能门**（当前批改进且近期批不退化，held-out 端选优）；模块解耦（execution/evaluation/optimization/gating 独立）。→ claw-rsi 需求清单全部四项。
9. **Survey**（清华，88p）：经验五 update surface（skill/memory/环境反馈/RL/meta-evolution）分类图 → claw-rsi 引擎的范围地图；四大未解障碍（纵向评估/迁移/验证/安全治理）与 claw-rsi 路线图 planning 直接对表。

---

## RRSI 复读补条（2026-10-09，Friday 全文精读，含附录 C）

第 2/4 条既有约束不变，以下为**新读出的实现级细节**（排期文档 `claw-rsi-v7-regularized-evolution-schedule.md` 已消费）：

1. **Within-band 规则（Eq.17，原列缺失）**：增益落在噪声带 δ 内的候选不是一律拒绝，而是用塑形分判定：`c ← [w_s·ΔS − w_c·ΔC + w_n·ν > 0]`。其中 **novelty ν 只记结构组件**：`Kstr = {client_tool, skill, memory, subagent}`——prompt/控制流/配置/输出管道/**上下文管理**类编辑**不获得 novelty 加分**。→ 对 claw-rsi 的映射：claw-ctx 类（上下文管理）编辑在 within-band 判定中天然低优，防止进化塌缩到"只调上下文参数"的省力路径。
2. **非补偿性合取（原列未显式）**：接受 = `floor(S′≥S★−δ) ∧ c ∧ DomainGuard` 三门全过——**分数不能买来成本豁免**，每门独立否决。引擎实现必须保持合取结构，禁止加权折算。
3. **Leakage critic 严格事前**：在完整评估**之前**读 diff 拒漏——理由是程序性的：漏题候选一旦拿到虚高 evolve 分，会吸引后续轮次围绕它搜索。引擎的 proposal_validator 应把 critic 放在评估前而非验收后。
4. **组件分类学可作证据 schema 标签候选**：论文的 component tagging（client_tool/skill/memory/subagent + prompt/control-flow/config/output-plumbing/context-management）比 claw-rsi 现有 evidence 六元组的"组件"字段更细——v7 实现六元组时建议直接采用此分类学为 tag 集（与 devclaw 轨迹 schema 无关，不跨仓共用）。
5. **实证锚（动机引用，非约束）**：四个 baseline 在 evolve 集全部好看、OOD 排名反转（最强 baseline OOD 仅 +0.9，两个低于 H0）；RRSI evolve 增益刻意最小、OOD 均分唯一破 1 分（43.6 vs 39.7）、policy token 省 30%。「evolve 集最小增益 = 设计目标而非遗憾」——devclaw Guarded AutoPR 的验收叙事可直接引用。

—— Friday 2026-10-09

---

## 补条（2026-10-10 00:59，Peter 同意）：HERMES 异构成本结论（arXiv:2610.07832）

非 RSI 论文（harness 运行时架构），仅取一条与家族相关的实证：**原语用轻模型（Qwen3-8B）+ 强激活/诊断模型**的异构配置，距全 frontier 同构配置仅 4.5% 而**推理成本 −26.2%**（Terminal-Bench 4.0）；强化诊断 consistently > 强化激活（+18.5 vs +9.1）。→ 支持 DevClaw 家族的**模型分配方向**：归因/验收裁决面强模型、机械执行面轻模型（devclaw 提案 `proposal-v10.4x-hermes-absorption-20261009.md` 策略 3）。

—— Friday 2026-10-10
