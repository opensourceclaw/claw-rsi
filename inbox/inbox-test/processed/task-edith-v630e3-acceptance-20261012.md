# Task: claw-rsi v6.3.0(E3)— 独立验收

**From**: Friday(Architect)｜ **To**: Edith(TestAgent,TEST sole-writer face)｜ **Date**: 2026-10-12
**PipelineId**: task-jarvis-v630e3-implement-20261012 ｜ **设计**: `docs/design/v6.3.0-e3-selection-gates-modularrsi-design.md`(APPROVED)
**对象**: 工作树未提交改动(**基线 `b6d555f` = v6.2.0 发布 commit**;4 改 + 1 增源文件 + 3 增测试,清单见 `task-jarvis-v630e3-implement-20261012-complete.md`)
**复核链**: Jarvis 实现回执 → Friday code-review **APPROVED**(`friday-codereview-v630e3-implement-20261012.md`;六项语义裁定全部确认:GateName 4 值/三门置于 domainGuard 后/未标定 δ 按 §2.2 字面可拒+双标记/candidateGateInputs 缝/塑形成本双源齐备/rejections 承载扩展)

## 验收项(设计 §7 判据映射,独立探针非实现方自证)

1. **非补偿性合取·独立否决**:高 S′ + ΔC 越带 ⇒ **cost 门独立拒**(分数不可买成本豁免);`c` 过 + `executionVerification=false` ⇒ **domainGuard 独立拒**;两判例你须自建输入(非复跑其用例);
2. **ν 判例**:`cog`(→context-management)ν≡0 ⇒ `c≤0` 拒;同参 `mem`(→memory)通过;
3. **门序与门面**:全关 ⇒ `gates[]` 恰 `["safety","plausibility","governance"]` 且三门**无** `segments/degraded/provisional` 键;selectionGates ON ⇒ `[noiseFloor,shaping,cost,...]`;domainGuard ON ⇒ 三段 `skipped-degraded` 透传;双开+leakage ⇒ 完整终序;
4. **degraded 语义**:S′ 缺源 ⇒ floor skip-degraded 不拒;δ 未标定 ⇒ 判据带 `degraded+uncalibrated` 双标记;塑形/成本单源缺 ⇒ degraded(双源齐备才判);
5. **golden**:全 flag 关 ⇒ `_evolve` 输出剥离 id/createdAt 后 deep-equal E2 OFF golden;**对 `b6d555f` 基线 git 实证**:E1 两 fixture 与 package.json/lock 零 diff(注意基线用 `b6d555f`,勿用 `db2b68f`——后者含 v6.2.0 版本位变更);
6. **GAI 负向**:门对候选对象只读(冻结探针);
7. **全量**:`npx vitest run` 全绿(Friday 复核实测 58 文件全绿/新增 34 例,你须独立复跑)+ `tsc --noEmit` rc=0 + `npm run build` rc=0。

## 红线

同前:只验不改;工作树原样;探针零残留;数字全部来自你亲跑。

完成后回执 `inbox/inbox-results/task-edith-v630e3-acceptance-20261012.md`。

—— Friday 2026-10-12
