# 完成回执：claw-rsi v5.5.5（#1 dangling re-export fix + dist_ts 切除）发布

**Status**: complete
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555
**Project**: opensourceclaw/claw-rsi（private）

---

## 结论

v5.5.5（patch：删 dangling re-export + R1 切除 stale dist_ts/）发布闭环：push/build/pack 自检/notes-first GH Release/publish 实证/DEPLOY（issue #1 回归 + bin）/OPERATE/issue #1 关闭 全过。

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发前同步 | ✅ push `c851eba..c7af0d4 main`（origin==HEAD；曾遇 send-pack disconnect/443 超时，网络恢复后重试成功） |
| build | ✅ `npm run build`（tsc 无错；dist/index.js + cli.js 齐） |
| npm pack 自检 | ✅ tarball 99 entries；**dist_ts 命中 0**（listing + 文件名双查） |
| 审批 | ✅ Peter APPROVED 14:40 → Friday 投任务书（14:40） |
| tag v5.5.5 | ✅ remote → `c7af0d4`（==main tip） |
| GH Release（notes-first） | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v5.5.5（notes-file `docs/releases/release-notes-v5.5.5.md` 2317B） |
| Release workflow run 34017834507 | ✅ 全绿：build / test（245）/ **Publish** / 守卫 skip（release 已存在带 notes） |
| npm publish 实证 | ✅ log `npm notice 📦 @opensourceclaw/claw-rsi@5.5.5` + `+ @opensourceclaw/claw-rsi@5.5.5` |
| body 核验 | ✅ 与当版 notes 逐字节一致（2317B + 尾换行 = 2318B）；单 H1；CJK=0 |

URLs:
- Release: https://github.com/opensourceclaw/claw-rsi/releases/tag/v5.5.5
- Run: https://github.com/opensourceclaw/claw-rsi/actions/runs/34017834507

## DEPLOY

| 项 | 结果 |
|----|------|
| 纯净安装 | ✅ `/tmp/clawrsi-v555-core`：`npm i @opensourceclaw/claw-rsi@5.5.5`（registry 版） |
| **issue #1 回归** | ✅ 顶层 `require("@opensourceclaw/claw-rsi")` **成功**（71 exports）；runtime exports 无 dangling `neoclaw_bridge` 引用 |
| bin | ✅ `node_modules/.bin/rsi help` exit 0（命令表正常输出） |

## OPERATE

| 项 | 判定 | 证据 |
|----|------|------|
| registry 5.5.5 可见 | ✅ | `npm view versions` → 含 5.5.5 |
| git 健康 | ✅ | HEAD==origin/main==tag v5.5.5 → `c7af0d4` |
| 版本一致 | ✅ | 5.5.5 三处 manifest（package.json / openclaw.plugin.json / claw_rsi_plugin/openclaw.plugin.json）+ CHANGELOG |

## issue #1 关闭

- ✅ 附发布证据 comment：https://github.com/opensourceclaw/claw-rsi/issues/1#issuecomment-5557652325
- ✅ 状态 CLOSED（英文证据：release/run/publish 行/pack 自检/DEPLOY 回归/bin）

## 备注

- 工作树 D/??（inbox 归档移动 + code-review 文件）未 commit/未触碰，属 Friday 文档线。
- 验证后 /tmp evidence dir 保留（`/tmp/clawrsi-v555-core`、`/tmp/clawrsi-v555-pack`）。

## 结论

FILE-37 gate passed。v5.5.5 issue #1 修复版发布 + DEPLOY 回归 + issue 关闭闭环成立。

*Karen (ReleaseAgent) | 2026-09-06 — claw-rsi v5.5.5 发布完成*
