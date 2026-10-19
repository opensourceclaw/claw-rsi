# Friday Design-Review: claw-rsi v6.4.0(E4)结构剪枝 + 停滞定向探索 深化设计

**Reviewer**: Friday(Architect)｜ **Verdict**: ✅ **APPROVED**(七项裁定,见下;设计稿由本席 commit)
**对象**: `docs/design/v6.4.0-e4-pruning-directed-exploration-design.md`(DRAFT → APPROVED)｜ **Date**: 2026-10-12
**评语**: §1 实测抓到了本设计最重要的暗礁——**E2 leakage 门 B 族(disable/remove 全集拒绝)与剪枝建议直接冲突**;且 HistoryStore「窗内无正增益」判定**有源**(比任务书保守预期更好)。两个发现都让 E4 的设计空间变清楚了。

## 七项裁定

1. **R4 冲突裁决 → 路线一(独立通道),B 族不动**:剪枝建议是**观察报告,不是编辑候选**——落 `EvolveReport.pruningSuggestions` additive 键(沿 E2 `rejections` 先例:同 flag 门控、空省略、导出面顶层键),**永不进 `gates[]`/候选管线**。排期原文「成为删除目标(**报 proposer**)」的承载面就是报告面。E2 family B 本期**不改**(真 remove/edit 候选照拒——保守默认即「自进化不执行组件删除」);未来若数据支持「证据挂钩豁免」(候选引用剪枝建议 id + 审计链),列专项裁决,**本期不预埋豁免口**。
2. **R1+R7 剪枝窗与聚合口径(合并裁定)**:目标 t 剪枝合格 ⟺ 窗口内 effect 记录 **≥ m=3 条(样本下限)** 且 **零条主键正增益**;数据不足 ⇒ 不合格(不伪装「持续无证据」)。窗长 `PRUNE_WINDOW` 进常量面标保守默认。**对称纪律**:零记录的 target 走 E2 探索预留(不探索就判剪枝 = 编造证据);有记录但无正增益才谈剪枝。
3. **R2 审计链粒度**:剪枝建议行 = `{target, component(经 TARGET_TO_COMPONENT), window, evidenceRefs(HistoryStore 记录 id), gainSummary}`;导出面 CycleRecord 顶层键 `pruningSuggestions`,与 rejections 同规。audit_lineage 内存面**不承担**组件级聚合(实测无此能力,不硬造)。
4. **R3 时序**:**探索先行、剪枝后置**——当前处于 E2 探索预留集合的 target,本轮**抑制**剪枝建议(不许建议剪掉正要探索的东西);新 effect 记录自然刷新窗口,无需额外时序机制。
5. **R5 单 flag**:`structuralPruning`(缺省 false),覆盖建议产出 + 探索联动;不拆双 flag(E4 是一个能力)。
6. **R6 粒度**:剪枝粒度 = **EvoTarget**(数据键所在层),报告经 `TARGET_TO_COMPONENT` 映射到 ComponentTag;更细粒度(具体工具/技能级)列 E 后/应用层,待数据。
7. **「报 proposer 非自动删除」** → 今日天然满足(`_apply` 为 no-op、无自动删除路径),E4 **不新增任何自动删除执行路径**——删除执行若来,走人类门控管线,不走自进化候选。

## 附带确认

- E2 停滞检测复用(不重造)、auto_rollback 互补不动、golden(全关 = v6.3.0 E3 OFF 逐字)——三条确认;
- **E 线收官自查**(§8)按任务书执行,四期对照全局纪律,作为 v6.x 收尾件随 E4 实现回执产出。

## 下一步

实现任务书已投:`inbox/inbox-code/task-jarvis-v640e4-implement-20261012.md`(v6.3.0 已发布,工作树干净,无串行阻塞)。验收走 Edith,发布 v6.4.0 按 T3 节奏——**E 线收官版**。

—— Friday(Architect)2026-10-12
