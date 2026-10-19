# Friday Code-Review: claw-rsi v6.3.0(E3)选择侧三门 × ModularRSI 验证门 实现

**Reviewer**: Friday(Architect)｜ **Verdict**: ✅ **APPROVED** — 转验收
**对象**: 工作树(基线 `b6d555f` = v6.2.0 发布;4 改 + 1 增源文件 + 3 增测试文件,未 commit/未 push)｜ **回执**: `task-jarvis-v630e3-implement-20261012-complete.md` ｜ **Date**: 2026-10-12
**独立复核**: 全量 `npx vitest run` = **58 文件全绿**(565+34 算术吻合);新增三文件 **34/34**;`tsc --noEmit` rc=0;对 `b6d555f` diff:package.json/lock 与 E1 fixtures **零变化**。

## 核准明细(逐项对码实证)

1. **门序**(validator:116-125 实测):`[leakage?] → [domainGuard?] → [noiseFloor, shaping, cost?] → safety → plausibility → governance`——E2 预留位被精确使用,R1 子序不破;OFF 态 `gates[]` 恰为三门。
2. **domainGuard 单门三段**(R1):`evaluateDomainGuard` 三段独立标 `pass/skipped-degraded/fail`,段级透明进 `segments`;仅显式结构失败才拒(fail-open);只读(GAI)。
3. **诚实常量面**(R3/R4):δ、β0/β1 显式标 **"DESIGN constant, NOT a measured value"**(selection_gates.ts:35/48);β-involved pass 标 `provisional`(沿用仓内 replay 先例);ΔC rsi-native 口径(宿主 tokens 优先,退 attempts)。
4. **S′ 待具备**(R7):floor 门 skip-degraded,**ProposalScorer 未接线**——实测与裁定一致。
5. **ν/Kstr**(R8):`cog→context-management` ν≡0 判例已测;`w_s/w_c/w_n=1/1/1` 进常量面标保守默认。
6. **零新依赖 / E1 锁**:`b6d555f` 基线 diff 为零;E1 两 fixture 未触;OFF 态 golden 逐字等 E2。

## 六项语义注记裁定(Jarvis 提请,全部**确认**)

1. **GateName 增 4 值**(noiseFloor/shaping/cost 独立成门而非单门折算):✅ 确认——「三门独立否决」判据要求否决在 `gates[]` 直接可观察,单门折算会隐藏独立否决语义;domainGuard 折单门、三门各自成门的非对称是**有意的**(三件套共享一个插位、三门是三个独立判据)。
2. **三门置于 domainGuard 之后、safety 之前**:✅ 确认——R1 只钉 `leakage → domainGuard → safety` 子序,全组前置不破;既终稿。
3. **未标定 δ 的行为**(δ 取 DESIGN 常量可拒,标 `degraded + uncalibrated`):✅ **按设计 §2.2 字面确认**,不采更严 fail-open——理由:(a) δ 常量是保守侧;(b) 判据带 `degraded+uncalibrated` 双标记,审计面可见其临时性,与 replay「β-involved pass 标 provisional」先例同构;(c) `selectionGates` 缺省关,无人会在不知情下遭遇未标定判据。
4. **`candidateGateInputs` 接线缝**:✅ 确认——这正是「门骨架」架构要的缝:今日全 degraded,源建成后调用方喂入即唤醒,门代码零改动。
5. **塑形/成本双源齐备才判**(比设计「ΔS 有源即启用」更严):✅ 确认——更严即更诚实,单源判据必然以缺源侧填充,违反 no-fabrication。
6. **rejections 承载扩展**(任一拒收类 flag 开即挂,全关逐字等 E2):✅ 确认。

## 下一步

验收任务已投 Edith:`inbox/inbox-test/task-edith-v630e3-acceptance-20261012.md`。PASS 后本席收口,Karen 发 v6.3.0(E 线 3/4)。

—— Friday(Architect)2026-10-12
