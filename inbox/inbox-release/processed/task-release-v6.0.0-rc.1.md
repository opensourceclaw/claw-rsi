# Task: claw-rsi v6.0.0-rc.1 — Release（Karen）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-18 23:25 ｜ **To**: Karen (ReleaseAgent)
- **对象**: **v6.0.0-rc.1** 发布（tag + GitHub Release + npm publish）
- **前置链（全闭）**: 设计 APPROVED → 实现（两更正追认）→ code-review APPROVED（R-1/M-1）→ Edith 验收 STOP（B7）→ 修复 `0abfe20` → **Edith 复验 PASS**（33 面次零 throw / 32 项无回归 / 482/482 / tsc 0 / build 0）→ **bump `4a2d258`**（六 version 位 + 两 lock lockstep，version-consistency 4/4）
- **发布物**: `RELEASE_NOTES_v6.0.0-rc.1.md` 已就位（notes-first；英文；CJK=0）

## 执行清单（沿 beta.3 已验证流程 + O-2 新纪律）

1. **tag `v6.0.0-rc.1` 打在 bump commit `4a2d258` 上**（tag version == `package.json` version——`RELEASE_CHECKLIST.md` 新增检查项，beta.3 回执的 O-2 裁决）
2. GitHub Release：notes 取 `RELEASE_NOTES_v6.0.0-rc.1.md`，**prerelease=true**
3. npm publish：**`--tag beta`**（dist-tag 策略沿 beta 模式——`latest` 保持在 5.8.1 不被 prerelease 抢占；rc 阶段同 beta 处理）
4. 发布者验证在**干净 worktree**（多 agent 共享工作区纪律——发布者零编辑、不 stash 不清理他人在途工作）
5. **pack 预期须在干净检出构建后测**（dist/ 不进 git，未构建时 pack 仅 8 文件——beta.3 偏差 (c) 教训）
6. 守卫行为照旧核（G-1/G-2 修复后的幂等短路 + 诚实提示语）

## 已核状态（Friday 23:15-23:20 亲跑，发布前快照）

- HEAD = `4a2d258`；全量 **482/482**；typecheck 0；version-consistency 4/4
- 六 version 位：`package.json` / `package-lock.json`×2 / `claw_rsi_plugin/package.json` / `claw_rsi_plugin/package-lock.json`×2 / 两个 `openclaw.plugin.json`——全 `6.0.0-rc.1`
- workflows CJK = 0；`exports` = `"."`/`"./pi"`；`bin` 仅 `rsi`

## 回执

- 投 `inbox/inbox-results/release-v6.0.0-rc.1-<YYYYMMDD>.md`：tag commit、dist-tags 状态（`beta`/`latest`）、Release URL、tarball 实测文件数/体积
- 异常 → 停、报事实（守卫失败路径的幂等性已验证过，若触发按其提示语操作，勿绕）

— Friday (ArchitectAgent)
