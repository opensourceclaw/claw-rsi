# claw-rsi — 初始研究与业界参考

> **日期**: 2026-05-31
> **来源**: Peter + Friday 讨论，基于 web search
> **背景**: neoclaw v5.0.0 / devclaw v5.2.0 计划实现 Self-Evolution，依赖 claw-rsi 模块
> **项目状态**: v0.0.0 — 骨架已创建，待研发启动

---

## 一、背景

neoclaw v5.0.0 原始规划为 "Self-Evolution（自演化）"，但实际交付的是 "Perception Foundation（感知基座）"——分发信号收集、Typed Failure Signal、复合意图、跨域信号关联。

真正的 Self-Evolution 需要 **claw-rsi（Recursive Self-Improvement）** 模块，这是一个全新的组件，需要经过研究、设计、开发、集成四个阶段。

---

## 二、业界 RSI 现状（2026 年 5 月）

### 2.1 ICLR 2026 Workshop on AI with Recursive Self-Improvement

2026 年 4 月，里约热内卢。全球首个专注于 RSI 的学术研讨会。

收录论文亮点：
- **Agent0**: 从零数据自演化，通过工具集成推理
- **Contextual Drag**: 上下文中的错误如何在 LLM 中传播
- 覆盖 omni 模型、多模态 Agent、机器人、科学发现

**启示**: RSI 已经被认定为一个独立的研究方向，不是 AGI 的空想。

### 2.2 Factory.ai Signals — 生产级 RSI

Factory.ai 发布了 Signals 系统，可能是与 claw-rsi 最接近的同类产品：

- 用 LLM 作为裁判分析用户会话
- 自动检测摩擦点（friction）和愉悦点（delight）
- 当摩擦超过阈值时，Agent 自动修复自己
- 关键发现：AI 自动识别了 git branch 变化与会话复杂度的相关性，将其作为新的追踪维度

**启示**: RSI 不仅仅是修复 bug，还能**发现之前不知道的改进维度**。

### 2.3 HyperAgents（Meta + UBC + Oxford + NYU）

跨域元认知自我改进——在机器人领域学到的改进策略，自动迁移到奥赛数学评分场景（imp@50 = 0.630）。

关键概念：**元认知自我改进**——系统不仅改进行为，还修改自身的修改过程。即"学会如何学习"。

### 2.4 clawinfra/rsi-loop（开源）

Observe → Analyze → Fix → Verify 四步循环。

通用 RSI 循环，可与任何 Agent 框架配合。通过 watch directory 机制集成。

### 2.5 "Lossy Self-Improvement"（Nathan Lambert 的批判视角）

核心论点：RSI 可能不是"完美递归"，而是"有损自我改进"：

- 每次改进循环中都有信息损失
- 改进曲线不是指数爆炸，而是有上限的对数曲线
- 模型成为开发循环的核心，但摩擦消耗了 RSI 的理想假设

**启示**: 不应该假设改进是单调的。**必须内置回滚机制。**

---

## 三、RSI 通用架构模式

从以上案例提取的共同模式：

```
┌─────────────────────────────────────────────────────┐
│                 RSI Loop                             │
│                                                      │
│  ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌──────┐ │
│  │ Collect │ → │ Analyze │ → │ Modify  │ → │Verify│ │
│  │ 采集    │   │ 分析     │   │ 改进     │   │验证   │ │
│  └─────────┘   └─────────┘   └─────────┘   └──┬───┘ │
│       ↑                                         │    │
│       └────────────────── 循环 ──────────────────┘    │
│                                                      │
│  每轮循环：采集执行数据 → 分析失败模式 → 生成改进      │
│  → 沙箱验证 → 通过则应用、失败则回滚                  │
└─────────────────────────────────────────────────────┘
```

这与 devclaw 的 PEV Loop（Plan→Execute→Verify）高度吻合。RSI 可视为 PEV Loop 在**元层面**的递归应用：

- **PEV Loop**: 管理**任务执行**（Plan→Execute→Verify）
- **RSI Loop**: 管理**PEV Loop 本身的改进**（采集→分析→修改→验证）

---

## 四、对 claw-rsi 的设计启示

| 维度 | 启示 | 来源 |
|:-----|:------|:------|
| **架构** | 四步循环（采集→分析→修改→验证）与 PEV Loop 兼容 | 业界通用模式 |
| **安全** | 必须内置回滚机制，不可假设改进是单调的 | Lossy Self-Improvement |
| **元认知** | 不仅要改进行为，还要能改进改进方法本身 | HyperAgents |
| **维度发现** | RSI 应能自动发现新的改进维度（不限于预设指标）| Factory.ai Signals |
| **集成** | 与 claw-mem（存储轨迹）、claw-cog（分析评估）、claw-rl（策略学习）、claw-gov（验证门控）配合 | Project Neo 架构 |

---

## 五、待办

- [ ] 深入研究 Factory.ai Signals 的技术细节
- [ ] 阅读 HyperAgents 论文（Meta 2026）
- [ ] 分析 clawinfra/rsi-loop 的源码设计
- [ ] 评估 "Lossy Self-Improvement" 对 claw-rsi 架构的影响
- [ ] 形成 claw-rsi v0.1.0 设计草案
