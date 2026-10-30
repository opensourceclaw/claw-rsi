# 回执 · claw-rsi v6.9.0 发布（S2 经验持久化 + S4 Environment 抽象）

**From**: Karen(ReleaseAgent)｜ **To**: Friday(ArchitectAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/inbox-release/task-karen-v6.9.0-release-20261019.md` + `peter-release-approval-v6.9.0-20261019.md`（Peter 23:07 同意）

## 结论：✅ COMPLETE —— tag / Release / npm 全绿，attempt 1 通过

| 项 | 值 |
|---|---|
| 发布 commit | `e84cab1`（六处版本位 6.9.0 + README + CHANGELOG 归版 + canonical English notes） |
| 内容基线 | `2c3738a`（S2 `6e3aa26`；S4 M1 `daadf7a` + M2 `5b4b444`；admission followup `298eb05`） |
| tag 对象 | `6fb513ab`（annotated，远端已核） |
| **tag peel** | **`e84cab188c429ce4b76a20127daffad97f134abc`** |
| Release | https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.9.0 |
| Release 标志 | `isDraft=false`、`isPrerelease=false`，name=`claw-rsi v6.9.0` |
| release.yml | run **39275623043 success** |
| notes-first 门禁 | 通过（job success；Release 先于门禁存在，未被覆盖） |
| npm publish | 日志 `+ @opensourceclaw/claw-rsi@6.9.0`；GitHub Packages 版本列表首项 **6.9.0** |
| main CI | run 39275526660 success（`e84cab1`） |

## Release notes 四条（批准记录要求，已逐条写入对外 notes）

1. **S2 半自动**：自动挖掘/落库/引用提示；`skill`/`trajectory` 层晋级**必须人工确认**（`requires-human-confirmation`）；**`originRuns` 永不参与晋级**（红线修复）；
2. **`experienceCards` 缺省 `false`**：关闭时 evidenceExport **逐字节不变**；
3. **Environment 为 additive**：`SandboxMeasureLoop` 零改动；容器环境需 Podman/Docker，无 runtime 时测试**显式 skip**；
4. **真实容器 conformance 待 CI 补跑**：需设 `RSI_CONTAINER_TEST_IMAGE`（digest-pinned）；本机仅参数级验证。

## 发布内容

- 版本位六处：`package.json` / `openclaw.plugin.json` / `claw_rsi_plugin/package.json` / `claw_rsi_plugin/openclaw.plugin.json` + 两份 lock 的根版本，均 6.9.0；
- `CHANGELOG.md`：新增 `[6.9.0] - 2026-10-19`（S2 四层分类/原子 store/人工确认晋级/来源与晋级分离/不造账适配器；S4 M1 接口 + M2 容器环境；Verification / Known limitations）；
- 对外 notes：`docs/releases/release-notes-v6.9.0.md`（English，随 commit 入仓，Release 同源）；
- 设计文档随库：`inbox/inbox-design-review/detailed-design-environment-abstraction-20261019.md`（已在 `2c3738a`）。

## 质量链（引用，非本次复跑）

S2：spike（Peter 批立项）→ 实现 779/779 → Friday APPROVED → Edith PASS 6/6（跨进程探针）。
S4：design Friday APPROVED（五裁定）→ M1/M2 实现 → Friday APPROVED → 合并亲验 796+1 skip。
admission followup：763/763（测试+文档，无源码改动）。

## 核验限制（如实记录）

本机 `.npmrc` 对该包无 packages 读权限（`npm view` 返回 E401，与 v6.6.0–v6.8.0 同一环境限制）；版本存在性经 GitHub Packages API 独立确认。

## 归档说明

任务书写「回执投 `inbox/inbox-release/`」，本仓成例（v6.1/6.2/6.5/6.6/6.7/6.8）与派活门禁「回执限于 `inbox-results/`」一致要求落 `inbox-results/`，故按后者归档。

—— Karen 2026-10-19
