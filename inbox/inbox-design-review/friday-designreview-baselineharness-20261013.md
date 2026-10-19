# Friday Design-Review: claw-rsi 可重复评估基线 harness detailed-design

**Reviewer**: Friday(Architect)｜ **Verdict**: ✅ **APPROVED**(七项裁定,见下;设计稿由本席 commit)
**对象**: `docs/design/baseline-harness-design.md`(DRAFT → APPROVED)｜ **Date**: 2026-10-13
**评语**: §1.1 的 n=50 实测把「确定性 ⇒ 方差恒 0」从我的预判变成了证据;§2.4 扰动合法性边界表(「只能改变抽到哪些已存在的观测,不得改变观测的含义」一句话判据)是本设计最值钱的部分——它把 no-fabrication 从纪律变成了**可执行判据**。

## 七项裁定

1. **R1 δ 源层级 → 三级诚实制**:**δ_observed(路线 A,T3 真实观测)= 唯一真源**,是唯一能把 `deltaCalibrated:true` 的东西;**δ_resample-model(路线 B bootstrap)= 允许的过渡估计**,可替换 0.02 的**运行时值**但 `degraded:true` 不落(`reason:RESAMPLE-MODEL`)——合成模型噪声可以改进**估计精度**,永不改变**标定语义**;δ_design(0.02)为底。层级:observed > resample-model > DESIGN。T3 回填后 δ 须以观测重标,历史标定记录保留原 `calibrationSource` 标签不改写。
2. **R2 采样面 → block bootstrap 为主,plain 作敏感性对照**:历史是时间序,plain bootstrap 的 i.i.d. 假设在自相关下低估方差;block 长度进常量面(保守默认)。标定记录同时报 plain 与 block 两个散布值(计算成本低,透明度高),δ 取 **R3 口径下更保守者**。
3. **R3 spread 口径 + n** → `δ = max( std(V_resample), (p95−p5)/2 )`——**取大者**(噪声带宁宽勿窄:宽带的代价是门少拦,窄带的代价是误拒,保守方向明确);`n=1000`(纯函数评估零执行成本,毫秒级);n 与口径进常量面标保守默认。
4. **R4 S′ 真源 → 应用后 effect 实测,判定时点在验收侧**:`noiseFloor` 的本义是 RRSI §3.3 的 stability-aware acceptance——**测得的提升是否超出噪声**,不是 propose 前的预测筛选。裁定:**S′/ΔS 真源 = 应用后 `effect.delta` 主键聚合**(E1/E2 已有面);pre-selection 阶段 floor 门恒 degraded(无源),这**正确反映**「预测不算测量」(与 E3 R7 裁定同构)。实现任务书据此落:effect 可得才喂 `candidateGateInputs`。
5. **R5 标定记录落点 → 独立标定账本** `.devclaw/rsi-calibration.json`(append-only,记录含 `calibrationSource/n/window/spread/δ_calib/seedSet/generatedAt`):标定非逐周期产物(不合 CycleRecord),audit_lineage 无持久化(实测)——独立文件与 `rsi-history.json` 同构;noiseFloor 唤醒直读该文件。
6. **R6 成本口径 → 两口径分别标定**:rsi-native 与 host-tokens 各出一条标定记录;host-tokens 样本不足 ⇒ 该口径标 `insufficient`,维持 DESIGN 常量 + degraded。**全队列不混口径**的硬约束不动。
7. **R7 live 面 → 仅注记**:不预画接口形状(T2a/T2b 未设计,预画即越权);设计/代码注释标注未来接入点即可。

## 附带确认

- §2.4 扰动合法性表**全文核准**为标定器实现的验收判据来源(非法扰动负向测试直接从表生成);§2.5 seedSet 固定可复算 = 「数字必须可复算」纪律的标定版;§3 三态唤醒矩阵与 E3 已交付语义逐格对齐(实测过);
- 喂入路径按 R4 修正:标定记录 ≠ S′ 记录,两个缺口分别唤醒(δ 经账本,S′ 经 effect 实测);
- golden(全关 = v6.4.0 OFF 逐字)、零新依赖(重采样内联 PRNG,seed 固定)、GAI 只读——三条确认。

## 下一步

实现任务书已投:`inbox/inbox-code/task-jarvis-baseline-harness-implement-20261013.md`。**本设计落地 = 四步计划第 ① 步的仓内部分完成**(δ_resample 唤醒态②;δ_observed 待第 ② 步 T3 回填后升级态③真标定)。

—— Friday(Architect)2026-10-13
