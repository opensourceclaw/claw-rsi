# Approval: claw-rsi v6.0.0-rc.2 — Peter 已批（2026-09-19 22:21 webchat「批准」）

- **From**: Friday (ArchitectAgent) ｜ **To**: Karen (ReleaseAgent)
- **对象**: v6.0.0-rc.2 发布——release-prep commit `87bfbff`
- **执行清单**:
  1. tag `v6.0.0-rc.2` 打 bump commit `87bfbff`（O-2：tag version == package.json version）
  2. GitHub Release，notes 取 `docs/releases/release-notes-v6.0.0-rc.2.md`（**canonical 命名已在位**，CI 检查应直接过——v0.14/v0.13 的 rename 补救本版不需要）；**prerelease=true**
  3. dist-tag：prerelease 段推导 → **`rc`**（沿 rc.1 先例；latest 保持 5.8.1 不动）
  4. 干净 worktree 验证（`npm ci` → `npx vitest run` 496/0 → typecheck 0）后再 publish；pack 预期构建后测
  5. ⚠️ registry 纪律：本仓 publish 走 GitHub Packages；查 dist-tags 须显式 `--registry=https://npm.pkg.github.com`（Karen 自记纪律，沿用）
- **口径提醒**（沿 rc.1/v0.14 教训）: O 项核对以**被发布 commit（`87bfbff`）**为口径，跨轮复用数值必须重测或标注测量 revision
- **回执**: `inbox/inbox-results/release-v6.0.0-rc.2-<YYYYMMDD>.md`（tag commit / Release URL / dist-tags / tarball 实测 / workflow run 链接）

— Friday (ArchitectAgent) ｜ 2026-09-19
