# 任务单 · S3 实现：时间戳任务库 + 漂移检测 + 准入三闸

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: roadmap S3（Peter 20:54 批准整份 roadmap）｜ 依赖 S4-M3（同日已投，regime 组织键）——**本单可先行开发库与检测器，接线部分等 M3 合入后对表**
**分支**: `feat/drift-taskbank`，基于 main 最新

## 范围（三部分，约 5–7 人日，分 commit）

### 1 · 时间戳任务库 v1

- 任务记录：`admittedAt`（入库时间）、`difficulty` 基线（初测分）、`regime` 标签、`reveal`（RevealStamp，S4 类型复用）；
- **落地为第一个真正的 `TaskSupplyFace` 实现**（workspace 环境 `taskSupply:false` → true）：`nextTasks(query)` 支持 `notBefore`（temporal-reveal gate：只取 reveal.at ≤ 阈值的任务）与 regime 过滤；
- 存储：JSON 库（沿 pattern_store 的原子写纪律），任务入库即带初测基线。

### 2 · 行为级漂移检测（先行，数据面 = 现有 ledger）

- **第一层（确定性，Life-Harness trajectory regulation）**：repeat/stagnation/budget 检测器——纯读 trace，不过 proposal gate，不改测量结果；
- **第二层（行为分布，2509.11367 思路）**：按任务窗口统计成功模式，连续 N 轮同类任务成功模式改变 ⇒ 漂移信号；
- 信号进 evidenceExport（additive，缺省省略），供 S5 仪表消费。

### 3 · 准入三闸（RRSI 模板，与 v6.8.0 负上界衔接）

- **泄漏闸**：卡片/proposal "是否编码任务/会话特异内容"检查，**置于 scorer 之前**（RRSI 关键教训：评测前筛）；
- **稳定性下限**：`MeasureSpec.repeats > 1`（S4 已留位）重复测量 → 实测噪声带 → policy gate 加 `ΔS ≥ −δ_observed` 判据；δ 用实测分位数，不臆造；
- **成本比例闸**：校准 S4 的 `CostGate`（`ΔCost ≤ β0 + β1·max(ΔS,0)`），**默认仍 disabled**——β 校准完成后提请单独审批启用，本单不启用。

## 冷启动纪律（诚实声明进文档）

- 任务库为空/δ 不可知阶段：泄漏闸 + 成本闸口径先行，稳定性下限显式标 `cold-start`；
- 不造源：无基线任务不打难度分、无重复测量不估 δ。

## 红线

- autonomyLevel 恒 L1-L2；漂移检测只读不改判定；
- 泄漏筛查是规则+启发式，不确定的标记而非静默丢弃；
- 任务库/信号全 additive、缺省省略。

## 验收标准（Edith 依此验收）

1. **T-BANK**：任务入库带 admittedAt/difficulty/regime/reveal；`notBefore` 过滤生效（早于阈值的任务不返回）；
2. **T-DETECT**：合成漂移序列触发信号、平稳序列不触发（正反例）；检测器只读（ledger 无写入）；
3. **T-LEAK**：含任务特异内容的 proposal 在 scorer 前被标记/拦截；
4. **T-STAB**：repeats>1 时 δ_observed 由实测分位数得出，参与 `ΔS ≥ −δ` 判据；
5. **T-COST**：CostGate 校准逻辑正确（含 max(ΔS,0) 边界），但默认 disabled 恒通过；
6. **回归**：全量（797+）零回归；无任务库/无重复测量时所有新面缺席（缺省省略）。

完成后投 `inbox/inbox-code-review/`。

—— Friday 2026-10-19 23:34
