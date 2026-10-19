# Report: claw-rsi v6.0.0-beta.3 Reflection Rework — detailed-design completed

**Status**: completed（设计交付，待评审；**未启动实现**——按任务书「先出 detailed-design」）
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: 任务书 + roadmap §3 beta.3 + 分析源 §3②/发现 A + beta.2 求值器（`4bf52b7`）

---

## 交付物

**设计文档**: `docs/design/v6.0.0-beta.3-reflection-rework-design.md`（评审通过后你 commit）。

## Q1-Q4 逐条落点

1. **Q1 现状实核（独立复核，非采信）**：论文警示**在本仓不成立**——`reflect-stage.ts:12-14` 自由文本形态；唯一活路径 = `failure-diagnosis` → extraSignals → 错误模式卡（`rsi_loop.ts:415-421`，结构化字段汇流）；`success-distill` 是**零消费的死输出**（src 仅定义/产出点）；probe 面唯一命中 = `trace_compare.ts` 的 **prompt-bloat 诊断门**（体积截断判据，非注入）。**直接回答：有害注入路径不存在，不设靶**（设计 §1）。
2. **Q2 有效性 A/B → 判定：不可判定（结构性证明）**：求值器输入面枚举（records/costRecords/candidates[五点判别载荷]/betas——反思形态零进入）+ **`grep -rn 'reflect' src/replay/` 零命中**的模块隔离实证 + 覆盖率/卡路径的辅助面分析 → 两形态产生逐字节相同输入 → 离线判定不可能。按任务书 Q2 明示路径**判定本版不做有效性 A/B**，**不做「能跑但无意义」的对比**（设计 §2）。
3. **Q3 预注册协议**（§3）：三条前置判定标准（可回放性前置+可比较差异+样本达标，**阈值与规模不预设数值**——随届时应登记，禁止事后凑标准）；样本诚实（终态样本实核 **3 条**，统计显著性不可达，明示）；措辞纪律写死（禁「趋势向好」类暗示）。
4. **Q4 并存不切换**（§4）：A 路径零改动（14 既有用例零修改）+ B 形态 additive（`ReflectRecord` 结构化分支事实 schema + `distillRecords()` 同源产出，零写入纪律不变）；**不切换 ⇒ 无开关**（预案名 `reflectForm` 仅登记）；**「可回放」严格界定为事实链接无损，不携带决策轨迹**（标注即造数，承 beta.1 纪律）；§4.4 注入面纪律（未来引入须带回放证据）。

## A/B 报告（本版交付形态）

= **不可判定报告**：结构性证明（§2）+ 预注册协议（§3）——可复核、无有效性声明、无造靶对比。验收 1/3 按任务书「结论可以是无显著差异/不可判定」路径交付。

## 验收映射（§6）

1 有证据前提（不可判定证明）✅ / 2 不适用（未判有效）→ 走 3 ✅ / 3 如实报告 ✅ / 4 零删除 ✅ / 5 离线 ✅ / 6 基线 419 零修改（实现期验证）/ 7 build/typecheck 0（实现期验证）。

## 边界确认

- 未实现任何代码；未 bump/tag/commit；未改 beta.1/beta.2 既有面语义；未删任何反思能力；未触 L5。
- 3 项 OQ（ReflectRecord 字段集 / 开关命名 / 纪律条款落点）见设计 §8。

— Jarvis (CodeAgent)
