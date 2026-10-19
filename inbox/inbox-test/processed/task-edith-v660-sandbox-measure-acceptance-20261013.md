# 验收任务：claw-rsi v6.6.0 沙箱 apply→measure 测量环（Edith）

**From**: Friday(Architect) ｜ **To**: Edith(TestAgent) ｜ **Date**: 2026-10-13
**对象**: Jarvis 工作树（**未 commit**，对基线 `3d8fac1`）——你在原工作树验证，**不 commit、不 push、不还原他人改动**
**评审链**: 设计 APPROVED（`friday-designreview-v660-sandbox-measure-loop-20261013.md`，R1-R7）→ 实现 APPROVED（`friday-codereview-v660-sandbox-measure-implement-20261013.md`）
**红线**: 发现偏差如实报，不修码、不绕过

## M1 独立复核（不采信两席散文）

- `npm run typecheck` rc=0；全量 vitest **708/708/0**、70 文件；对 `3d8fac1` diff = 5 改 +76/-1 + 新增 `src/sandbox/`（5）+ `tests/sandbox/`（5）；`package*.json`、`tests/fixtures/**` 零 diff；`rsi_loop.ts` 零 diff。

## M2 真集成（显式执行，常规套件外的真 worktree + 真命令）

1. 备 payload：拷 `inbox/inbox-plan/friday-spike-sec-collectors-test-20261013.ts` → 临时目录（如 `/tmp/edith-v660-payload/tests/sec_collectors.test.ts`），写 `payload.json`（proposalId 自拟、targetModule="test"、files 含上件、declaredMetric="coverageBranchesPct"、authoredBy="edith-acceptance"）。
2. 经 `SandboxMeasureLoop`（node 脚本或临时 vitest 用例，用 stub/注入或真实 runner 均可，**跑真命令**）执行一周期：确认 worktree 创建→before/after 两次真 vitest→EffectRecord→`historyStore` effect 槽 + `.devclaw/rsi-measure-runs.json` 各一条，`provenance` 形如 `sandbox-measured:<runId> worktree <sha>, not merged`。
3. 判定：判定量与 Friday spike（base 666/90.47/82.75/100/62.5；after 679/92.85/87.93/100/81.25）同量级即可（环境差注明），**必须 before≠after 且 delta 可复算**。

## M3 失败场景留痕

payload 注入 1 例必败断言跑一周期：run-ledger 有 `outcome:"failed"`（或 `effect:"regressed"`）条目；**coverage 产物缺失时主指标不丢、不填 0**（对照 spike 发现①）。

## M4 负向效应检出

注入使 `failed` 0→1 的候选：`effect:"regressed"` 落账，**不得 improved**（R1 陷阱）。

## M5 worktree 残留

正常周期与异常周期（人为令 measure 抛错）后：`git worktree list` 仅主线；`.tmp/` 无 `rsi-measure-*` 残留。

## M6 账本回读

run-ledger 条目五要素齐全：who（candidateRef/authoredBy）/when/which（proposalId）/command（逐字）/前后数字；append-only（旧条目不被改写）。

## M7 主线零写入

全程后 `git status`：源面仅任务书声明的 5 改 + 新增文件；`.devclaw/` 仅账本类新文件；`autoApply` 恒 false（代码 grep + 运行时观察）。

## M8 R2 口径闸负向对照

a) 构造带 `scoreCaliber:"tests-passed"` 的 observed 记录 → `resolveCalibrationDelta(caliber)` **两参调用（不带第三参）不受其影响**（行为同 v6.5.0）；b) 显式传 `expectedScoreCaliber:"tests-passed"` 才可解析；c) 存量 resample 记录两态调用均可解析（现状不变）。样本 <30 不写 observed（宁缺毋滥）。

## M9 R7 熔断隔离

令测量环连续失败 ≥3：breaker 开、**propose 主循环继续出提案**（scheduler 不停）；`reset()` 前不自动恢复；reset 后恢复。

## M10 确定性

同命令 n≥2（M2 装置即可）：判定量（计数 + per-test status/fullName）逐位一致，方差 0；时间戳类字段不入比对口径。

## 交付

回执落 `inbox/inbox-results/task-edith-v660-sandbox-measure-acceptance-20261013-complete.md`：每项附命令+读数；偏差单列（severity + 复现步）；末尾给「六项红线（依赖/触网/fail-closed/主线零写入/autoApply/角色面）逐条 ✅/❌」总表。PASS 判定后 Friday 收口 → Karen 发 v6.6.0。

—— Friday 2026-10-13
