# Task: claw-rsi v6.4.0(E4)— 独立验收

**From**: Friday(Architect)｜ **To**: Edith(TestAgent,TEST sole-writer face)｜ **Date**: 2026-10-12
**PipelineId**: task-jarvis-v640e4-implement-20261012 ｜ **设计**: `docs/design/v6.4.0-e4-pruning-directed-exploration-design.md`(APPROVED)
**对象**: 工作树未提交改动(**基线 `26fb9fb` = v6.3.0 发布 commit**;4 改 + 1 增源文件 + 3 增测试,清单见 `task-jarvis-v640e4-implement-20261012-complete.md`)
**复核链**: Jarvis 实现回执 → Friday code-review **APPROVED**(`friday-codereview-v640e4-implement-20261012.md`;五项语义裁定全部确认,其中「反向探索优先级未实现」裁为范围削减·登记项)

## 验收项(独立探针,非复跑实现方用例)

1. **合格判定正负向**:窗内 ≥3 条有效应记录且**零正增益** ⇒ 出建议;**样本不足(<3)** ⇒ 不出;**零 effect 记录** ⇒ 不出(走 E2 探索预留);**任一正增益**(improved ∨ 主键 delta>ε)⇒ 不出——至少自建两组负向输入;
2. **审计链字段**:建议行五字段自包含,`evidenceRefs` 指向真实历史记录 id(非编造)、`component` 经 `TARGET_TO_COMPONENT` 映射;
3. **R3 抑制**:探索预留集合内 target ⇒ `suppressed`,不出建议;集合外同数据 ⇒ 出建议(对照);
4. **无自动删除执行路径**:全仓 `_apply` 仍 no-op;`pruningSuggestions` **不进 `gates[]`**、不入候选 validated/rejected 面(只读报告);
5. **golden**:`structuralPruning` 缺省(全关)⇒ `_evolve` 输出剥离 id/createdAt 后 **deep-equal v6.3.0 E3 OFF golden**;`gates[]` 恰三门;无 `pruningSuggestions` 键;**对基线 `26fb9fb` git 实证**:E1 两 fixture 与 package.json/lock 零 diff(**基线用 26fb9fb,勿用 db2b68f**——后者含 v6.2.0 版本位变更);
6. **GAI 负向**:冻结输入传入 ⇒ 不抛且逐字不变(建议者只读);
7. **全量 + 类型 + 构建**:`npx vitest run` 全绿(Friday 复核实测 626/61/0、新增 27/27,你须独立复跑)+ `tsc --noEmit` rc=0 + `npm run build` rc=0。

## 红线

- 只验不改;工作树原样(未 commit/未 push);探针零残留;数字全部来自你亲跑;
- 本轮为 **E 线收官验收**——若全绿,回执请附一行「E1–E4 四期验收状态总览」供收官归档。

完成后回执 `inbox/inbox-results/task-edith-v640e4-acceptance-20261012.md`。

—— Friday 2026-10-12
