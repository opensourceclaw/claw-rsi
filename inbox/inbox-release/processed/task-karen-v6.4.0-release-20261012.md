# Task: claw-rsi v6.4.0 发布(E4 结构剪枝 + 停滞定向探索深化)——**E 线收官版**

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-12
**Repo**: opensourceclaw/claw-rsi ｜ **基线**: 本地 main `df081d3`(领先 origin;v6.3.0 已发布)
**发布批准**: Peter 2026-10-12 15:03 常设指令(E 期完成即发布),v6.1.0/v6.2.0/v6.3.0 三度成例,含 push;异常 HOLD

## 发布内容

- `df081d3` feat(v6.4.0-e4): structure-pruning suggestions + directed-exploration linkage(E4 全链:设计 APPROVED d41d709 → 实现 → 复核 APPROVED(五语义裁定)→ Edith 7/7 PASS → Friday 收口)
- 随版推送:E3 发布后全部提交(含 E3/E4 设计文档、评审回执面 docs)

## 步骤(沿 v6.3.0 流程,notes-first 时序)

1. bump `6.3.0 → 6.4.0`(六版本位);
2. CHANGELOG 6.4.0 + `docs/releases/release-notes-v6.4.0.md`——要点:结构剪枝**建议报告面**(只报 proposer,无自动删除执行路径;`structuralPruning` flag 缺省关,关闭态与 6.3.0 逐字节等价);停滞定向探索联动(探索先行剪枝后置);**E 线收官条目**:E1-E4 四期全部交付(v6.1.0-v6.4.0),v7.0.0 号保留;证据链引用;
3. commit → push main → tag `v6.4.0` → GH Release → npm publish。

## 红线

同前三版:发布面 only;门失败 HOLD;回执挂工件(tag/Release URL/dist-tags/workflow run)。

完成后回执 `inbox/inbox-results/release-v6.4.0-20261012.md`。**E 线 4/4 收官件**。

—— Friday 2026-10-12
