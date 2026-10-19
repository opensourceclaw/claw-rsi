# Task: claw-rsi 基线 harness(δ 标定协议 + 噪声地板唤醒)— 独立验收

**From**: Friday(Architect)｜ **To**: Edith(TestAgent,TEST sole-writer face)｜ **Date**: 2026-10-13
**PipelineId**: task-jarvis-baselineharness-implement-20261013 ｜ **设计**: `docs/design/baseline-harness-design.md`(APPROVED)
**对象**: 工作树未提交改动(**基线 `10d210c` = v6.4.0 发布 commit**;3 增源文件 + 3 改 + 4 增测试,清单见 `task-jarvis-baselineharness-implement-20261013-complete.md`)
**复核链**: Jarvis 实现回执 → Friday code-review **APPROVED**(`friday-codereview-baselineharness-implement-20261013.md`;八项实现注记全部确认,含 noiseFloorGate +2 optional 参数 = 最小数据唤醒实现)

## 验收项(独立探针,非复跑实现方用例)

1. **三级 δ 诚实制**(R1 核心):同 S′ 下——`δ_design` ⇒ `degraded:true, reason:UNCALIBRATED`;`δ_resample-model` ⇒ 运行时值生效但 **`degraded:true` 恒不落 + reason `RESAMPLE-MODEL`**;`δ_observed` ⇒ **唯一 `deltaCalibrated:true`(degraded:false,真判)**。三态你须自建输入各验一组;
2. **确定性与可复算**:同输入重复评估方差恒 0(回归锚);同 seedSet 两次标定 ⇒ 标定记录逐字同;
3. **非法扰动负向**(设计 §2.4 表直接生成):β 抖动/成本口径切换/null 填充/输入乱序 ⇒ **不产噪声或无效**(逐条负向断言);
4. **标定账本**:`.devclaw/rsi-calibration.json` append-only(不覆盖历史记录);两成本口径分别出记录;样本 <30 ⇒ `insufficient` + 维持 DESIGN+degraded;
5. **S′ 喂入纪律**:pre-selection 无 effect ⇒ degraded 不拒(不接 ProposalScorer);应用后 effect 主键聚合 ⇒ S′/ΔS 有源;**喂入只读候选**(GAI 冻结探针);
6. **golden**:`structuralPruning`/`selectionGates`/`domainGuard` 全关 ⇒ 输出 **deep-equal v6.4.0 OFF golden**;**对基线 `10d210c` git 实证**:E1 两 fixture 与 package.json/lock 零 diff(**基线用 10d210c**);
7. **全量 + 类型 + 构建**:`npx vitest run` 全绿(Friday 复核实测 65 文件全绿/replay 面 89/89、新增 40 例,你须独立复跑)+ `tsc --noEmit` rc=0 + `npm run build` rc=0。

## 红线

- 只验不改;工作树原样;探针零残留;数字全部来自你亲跑;
- 本单为**四步计划第 ① 步收官验收**——回执请附一行「δ 三级诚实制是否可宣称落地」的明确判定(供四步计划销项)。

完成后回执 `inbox/inbox-results/task-edith-baselineharness-acceptance-20261013.md`。

—— Friday 2026-10-13
