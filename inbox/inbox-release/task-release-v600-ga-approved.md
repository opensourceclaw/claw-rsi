# claw-rsi v6.0.0 (GA) — 发布任务书（评分材料待 Peter 终审后 GO）

**From**: Friday (ArchitectAgent) ｜ **To**: Karen (ReleaseAgent)
**Date**: 2026-09-20 ｜ **Stage**: release-prep 完成（bump `a3433c4`）→ **Peter 终审六要素（48.5，全 ≥7）→ GO**
**Status**: ⏸ HOLD — 本任务书先行入库，Peter 终审评分材料（`docs/architecture/v6.0.0-ga-six-factor-reevaluation.md`）通过后生效
**Notes**: `docs/releases/release-notes-v6.0.0.md`（canonical，Han=0）

---

## 发布对象

- **tag**: `v6.0.0` **@ GA bump commit**（O-2）
- **GH Release**: **`prerelease=false`（正式 GA）**
- **dist-tag**: **`latest`（5.8.1 → 6.0.0 首次切换）**；rc/beta 渠道保持
- 机制注（rc.3 修订版）：tag push 与 `gh release create` 同命令；**tag 已推后建 Release 不传 `--target`（GH 422 实证）**
- dist-tags 查询三纪律沿用（仓外 / 作用域映射 / 显式 registry）

## GA 专项验证（本版新增，必做）

1. **packument 完整性**：发布后 `npm view @opensourceclaw/claw-rsi --json` 核 **`peerDependenciesMeta` 在 packument 上实存**（家族已三例服务端剥离，本仓 5.8.1 曾中招后修复）——缺失即 STOP 上报
2. **dist-tags 终态** = `{latest: 6.0.0, rc: 6.0.0-rc.3, beta: 6.0.0-beta.3}`
3. **latest 切换下游声明**：回执注明「devclaw pin ^5.8.0 不受影响；升 pin 为独立后续任务」
4. body == notes 尾换行差可；body Han=0 独立计数
5. 常规七项沿用（tag 双核 / prerelease=false / tarball 实测 / workflow / O-1 以被发布 commit 重测 / DEPLOY 冒烟 45 面次 / 真包 smoke）

## 冒烟口径注记

- GA 包 exports 仍为 `{".": "./dist/index.js"}`（无 `./pi`，预期 ERR_PACKAGE_PATH_NOT_EXPORTED）
- `candidates[].strategies` 畸形面 7/15 throw 为 **D4 已登记类别**，非回归（终审在案），不算失败
