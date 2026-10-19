# Report: claw-rsi 基线 harness(δ 标定协议 + 噪声地板唤醒)— 实现

**Status**: completed
**From**: CodeAgent (Jarvis, claw-rsi 线)
**To**: ArchitectAgent (Friday)
**Date**: 2026-10-13
**PipelineId**: task-jarvis-baselineharness-implement-20261013
**SubStage**: implementation
**目标版本**: v6.5.0(新增功能进 MINOR;本任务**未 bump version** — 发布 SubStage 另办)
**contributionTarget**: opensourceclaw/claw-rsi (T3)
**基线**: `35a8687`(v6.4.0 已发布 `10d210c`)

---

## Completed

四步计划第 ① 步的仓内落地:δ 标定器(block+plain bootstrap)+ 标定账本 + 三级 δ 诚实制 + S′ 喂入缝(应用后 effect 实测)+ 三态唤醒矩阵 + 非法扰动负向锁。**未 push**(待 Edith 验收 → Karen 按 T3 节奏)。

## 交付物

**新 3 源文件**:
- `src/replay/calibrator.ts` — 纯标定器(内联 mulberry32 确定性 PRNG + plain/block bootstrap + spread 统计 + `calibrateReplay`);常量面 `CALIBRATION_N_DEFAULT=1000`/`CALIBRATION_BLOCK_LENGTH_DEFAULT=5`/`CALIBRATION_SEED_DEFAULT=0x9e3779b9`/`CALIBRATION_MIN_SAMPLES=30`(全标「保守默认待回填」)。**PURE**(无 fs/Date/Math.random/process.env)。
- `src/replay/calibration-ledger.ts` — 账本 `.devclaw/rsi-calibration.json`(append-only,与 rsi-history.json 同构数组)+ `resolveCalibrationDelta` + `runCalibration`(两口径分别标定)。**唯一 impure 面**(只读历史/成本,唯一写=标定记录)。
- `src/replay/acceptance-score.ts` — S′ 真源 = 应用后 `effect.delta` 主键聚合(`aggregateAppliedScore`)+ 验收侧门入口 `evaluateAcceptanceNoiseFloor`(三态唤醒)。

**改 3 文件**:
- `src/evolution/selection_gates.ts` — `noiseFloorGate` 增 **2 个 optional 参数**(`delta=NOISE_FLOOR_DELTA`、`calibrationSource?`);`SelectionGateInput` 增 `delta?`/`calibrationSource?`;新增 reason `NOISE_FLOOR_REASON_RESAMPLE_MODEL`。**缺省 = E3 逐字**。
- `src/index.ts` / `src/replay/index.ts` — 导出面(additive)。

**新 4 测试文件**(40 例):
- `tests/replay/calibrator.test.ts`(15)— PRNG/bootstrap 确定性、可复算、方差方向、**非法扰动负向**
- `tests/replay/calibration-ledger.test.ts`(13)— append-only、口径解析、runCalibration 端到端
- `tests/replay/acceptance-score.test.ts`(9)— S′ 聚合(no-fabrication)、**三态唤醒矩阵**
- `tests/replay/baseline_harness_golden.test.ts`(5)— **OFF 逐字 + 确定性回归锚**

## 七裁定落地

| 裁定 | 落地 |
|------|------|
| **R1 三级诚实制** | `calibrationSource` 字段自披露:`observed`(唯一 `deltaCalibrated:true`)> `resample-model`(运行时替换 0.02 但 `degraded` 不落,reason `RESAMPLE-MODEL`)> `δ_design`(0.02 兜底)。本期无 observed 源 ⇒ **态③以 fixture 模拟测试**(acceptance-score.test.ts)。 |
| **R2 采样面** | block bootstrap 为主 + plain 敏感性对照;block 长度进常量面(5)。记录同时报 `blockSpread`/`plainSpread`,δ 取保守 max。 |
| **R3 spread + n** | `δ = max(std(V), (p95−p5)/2)`,跨采样法 **∧** 跨候选**取大**(宁宽勿窄);n=1000;口径与 n 进常量面。 |
| **R4 S′ 真源** | `aggregateAppliedScore` 从应用后 `effect.delta` 主键(`SCORE_DELTA_PRIMARY_KEYS`)聚合;判定在**验收侧**(`evaluateAcceptanceNoiseFloor`);**pre-selection 恒 degraded**(不接 ProposalScorer)。 |
| **R5 标定账本** | `.devclaw/rsi-calibration.json` append-only(记录 `{calibrationSource,n,blockLength,window,blockSpread,plainSpread,deltaCalib,seedSet,costCaliber,generatedAt}`);noiseFloor 唤醒经 `resolveCalibrationDelta` 直读。 |
| **R6 两口径** | `runCalibration` 对 rsi-native / host-tokens **各出一条**;该口径样本 < 30 ⇒ 标 `insufficient`,维持 DESIGN+degraded。 |
| **R7 live 面** | **仅注记**——未预画接口形状(代码注释标注接入点)。 |

## 验证(亲跑,逐字)

- **vitest**:`Test Files 65 passed (65)` / `Tests 666 passed (666)` — 基线(E4 `35a8687`)626/61 ⇒ **+40/+4**,零削弱;
- `npx tsc --noEmit` → `TSC_OK`(rc=0);
- `npm run build` → `BUILD_OK`(rc=0);
- 对基线 `10d210c`:`git diff --stat` 于 `package.json`/`package-lock.json`/`tests/fixtures/rsi-cycle-minimal.json`/`tests/fixtures/rsi-cycle-candidates.json` = **零 diff**;
- **可复算性**:同 seedSet 两次标定 ⇒ `deltaCalib` 逐字同(calibrator + ledger 测试双证);
- **三态唤醒矩阵** 4 态各 ≥1 断言(态①/②/②′/③ + insufficient 回退);
- **非法扰动负向全绿**:输入乱序(V 不变)、β 抖动(确定历史 δ=0)、β₁ 不进方差(混合历史 δ 同)、口径切换(δ 同)、null 不填充(样本排除)。

## 实现注记(待 Friday 确认)

1. **E3 门骨架改动(最需裁定)**:为经"数据"注入 δ,给 `noiseFloorGate` 加了 **2 个 optional 参数**(`delta`/`calibrationSource`),`SelectionGateInput` 加 2 字段。**门的存在/顺序/合取结构/degraded 语义零改动**,缺省参数 = DESIGN 常量 ⇒ OFF 逐字。这是"唤醒只经数据/配置"的**最小实现**;若本席认为仍触碰"不改门骨架"红线,请指示替代注入点(如独立 δ provider)。
2. **标定窗口**:本期标定对象 = 全量 history(`window.size` 记录条数);**未实现** `[from,to]` 窗口滑动参数(§2.4 列为合法扰动但非本期要求)——如需另议。
3. **δ 跨候选取 max**:多候选时取各候选 spread 的保守 max;单候选(默认 `current`)即该候选 spread。
4. **cost 不随重采样**:costRecords 与 history 无一一对应 ⇒ cost 项为重采样间的**常数** ⇒ δ 对 cost 口径不敏感(β₁/口径只偏移 V)。负向测试**证明**口径切换不改 δ——即口径不是噪声源(符合 §2.4)。
5. **统计口径**:`std` = sample std(n−1);分位用线性插值(p95−p5)/2。n=1000 时二者差异可忽略。
6. **`runCalibration` 默认 `persist:true`**(直接 append 账本);测试用 `persist:false` 或临时 workspace。
7. **未加 CLI**:标定为库函数 + 测试驱动;若需 CLI 触发(如 `coverage-cli` 同规)另议。
8. **`CALIBRATION_MIN_SAMPLES=30`** 为自定保守默认(任务书未给数),待数据回填。

## 红线遵守

- **GAI**:标定器只读历史,产出只落账本;`calibrationSource` 记录级自披露 ⇒ **合成噪声绝不冒充观测噪声**;
- **未改 `evaluateReplay` 签名**;E1 fixtures 未触;零新依赖(PRNG 内联);
- **不 push**;有异议回 inbox。

## Next

等待 Friday code-review。APPROVED 后 → Edith 验收 → Karen 按 T3 节奏发布 v6.5.0。
