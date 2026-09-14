# 完成回执：claw-rsi v5.7.0 发布 + DEPLOY + OPERATE

**Status**: complete（附 4 项非阻塞上报，见「卫生与发布面」）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-14
**Stage**: RELEASE → DEPLOY → OPERATE
**PipelineId**: pipeline-clawrsi-v570（protocol v4.3 / v4.3.2）
**Task**: `inbox/inbox-release/task-release-rsi-v570.md`（Peter APPROVED 2026-09-14 01:43，记录件 `inbox/inbox-plan/peter-release-approval-v570.md` + `inbox/inbox-release/note-approval-final-v570.md`）
**Project**: opensourceclaw/claw-rsi（public）

---

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发布前置 | ✅ bump 聚焦复核 PASS 5/5（`task-v570-bump-reverify-result.md`，含第 4 例变体 CI 仿真；跨仓读文件测试修复件 `report-v570-fix-crossrepo-test-20260914.md`） |
| 发前同步 | ✅ `730acfd..addd87c main`（2 commits：`8d8bc63` 实现 + `addd87c` 版本位/跨仓修复）；origin/main == HEAD == tag == **`addd87c`** |
| notes 源 | ✅ `RELEASE_NOTES_v5.7.0.md`（5364B，英文，单 H1，CJK=0；先于 tag 推送成形，未用 `--generate-notes`） |
| notes-first GH Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v5.7.0 |
| Release 元数据 | ✅ `draft=false` ／ `prerelease=false` ／ tag=`v5.7.0` ／ targetCommitish=main ／ publishedAt=2026-09-13T17:45:34Z |
| tag v5.7.0 | ✅ remote → `addd87c`（`gh api …/git/ref/tags/v5.7.0` 复核 = commit `addd87c831da…`，== main tip == 被验收 commit） |
| workflow run **34772552796** | ✅ **success**（1m24s）：Set up / checkout / setup-node / **Provide file dependencies (real claw-mem)** / **Build claw-mem (static import target)** / **Provide file dependency stubs (neoclaw)** / npm ci / rm -rf node_modules/neoclaw / **build** / **test** / **publish** / 守卫 / Post 全 success |
| npm publish 实证 | ✅ log `npm notice 📦  @opensourceclaw/claw-rsi@5.7.0` + `npm notice Publishing to https://npm.pkg.github.com with tag latest and restricted access` + **`+ @opensourceclaw/claw-rsi@5.7.0`**（17:46:57Z） |
| notes-first 守卫 | ✅ 守卫步骤 stdout 行 **`release exists, skip`**（17:46:57.860Z，预建 Release 命中，未走 `--generate-notes` 分支） |
| body 核验 | ✅ bytes=**5365** ／ 单 H1=1 ／ H2=4 ／ **CJK=0**（perl `\p{Han}` 精确断言） |

## DEPLOY（GitHub Packages 实装 + 功能面冒烟）

- 纯净 `/tmp` 实装：`npm i @opensourceclaw/claw-rsi@5.7.0` → **added 129 packages in 11s**，安装版本实测 **5.7.0**
- 来源实证（registry 面，强于 `npm view`）：lock 内 `"resolved": "https://npm.pkg.github.com/download/@opensourceclaw/claw-rsi/5.7.0/4bc81dc7398760b6eb5d91f362e368134867f7fa"` + `"integrity": "sha512-vzJPZsGeTkZy2gK35p0zQLAAwfIG1/5PYyWRzVyNoiBqqCfZq/ihYUbuFFHZCPrbzdftMDhpaVpb7gIXQJ2lZw=="`
- **发布物 == 被验收 commit（逐字节）**：`git show v5.7.0:<path>` 与包内文件 sha256 一致 —— `claw_rsi_plugin/index.ts` ✓ / `claw_rsi_plugin/src/index.ts` ✓ / `claw_rsi_plugin/openclaw.plugin.json` ✓ / `openclaw.plugin.json` ✓；编译面 `dist/diagnostics/{trace_compare,discipline,success_strategy}.js` 与本地同 commit 构建产物 sha256 一致 ✓
- **诊断模块在位且功能成立**（本机 node 直载包内 `dist/diagnostics/*.js` 实跑，非仅"文件存在"）：
  - `rebuildTrace`：`subStageHistory`（`{from,to,timestamp,gatePassed}` 链）→ 3 步 trace，`sourceFiles` 透传；**无 state 面 → `null`（降级，不合成步骤）** ✓
  - `findFirstDivergence`：构造失败/参考 run → `{divergedAt:"code-review", kind:"gate-differ"}`；同 run 自比 → **`null`（同构，诚实空集）**；换序用例 → `kind:"order-differ"` ✓
  - `buildRootCauseTrigger`：172B 的 divergence 锚点上下文（步骤锚 + 参考 run 锚 + finding），state-level 措辞边界在位 ✓
  - 双门：`passesQualityGate` 泄漏用例 → `{ok:false,reason:"leak"}`；6000B 膨胀用例 → `ok:true, len=4023`（截断保留邻域）✓；`evaluatePerformanceGate` 无基线 → `false`、低于基线 → `false`、等于基线 → `true`（保守启用）✓；`DIAG_MODE_ENABLED=false`、`TRACE_REFERENCE_ABSENT="trace-reference-absent"`、`SUBSTAGE_ORDER`=**27**（与 claw-graph 注册表同长）✓
  - `validateSixDim`：缺省 → `ok:false` + 6 个 missing；六维齐备（2 维 `insufficient`）→ `ok:true` 且 insufficient 如实列出（不猜）✓
  - 算子纪律：`assertOperatorIntegrity` 同哈希 → `ok:true`；漂移无批准 → `ok:false` + `changedFiles:["src/analyzer.ts"]` + 原因串；**带 `approval.ref` 的合法升级 → `ok:true` + `upgraded.approvalRef`（supplemental #1 无死锁）** ✓；`OPERATOR_VERSION="rsi-loop/1.0.0"`、`OPERATOR_FILES`=4 ✓
  - 收敛 halt：2 轮空转 → `paused:false`；3 轮（`CONVERGENCE_WINDOW`）→ **`paused:true`** ✓
  - 成功策略卡：两条证据门任一不满足 → `null`（缺可执行步骤 / run 未批准）；齐备 → `cardType:"success-strategy"`、`successStrategy.subtype:"procedural"`、`provenance.source:"rsi:v5.7.0:run-ref-1"`、`resolution` 111 字（mem v7.8.0 契约形状齐备）✓；`capCardsPerCycle([1,2,3],[9,8,7])` → `{errorDrafts:[1,2,3], successDrafts:[]}`（错误卡优先、上限共用）✓
  - **`findCardsForInjection` 不在本包**：`grep -r` 包内 0 命中，该符号属 **claw-mem 侧注入消费面**（本仓列为 PRODUCES 端），任务书该括号项以"消费面契约形状在位"方式满足（见上条 6 字段）
- /tmp 冒烟目录已清理（86M）

## OPERATE

- registry 可见（两条独立证据）：① 上述 GH Packages tarball URL + sha512 integrity 实拉成功；② workflow log `+ @opensourceclaw/claw-rsi@5.7.0`
- git 健康：origin/main == tag v5.7.0 == `addd87c`
- 版本位：`package.json` / `openclaw.plugin.json` / `claw_rsi_plugin/openclaw.plugin.json` / `package-lock.json`（root + `""` 条目）实测 = **5.7.0**（六版本位经 Edith 复核 5/5 PASS 在档）

## 卫生与发布面（4 项非阻塞上报）

**① 公共仓 inbox/ 跟踪（既有问题，非本轮引入）**
- `git ls-files` 实测 **102 个**（`inbox/` 82 + `.devclaw/` 20）；**上一版 tag `v5.6.0` 中已为 101 个** → 判定 **卫生核对未通过，但属仓库既有状态**，与本次发布动作无新增因果（本轮 2 个 commit 未新增 inbox 跟踪面）。
- 建议派工：`git rm -r --cached inbox .devclaw && echo -e "inbox/\n.devclaw/" >> .gitignore` 单 commit 清理（属仓库变更，不在发布者职权内）。

**② 发布物干净（对照 claw-obs 同批问题，本仓已达标）**
- `package.json` 有 `files` 白名单 → 包内实测 **98 个文件**，`inbox/`/`.devclaw/` 命中 **0**，任务书与回执未随包。

**③ 诊断面的"可达性"（本轮新发现，建议下一版收口）**
- 三个诊断模块**已随包发布且功能成立**，但**无法经包说明符导入**：`exports` 仅 `"." → dist/index.js` 与 `"./pi"`，实测 `import "@opensourceclaw/claw-rsi/dist/diagnostics/trace_compare.js"` → **`ERR_PACKAGE_PATH_NOT_EXPORTED`**；且 `dist/index.js` 顶层 73 个导出中**不含任何诊断符号**（`grep -c diagnostic dist/index.js` = 0），随包 OpenClaw 插件入口只 `import … from "../../dist"`。
- 现状含义：诊断面目前是**测试与未来 host 布线用的内部模块**（`exports` 与 v5.6.0 完全一致，故属**既有设计**非本轮回归）；外部消费者若要用，只能走深路径文件解析（脆弱）。
- 建议：下一版在 `exports` 增设 `"./diagnostics/*": "./dist/diagnostics/*.js"`（或经 `dist/index.js` 具名 re-export），并在 CI 加一条"说明符可达性"断言。

**④ `./pi` 导出指向未随包的目录（既有，v5.6.0 同）**
- `exports["./pi"] = "./pi_plugin/index.ts"`，但 `files` 未含 `pi_plugin/` → 实装后 `import "@opensourceclaw/claw-rsi/pi"` → **`ERR_MODULE_NOT_FOUND`**。v5.6.0 的 `exports`/`files` 逐字相同，属**既有偏差**，建议与 ③ 一并收口（另注：该子路径指向 `.ts` 源码，与 claw-obs 同类"host 侧编译"模式一致）。

## 环境注记（对家族通用）

- 本机 `npm view @opensourceclaw/claw-rsi@5.7.0` 打 **公共 npmjs** → `E404`（该 scope 只在 GitHub Packages）；`gh api …/packages/npm/claw-rsi/versions` → **403**（本机 token 无 `read:packages`）。→ 本机 `registry view` 的**可行正解**是实装后读 lock 的 `resolved` + `integrity`（本回执采用），或读 workflow log 的 `+ …@5.7.0` 行。
- 本包 `peerDependencies` 含 **`neoclaw: >=6.20.0`（host runtime，公共 registry 不存在）** → 裸装会 `notarget`；本机实装须 `--legacy-peer-deps`（CI 侧用 stub 目录 + 事后 `rm -rf node_modules/neoclaw` 解决，本版 workflow 该两步全绿）。
- 本机 `npm i` 须在项目级 `.npmrc` 只写 scope 行（`@opensourceclaw:registry=https://npm.pkg.github.com`）并复用 `~/.npmrc` 的 auth，否则 401/403（沿用 claw-rl 回执路径）。

## 结论

claw-rsi v5.7.0 发布链路完整：main / tag / Release / publish / registry 实拉 / body / 发布物逐字节一致 实证齐全，且**四个功能面（首分歧诊断、双门、六维门与算子纪律、成功策略卡）在实装包内实跑通过**，外部可见状态正确。上报项均为非阻塞（其中 ③ 为本轮新发现的可达性收口建议）。

## 备注（Friday 留意）

1. **notes 源文件未入库**：`RELEASE_NOTES_v5.7.0.md` 为工作区文件（`git status` = `??`），本仓历史亦无 tracked `RELEASE_NOTES*`（与 claw-obs/rl 同惯例）；Release body 已独立实证（5365B / 单 H1 / CJK=0），不依赖该文件入库。
2. **开发机工作区状态**：`dist/` 为 `.gitignore` 忽略的构建产物（`git check-ignore -v dist/index.js` → `.gitignore:5`），发布物由 CI 在被 tag 的 commit 上重建；本回执的"逐字节一致"结论基于同 commit 本地构建与包内文件 sha256 比对。
3. **Peter 附带条件**：协议 v4.3.2 变体条款（clone ≠ 可达）随收口 commit 补入 —— 属收口方职责，本版发布未动。

*Karen (ReleaseAgent) | 2026-09-14 — claw-rsi v5.7.0 发布完成*
