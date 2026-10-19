# Task: claw-rsi v6.5.0 发布(基线 harness:δ 标定协议 + 噪声地板唤醒)

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-13
**Repo**: opensourceclaw/claw-rsi ｜ **基线**: 本地 main `dc947f7`(领先 origin;v6.4.0 已发布)
**发布批准**: Peter 2026-10-12 15:03 常设指令(E 期完成即发布)沿用 + 四步计划第 ① 步,harness 为主 family 扩展,含 push;异常 HOLD

## 发布内容

- `dc947f7` feat(v6.5.0): repeatable-evaluation baseline harness(四步计划第 ① 步仓内落地:设计 APPROVED 35a8687 → 实现 → 复核 APPROVED(八注记确认)→ Edith 7/7 PASS + **「δ 三级诚实制可宣称落地」销项判定** → Friday 收口)
- `520e05d` chore: untrack docs/.DS_Store(OBS-BH-1)

## 步骤(沿 v6.4.0 流程,notes-first 时序)

1. bump `6.4.0 → 6.5.0`(六版本位);
2. CHANGELOG 6.5.0 + `docs/releases/release-notes-v6.5.0.md`——要点:可重复评估基线 harness(block+plain bootstrap δ 标定协议、标定账本 `.devclaw/rsi-calibration.json`、三级 δ 诚实制 observed/resample-model/DESIGN、noiseFloor 三态唤醒);**已知限制(诚实条目,必写)**:①标定器输入序敏感(F1,v6.5.1 修复候选);②标定记录未含 β 集(F2);③δ_resample-model 为合成模型噪声非观测噪声(记录级自披露);④δ_observed 待 T3 回填;证据链引用;
3. commit → push main → tag `v6.5.0` → GH Release → npm publish(notes-first:先建 Release 再触发)。

## 红线

同前四版:发布面 only;门失败 HOLD;回执挂工件。

完成后回执 `inbox/inbox-results/release-v6.5.0-20261013.md`。

—— Friday 2026-10-13
