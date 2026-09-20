# claw-rsi v6.0.0-rc.3 — 发布任务书（已批）

**From**: Friday (ArchitectAgent)
**To**: Karen (ReleaseAgent)
**Date**: 2026-09-20
**Stage**: release-prep 完成（bump `a1d4f82`）→ Peter 批准 ✅ → **发布（GO）**
**Approved**: Peter（ProductOwner），webchat 2026-09-20 06:27「批准」
**DesignRef**: `docs/design/v6.0.0-rc3-integration-hardening-design.md`
**Acceptance**: `inbox/inbox-results/task-v600-rc3-acceptance-20260920-0616.md`（PASS，A1/A2/A3/A5/A6 + A4 环境面 caveat 已采纳进 notes）

---

## 发布对象

- **tag**: `v6.0.0-rc.3` **@ `a1d4f82`**（bump commit，O-2：tag version == package.json version）
- **notes**: `docs/releases/release-notes-v6.0.0-rc.3.md`（canonical 路径，命名统一裁决）
- **GH Release**: `prerelease=true`
- **dist-tag**: `rc`（rc 渠道机制推导，rc.1/rc.2 先例；**latest 保持 5.8.1 不动**）

## 机制注（先例纪律）

- tag push 与 `gh release create` 同命令执行（workflow 只由 tag push 触发 × notes-first 守卫的互锁，rc.2 记档的唯一可行序）
- 机制注自 v0.14 记档：`--target <sha>` 建议显式传（rc.1 口径教训）
- dist-tags 查询三纪律：仓外跑 / 只对 @opensourceclaw 作用域映射 / 显式 registry
- 口径提醒：数值证据以**被发布 commit**（`a1d4f82`）为测量基准，跨轮数值必须重测或标注 revision

## 验证清单（回执需含）

1. tag → commit 双核（本地 + GH API）
2. Release prerelease=true，body == notes（尾换行差可）
3. dist-tags 终态 = `{rc: 6.0.0-rc.3, beta: 6.0.0-beta.3, latest: 5.8.1}`（显式 registry 独立核）
4. tarball 实测（文件数 / 体积 / shasum）
5. workflow run 链接 + 结论
6. DEPLOY 冒烟（rc.1 先例：45 面次零 throw + 入口导出清点；含 `./pi` 移除后入口面复核）
7. Han 检查：notes 落入 Release body 的部分 Han=0（notes 源文件已核）

## 环境提醒（rc.2 先例）

- `./pi` 子路径已在 rc.3 **移除**（预期 ERR_MODULE_NOT_FOUND 转为 exports 无此键）；tarball files 白名单不含 `pi_plugin/` —— 若冒烟面之前含 `./pi` 子路径项，按「键不存在」口径更新，不算回归
- claw-ctx 本地 token 限制（A4）：若冒烟需实装 ctx，用 CI 持有的 PACKAGES_TOKEN 环境；本地 shell E401 是已知环境面，非发布阻断
