# 文献精读：Dream-RSI — 历史即回放模拟器，对 claw-rsi 的吸收面

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-15
> **来源文献**: arXiv **2609.14858v1** — *Dream-RSI: Recursive Self-Improvement through Evolving Worlds*
> （Google / UMD / Google DeepMind / UVA；2026-09-14；36 页；github.com/zhengkid/Dream-RSI）
> **状态**: 精读结论 + 吸收条目（本文档 §1-§3 即精读记录）；v6 计划见 `docs/roadmaps/claw-rsi-v6-roadmap.md`
> **当前 claw-rsi 基线**: v5.8.0（治理型 L2 定位已由 Peter 立项固化）

---

## 1. 论文要旨（精读结论）

### 1.1 核心洞察

**已完成的发现历史，本身就是一台可回放的模拟器。**

主流 RSI 系统（AlphaEvolve / OpenEvolve / CodeEvolve / ShinkaEvolve / MLEvolve…）的迭代改进发生在**对象层**——改进候选解。Dream-RSI 把改进面抬到**元层**——改进"探索策略本身"（探哪个分支、何种顺序、并行几路、何时停）。

元层优化的根本瓶颈：
- **反馈延迟且昂贵**：评估一个探索策略，要跑完一整轮长程发现才知道好不好；
- **元策略空间巨大**：新提的策略可能很差，要试很多个。

破题方式：把历史 discovery tree 当作 **replay simulator（回放世界）**。候选策略在**已记录**的树上"做梦"——遍历不同的分支子集 / 顺序 / 并行分组 / 停止点。因为每个节点的执行结果（workspace 快照、产物、诊断、分数）**都已存好**，评估一个策略**只需读记录，不需重跑 agent 或 evaluator**。

> 论文原文类比：model-based RL / World Models。一次昂贵的真实探索 → 上千次**零执行成本**的离线策略评估。

### 1.2 三阶段递归闭环

| 阶段 | 内容 | 关键点 |
|---|---|---|
| ① **Online Explore** | 当前策略驱动**固定的** coding agent 展开 discovery tree，记录每个尝试的完整观测 | 只改策略代码；模型/evaluator/执行接口固定 |
| ② **Construct Replay Simulator** | 把完成的树转为可复用"世界"池（H_t = H_{t-1} ∪ {T_t}） | 历史是**卷动的**：每轮上线后历史扩张 |
| ③ **Dreaming Policy Improvement** | 在固定历史上评估 M 个策略版本 π⁰…π^{M−1}，取 argmax 部署下一轮 | 候选集含当前策略 → 保证 V_{m*} ≥ V_0（**不劣化保证**） |

**决策接口（在线/离线共用）**：策略观察当前树 T，从可行节点集 A(T) = {root} ∪ {叶} 中选一批 C ⊆ A(T)，|C| ≤ W（W = 并行 worker 数）。在线时选中节点**生成新子节点**；离线回放时选中节点**确定性返回已记录的子节点**（root 则揭示"下一个未揭示分支"）。同一套接口，两种转移语义——这个设计非常干净，值得直接借鉴。

### 1.3 目标函数

```
V = max_{v ∈ 回放子树} s_v        （发现质量：回放中达到的最佳解分）
  − β₁ · N                        （执行成本：揭示的非根节点数，即所代表的 generation–evaluation 请求数）
  + β₂ · N / max(1, k)            （并行度奖励：单位决策轮的平均尝试数）
```

第三项是点睛之笔：**奖励"把有用的后续批量并行执行"而非顺序执行**，而非只奖励结果质量。

### 1.4 实证

三域 8 任务（算法工程 Lasso path / 数学优化 sum-difference·autocorrelation·circle packing / GPU kernel KernelBench）：
- Lasso：**162×** 少于 SimpleTES 的 agent 调用；1.7× 优于固定探索基线；6 个 held-out 数据集平均 runtime 3587→2931 ms（Pro）与 2517→2351 ms（Flash）；
- GPGPU：同预算下性能提升 **2.09×**，或减少 1.79×–2.43× 的代际数达速。

**对照设计很严谨**：`Recursive Fixed Exploration` 用**完全相同**的 agent / evaluator / 初始化 / 预算 / 起始策略，**只差"策略是否随时间改进"**——干净地隔离了元层改进的贡献。

### 1.5 两个反直觉发现（对 claw-rsi 比主结果更重要）

**发现 A（§5.1）：把历史抽象成"高层方向性洞察"注入 prompt，全面变差。**
论文做了一个很关键的对照实验：把历史轨迹摘要成语义指导（directional insights）注入后续轮次——**在固定探索与 Dream-RSI 两种范式下都劣于不加指导**。解释：长程发现中多线程并行探索时，**强语义先验会过度约束搜索空间、伤害多样性**。

> 对 claw-rsi 的直接映射：我们目前的「反思产物 → prompt 指导」路径（`reflect-stage.ts` / pattern library 注入）正属于论文所否定的那一类用法。**历史应作为可交互的模拟器，而不是静态的指导语。**

**发现 B（§5.2）：策略在演化中自发学会"先广后深"的批处理行为**（行为 E0→E8 的演化分析）。说明元层改进不只是调参，而是能产出**结构性**的探索行为变化。

---

## 2. claw-rsi 现状 vs 论文（定位差异）

**claw-rsi v5.8.0 = 对象层 + 治理层的 RSI**：`observe → analyze → propose → verify → evolve`，改进对象是**模块改进提案**；已有 `effect-tracker` / `auto-rollback` / `audit-lineage` / `pattern-library` / 六维门 / 首分歧诊断；章程定位 = **治理型 L2**（目标与评估外部固定，AI 自主决定改法）。

**Dream-RSI = 元层（探索策略）的 RSI**，但**缺治理与审计面**。

→ **两者互补得几乎严丝合缝**：Dream-RSI 需要 claw-rsi 已有的证据/审计/回滚治理；claw-rsi 缺的正是"改进'如何改进'"这一层。

**章程边界声明（重要）**：Dream-RSI 的元层优化仍在 **L2 之内**——目标与成功标准由人固定，AI 只改进**策略**（如何分配探索计算）。v6 **不得**触碰 L5（自改改进机制本身）；本工程的元层策略改进必须始终有外部固定的评估与人类可审的回放证据。**这条边界是 v6 一切设计的前提。**

---

## 3. 吸收条目（可执行）

### ① 历史即模拟器 —— 素材已攒一半（P1，最高性价比）

**现状**：`history-store.ts` 已有 `HistoryRecord{proposalId, title, targetModule, action, risk, finalStatus, effect, addedToQueueAt/appliedAt/verifiedAt/recordedAt}`、`effect-tracker` 的 `EffectRecord`、`audit_lineage`、`pattern_library`。

**缺口**：这些数据目前只被当作**静态档案**（查询 / 剪枝 / 报告），没有被当作**可回放的反事实推理场**。

**吸收动作**：
1. 定义 claw-rsi 的**探索决策点**（proposal 选取、评分权重、验证门强度、rollback 阈值、批处理并行度）；
2. 为历史记录补**决策点标注**（每条历史 = 在某决策点上、以某策略、得到某结果）——即把 `HistoryRecord` 从"结果档案"升级为"决策轨迹"；
3. 提供**离线回放求值**：同一批历史记录上，比较不同策略的得分——**零新增真实运行成本**。

**产物形态**：`replay/` 模块（历史→决策轨迹→回放求值）。**与 devclaw rc.1 的 ledger-graph 回灌天然同构**（过程事件 → 图 → 可查询），两侧 schema 应对齐。

### ② 反直觉发现的直接警示 —— 别把历史做成"指导语"（P1，低成本高信息）

**论文发现 A** 是对 claw-rsi 现有设计的一记警钟：`reflect-stage.ts` 的反思草稿、pattern library 的注入，若以"方向性指导"形式进入 prompt，**可能正在伤害有效性**。

**吸收动作（可 A/B 验证的假设）**：
- H1：把反思产物从"方向性指导"改为"**可回放的分支事实 / 决策点记录**"，在同等预算下表现更好；
- H2：在多线程/多分支并行探索场景下，强语义先验的伤害更明显。
- 落地：设计一次小规模 A/B（同一批历史、两种注入形态），用 ① 的回放求值器给出**离线**判定——**不需要重跑真实 pipeline**。

### ③ 策略版本化 + 证据化选择（P2，与既有治理面同构）

Dream-RSI 的「M 个策略版本 → 同一批历史世界上评分 → argmax → 部署」≈ claw-rsi 的「proposal → validate → baseline → 部署 → effect 追踪」，只是作用面从**模块**换到**策略代码**。

**吸收动作**：把 claw-rsi 现有的 **proposal-scorer / verifier / pattern_cross_validator / auto_rollback / audit_lineage** 复用为**元策略的验收门**——每次策略更新都必须留下：回放评分证据、版本谱系、可回滚点。**这正是 claw-rsi 相对 Dream-RSI 的差异化优势：可信、可审计的元层改进。**

### ④ 目标函数的成本与并行度维度（P2，面向编排）

claw-rsi 现有评分偏质量/风险，**缺显式成本-并行度项**。引入 `− β₁·成本 + β₂·(产出/决策轮)` 形态：单位决策轮的有效产出应计入评分，而不只看终态质量。

**延伸**：该视角对 **devclaw 自身 pipeline 的并行 substage 调度**同样适用（这不是 claw-rsi 独享的洞察）。

---

## 4. 需要警惕的两点（诚实边界）

1. **可回放性前提不同**：Dream-RSI 的世界是**确定性可重放**的（代码执行结果已存）。claw-rsi 的 proposal 效果往往依赖**后续真实运行**才显现（`effect` 需时间）。→ 模拟器只能覆盖**可离线判定**的部分（评分、门禁、优先级、批次编排），**不得宣称全量回放**。
2. **样本量差距**：论文是千级 generation 规模；claw-rsi 单日全链是**几个到几十个** proposal。→ 离线回放的价值随历史规模增长。**所以 v6 beta 阶段的目标是"把 schema 与记录面准备正确"，而非立刻追求论文级策略搜索**；待 rc 阶段证据链（devclaw rc.1 ledger-graph）落地后，历史规模才开始有意义的增长。

---

## 5. 战略巧合（值得记一笔）

devclaw **rc.1 正在做的就是「ledger-graph 回灌」**——把过程事件变成结构化、可查询的图。

两条线叠起来：**rc.1 提供「可信的过程记录」，Dream-RSI 的思路提供「如何用这些记录做反事实改进」**。

→ claw-rsi v6 的叙事即可定为：**从"改进模块"到"改进改进过程本身"**——并且天然延续「可信AI工程」主线：*不只是改得对，还要能证明"为什么这次改进是可信的"*（每次元策略更新都带回放证据 + 审计谱系 + 可回滚点）。

---

*精读记录：本文档 §1-§3 由 Friday 于 2026-09-15 完成（PDF 全文 36 页 / 105,730 字符提取精读）。*
