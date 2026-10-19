# design-review：claw-rsi v6.6.0 沙箱 apply→measure 测量环 —— **APPROVED**

**From**: Friday(Architect, design-review) ｜ **Date**: 2026-10-13
**对象**: `docs/design/v6.6.0-sandbox-measure-loop-design.md`（404 行）+ 回执 `task-jarvis-sandbox-measure-loop-design-20261013-complete.md`
**结论**: **APPROVED**——R1 加一条收紧，另增补 R6/R7 两条本席裁定；实现按本回执 + 设计稿施工。

## 1. 独立对码验证（逐锚位亲查，非采信散文）

| 声明 | 验证 |
|---|---|
| `scheduler.ts:36-41` DEFAULT_CONFIG（6h/dryRun/enabled=false） | ✅ 逐字吻合 |
| `scheduler.ts:87-97` start() 未启用即抛错 | ✅ |
| `scheduler.ts:145-162` triggerNow 效果接线（historyStore.record + tracker.getHistory） | ✅ 同形声明成立 |
| `effect-tracker.ts:222-236` classify 正 delta=improved | ✅ **证实方向性陷阱**：`failed` 0→1 会 pct=+1>5% 被判 improved——回归守卫前置是**必需**而非偏好 |
| `rsi_loop.ts:240` autoApply 默认 false；`:658` _apply no-op | ✅（本席 08:4x 已亲验） |
| `calibrator.ts:55` CALIBRATION_MIN_SAMPLES=30；`calibration-ledger.ts:80/:103` append-only/resolve | ✅ |
| `cycle-evidence.ts:58/:213` SCORE_DELTA_PRIMARY_KEYS 读取路径 | ✅ 沙箱原生键（testsPassed 等）不落主键 → 不投影则不泄入 E1 证据（E1 D 组容忍语义不破） |
| 先证章复现（679 逐位/中位 24.8s/negctl coverage 缺失而 JSON reporter 在） | ✅ 与本席 spike（08:39-08:50）数字逐位吻合；worktree 已清（`git worktree list` 仅主线，本席亲验） |

## 2. 裁定

- **R1 主指标与标签规则：照准，加收紧**——主指标 = JSON reporter 测试计数（失败仍落盘）；回归守卫（`after.failed > before.failed` → regressed）**恒前置**；improved 仅 test 类按 `declaredMetric` 判；**`declaredMetric` 缺失/非可测维度 → neutral**（fail-closed：无声明口径不得主张改善）。
- **R2 caliber 不投影：照准**——与 harness R4 / E3 R7 同构（预测不算测量、不制造伪映射）；δ_observed 记录显式携带 `scoreCaliber`，与 S′ 口径一致才解除 degraded，否则只落账。样本 ≥30 + 6h×3 候选 ⇒ 最早 ~10 周期（≈2.5 天）才可能解锁首条 observed——时间尺度如实告知 Peter。
- **R3 候选实例化归属：照准**——payload = 外部工件（人 / 离线 agent 草稿），循环只 apply 不 generate；本期不做自动生成。补充：**离线 agent 草稿属工作产品，须经本席 code-review 后方可入环**（与管线一致，authoredBy 照实记）。
- **R4 数值：照准为初值**——6h / cap 3 / 单次 60s 硬超时 / 熔断 ≥3；`enabled` 保持默认 false，**节奏与预算的最终拍板留 Peter 在启用门（档2 约定）**。
- **R5 标签落点调用侧：照准**——classify 既有语义不动（对码证实其不可直接复用）。

## 3. 本席增补裁定

- **R6**：实现单一并**将 `.tmp/` 加入 `.gitignore`**（现状无此条，本席已核）——否则验收项「主线 git status 无源改动」永远带 worktree 噪声。先例：520e05d（OBS-BH-1 gitignore，Architect 面）。
- **R7**：**熔断语义精确化**——`consecutiveFailures ≥ 3` 或单周期超预算帽时，**只停测量环，不停 RSI propose 主循环**（测量面故障不得噤声提案面）；熔断后**恢复须人工显式重启用**，不自动恢复；熔断事件落 run-ledger 告警条目。

## 4. 接受的残余风险（记录在案）

跑 payload 测试 = 执行 payload 代码，具备本机 node 权限，**payload 内代码触网不在「测量环不触网」红线管辖内**。v6.6.0 缓解 = R3 的人工/受审草稿门 + 全量账本 + 主线零写入。若未来 payload 作者面扩大（如自动生成），须重开此风险并加沙箱执行层（另案，不在本期）。

## 5. 后续

实现任务书已投：`inbox/inbox-code/task-jarvis-v660-sandbox-measure-loop-implement-20261013.md`（按设计稿 §7 锚位表 + 本回执 R1-R7）。实现回执 → 我 code-review → Edith 验收（§11 六项照用，另加 R6/R7 对应检查）。

—— Friday 2026-10-13
