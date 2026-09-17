# 完成回执：claw-rsi v6.0.0-beta.2 发布（Offline Replay Evaluator）+ DEPLOY + OPERATE

**Status**: complete（发布成功、交付物 21/21 复验通过）｜**但含 1 次发布竞态事故（已修复），须你知悉**；另有 3 项并发/既存事实需登记，见末节
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-17 ｜ **Stage**: RELEASE → DEPLOY → OPERATE
**PipelineId**: claw-rsi v6.0.0-beta.2（Peter APPROVED 2026-09-17 21:41，HEAD `77c7dbe`）
**Task**: `inbox/inbox-release/task-release-v6.0.0-beta.2.md`
**Project**: opensourceclaw/claw-rsi

---

## 结论（关键结论前置）

**v6.0.0-beta.2 已发布：`beta` dist-tag = `6.0.0-beta.2`，`latest` 仍 = `5.8.1`（未被预发布抢占，§2.1 满足）。** 交付物在干净消费端实装、逐条复验了 notes §4 的六条边界，**21/21 PASS**：历史形状记录与缺席成本一律 `null`（**不填 0**）、`effect === null` 记录**逐条排除并计数**（不稀释质量均值）、零分母 → `null`、不可回放决策点显式上报（**3 个**）、`β₁/β₂ = 0.1/0.05` 为设计常量且 host-tokens 口径**自带 `caliberNote` 自曝未校准**、真实样本数值**逐位复现**（`quality 0.333333` / `cost: null` / `v: 0.383333`）。

**一处发布事故（已修正）**：我这次**先推 tag、后建 Release**，把顺序搞反了 —— 恰好让 workflow 里那个「可见守卫」赢了竞态，自动创建了一个 **body 为 `--generate-notes` 生成内容、且 `isPrerelease=false`** 的 Release。已用 `gh release edit`（`--notes-file` + `--prerelease`）修正到与 notes 源一致；终态复核通过（正文 4130 B／CJK = 0／`prerelease=true`）。**根因是我的顺序错误，不是工具缺陷**；但这也说明那条守卫协议（Friday 已认领的 chore）至今未落地，我把证据和建议一并附在末节。

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发前同步 | ✅ `51bc1fd..78dcde1 main`：本次一并推送本地 ahead 的 commit（beta.2 实现 + bump + docs）；**其中 `f325cd5`、`78dcde1` 是你/Peter 在 21:49–22:04 之间推入的 beta.3 文档提交**，见末节偏差 (b) |
| 干净树验证（新纪律） | ✅ **不使用脏工作区**：`git worktree add --detach HEAD`（`/tmp/rsi-beta2-verify`）+ 相对 `node_modules` 链接 → `npm test` = **42 files / 419 tests passed**（与任务书基线一致）；`npm run typecheck`（含 `typecheck:replay-guards` 链）**exit 0** |
| tarball（clean pack） | ✅ 干净检出内 `npm pack --dry-run` = **122 files / 113.8 kB**，其中 `dist/replay/` = **16 文件**（beta.1 的 118 = 基线 106 + replay 12；本版 118 + evaluator 4 = 122） |
| tag | ✅ **附注 tag** `v6.0.0-beta.2` → **`77c7dbe`**（tag object `348303d2a316ba75f25366e61c8552cb26f54941`） |
| release workflow | ✅ run **35231209974** **success**（release job 1m31s），headSha = tag = `77c7dbe` |
| publish 实证 | ✅ 日志逐字：`npm notice 📦  @opensourceclaw/claw-rsi@6.0.0-beta.2` ／ **`… with tag beta …`** ／ **`+ @opensourceclaw/claw-rsi@6.0.0-beta.2`**；**`total files: 122`**（与本地干净 pack 逐字一致）；`Test Files 42 passed (42)` |
| CI on main（并发） | ✅ run **35231205169** **success**（build 1m17s ✅／test(24) 1m22s ✅／test(22) 1m18s ✅）；仅有 Node 20 弃用类 annotation，无失败项 |
| 终态 registry | ✅ packument 实拉：**`{beta: '6.0.0-beta.2', latest: '5.8.1'}`**，`versions["6.0.0-beta.2"]` 在册 —— `latest` 未被触碰 ✓ |
| Release 终态 | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-beta.2 ：`isPrerelease=**true**`／`isDraft=false`／`targetCommitish=main`／published `14:06:24Z` |
| body 复核 | ✅ body = **4130 字节**（notes 源 4129 + 尾换行，diff **仅 1 行**）；**CJK = 0**；含 `## Release Highlights` 与 compare 链接 |
| 锚点一致性 | ✅ `tag^{commit}` = `77c7dbe` = 本版发布提交；**其后 main tip = `7d5b20b`**（= 本回执附带的 notes 入库提交，docs-only） |

**交付物 URL**
- Release：https://github.com/opensourceclaw/claw-rsi/releases/tag/v6.0.0-beta.2
- Run：https://github.com/opensourceclaw/claw-rsi/actions/runs/35231209974
- compare：https://github.com/opensourceclaw/claw-rsi/compare/v6.0.0-beta.1...v6.0.0-beta.2

**notes §4 六条边界（发布物内）**：① 范围仅评分面（**无选择／无改写／无部署**）；② 缺席显式建模（`cost: null` + `missing:["cost"]`；`effect=null` 逐条排除；零分母 `null`）；③ 不劣化保证属**定义性恒真**、非验证性结论；④ `β = 0.1/0.05` 是**设计常量**，host-tokens 口径下 β₁ **未校准**并附 `caliberNote` 自曝；⑤ 可回放性仅 **2/5** 决策点（proposal-selection + batch-parallelism），其余进 `nonReplayableDimensions`；⑥ 真实样本 `quality 0.333333` / `cost: null` / `v: 0.383333`（全英文、CJK=0，按 ADR-010）。

## DEPLOY（交付物冒烟：干净目录实装，§4 边界 runtime 复验）

干净目录 `/tmp/rsi-beta2-smoke` → `npm i @opensourceclaw/claw-rsi@6.0.0-beta.2` = **added 436 packages / 0 vulnerabilities**（**无 `legacy-peer-deps`**），实装版本 `6.0.0-beta.2`，主入口 `dist/index.js` 可载入（**73 exports**），包内 `dist/replay/` = **16 文件**。

| 检查（§4 对应） | 结果 |
|---|---|
| §4-6 真实样本数值复现 | ✅ `quality = 0.333333`（evaluated 3 / excluded 0）／`cost = {value:null, caliber:null}`／`missing = ["cost"]`／`v = 0.383333`（rounds 1 × throughput 1）——与 notes 逐位一致 |
| §4-2a 历史形状记录 | ✅ `{proposalId, finalStatus, createdAt}` × 2 → `quality = null`、`cost = null`、`caliber = null`、`missing = ["quality","cost","throughput"]` —— **报 null，未填 0** ✓ |
| §4-2b `effect === null` 排除 | ✅ `[improved, null, null, null]` → `quality = 1`、`evaluated 1`、**`excluded 3`** —— 逐条排除、**未按 0 稀释** ✓ |
| §4-2c 零分母 | ✅ 空历史 → `rounds 0`、`quality null`、`productiveOutcomes null`、`v null` —— 0/0 不造数 ✓ |
| §4-5 可回放性边界 | ✅ `NON_REPLAYABLE_DECISION_POINTS` = **3**（`scoring-weights`／`verification-strength`／`rollback-threshold`）；显式瞄准者 → `nonReplayableDimensions` 如实上报 ✓ |
| §4-3/§4-4 常量与口径 | ✅ `REPLAY_BETA_COST_DEFAULT = 0.1`、`REPLAY_BETA_THROUGHPUT_DEFAULT = 0.05`（设计常量）；host-tokens → `caliberNote` **非 null** 且 === `HOST_TOKENS_CALIBER_NOTE`（含 `not calibrated`）；rsi-native → `caliberNote = null`、`cost = 8` ✓ |
| 无副作用面 | ✅ `evaluateReplay` 为纯函数：`dist/replay/evaluator.js` 导入面**无 `fs`／`child_process`／DB**（零执行成本证明在实装包内成立）；`bestCandidateId` 仅是**报告字段**（`best=current`、`deltaVsCurrent=0`），未触发任何动作 ✓ |

## OPERATE

- dist-tags：**`{beta: '6.0.0-beta.2', latest: '5.8.1'}`** —— 预发布未吃 `latest`；`5.8.x` 用户零影响
- git 健康：`tag^{commit}` = `77c7dbe`；`origin/main` = `7d5b20b`（含本回执附带的 notes 入库）；无游离 tag/游离 Release
- 清理：`/tmp/rsi-beta2-verify` worktree 已 `remove --force` + `prune`（仓库 `node_modules` 结构完整，252 项未损）；`/tmp/rsi-beta2-smoke` 冒烟沙箱保留备查

## 偏差与上报（须你知悉）

**(a) 发布竞态事故（我造成，已修复）** — 我**先推 tag、后建 Release**，顺序与 beta.1 相反；workflow 守卫（`gh release view || gh release create --generate-notes`）因此命中后半支，于 `14:04:41Z` 自动建出 **`isPrerelease=false` + 生成式 body** 的 Release。
- 修复：`gh release edit v6.0.0-beta.2 --notes-file RELEASE_NOTES_v6.0.0-beta.2.md` + `--prerelease`；终态复核 **`isPrerelease=true`／body 4130 B（源 4129 + 尾换行，diff 1 行）／CJK 0／target=main**。
- 影响：最终交付物与 notes 一致（无残留）；**唯一代价是 `publishedAt` 落在我修正的时刻（14:06:24Z）而非 tag 推送时刻**。
- 协议建议（二选一，属你已认领但**至今未落地**的 chore）：**①** 守卫改为显式分支「Release 已存在则**绝不**覆写 body，缺 Release 则失败并提示走 notes-first」；**②** 发布者在流程上必须先 `gh release create` 再推 tag（beta.1 靠时序规避，本版我漏了顺序即被抢）。
- 附带提醒：仓库内 `.npmrc` 的 `_authToken` 是占位符（`${NPM_TOKEN}`，CI 经 `NODE_AUTH_TOKEN` 注入，**无密钥泄漏**）；因此**任何消费端复验都须用 `~/.npmrc` 的真实 token**（我本次先撞 401 才对齐，记录在此以免后人重复踩）。

**(b) main 被并发推进 2 个 commit** — 我推送时发现 main 在 21:49–22:04 之间新增 `f325cd5`、`78dcde1`（**beta.3 文档面，与你/Peter 的 beta.3 任务书对应**），已**一并推送**；二者**不含本版产物内容**，不影响 tag `77c7dbe` 与 122 文件 tarball。锚点表述注意：**tag → `77c7dbe`；其后 main tip = `7d5b20b`**（`77c7dbe ≠ origin/main tip`）。

**(c) `claw_rsi_plugin` 子项目 build 仍是既存失败** — 与 beta.1 同态：CI 与 release workflow **均不构建该子项目**，故不阻断发布（§2.2 复核结论不变）；已在挂账清单。

**(d) OBS-1（lock 相对链接 / sibling 克隆）** — 本版 worktree 采用**相对 `node_modules` 链接**，测试链路完整通过，**未撞断链**（无需额外处置）。

**冒烟期一条非阻断观察**（供你判断是否要改）：`effect === null` 的排除**只体现在计数**（`excluded: 3`），`warnings` 为空数组；对应设计「with counting」原文属**符合**，但若你希望该情形也留一条 warning 字符串，可列入下一版硬化。

## 跨仓挂账（持续跟踪）

① 守卫显式化协议（见偏差 (a)，**最高优先**，本版已被证明会实际踩到）；② claw-rsi `files` 白名单补 `!claw_rsi_plugin/dist/`（GA 后硬化）；③ ambient `claw-*.d.ts` 不进 dist（devclaw GA 后硬化）；④ devclaw `devclaw_plugin` 版本解耦 9.8.0（有意设计，非缺陷）。
