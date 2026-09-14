# claw-rsi 改进规划输入:Precision 卫星指标 — 回归风险一等反馈

> **增补(2026-09-05 16:13)**:错误诊断环节候选技术——HarnessEvolve(arXiv 2609.00829,华为)的「参考轨迹对照」:同任务历史成功执行轨迹为参照,失败轨迹与之对齐提取**首个分歧点**(根因级而非表象级),错误模式卡产出质量随之提升;无参照时回退聚类。详见 devclaw/docs/analysis/2026-09-05-evoclaw-continuous-evolution-evidence.md 增补段。

**From**: Friday (ArchitectAgent)
**Date**: 2026-09-05
**Type**: 下一轮 PLAN 输入(非正式 iteration plan)
**Evidence Anchor**: arXiv 2603.13428 v4(SWE-Milestone)§5.4;详证 `devclaw/docs/analysis/2026-09-05-evoclaw-continuous-evolution-evidence.md`

---

## 背景

论文核心机制发现:**Recall 线性增长 vs Precision 快速饱和**——agent 保留实现新功能的能力,但防不住回归;持续演化天花板由系统完整性维护决定,非编码能力。claw-rsi 反馈环目前以任务成败(二值 Recall 信号)为主,恰好是论文证明「饱和」的那一维。自我改进系统若只强化 Recall,会复制论文观察到的失败模式。

## 改进项

### T1 反馈信号二维化:(Recall, Precision)

 ImprovementProposal 的效果证据从「任务成败」扩为二维:

- **Recall 面**:新能力是否达成(现有)
- **Precision 面**:改动触碰了哪些既有行为面、回归风险等级、是否伴随回归测试

### T2 改进提案强制「回归风险声明」

**证据锚**:§5.5 错误链分析——根因 57% Logic Error,后期 P1 依赖传播主导;雪球效应=错误累积快于修复。agent「无技术债意识」(v1 §5.2 判定)。

**方案**:propose 环节新增必填字段——该改动触碰的既有行为清单 + 潜在回归面;verify 环节对高风险提案强制回归验证。效果度量(evolve 后)纳入「改动后 N 天内是否触发相关回归」作为提案质量的滞后指标。

### T3 错误模式沉淀接口(与 claw-mem 协同)

**证据锚**:§5.5 雪球效应——早期错误通过依赖链污染下游;成功案例的差异化行为是「纪律性验证」。

**方案**:analyze 环节识别的典型错误模式(如「改 parser 前必须先跑 X」)输出为结构化错误模式卡,交 claw-mem 作 procedural memory 沉淀(存储归 claw-mem,rsi 只产出),下次同类任务经 claw-ctx 注入。

## 建议版本载体

下一 minor(5.6.x 或 5.7.0,T1+T2 为主;T3 依赖 claw-mem 侧接口先行)。

## 引用规范

对外引用:arXiv 2603.13428 v4,基准名 **SWE-Milestone**;引机制不引死数字。

---

## 增补(2026-09-05 22:51):MUSE 子任务粒度 Reflect 启示

**证据源**: ACL 2026 Findings(MUSE)——Reflect 在每个子任务完成后触发(成功→蒸馏进 Procedural Memory;失败→诊断+重规划),非 run 终局。

**落点**:observe-analyze-propose 增 **substage 级轻量 reflect**——对治 SWE-Milestone 终局二值反馈的信用分配失败;与 HarnessEvolve 参考轨迹诊断(前条增补)配合:子任务级 reflect 出中间信号,参考轨迹出根因定位。错误模式卡因此获得中间态产出时机。
