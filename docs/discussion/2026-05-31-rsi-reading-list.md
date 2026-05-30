# claw-rsi — RSI 调研资料清单

> **日期**: 2026-05-31
> **来源**: 合并自 2026-05-31-rsi-research.md（业界调研）+ arXiv 论文检索 + rsi-ideas.md（跨学科团队分析）
> **用途**: claw-rsi 设计阶段的核心参考列表

---

## 分类一览

```
Tier 1: 🔴 必读（直接指导 claw-rsi 架构设计）
Tier 2: 🟡 参考（方法论或局部设计可借鉴）
Tier 3: 🟢 延伸（相关领域、背景知识）
Tier 4: 🔵 行业实践（非学术、业界参考）
Tier 5: ⚪ 基础理论（经典背景文献）
```

---

## 🔴 Tier 1: 必读 — 直接指导 claw-rsi 架构设计

| # | 标题 | 作者/来源 | 类型 | 核心观点 | 对 claw-rsi 的启示 |
|:-:|:-----|:---------|:----|:---------|:-------------------|
| 1 | **SAHOO: Safeguarded Alignment for High-Order Optimization Objectives in Recursive Self-Improvement** | Sahoo et al. (Cambridge/AWS/Google/Stanford) | arXiv `2603.06333` / ICLR 2026 RSI Workshop | RSI 面临对齐漂移风险。提出 **Goal Drift Index (GDI)**：语义+词法+结构+分布信号检测 + 约束不变性检查 + 回归风险量化。在 189 个任务上代码提升 +18.3%，推理 +16.8% | **直接指导 claw-rsi 的安全层设计**。GDI 可作为 claw-gov L6 的输入信号 |
| 2 | **NSRSA: Stabilizing Iterative Self-Training with Verified Reasoning via Symbolic Recursive Self-Alignment** | Xinyu Zhang (Anyscale) | arXiv `2603.21558` / ICLR 2026 | 递归自训练中错误会复合放大。用符号验证子系统在推理步骤级别门控数据质量。拒绝 34% 的"运气猜对"答案 | 我们的等效性测试框架就是符号验证的一种形式。给出了质量门控的量化参考（34% 拒绝率） |
| 3 | **SIA: Self-Improving AI with Harness & Weight Updates** | — | arXiv `2605.27276` | **双轨自改进**：Harness 更新（工具/提示/重试逻辑）+ 权重更新（RL 训练循环）。meta-agent 重写 task-agent 的外壳 | **直接映射到我们的架构**：devclaw 更新 Harness，claw-rl 更新策略。两条路径可以共存 |
| 4 | **HyperAgents: Cross-domain Metacognitive Self-Improvement** | Meta + UBC + Oxford + NYU | 2026 | 跨域元认知自我改进：机器人领域学到的改进策略迁移到奥赛数学评分（imp@50 = 0.630）。系统不仅改进任务行为，还改进自身的修改过程 | claw-rsi 应该具备"学会如何改进"的元认知层，不仅仅是修复 bug |
| 5 | **rsi-ideas.md: 数字大脑项目：从认知发展到 RSI 模块架构设计** | 跨学科团队（AI大模型+Agent+脑科学+认知心理学） | 内部文档 | claw-rsi 应该是**独立模块**而非嵌入 claw-cog。6 条论据：责任边界/神经科学/跨层协调/安全隔离/工程独立性/项目演进 | **直接决定了 claw-rsi 的架构定位**。这应该是 claw-rsi 设计阶段的纲领性文档 |

---

## 🟡 Tier 2: 参考 — 方法论或局部设计可借鉴

| # | 标题 | 作者/来源 | 类型 | 核心观点 | 启示 |
|:-:|:-----|:---------|:----|:---------|:------|
| 6 | **TRT: Test-time Recursive Thinking: Self-Improvement without External Feedback** | Zhuang et al. (Microsoft) | arXiv `2602.03094` | 三阶段递归：生成 rollout → 自排序 → 成对分析→ 提炼知识。AIME-25/24 达 100%，LiveCodeBench 提升 10.4-14.8pp | claw-cog 的 C2 置信度可以充当 TRT 中的自排序信号 |
| 7 | **Recursive Agent Optimization (RAO)** | — | arXiv `2605.06639` | 递归 Agent 实现推理时缩放。Agent 可以生成子 Agent 解决子任务，训练模型学会何时委派和通信 | 与 neoclaw 的 HKAA 多 Agent 路由直接相关 |
| 8 | **EvoSkills: Self-Evolving Agent Skills via Co-Evolutionary Verification** | — | arXiv `2604.01687` | 技能生成器 + 协同进化验证器，无需 ground-truth 测试集。技能包质量随进化轮次稳步提升 | 与 devclaw 的 SkillApplier + Pattern Library 对应 |
| 9 | **SkillRL: Evolving Agents via Recursive Skill-Augmented Reinforcement Learning** | — | arXiv `2602.08234` | 层次化技能库（SkillBank）+ 自适应检索 + 递归进化。ALFWorld/WebShop 提升 15.3% | 与 claw-rl 的 SkillLibrary 对应 |
| 10 | **Adaptive Decoding via Test-Time Policy Learning for Self-Improving Generation** | Bhardwaj et al. (UCSD/Plastic Labs/IBM) | arXiv `2603.18428` / ICLR 2026 RSI Workshop | RL 解码器采样器，test-time 动态调整生成参数，LLM 权重不变 | 局部方法参考——test-time 策略调整可以不修改核心模型 |
| 11 | **RSIR: Recursive Self-Improving Recommendation with Fidelity Control** | Zhang et al. | arXiv `2602.15659` | 自举生成伪交互序列，保真度控制过滤。RSI 是通用、模型无关的方法 | 保真度控制（Fidelity Control）可以作为 claw-rsi 质量门控的参考机制 |
| 12 | **Polaris: A Gödel Agent Framework for Small Language Models** | — | arXiv `2603.23129` | 递归自改进循环：策略→行动→存储→反思→改进 | 通用 RSI 循环参考 |
| 13 | **Darwin Gödel Machine: Open-Ended Evolution of Self-Improving Systems** | — | arXiv `2505.22954` | 自我指涉、自我改进的系统——编写和修改自己的代码以变得更好 | 开放式进化方向性参考 |
| 14 | **Reflective Evolving Research Engineer for Scientific Workflows** | — | arXiv `2603.20667` / ICLR 2026 RSI Workshop | 用于科学工作流的反思式演化研究工程师 | 跨领域 RSI 应用案例 |

---

## 🟢 Tier 3: 延伸 — 相关领域、背景知识

| # | 标题 | 作者/来源 | 类型 | 核心观点 |
|:-:|:-----|:---------|:----|:---------|
| 15 | **Agent0: Unleashing Self-Evolving Agents from Zero Data via Tool-Integrated Reasoning** | ICLR 2026 RSI Workshop | 研讨会论文 | 从零数据自演化，通过工具集成推理 |
| 16 | **Contextual Drag: How Errors in the Context Affect LLM** | ICLR 2026 RSI Workshop | 研讨会论文 | 上下文中的错误如何在 LLM 中传播 |
| 17 | **STOP: Self-Taught Optimizer** | Zelikman et al. | 经典 | 递归自改进代码生成框架。SIA 论文中引用为前驱工作 |
| 18 | **AlphaGo Zero** / **AlphaZero** | DeepMind | 经典 | 无奖励自我对弈 → 扩展到语言推理 |
| 19 | **Reflexion: Language Agents with Verbal Reinforcement** | Shinn et al., 2023 | 经典 | 生成→批评→修正的自反思循环 |
| 20 | **Self-Refine: Iterative Refinement with Self-Feedback** | 2023 | 经典 | 自反馈迭代精炼 |
| 21 | **Self-Rewarding Language Models** | 2024 | 经典 | 语言模型自我生成奖励信号 |
| 22 | **Voyager: An Open-Ended Embodied Agent with LLMs** | 2023 | 经典 | Minecraft 智能体自我改进课程 |
| 23 | **SPIN: Self-Play Fine-Tuning** | 2024 | 经典 | 自身生成微调数据 |
| 24 | **MAML: Model-Agnostic Meta-Learning** | Finn et al., 2017 | 经典 | 学会学习（元学习基础）|
| 25 | **Elastic Weight Consolidation (EWC)** | Kirkpatrick et al., 2017 | 经典 | 持续学习中防止灾难性遗忘 |
| 26 | **Global Workspace Theory (GWT)** | Baars, 1988 / 现代 LLM 实现 | 经典理论 | 意识作为全局广播的认知架构理论 |

---

## 🔵 Tier 4: 行业实践 — 非学术、业界参考

| # | 名称 | 来源 | 核心特点 |
|:-:|:-----|:------|:---------|
| 27 | **Factory.ai Signals** | Factory.ai（2026） | 生产级 RSI：LLM 裁判分析会话 → 自动检测摩擦点 → 阈值超限 → Agent 自修复。关键发现：自动识别新的追踪维度（git branch 与会话复杂度的相关性）|
| 28 | **clawinfra/rsi-loop** | GitHub（开源） | Observe → Analyze → Fix → Verify 四步循环。通用 RSI 循环，watch directory 机制，可配合任何 Agent 框架 |
| 29 | **HyperAgents（业界报道）** | Meta + UBC + Oxford + NYU（2026） | imp@50 = 0.630，跨域元认知自我改进 |

---

## ⚪ Tier 5: 基础理论 — 经典背景文献

| # | 名称 | 作者/来源 | 核心观点 |
|:-:|:-----|:---------|:---------|
| 30 | **Recursive Self-Improvement（Wikipedia）** | — | RSI 定义：早期 AGI 重写自己的代码 → 智能爆炸 → 超级智能。「种子改进器」架构 |
| 31 | **Lossy Self-Improvement** | Nathan Lambert（2026） | RSI 理想假设的批判。每次改进循环有信息损失，改进曲线是对数不是指数 |
| 32 | **Constitutional AI** | Anthropic, 2022 | AI 通过规则"宪法"自我改进，每步改进须经可解释规范集审核 |
| 33 | **Joint Embedding Predictive Architecture (JEPA)** | LeCun et al. | 潜在空间抽象预测，世界模型基础 |
| 34 | **Dreamer: Model-Based RL** | Hafner et al. | 内部想象模拟，基于模型的强化学习 |
| 35 | **Structure Causal Model (SCM)** | Pearl et al. | 因果发现引擎，do-运算反事实推理 |

---

## 按 claw-rsi 设计主题分类

### 安全与对齐（直接指导 claw-rsi 安全层）
- 🟥 **SAHOO** (arXiv 2603.06333) — Goal Drift Index + 约束不变性
- 🟥 **NSRSA** (arXiv 2603.21558) — 符号验证门控数据质量
- ⚪ **Constitutional AI** (Anthropic 2022) — 宪法约束
- ⚪ **Lossy Self-Improvement** (Lambert 2026) — 回滚必要性

### 双轨改进架构（Harness + Weights）
- 🟥 **SIA** (arXiv 2605.27276) — Harness 更新 + 权重更新
- 🟡 **RAO** (arXiv 2605.06639) — 递归 Agent 推理
- 🟡 **TRT** (arXiv 2602.03094) — 无外部反馈自改进

### 技能与模式（Pattern Library 方向）
- 🟡 **EvoSkills** (arXiv 2604.01687) — 协同进化技能生成
- 🟡 **SkillRL** (arXiv 2602.08234) — 递归技能增强 RL

### 行业实践
- 🔵 **Factory.ai Signals** — 生产级 RSI
- 🔵 **clawinfra/rsi-loop** — 开源 RSI 循环
- 🔵 **HyperAgents** — 跨域元认知改进

### 架构决策参考
- 🟥 **rsi-ideas.md**（内部文档）— claw-rsi 独立于 claw-cog 的完整论证
- 🟥 **SAHOO + NSRSA + SIA** — 安全+验证+双轨，三篇核心
