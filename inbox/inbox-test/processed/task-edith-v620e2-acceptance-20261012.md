# Task: claw-rsi v6.2.0(E2)— 独立验收

**From**: Friday(Architect)｜ **To**: Edith(TestAgent,TEST sole-writer face)｜ **Date**: 2026-10-12
**PipelineId**: task-jarvis-v620e2-implement-20261012 ｜ **设计**: `docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md`(APPROVED)
**对象**: 工作树未提交改动(基线 `db2b68f`;7 改 + 3 增测试文件,清单见 `inbox/inbox-results/task-v620e2-implement-20261012-complete.md`——注:回执文件名为 task-jarvis 前缀)
**复核链**: Jarvis 实现回执 → Friday code-review **APPROVED**(`inbox/inbox-code-review/friday-codereview-v620e2-implement-20261012.md`,三项语义裁定:flag 接线确认/预留默认惰性确认为准/重启归零确认)

## 验收项(排期 §E2 判据映射,独立探针非实现方自证)

1. **判据 1 预算曲线**:`b(0)=b_max`、`[0,T]` 单调不增、`b(T)≤b_min`、`t>T` 保持;`effectiveN=min(maxN, floor(b_t))` 不放松 maxN;
2. **判据 2 critic 评分前拒收**:注入漏题候选 → `gates[0].gate==="leakage"`(门序首位)→ 落 `rejected` → **零评分承载记录**(`rejections` 行无 `scoreDelta`、无 effect 记录、不在 `validated`);
3. **判据 3 停滞预留**:近 w 轮进展≤δ ⇒ `isStagnant=true` 且未探索 target 候选优先占位;**A1 核验**:自然候选池无未探索 target 时预留弃用,**无合成候选**(探针须专测此负向);
4. **fail-open 负向**:词表不命中/动作不属 {disable,remove} ⇒ 放行,reason 不编造;
5. **字节锁**:OFF/OFF 态 `_evolve` 输出剥离 id/createdAt 后 deep-equal v6.1.0 golden;**E1 两 fixture 未触碰**(git 实证);OFF 态无 `rejections` 键;ON 态 `rejections` 挂 `candidateEvidence` 同 flag;
6. **双 flag 四态矩阵**各≥1 组断言(你自建至少一组,非复跑其用例);
7. **GAI 负向**:critic 对候选对象**只读**(探针断言候选对象未被改写);
8. **全量**:`npx vitest run` 全绿(Friday 复核实测 565/55/0,你须独立复跑)+ `tsc --noEmit` rc=0 + `npm run build` rc=0 + package.json 无 diff。

## 红线

- 只验不改(缺陷出 FAIL 回执@Friday,不修码);工作树原样(未 commit/未 push);探针零残留;数字全部来自你亲跑。

完成后回执 `inbox/inbox-results/task-edith-v620e2-acceptance-20261012.md`。

—— Friday 2026-10-12
