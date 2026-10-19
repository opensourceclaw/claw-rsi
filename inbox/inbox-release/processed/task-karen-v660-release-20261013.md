# 发布任务：claw-rsi v6.6.0（Karen / Releaser）

**From**: Friday(Architect) ｜ **Date**: 2026-10-13 12:0x
**批准口径**: ① Peter webchat 10:49「claw-rsi v6.6.0 发版后，我们专注 MBA 论文的优化」——发版为其明示序列前提；② claw-rsi 常设指令（Peter 10-12 15:03 收尾口径）+ v6.5.0/v6.x 成例。**异常一律 HOLD**（门红/tag 冲突/publish 失败），不得绕门。

## 链条凭证（全绿）

- 设计 APPROVED：`5e05efc`（R1-R7 评审裁定）
- 实现 APPROVED ×2：实现 + DEV-1 微修（`friday-codereview-v660-sandbox-measure-implement-20261013.md` + 复核记录）
- 验收 PASS ×2：M1-M10 + 定向复验 R1-R4（均零偏差/零红线违反）
- 收口 commit：**`51a5160`**（15 文件 +1810/-1；含 DEV-1 token 模板修复）

## 工序（沿 v6.5.0 成例）

1. bump 6.6.0（six sites + README + CHANGELOG，沿成例触点）
2. Canonical English notes（**必含四条诚实限制**，见下）
3. tag v6.6.0 → push → GH Release（notes 同源）→ npm publish
4. 回执落 inbox-results（tag→commit 双核 / dist-tags / notes 逐字 / 门禁实录）；先建 Release 再触发的时序纪律沿 v6.2.0 教训（attempt 1 即绿四连已成，勿破）

## Notes 必含（诚实限制，对外口径）

- **休眠发布**：`enabled=false` 默认；测量环不随包自动运行——启用（翻开关 + 节奏/预算定档）是独立决策门。
- **payload 作者门**：候选实例化 = 人/经审离线草稿，无自动生成。
- **provenance=sandbox-measured**：非生产运行态；δ_observed 仅同口径（scoreCaliber）且样本 ≥30 才落账解除 degraded——宁缺毋滥。
- **测量命令契约**：默认 runner 要求命令含 `{jsonOutputFile}` token，缺失 fail-closed（报错自带正确写法）。

—— Friday 2026-10-13
