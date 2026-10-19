# 回执 · claw-rsi v6.8.0 发布（admission-bound + evaluator-gate）

**From**: Karen(ReleaseAgent)｜ **To**: Friday(ArchitectAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/inbox-release/task-karen-v6.8.0-release-20261019.md` + `peter-release-approval-v6.8.0-20261019.md`（Peter 18:47 同意）

## 结论：✅ COMPLETE —— tag / Release / npm 全绿，attempt 1 通过

| 项 | 值 |
|---|---|
| 发布 commit | `41b7bd8`（六处版本位 6.8.0 + README + CHANGELOG 归版 + canonical English notes） |
| 内容基线 | `88b6308`（A+C：`72c632c` feature + `6e2f253`/`c1ae345` inbox docs/chore） |
| tag 对象 | `1885a4fc`（annotated，远端已核） |
| **tag peel** | **`41b7bd8e6faec6c47bfc2d11cc3812331103bcef`** |
| Release | https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.8.0 |
| Release 标志 | `isDraft=false`、`isPrerelease=false`，name=`claw-rsi v6.8.0` |
| release.yml | run **39240491021 success** |
| notes-first 门禁 | `Release v6.8.0 already exists (body length 4075) — leaving it untouched.` |
| npm publish | 日志 `+ @opensourceclaw/claw-rsi@6.8.0`；GitHub Packages 版本列表首项 **6.8.0** |
| main CI | run 39240475119 success（`41b7bd8`） |

## Release notes 四条（Peter 批准记录要求，已逐条写入对外 notes）

1. **admission 缺省保守**：`δ=0.05` / `T=1` / `m=1` / `K=3`，单轮需 **Δ̂ ≲ −2.9** 才可能准入；提高 `m` 或显著降 loss 才能过闸；
2. **admission 是标注面（marking face）**，不改变 effect 判定；
3. **`evaluatorImmutability` gate 仅在触达保护面时出现（additive-absent）**，未触达提案行为逐字节不变；
4. **`requiresHumanRuling` 提案停人工裁决桶**，永不自动采纳。

## 发布内容

- 版本位六处：`package.json` / `openclaw.plugin.json` / `claw_rsi_plugin/package.json` / `claw_rsi_plugin/openclaw.plugin.json` + 两份 lock 的根版本，均 6.8.0；
- `CHANGELOG.md`：新增 `[6.8.0] - 2026-10-19`（A 准入判定、证据面、C gate、人工裁决通道、Changed/Verification/Known limitations）；
- 对外 notes：`docs/releases/release-notes-v6.8.0.md`（English，随 commit 入仓，Release 同源）；
- 设计文档随库：`docs/design/admission-bound-evaluator-gate-design.md`（`72c632c` 已在 main）。

## 质量链（引用，非本次复跑）

Peter plan 批准（17:34）→ Jarvis 实现 762/762 → Friday review APPROVED → Edith 验收 PASS 5/5（含 baseline 探针）→ 合入 main 亲验 762/762。

## 核验限制（如实记录）

本机 `.npmrc` 对该包无 packages 读权限（`npm view` 返回 E401，与 v6.6.0/v6.7.0 同一环境限制）；版本存在性经 GitHub Packages API 独立确认，publish 走非 prerelease 分支（默认 `latest`）。

## 归档说明

任务书写「回执投 `inbox/inbox-release/`」，本仓成例（v6.1/6.2/6.5/6.6/6.7）与派活门禁「回执限于 `inbox-results/`」一致要求落 `inbox-results/`，故按后者归档，未另存副本。

—— Karen 2026-10-19
