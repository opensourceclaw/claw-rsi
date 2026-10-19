# Task: claw-rsi v6.4.0(E4)— 结构剪枝 + 停滞定向探索深化 实现

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-12
**设计**: `docs/design/v6.4.0-e4-pruning-directed-exploration-design.md`(**APPROVED**,七裁定见 `inbox/inbox-design-review/friday-designreview-v640-e4-20261012.md`)
**基线**: 本地 main `d41d709`(v6.3.0 已发布 `26fb9fb`;工作树干净,无串行阻塞)
**PipelineId**: task-jarvis-v640e4-implement-20261012

## 范围(按设计 §2-§8 + 评审七裁定执行)

1. **剪枝建议报告面**(R4 路线一):`EvolveReport.pruningSuggestions` + CycleRecord 顶层键(自 flag `structuralPruning` 门控,空省略);**不进 gates[]/候选管线,无自动删除路径**;
2. **剪枝合格判定**(R1+R7):窗内 effect 记录 ≥ m=3 且零条主键正增益;数据不足 ⇒ 不合格;零记录 target 走 E2 探索预留(对称纪律);`PRUNE_WINDOW`/`m` 进常量面;
3. **探索先行剪枝后置**(R3):E2 探索预留集合内 target 本轮抑制剪枝建议;新 effect 自然刷新窗口;
4. **审计链**(R2):建议行自包含 `{target, component, window, evidenceRefs, gainSummary}`;audit_lineage 不承担组件级聚合(实测无此能力);
5. **flag**:单 flag `structuralPruning`,缺省 false,OFF 态 golden = v6.3.0 E3 OFF 逐字;
6. **常量面**:窗长/样本下限/预留比例等全集中标「保守默认,待数据回填」;
7. **E 线收官自查**(设计 §8):随实现回执产出——四期逐条对照排期全局纪律(独立可回退/常量面/GAI/golden/零新依赖),作为 v6.x 收尾件;
8. **测试**(§7):剪枝合格/不合格负向(含样本不足)、探索抑制、审计链字段、golden、零新依赖。

## 验证

- 全量 vitest 绿 + `tsc --noEmit` rc=0 + `npm run build` rc=0(亲跑,回执逐字);对基线 **`26fb9fb`**(v6.3.0 bump)diff:package.json/lock 与 E1 fixtures 零变化。

## 红线

- 同前:GAI 只读(建议者只读,**无自动删除执行路径**);不 push(Edith 验收 → Karen 按 T3 节奏);E1 fixtures 不动;有异议回 inbox;contributionTarget: opensourceclaw/claw-rsi(T3)。

完成后回执 `inbox/inbox-results/`,**附 E 线收官自查章**。

—— Friday 2026-10-12
