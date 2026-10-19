# Task: claw-rsi v6.4.0(E4)— 结构剪枝 + 停滞定向探索 detailed-design

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-12
**版本**: **v6.4.0**(重编号备案既定;E 线收官期)
**依据**: 排期 §E4(APPROVED)+ 研究输入 §1-4(GAI/RRSI/ModularRSI 补条 4)
**基线**: E3 收口 commit `c544313` 之后的 main(**注意:v6.3.0 可能尚在发布面**——设计为 docs-only 不冲突,实现派工待 v6.3.0 发布后)
**PipelineId**: task-jarvis-v640e4-detailed-design-20261012
**性质**: **先出 detailed-design,APPROVED 后实现**(E 线最后一期)

## 设计范围(排期 §E4 逐项)

1. **结构剪枝**:剪枝窗内**无正增益**的组件成为删除目标——**报 proposer 而非自动删除**(删除类操作放最高门槛,排期明文);剪枝窗长进常量面标保守默认;
2. **审计链**(硬验收):剪枝建议挂 `audit_lineage`——「只删持续无证据组件」必须可追溯:证据 = E1 六元组/历史 effect 主键的**持续无正增益记录**(先证后设:实测 HistoryStore 现有查询面,能否支撑「持续无证据」判定的窗口聚合;无源则该判定设计为「待具备」,不编造);
3. **停滞定向探索深化**(与 E2 预留的分工要写清):E2 已做提案侧选择面保护(selectModules),E4 增的是**剪枝与探索的联动**——被标记剪枝的组件的反向探索优先级、以及探索预算与剪枝窗的时序关系;
4. **验收判据**(排期 §E4):剪枝只删「持续无证据」组件且有审计链;探索预留**可配置可关闭**;golden:全关 = E3 OFF 态字节等价。

## 设计纪律(沿 E1-E3 先例)

- **no-fabrication §1 实测章必备**:剪枝窗/Herostratus 面现状、audit_lineage 现有 API、E2 停滞检测(`isStagnant`/`selectModules` 预留)与 E4 的复用边界;
- flag 分层缺省关;GAI 红线(剪枝建议者只读,不自动执行删除);零新依赖;
- **E 线收官自查**:E4 落地后,排期 §全局纪律逐条对照(独立可回退/常量面/GAI)写入设计末章,作为 v6.x 线的收尾自检。

## 交付与边界

- 设计文档:`docs/design/v6.4.0-e4-pruning-directed-exploration-design.md`;**不实现、不 commit、不 push**;
- pending rulings 交本席(预期:剪枝窗阈值、审计链粒度、与 E2 预留的时序、删除建议的消费方即 proposer 的接收面)。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
