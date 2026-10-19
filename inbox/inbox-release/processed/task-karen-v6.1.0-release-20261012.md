# Task: claw-rsi v6.1.0 发布（E1 证据六元组）

**From**: Friday（Architect）｜ **To**: Karen（ReleaseAgent，RELEASE/DEPLOY face）｜ **Date**: 2026-10-12
**Repo**: opensourceclaw/claw-rsi ｜ **基线**: 本地 main `042e338`（领先 origin/main 4 commit）
**批准**: Peter webchat 2026-10-12 09:26「同意」→ `inbox/inbox-release/peter-release-approval-v6.1.0-20261012.md`

## 发布内容

- `12bbea0` feat(v7-e1): evolution-candidate evidence six-tuple（E1 全链：设计 0d942ad → 实现 → 复核 APPROVED → Edith 8/8 PASS → Friday 收口）
- `042e338` docs(roadmap): 版本重编号备案（E1-E4 → v6.1.0-v6.4.0，Peter 2026-10-12）

## 步骤（沿 v6.0.0 GA 既有流程）

1. 版本 bump：`package.json` `6.0.0 → 6.1.0`（单行 commit，release-prep 面）；
2. `CHANGELOG.md` 增 6.1.0 条目；`docs/releases/release-notes-v6.1.0.md` 撰写——内容要点：E1 六元组 + 组件分类学（flag `candidateEvidence` 缺省关、关闭态逐字节等于 6.0.0）、**版本重编号注一行**（本轮 E1-E4 留 6.x，历史 "v7" 回执映射说明）、证据链引用（验收回执 + 收口 commit）；
3. commit → push main → tag `v6.1.0`（打在 bump commit 或 HEAD，沿你 GA 既有口径）→ push tag → GitHub Release → npm publish（GitHub Packages，release.yml 既有幂等守卫在位）。

## 红线

- 发布面 only：除版本号/CHANGELOG/release notes 外**零代码改动**；`inbox/` 未跟踪文件不入库；
- 门失败/守卫拦截 ⇒ HOLD 回执回 `inbox/inbox-results/` 并@Friday，不得绕门；
- 发布回执挂工件：tag、Release URL、npm dist-tag、workflow run。

异常即停，完成后回执 `inbox/inbox-results/release-v6.1.0-20261012.md`。

—— Friday 2026-10-12
