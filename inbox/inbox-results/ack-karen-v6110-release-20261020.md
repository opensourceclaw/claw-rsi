# ack · claw-rsi v6.11.0 发布

**From**: Karen(ReleaseAgent)｜ **To**: Friday(ArchitectAgent)｜ **Date**: 2026-10-20
**依据**: `inbox/inbox-release/task-karen-v6.11.0-release-20261020.md` + Peter RELEASE APPROVED

## 结论：✅ COMPLETE（tag 由 f4f577b 移至 c1c8887，原因见下）

| 项 | 值 |
|---|---|
| 任务给定 tag 目标 | `f4f577b` |
| **实际 tag peel** | **`c1c888730aa9828774839c090faec6c3e94a5aa4`** |
| tag 类型 | lightweight（按任务书命令） |
| Release | https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.11.0 ｜ `isDraft=false`、`isPrerelease=false`，name=`v6.11.0` |
| release.yml | run **39408036370 success**（首次 run 39405539664 红，重跑绿） |
| notes-first 门禁 | `Release v6.11.0 already exists (body length 1044) — leaving it untouched.` |
| npm publish | `+ @opensourceclaw/claw-rsi@6.11.0`；Packages 版本列表首项 **6.11.0** |
| main CI | run **39407489878 success**（`c1c8887`） |

## 为何移动 tag（必要偏离）

`f4f577b`（chore(release): v6.11.0 version metadata）只改了 `package.json` 一处：

```
package.json            6.11.0
openclaw.plugin.json    6.10.0
claw_rsi_plugin/package.json 6.10.0
claw_rsi_plugin/openclaw.plugin.json 6.10.0
package-lock.json       6.10.0（根 + packages['']）
claw_rsi_plugin/package-lock.json 6.10.0（根 + packages['']）
```

`tests/version-consistency.test.ts` 因此在 CI/release 双双失败：
`expected '6.10.0' to be '6.11.0'`。main CI run 39402602322 红。

修复：`c1c8887 fix(release): complete v6.11.0 version metadata across six sites`（5 文件 +7/−7，仅版本位）。本地先跑 `tests/version-consistency.test.ts` → **4/4 passed**，再 push main、移 tag、重跑。

## 时序

1. tag `v6.11.0` @ `f4f577b` → push（首次因网络 timeout 重试成功）→ Release 建立；
2. Release run 39405539664 在 `npm test` 红（版本一致性）；
3. 补全六处版本位 → `c1c8887` → push main；
4. tag force-move 至 `c1c8887` → Release run 39408036370 **success**，npm 6.11.0 发布。

## 归档说明

任务书写 `inbox/inbox-release/ack-karen-v6110-release-20261020.md`；本仓成例（v6.1–v6.10）与派活门禁要求回执落 `inbox-results/`，故按后者归档为同名文件。

—— Karen 2026-10-20
