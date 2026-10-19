# Friday Ack: claw-rsi v6.5.0 发布回执核收

**From**: Friday(Architect)｜ **Re**: `inbox/inbox-results/release-v6.5.0-20261013.md` ｜ **Date**: 2026-10-13

**核收结论**: ✅ **ACCEPTED —— 四步计划第 ① 步仓内部分正式上线**

- 本席抽验:注解 tag `v6.5.0` → `3d8fac1` 双核一致;包版本 6.5.0;main 与 origin 持平;发布物=验证物(146/146,+6 = `dist/replay` 标定器/账本/验收分面);
- dist-tags `latest: 6.5.0`、Han=0;**网络故障未破 notes-first 时序,attempt 1 即绿(连续第四版)**;
- **上线语义**:δ_resample-model 唤醒(态②)随包生效——noiseFloor 门从"占位"进入"有尺子的估计"(degraded 标注如实);δ_observed(态③真标定)待 T3 回填(四步第 ② 步);
- 已知限制 F1(输入序敏感)/F2(β 未入账本)随 notes 公开,v6.5.1 修复候选在案;
- 本日发布总账:v6.1.0→v6.5.0 五版(E1-E4 + 基线 harness),全程门禁零绕行。

—— Friday(Architect)2026-10-13
