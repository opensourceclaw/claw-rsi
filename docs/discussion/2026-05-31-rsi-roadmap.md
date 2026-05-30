# claw-rsi v1~v6 路线图与演进计划

> **日期**: 2026-05-31
> **出发点**: neoclaw + devclaw 的路线图需求（不是论文驱动的规划）
> **依赖基线**: claw-mem/cog/rl/gov 全部 v5.0.0 TS 化完成

---

## 一、项目需求全景

neoclaw 和 devclaw 的路线图对 claw-rsi 的需求可以归纳为三个时间窗口：

| 时间窗口 | neoclaw 需求 | devclaw 需求 | 对 claw-rsi 的要求 |
|:---------|:------------|:-------------|:-------------------|
| **Q3 2026** | v5.1.0 终身模式库 | v5.1.0 终身模式库 | 自动提取编码模式+跨项目匹配 |
| **Q4 2026** | v5.2.0 自演化引擎 | v5.2.0 自演化引擎 | RSI 引擎驱动自我进化 |
| **Q1-Q2 2027** | v6.0.0 群体涌现智能 | v6.0.0 群体智能 | 跨实例模式联邦+技能 DAO |

---

## 二、对齐后的版本规划

```
claw-rsi 版本演进
────────────────────────────────────────────────────────────
v0.1     v1.0      v2.0       v3.0        v4.0         v5.0
原型    仪表盘    自动修复    模式进化     分布式联邦    技能市场
        ─────     ─────      ─────       ─────        ─────
        对齐      对齐       对齐        对齐          对齐
        devclaw   devclaw   neoclaw     neoclaw       neoclaw
        v5.1.0    v5.2.0    v6.0.0      v6.0.0        v6.0.0+
```

---

## 三、v0.1（当前）：原型阶段 — 研究验证

**时间**: 2026-05（启动）
**目标**: 验证 RSI 循环在 devclaw 环境中的可行性

### 交付物
- [ ] claw-rsi 项目骨架（已完成）
- [ ] 12 篇论文精读与笔记（已完成）
- [ ] RSI 循环概念验证：基于 devclaw v4.0.0 PEV Loop 实现一次完整的 Observe→Analyze→Modify→Verify 循环
- [ ] 采集 claw-mem 中 neoclaw 的分发历史数据作为 RSI 的第一组输入信号
- [ ] 设计文档：claw-rsi 架构决定（独立模块、四步循环、双层架构）

### 技术依赖
- devclaw v4.0.0（PEV Loop）
- claw-mem v5.0.0（轨迹存储）
- claw-cog v5.0.0（分析评估）

### 价值
不是可用产品，而是回答一个问题：**"在当前架构上能否完成一次完整的 RSI 循环？"**

---

## 四、v1.0：仪表盘阶段 — 对齐 devclaw v5.1.0

**时间**: 2026 Q3
**目标**: 跨模块健康指标聚合，为模式库提供数据基础

### 驱动需求
devclaw v5.1.0（Lifelong Pattern Library）需要知道"哪些模式值得提取"。没有跨模块的绩效数据，模式提取就是盲目的。

### 核心能力

| 能力 | 说明 | 依赖 |
|:-----|:------|:------|
| **跨模块健康指标采集** | 聚合 claw-mem（检索命中率/概念图密度）、claw-rl（训练曲线/奖励权重）、claw-cog（置信度校准/meta-d'）| claw-mem/cog/rl |
| **失败模式分类** | 对 Typed Failure Signal 做跨会话聚合，识别高频失败类型 | neoclaw v5.0.0（已交付）|
| **改进潜力评分** | 对每个模块计算"改进空间"评分，指导模式库的提取优先级 | 纯逻辑 |
| **仪表盘可视化** | 通过 devclaw CLI 输出健康报告 | devclaw CLI |

### 对齐 devclaw v5.1.0

devclaw v5.1.0 的 Pattern Library 需要知道"哪些模式值得关注"。claw-rsi v1.0 提供的跨模块健康指标就是 Pattern Library 的"雷达"——告诉它哪里有问题、哪里需要提取模式、哪里已经够好不需要动。

### 架构关系

```
neoclaw v5.0.0 (已交付)
  └── perception signals ──→ claw-rsi v1.0
                                │
                                ├── health dashboard ──→ devclaw CLI
                                │
                                └── improvement scores ──→ devclaw v5.1.0 Pattern Library
                                                              (选择提取目标)
```

### 交付物
- [ ] `cortex/health_collector.ts` — 跨模块指标采集
- [ ] `cortex/failure_aggregator.ts` — 失败模式跨会话聚合
- [ ] `cortex/improvement_scorer.ts` — 改进潜力评分
- [ ] `dashboard/health_report.ts` — CLI 健康报告输出

### 验证指标
| 指标 | 目标 |
|:-----|:----:|
| 指标采集覆盖面 | ≥3 模块（mem/cog/rl）|
| 失败模式分类准确率 | ≥80% |

---

## 五、v2.0：自动修复阶段 — 对齐 devclaw v5.2.0

**时间**: 2026 Q4
**目标**: RSI 引擎驱动模式库的自动优化

### 驱动需求
devclaw v5.2.0（Self-Evolving Engineer）需要 RSI 引擎来驱动自我进化。这不是一个附加功能——**RSI 是 v5.2.0 的核心依赖**。

### 核心能力

| 能力 | 说明 | 论文参考 |
|:-----|:------|:---------|
| **改进提案生成** | 基于健康指标自动生成策略/配置改进提案 | SIA（Harness 更新）|
| **沙箱验证** | 改进提案在隔离环境中验证后通过门控 | PEV Loop（已有）|
| **自动回滚** | 改进导致指标下降时自动回退 | SAHOO（GDI）|
| **提案审计谱系** | 每次改进提案记录完整谱系（谁提议/基线/结果）| claw-mem Provenance|

### 对齐 devclaw v5.2.0

```
devclaw v5.2.0 Self-Evolving Engineer
  │
  ├── core: claw-rsi v2.0
  │     ├── 采集执行数据
  │     ├── 分析失败模式
  │     ├── 生成改进提案
  │     ├── claw-gov L1-L6 门控
  │     └── 通过则应用 / 失败则回滚
  │
  ├── safety: SAHOO-style Goal Drift Index (claw-gov L6)
  └── verification: NSRSA-style 符号验证门控 (devclaw Verify)
```

### 架构关系

```
devclaw v5.2.0 PEV Loop (元层面)
  │
  ├── Plan: claw-rsi 分析仪表盘 → 生成改进提案
  ├── Execute: 在沙箱中应用改进
  ├── Verify: TestRunner + PolicyComplianceSensor + GDI
  └── 回馈: 通过→合并 / 失败→回滚+记录
```

### 交付物
- [ ] `evolution/proposal_generator.ts` — 改进提案生成
- [ ] `evolution/proposal_validator.ts` — 沙箱验证 + SAHOO GDI 集成
- [ ] `evolution/auto_rollback.ts` — 自动回滚
- [ ] `evolution/audit_lineage.ts` — 提案谱系记录
- [ ] claw-gov L6 集成：改进提案的伦理合规门控

### 验证指标
| 指标 | 目标 |
|:-----|:----:|
| 提案接受率 | ≥60%（通过治理门控的比例）|
| 自动回滚率 | ≤10%（回滚占总改进比例）|
| SWE-bench 趋势 | 持续上升（每次发版后记录）|

---

## 六、v3.0：模式进化阶段 — 对齐 neoclaw v6.0.0（前期）

**时间**: 2027 Q1
**目标**: 改进提案从"配置参数调优"升级到"模式库结构进化"

### 驱动需求
neoclaw v6.0.0（群体涌现智能）需要多个 neoclaw 实例之间共享和改进编码模式。v3.0 是跨实例能力的第一步——在单个实例内部实现模式库的自动进化。

### 核心能力

| 能力 | 说明 | 论文参考 |
|:-----|:------|:---------|
| **模式自动提取** | 从执行轨迹中提取编码模式（不是配置参数）| REVERE（跨仓库失败模式蒸馏）|
| **模式去重与合并** | 相似模式自动合并、泛化 | CoEvoSkills（技能生成器）|
| **模式衰减与提权** | 基于使用频率的自动降权/提权 | claw-mem decay（已有）|
| **模式交叉验证** | 新模式在多个项目上验证后才进入库 | 纯逻辑 |

### 对比 v2.0

```
v2.0 改进目标:    配置参数（阈值/权重/系数）
v3.0 改进目标:    编码模式（API 用法/架构决策/代码风格）
```

### 交付物
- [ ] `evolution/pattern_miner.ts` — 从执行轨迹中挖掘模式
- [ ] `evolution/pattern_merger.ts` — 模式去重/合并/泛化
- [ ] `evolution/pattern_cross_validator.ts` — 跨项目交叉验证

---

## 七、v4.0：分布式联邦阶段 — 对齐 neoclaw v6.0.0（中期）

**时间**: 2027 Q1-Q2
**目标**: 跨 neoclaw 实例的模式共享与联邦改进

### 驱动需求
neoclaw v6.0.0 的核心是"多大脑联邦"。单个 neoclaw 实例学到的东西应该能匿名化地帮助其他实例。

### 核心能力

| 能力 | 说明 | 通信 |
|:-----|:------|:------|
| **模式联邦** | 实例 A 学到的模式匿名化后分享给实例 B | claw-link（A2A 协议）|
| **联邦改进提案** | 多个实例的改进经验汇合成全局提案 | claw-net（协商状态机）|
| **模式质量评分** | 跨实例的模式使用反馈 → 质量排名 | claw-trust（信誉网络）|

### 交付物
- [ ] `federation/pattern_sync.ts` — 跨实例模式同步（claw-link 集成）
- [ ] `federation/federal_proposal.ts` — 联邦改进提案（claw-net 集成）
- [ ] `federation/quality_ranking.ts` — 模式质量排名（claw-trust 集成）

---

## 八、v5.0：技能市场阶段 — 对齐 neoclaw v6.0.0+（后期）

**时间**: 2027 Q2
**目标**: 社区驱动的技能市场，模式作为可交易资产

### 驱动需求
neoclaw v6.0.0 的终极愿景是"数字大脑联邦"。技能市场是联邦的激励机制——好的模式被分享和复用，贡献者获得信誉。

### 核心能力

| 能力 | 说明 | 依赖 |
|:-----|:------|:------|
| **技能发布** | 用户可以发布自己提炼的技能到市场 | claw-gov L1-L6 审核 |
| **技能订阅** | 其他用户可以订阅、评分、改进 | claw-trust |
| **技能版本管理** | 技能升级/回滚/分支 | claw-mem 谱系 |
| **技能依赖图** | 技能之间的依赖关系管理 | claw-mem graph |

---

## 九、版本依赖总表

```
claw-rsi v0.1 (原型)
├── devclaw >= v4.0.0  (PEV Loop) ✅
└── claw-mem >= v5.0.0 ✅

claw-rsi v1.0 (仪表盘) — 对齐 devclaw v5.1.0
├── devclaw >= v5.1.0  (Pattern Library 接口)
├── claw-mem >= v5.0.0 ✅
├── claw-cog >= v5.0.0 ✅
├── claw-rl >= v5.0.0  ✅
└── neoclaw >= v5.0.0  (感知信号) ✅

claw-rsi v2.0 (自动修复) — 对齐 devclaw v5.2.0
├── devclaw >= v5.2.0  (RSI 引擎接口)
├── claw-gov >= v5.0.0 (L1-L6 + GDI) ✅
├── 以上全部 v1.0 依赖
└── PEV Loop Verify 传感器层 ✅

claw-rsi v3.0 (模式进化) — 对齐 neoclaw v6.0.0
├── neoclaw >= v6.0.0  (模式库接口)
├── devclaw >= v5.2.0  ✅
└── 以上全部 v2.0 依赖

claw-rsi v4.0 (分布式联邦) — 对齐 neoclaw v6.0.0
├── claw-link >= v0.1.0 ✅
├── claw-net >= v0.1.0 ✅
└── claw-trust >= v0.1.0 (P2 待开发)

claw-rsi v5.0 (技能市场) — 对齐 neoclaw v6.0.0+
├── Project Grid 全部就绪
├── claw-gov L1-L6 审核流程
└── claw-mem 谱系 + graph
```

---

## 十、关键决策记录

| 决策 | 理由 |
|:-----|:------|
| **claw-rsi 是独立模块（不嵌入 claw-cog）** | 责任边界不同：cog 同步认知 vs RSI 异步进化；安全隔离需要 |
| **v1.0 先做仪表盘（不做修复）** | 看不到数据就不知道改什么。先采集再改进 |
| **v2.0 只改 Harness（不改 Weights）** | SIA 证明 Harness+Weights 双轨最佳，但 Weights 更新需要 RL 管线（claw-rl 的事）|
| **SAHOO GDI 嵌入 claw-gov L6** | GDI 是通用信号检测器，适合作为治理层的一部分 |
| **v3.0 才开始碰模式** | 模式进化需要 v2.0 的 RSI 循环先稳定运行，否则改进提案的质量无法保证 |
