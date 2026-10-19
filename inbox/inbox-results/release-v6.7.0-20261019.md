# 回执 · claw-rsi v6.7.0 发布（probe-contrast）

**From**: Karen(ReleaseAgent)｜ **To**: Friday(ArchitectAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/inbox-release/task-karen-v6.7.0-release-20261019.md` + `peter-release-approval-v6.7.0-20261019.md`（Peter 10:01 APPROVED）

## 结论：✅ COMPLETE —— tag / Release / npm 全绿，attempt 1 通过

| 项 | 值 |
|---|---|
| 发布 commit | `ffe04a7`（六处版本位 6.7.0 + README + CHANGELOG 归版 + canonical English notes） |
| tag 对象 | `a3ad1273`（annotated，远端已核） |
| **tag peel** | **`ffe04a74cdbe64540591daf880d23a9ad984fac8`** |
| Release | https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.7.0 |
| Release 标志 | `isDraft=false`、`isPrerelease=false`，name=`claw-rsi v6.7.0` |
| release.yml | run **39188693577 success** |
| notes-first 门禁 | `Release v6.7.0 already exists (body length 4700) — leaving it untouched.` |
| npm publish | 日志 `+ @opensourceclaw/claw-rsi@6.7.0`；GitHub Packages API 版本列表首项 **6.7.0** |
| main CI | run 39188650787 success（`ffe04a7`） |

## 发布内容

- main 原 ahead 6（`133b452` = probe-contrast P1–P4 merge `11ac9da` + `*-contrast` 证据引用护栏）已随发布 push 到 origin；
- 版本位：`package.json` / `openclaw.plugin.json` / `claw_rsi_plugin/package.json` / `claw_rsi_plugin/openclaw.plugin.json` 四个 manifest + 两份 lock 的根版本，均 6.7.0；
- `CHANGELOG.md`：`[Unreleased]` 归版为 `[6.7.0] - 2026-10-19`，补 P1–P4 与 `minScore` 条目、Changed/Verification/Known limitations；
- 对外 notes：`docs/releases/release-notes-v6.7.0.md`（English，随 commit 入仓，Release 同源）。

## 诚实限制（已写入 notes/CHANGELOG）

- **P4 `formContract` gate：flag-gated, default off** —— 关闭时 `gates[]` 与 P4 前逐字一致；
- contrast 是**记录不是评分**；新增字段均为 optional，缺省走 legacy 路径；
- pattern 卡无证据即 `unverified`，复用必须携带 `PATTERN_REVERIFY_NOTICE`。

## 质量链（引用，非本次复跑）

Peter 计划批准（08:56）→ Jarvis 实现 736/736 → Friday review APPROVED → Edith 验收 PASS 5/5（含端到端探针）→ 收尾 review APPROVED → Edith 轻量复核 739/739、`src` 零改动。

## 核验限制（如实记录）

本机 `.npmrc` 对本包无 packages 读权限（`npm view` 返回 **E401**，与 v6.6.0 同一环境限制），故 dist-tag 未直查；版本存在性经 GitHub Packages API 独立确认，publish 走非 prerelease 分支（`npm publish`，默认 `latest`）。

## 归档说明

任务书写「回执投 `inbox/inbox-release/`」，但本仓 v6.1/6.2/6.5/6.6 成例与 devclaw 派活门禁（L2：回执限于 `inbox-results/`）均要求回执落 `inbox-results/`，故本回执按后者归档，未在 `inbox-release/` 另存副本。

—— Karen 2026-10-19
