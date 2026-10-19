# 完成回执：claw-rsi v5.8.0 发布 + DEPLOY + OPERATE

**Status**: complete（附 4 项非阻塞上报，其中 ① 本轮由发布链引入，见「卫生与发布面」）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent) / Peter (Owner)
**Date**: 2026-09-14
**Stage**: RELEASE → DEPLOY → OPERATE
**PipelineId**: pipeline-clawrsi-v580（protocol v4.3 / v4.3.2）
**Task**: `inbox/inbox-release/release-v580.md`（Peter APPROVED 2026-09-14 13:01，记录件 `inbox/inbox-plan/approval-v580-20260914.md`）
**Project**: opensourceclaw/claw-rsi（public）

---

## RELEASE

| 步骤 | 结果 |
|------|------|
| 发布前置 | ✅ 设计 `d28e694`（Friday design-review APPROVED）→ 实现 `ccd64ec`（code-review APPROVED）→ Edith PASS 6/6 → bump `409ef6a`（一致性守卫实战拦截漏位后 369 全绿）→ Peter APPROVED |
| 发前同步 | ✅ `addd87c..409ef6a main`（4 commits：设计 / 实现 / inbox 归档 / bump）；fetch 后确认可快进；origin/main == HEAD == tag == **`409ef6a`** |
| 跨仓读文件预检 | ✅ 本轮新增 `tests/diagnostics/governed-l2-metrics.test.ts` 只读**本仓** `README.md` / `IDENTITY.md` 与 **vendored 快照** `tests/fixtures/mem-v780-contract-section6.snapshot.md`；`tests/error-pattern-sink.test.ts` 无文件读取 → 无上批那种"本地绿 / CI 红"盲点 |
| notes 源 | ✅ `RELEASE_NOTES_v5.8.0.md`（**2102B，任务书 notes 原文逐字**，未增删；CJK=0） |
| notes-first GH Release | ✅ https://github.com/opensourceclaw/claw-rsi/releases/tag/v5.8.0（先于 tag 推送；`gh release create --target 409ef6a…`；未用 `--generate-notes`） |
| Release 元数据 | ✅ `draft=false` ／ `prerelease=false` ／ tag=`v5.8.0` ／ publishedAt=**2026-09-14T05:04:08Z** |
| tag v5.8.0 | ✅ remote → `409ef6a`（`git ls-remote` 复核；本地 `git push origin v5.8.0` = `Everything up-to-date`，tag 由 Release 创建于同一 commit） |
| workflow run **34808270495** | ✅ **success**（1m26s）11 步全绿：Set up / checkout / setup-node / **Provide file dependencies (real claw-mem)** / **Build claw-mem (static import target)** / **Provide file dependency stubs (neoclaw)** / npm ci / rm -rf node_modules/neoclaw / **build** / **test** / **publish** / 守卫 / Post —— 任务书点名的"real claw-mem 供给步骤就位"实证命中 |
| 测试实证 | ✅ log `Test Files 36 passed (36)` + **`Tests 369 passed (369)`**，与 notes "369 tests green" 一致 |
| npm publish 实证 | ✅ log `npm notice 📦  @opensourceclaw/claw-rsi@5.8.0` + `npm notice Publishing to https://npm.pkg.github.com with tag latest and restricted access` + **`+ @opensourceclaw/claw-rsi@5.8.0`**（05:05:33Z） |
| notes-first 守卫 | ✅ 守卫步骤 stdout **`release exists, skip`**（05:05:34.210Z） |
| body 核验 | ✅ bytes=**2103** ／ 含 **Release Highlights**（1 处）／ **CJK=0** ／ `draft=false`；与 notes 源 diff 仅 GitHub 追加的尾部空行，内容逐字一致 |

## DEPLOY（GitHub Packages 实装 + 功能面冒烟）

- 纯净 `/tmp` 实装：`npm i --legacy-peer-deps @opensourceclaw/claw-rsi@5.8.0` → 成功（0 vulnerabilities），安装版本实测 **5.8.0**
- 来源实证：lock `"resolved": "https://npm.pkg.github.com/download/@opensourceclaw/claw-rsi/5.8.0/2e7e4b39c6b1f67865782aa52139aff5a48f7d1b"` + `"integrity": "sha512-LVs9cIF7pDD2EEKo9QT7tb38zCGTlnEYrszVmdHjN/e8+jOHHM61gFlbd+5gWTOVpHM/nlrJMERikQ9xGvyARQ=="`
- **发布物 == 被验收 commit**：随包源文件 sha256 逐一比对 OK（`claw_rsi_plugin/index.ts` / `claw_rsi_plugin/src/index.ts` / `claw_rsi_plugin/openclaw.plugin.json` / `openclaw.plugin.json`）；**编译面 7 个诊断模块**（autonomy / budget / first_divergence_kpi / headroom_closure / discipline / success_strategy / trace_compare）与**同 commit 本地 `tsc` 产物逐字节一致 7/7**
- **发布物卫生**：`files` 白名单持续生效 —— 包内 **106 个文件**，`inbox/` 命中 **0**、`.devclaw/` 命中 **0**（任务书/回执/ledger 均未随包）
- **T0/T1 首分歧 KPI ledger**（实跑）：
  - ledger 落盘 `.devclaw/rsi-divergence-ledger.jsonl`（append-only，`loadDivergenceLedger` 3 条按序读回）
  - **零分母诚实性**：无回写数据 → `rootCauseHitRate: null` + `verdict:"insufficient"`（**不报 0**）✓
  - 有回写 → `rootCauseHitRate: 1`、`verdict:"at-or-above-baseline"`
  - `evaluateDiagnosisUpgrade`：证据不足 → `eligible:false` 并给出 3 条理由（样本 2 < 10、写回覆盖 0 < 0.5、归因覆盖 0 < 0.5）；补齐覆盖后仍因样本不足拒绝 → **"eligibility is judged, never enabled" 成立**，`DIAG_MODE_ENABLED` 全程仍为 **`false`** ✓
  - `recordCardProduction`：有合格参照 run → `mode:"divergence"`（`divergedAt:"code-review"` / `kind:"gate-differ"` / `referenceRunId` 三段齐备）；无参照 run → `mode:"clustering"` 且 **`divergence` 字段缺席（诚实空）** ✓
- **T2 余量封顶曲线**（四态全覆盖实跑）：`capped`（rate 0.9 且全部 stale）/ `closing`（0.9 且有近期 hit）/ `open`（0.2）/ `insufficient`（无 hit → `null`）**四态齐备 = true**；阈值 `CAP_THRESHOLD=0.8`、`STALE_DAYS=30` 在位；快照落盘 `.devclaw/rsi-headroom-snapshots/headroom-*.json`（同毫秒重复调用自动去重为 `-1` 后缀，未覆盖）；`extractClosureCurve` 可抽出曲线点；`dataIntegrity` 如实报告 cardsTotal / cardsWithHits / cardsWithAttribution
- **T3 acceptance budget / 反伪装**（实跑）：
  - 成本 ledger `.devclaw/rsi-acceptance-costs.jsonl`；**宿主未回写的 `tokens` 保持 `undefined`（不合成）**，宿主回写的 `tokens: 12345` 原样保留
  - `budgetedConvergence`：成本上升 **且** 闭环停滞 → `pendingReview:["cat-a"]`；成本上升但闭环仍在推进（0.20 → 0.50 → 0.75）→ **不上报**；**数据全缺 → `paused:true` 但 `pendingReview:[]`（缺失不冒充停滞）** ✓；窗口/阈值 `BUDGET_WINDOW=3`、`COST_GROWTH_EPS=0.1`、`CLOSURE_STALL_EPS=0.02`
  - 与 v5.7.0 收敛面 `convergeCheck` 一致（同输入同为 `paused:true, consecutiveIdleRounds:3`），未破坏旧面
- **T4 autonomy fail-closed**（实跑矩阵）：`undefined` / `{level:"L2"}` → 放行；`{level:"L2",targetLevel:"L3"}` 无批准 → **拒绝**（"boundary-crossing targetLevel requires a Peter approval reference (charter revision)"）；带 `approvalRef` → 放行且 **引用原样保留**；`{level:"L5"}` → **拒绝**（"autonomy level out of governed range: L5 — ceiling is L2"）；`AUTONOMY_LEVELS` = L1-L5 常量在位 ✓
- /tmp 冒烟目录已清理

## OPERATE

- registry 可见（实装实证）：GH Packages tarball URL + sha512 integrity 实拉成功；workflow log `+ @opensourceclaw/claw-rsi@5.8.0`
- git 健康：origin/main == tag v5.8.0 == `409ef6a`
- 版本位（five sites 全对）：`package.json` 5.8.0 ／ `openclaw.plugin.json` 5.8.0 ／ `claw_rsi_plugin/openclaw.plugin.json` 5.8.0 ／ `claw_rsi_plugin/package.json` 5.8.0 ／ 两份 lock 的 root 条目均 5.8.0（本轮 bump comment 记录的"sub-plugin manifest 漏位已被守卫拦截"未复发）

## 卫生与发布面（4 项非阻塞上报）

**① 【本轮引入】被跟踪的 inbox 面 +27（v5.7.0 的既有问题在上一版基础上继续增长）**
- `git ls-files` 计数：**129**（v5.7.0 tag 时 = 102）；本轮 4 个 commit 中 `9a075d2 chore(inbox): archive v5.5.x-v5.8.0 task files to processed` **净新增 27 个被跟踪 inbox 文件**（`--diff-filter=A` 计数 = 27，其中含 `inbox/inbox-code/processed/*`、`inbox/inbox-code-review/*` 等）。
- 与 v5.7.0 回执的差异要点：上轮判定为"纯既有状态、本轮无新增"，**本轮则不成立——归档动作本身把 inbox 文件带进了被跟踪面**。
- 影响面：本仓 `files` 白名单存在 → **不影响发布物**（包内 inbox 命中 0，已实证）；影响的是公共仓的可读面与历史体积。
- 建议（超出发布者职权，请 Owner 决定）：把 `inbox/` 与 `.devclaw/` 加入 `.gitignore` 并 `git rm -r --cached`，或明确"归档 commit 只允许在 `inbox/**/processed/` 下、且该目录被 ignore"。

**② 默认分支依赖告警存量较大（既有，非本轮引入）**
- GitHub push 时会提示告警横幅；API 实测开放告警 **30 条：high 9 / medium 20 / low 1**，涉及 `@hono/node-server`、`fast-uri`、`hono`、`ip-address`、`qs`、`undici`（多在 package-lock 传递面）。
- 与本次发布动作无因果；建议排期 dependabot 批量 bump（claw-obs/claw-mem 亦有同类 1 条告警，可一并处理）。

**③ diagnostics 面的说明符可达性仍未收口（v5.7.0 上报项③的延续，非新问题）**
- 本次实装后复测：`import "@opensourceclaw/claw-rsi/dist/diagnostics/first_divergence_kpi.js"` → **`ERR_PACKAGE_PATH_NOT_EXPORTED`**；包 root 导出仍 **73 个符号、诊断面 0 个**。
- 即：v5.8.0 新增的四个测量面同样只能经深路径文件解析消费；上一版建议（`exports` 增设 `"./diagnostics/*"` 或经 index 具名 re-export + CI 可达性断言）**尚未落地**。

**④ notes 仍无 H1（与 claw-mem v7.8.0 同格式，按任务书「逐字使用」执行）**
- 本次 notes 同样以 `## Release Highlights` 开头、无 H1；已按任务书逐字使用，核验口径（body >500B / 含 Highlights / CJK=0 / draft=false）全部满足。若需统一为"单 H1"，请在下版任务书模板中一并规定（现批 rsi+mem 两版已连续采用 H2-only 形态）。

## 环境注记

- 本机 `npm view` 打公共 npmjs 对 `@opensourceclaw/*` 必 `E404`；`gh api …/packages/npm/<pkg>/versions` 需 `read:packages`（本机 token 无）→ registry 面以"实装 lock 的 `resolved` + `integrity`"或 workflow log 的 `+ …@x.y.z` 为准。
- 本仓实装须项目级 `.npmrc` 仅写 scope 行 + `--legacy-peer-deps`（`neoclaw` host peer 不在公共 registry）。
- 为做发布物逐字节核验，本地执行了一次 `npm run build`（仅写入 gitignore 的 `dist/`，未触碰 src/tests，符合"发布者零编辑"）。

## 结论

claw-rsi v5.8.0 发布链路完整：main / tag / Release / publish / registry 实拉 / body 逐字一致 / 发布物逐字节一致（含本地构建对照 7/7）实证齐全；**四个测量面（首分歧 KPI ledger、余量封顶四态、acceptance budget 反伪装、autonomy fail-closed）在实装包内实跑通过**，其中"零分母不报 0""eligible ≠ enabled""缺失不冒充停滞"三项诚实性纪律均以实证确认。上报项均为非阻塞，其中 ① 建议优先处置（本轮起由发布链引入）。

*Karen (ReleaseAgent) | 2026-09-14 — claw-rsi v5.8.0 发布完成*
