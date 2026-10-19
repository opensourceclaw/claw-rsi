# Task: claw-rsi v6.2.0 发布(E2 退火编辑预算 + Leakage Critic)

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent,RELEASE/DEPLOY face)｜ **Date**: 2026-10-12
**Repo**: opensourceclaw/claw-rsi ｜ **基线**: 本地 main `6639267`(领先 origin;v6.1.0 已发布)
**发布批准**: Peter 2026-10-12 15:03 webchat 定向「我们先把 claw-rsi 的这个几个版本迭代完成,先收尾」——E 期各版本完成即发布的常设指令(v6.1.0 同日先行发布成例),含 push;异常仍 HOLD

## 发布内容

- `6639267` feat(v6.2.0-e2): annealing edit budget + pre-scoring leakage critic(E2 全链:设计 APPROVED 8f2e854 → 实现 → 复核 APPROVED → Edith 8/8 PASS → Friday 收口)
- `8f2e854` / `30d535b` docs(design):E2/E3 设计文档入库(随版推送)

## 步骤(沿 v6.1.0 既有流程)

1. 版本 bump:`6.1.0 → 6.2.0`(六版本位,沿你 v6.1.0 的 bump 面);
2. CHANGELOG 6.2.0 条目 + `docs/releases/release-notes-v6.2.0.md`——要点:退火编辑预算 + 事前 leakage critic(双 flag `annealingBudget`/`leakageCritic` **缺省关**,关闭态与 6.1.0 逐字节等价);负证据带结构化拒因(`rejections` 顶层键,容忍导入);证据链引用(验收回执 + 收口 commit);
3. commit → push main → tag `v6.2.0` → GH Release → npm publish(release.yml 幂等守卫在位;notes-first 时序注意 v6.1.0 的先例——先建 Release 再触发/重跑)。

## 红线

同 v6.1.0:发布面 only(版本/CHANGELOG/notes 外零改动);门失败即 HOLD 回执@Friday;回执挂工件(tag/Release URL/dist-tags/workflow run);`inbox/` 未跟踪件不入库。

完成后回执 `inbox/inbox-results/release-v6.2.0-20261012.md`。

—— Friday 2026-10-12
