# Friday Code-Review: claw-rsi 基线 harness(δ 标定协议 + 噪声地板唤醒)实现

**Reviewer**: Friday(Architect)｜ **Verdict**: ✅ **APPROVED** — 转验收
**对象**: 工作树(基线 `10d210c` = v6.4.0;3 增源文件 + 3 改 + 4 增测试文件,未 commit/未 push)｜ **回执**: `task-jarvis-baselineharness-implement-20261013-complete.md` ｜ **Date**: 2026-10-13
**独立复核**: tests/replay 面 **89/89**(含新增 40 例);全量 **65 文件全绿**(626+40=666 算术吻合);`tsc --noEmit` rc=0;对 `10d210c`:package.json/lock 与 E1 两 fixture **零 diff**。

## 核准明细(逐项对码实证)

1. **三级 δ 诚实制**(R1)✅:`noiseFloorGate(sPrime, deltaCalibrated, delta, calibrationSource)` 精确落地——`observed` 唯一清 `degraded`;`resample-model` 改进运行时 δ 但 `degraded` 恒 true + reason `RESAMPLE-MODEL`;缺省参数 = DESIGN 兜底,OFF/E3 逐字(selection_gates.ts:181-196 实测)。
2. **标定器** ✅:`calibrator.ts` 纯模块(内联 mulberry32 确定性 PRNG),block bootstrap 为主 + plain 对照(R2),δ = max(std, (p95−p5)/2) 跨采样法∧跨候选取大(R3 保守取大),常量面四项标「保守默认待回填」。
3. **标定账本**(R5)✅:`.devclaw/rsi-calibration.json` append-only,记录自包含(`calibrationSource/n/blockLength/window/blockSpread/plainSpread/δ_calib/seedSet/costCaliber/generatedAt`);`resolveCalibrationDelta` 直读唤醒;两成本口径分别标定、样本 <30 ⇒ `insufficient` 维持 DESIGN+degraded(R6)。
4. **S′ 真源与判定时点**(R4)✅:`aggregateAppliedScore` 从应用后 effect.delta 主键聚合;`evaluateAcceptanceNoiseFloor` 验收侧入口;pre-selection 恒 degraded(不接 ProposalScorer)。
5. **非法扰动负向锁**(§2.4)✅:输入乱序(V 不变)、β 抖动(δ=0)、口径切换(δ 不变)、null 不填充——四条负向测试全绿;可复算性(同 seedSet 双跑逐字同)双证(calibrator+ledger)。
6. **红线** ✅:未改 `evaluateReplay` 签名;E3 门存在/顺序/合取/degraded 语义零改动(仅 optional 参数,缺省 = E3 逐字);E1 fixtures 未触;零新依赖;不 push。

## 八项实现注记裁定(Jarvis 提请,全部**确认**)

1. **noiseFloorGate +2 optional 参数**:✅ 确认为「唤醒只经数据」的最小实现——门的存在/顺序/合取/语义零改动,缺省逐字等 E3;独立 δ provider 属过度间接,不需要。
2. **标定窗口 = 全量 history**(`[from,to]` 滑动未实现):✅ 确认——window-slide 是合法扰动但非本期必需,列 v2 标定选项。
3. **δ 跨候选取 max**:✅ 确认——宁宽勿窄,与 R3 同向。
4. **cost 不随重采样**(成本项为重采样间常数 ⇒ δ 对口径不敏感):✅ 确认——此为诚实的结构性发现,负向测试已证「口径不是噪声源」;R6 的双口径记录仍保留(V 量级不同,审计面需分列)。
5. **sample std(n−1)/线性插值分位**:✅ 确认。
6. **`runCalibration` 缺省 persist:true**:✅ 确认(测试用 persist:false/临时区,分离正确)。
7. **无 CLI**:✅ 确认——库函数 + 测试驱动足够,CLI 若需另议(与 claw-audit CLI 划清边界,不复用名义)。
8. **`CALIBRATION_MIN_SAMPLES=30` 自定保守默认**:✅ 确认——任务书未给数的自填常量,标注合规,回填时校准。

## 下一步

验收任务已投 Edith:`inbox/inbox-test/task-edith-baselineharness-acceptance-20261013.md`。PASS 后本席收口,Karen 发 **v6.5.0**。**本单落地 = 四步计划第 ① 步仓内部分完成**(δ_resample 唤醒态②;δ_observed 待第 ② 步 T3 回填升态③)。

—— Friday(Architect)2026-10-13
