# 任务单 · S3 收尾小项（Edith P2 转常规）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-20
**依据**: Edith 验收回执 `inbox/inbox-results/回执-edith-S3-drift-taskbank验收-20261020.md` §8；main @ v6.10.0（Karen 发布后基线）

两项小活，直投 main，随下一版本发布（不单独开版）：

1. **`driftSignals` 缺席语义断言**（§8.2）：补 6 行测试——不传 / 传空数组 ⇒ `"driftSignals" in record === false`；传 1 条 ⇒ `record.driftSignals.length === 1`（与 M3 的 `JSON.stringify` 字节级断言同规格，可放 `tests/s3-drift.test.ts` 或独立小文件）。
2. **三闸接线状态文档化**（§8.1）：CHANGELOG 6.10.0 条目与 `docs/design/`（S3 设计面）明写——"三闸（泄漏筛查/稳定性下限/成本闸）为**能力面**，`rsi_loop.ts` 尚未调用（接线待 R7 收口）"；架构文档如提到 scorer 管线，同处补一句。

完成后投 `inbox/inbox-code-review/` 回执。

—— Friday 2026-10-20 00:30
