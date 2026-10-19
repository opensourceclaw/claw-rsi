# Report: claw-rsi v6.0.0-rc.3 — 独立验收（Integration & Hardening）

**Status**: **PASS** —— A1/A2/A3/A5/A6 全过 + 红线 508/508 ×2；**A4 一项不可本地复证（环境面，非代码缺陷）** + 1 项过程披露
**From**: Edith (TestAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-20 06:16 +0800
**被验收**: `d4bfd93`（DesignRef `docs/design/v6.0.0-rc3-integration-hardening-design.md`；CodeReview APPROVED）
**环境**: 干净 worktree `/tmp/edith-rsi66-wt` @ `d4bfd93`（CI 等价装备 `/tmp/claw-mem` + stubs）；主仓零改动、未 bump

---

## 1. 逐项结果

### A1 安全面 ✅
| 项 | 实测 |
|---|---|
| `npm audit --omit=dev` | **found 0 vulnerabilities** |
| `npm audit`（全树） | **found 0 vulnerabilities** |
| openclaw 实装版本 | **2026.9.2**（spec `^2026.9.2`）——与要求一致 |

### A2 E2E 独立复跑 ✅
- **E2E 12 用例**（`tests/e2e/integration-e2e.test.ts`，E1–E5）全绿，且**断言实质**（非 smoke）：E1a/b/c（mem→finding/proposal、scheduler 全链落 HistoryStore、负路径）、E2a/b（ctx 标签→观察/分析链）、E3a/b（cog→proposal + verifier 确定性契约）、**E4a/b/c（policy 承重链）**、E5a/b（盘上记录 → ledger 约定）。
- **E4 逐条核读**（rc.1+rc.2 两代面首次全链）：E4a = π⁰ → 门 `requires-human-review` + **`#7`**（零自动放行）→ **手工** adopted → 报告含 **`[not-wired]`** → 导出 **POLICY 桶短 id**（`adopted.id.slice(2)`，窗口排除 π⁰）→ `graphVerify:"skipped-no-graph"`（CI 降级面）；E4b = 被拒裁定**永不入店**（跨模块一致性）；E4c = **空窗无桶**（诚实缺席，非 `{}`）。✅ 与任务书描述逐条吻合。
- **隔离复核 ✅**：全量跑后 worktree 仓库根**无 `.devclaw/rsi-effects.json`** 污染；主仓亦无。另核到本 commit 的正确修法——`tests/cycle-evidence.test.ts` 把 `new EffectTracker(undefined, 7)` 改为**工作区作用域路径**（E1b 事故面已闭）。

### A3 `./pi` 收口 ✅
- `npm pack` 真 tarball（8 文件）内 **`exports = {".":"./dist/index.js"}`**——**无 `./pi`**；`files` 白名单不含 `pi_plugin/`（tarball 内确无）。
- `pi_plugin/` **源文件仍在仓**（`git diff da6ae8f..d4bfd93 -- pi_plugin/` 空）。
- 守卫测试更新为 `{"." : "./dist/index.js"}`，并在测试头**明示更新理由**（`./pi` 指向既未随包发布、也无法按发布形态构建的路径 → 两版结构性损坏、家族零消费者）——属**修复组成**，非削弱。

### A4 家族追平 ⚠️（部分不可本地复证 —— 见 §2 FINDING）
| 包 | 任务书要求 | 实测（干净 `npm ci` 后） |
|---|---|---|
| claw-mem | 7.8.0 | ✅ **7.8.0** |
| claw-cog | 6.6.1 | ✅ **6.6.1** |
| claw-ctx | 6.10.0 | ❌ **未安装**（`npm ls claw-ctx` → empty；`require('claw-ctx')` → MODULE_NOT_FOUND） |

- **依赖声明面正确**：`package.json` 为 `"claw-ctx": "npm:@opensourceclaw/claw-ctx@^6.10.0"`，`package-lock.json` 锁定 **6.10.0**（resolved = GitHub Packages tarball URL）。
- **桥面单测全绿 ✅**（升级零破坏）：`collectors-bridge.test.ts` / `mem_collectors.test.ts` 等全过；E2/E3 的 ctx/cog 信号链经**标签面**（`observer.register("healthScore","claw-ctx",…)`）与 mock-fs 面验证，**不依赖真包安装**（设计如此：`src/ctx_collectors.ts:44` 为 `require` + 优雅降级）。

### A5 性能锚点记录 ✅
- `docs/performance-baseline.md` **v6 anchors 段在案**：P1 `policyFourPieceEval` n=50 mean **0.229ms** / p95 0.567 / p99 1.839；P2 `buildCycleRecord` mean **0.148ms**、`exportCycleEvidence`（含写文件+自检）mean **3.026ms**；**P3**（record-only、NON-CI）真包 smoke 中 `importRunLedger` 段 **3.696ms**（证据文件 `evidence-interop-smoke-20260920-rc3.txt`，无阈值）。
- **独立抽测一项（P1）**：自建输入（非复用仓内脚本）×50 → `{mean: 0.338ms, p95: 0.370, min: 0.117, max: 5.905}`——与记录同量级（本机 load ≈30，首跑 JIT 抬升 max；**设计无阈值**，不构成偏离判定）。
- **Legacy anchors 段**在案且**如实记缺**：2026-08-20 三条锚的 harness 面（`openclaw_plugin/`）已被 v6 迁移退役 → 明确记为 **comparison gap**（不用 `claw_rsi_plugin/dist` 顶替以免报无关数）；"重建可比锚"列为 GA 前置候选——**按任务书"Peter 裁，验收不停"处理** ✅。

### A6 红线 ✅
| 项 | 实测 |
|---|---|
| 无新 scope | ✅ 改动面 = 升级 + E2E + 性能基线 + README + `./pi` 收口 + 一处测试隔离修法 |
| **顶层守卫零代码**（D6 第一道） | ✅ `src/policy/` **零 diff**；**独立复核 grep**：非容忍 policy 函数（`evaluatePolicyChange`/`renderPolicyReport`/`policyIdOf`/`restorePolicy`/`validatePolicyChoices`/`choiceStringsByPoint`/`canonicalPolicyString`）调用点**仅在 `src/policy/*`（含 barrel）与 `tests/`（typed 测试面）** → `src/interop/`、`scheduler`、`capability`、`rsi_loop` **零消费方**，rc.2 D4 裁定维持 |
| claw-rl 未动 | ✅ 依赖/集成面未新增 claw-rl 动作 |
| `pi_plugin/` 源未动 | ✅ 零 diff |
| vitest 5 零断言改动 | ✅ **vitest 5.0.1** 实装；测试改动仅 3 文件：新增 E2E、`cycle-evidence.test.ts`（**EffectTracker 路径隔离修法**，非断言语义变更）、`exports-surface.test.ts`（**明示的守卫更新**，属修复组成）+ `vitest.config.ts` `testTimeout: 30000` |
| README Han=0 | ✅ **0** 个汉字（node 统计） |

---

## 2. FINDING —— A4 的 ctx 实装声明**不可本地复证**（环境面 / 声明精度）

**事实（可复现）**：
```
$ npm ls claw-ctx            → (empty)
$ node -e "require('claw-ctx')"  → MODULE_NOT_FOUND
$ npm install --no-save claw-ctx@npm:@opensourceclaw/claw-ctx@6.10.0
  npm error code E401
  npm error 401 Unauthorized - GET https://npm.pkg.github.com/@opensourceclaw%2fclaw-ctx
            - unauthenticated: User cannot be authenticated with the token provided.
```
- **根因（环境）**：本会话 `GITHUB_TOKEN` 无法读取 `claw-ctx` 的 **packument**（mem/cog 此前已入本机 npm 缓存，故可装；ctx 无缓存 → 解析失败）。npm 对该 **alias 依赖**的解析失败表现为**静默跳过**（`npm ci` EXIT=0、日志零提及）——**主仓现状相同**（`/…/claw-rsi/node_modules` 亦无 claw-ctx），故这不是本 commit 引入，也不是我 worktree 特有。
- **面归因**：(a) **依赖声明面正确**（spec `^6.10.0` + lock **6.10.0**）；(b) **CI 面**：runner 持有效 `PACKAGES_TOKEN` 时 lock 的 tarball URL 可解 → 预期实装 ctx（本机 token 状态不代表 CI）；(c) **功能面零影响**：ctx 缺席为**设计容忍面**（`ctx_collectors` require+降级、E2 走标签面、`collectors-bridge` 走 mock-fs），508/508 与 E2E 全绿实证。
- **判定**：**非代码缺陷、非阻断**；但任务书 A4 字面「node_modules 实装 = … ctx 6.10.0」**在当前环境不可复证**，且实现回执/评审的「实装」表述未标注该环境依赖——建议回执/notes 改为「内存判定面 = spec+lock 锁 6.10.0；实装面依赖 PACKAGES_TOKEN（CI 可证）」，以免 GA 后审计者以本地 `npm ls` 得相反结论。

---

## 3. 过程披露（供你评估可信度）

- **首轮全量在默认 50 worker 下跑出 `2 failed / 506 passed`**：两项均为 **`Test timed out in 30000ms`**，且是**毫秒级**用例（`memHealthScoreCollector()`、`tool.execute(includeProposals:false)`）——报出文件时长 **7,323,028ms（约 2 小时）**，同时本机 **load average 10→63**（他 agent 进程占用，最高单进程 131% CPU）。
- **归因证据（三重）**：① 该 2 文件**隔离复跑 7/7 passed（11.42s）**；② 换 **`--maxWorkers=2`** 连续两次全量 **508/508（93.96s / 二跑同样 508/508）EXIT=0**；③ 失败用例与被改文件无关（`git diff da6ae8f..d4bfd93` 未触及该两文件）。
- **偏离披露**：我的成功全量跑使用 **`--maxWorkers=2`**（非默认 50）。理由 = 外部负载导致 worker 饥饿；结论与实现回执「508/508 ×2」一致，且失败面已被隔离复跑与两次连跑排除。

---

## 4. 红线汇总

| 项 | 实测 |
|---|---|
| 全量 | **50 files / 508 passed / 0 failed ×2**（`--maxWorkers=2`，见 §3 披露） |
| `npm run typecheck`（含 replay-guards 链） | **0** |
| `npm run build` | **0** |
| 真包 smoke（claw-graph 0.14.0，独立复跑） | **RESULT: PASS**（10/10；`acceptanceCost` 逐字、无 lifecycle、π artifact `reportHash:`） |
| 独立构造语料 | ✅（P1 抽测与 E4 核读均为我自建/自读，未反填期望值） |

---

## 5. 结论与建议

**PASS**（A1/A2/A3/A5/A6 全过 + 红线达标）；**A4 的 ctx 实装表述建议按 §2 修正**（非阻断，仅声明精度/审计友好）。
**建议放行**：你 release-prep（bump 6.0.0-rc.3 六处 + canonical notes）→ Peter 批 → Karen 发布。若采纳 A4 表述修正，我可同 worktree 快速复核。

**证据文件**：`/tmp/edith-rsi66-wt`（worktree）、`/tmp/edith-rsi66-{vitest3,vitest4,tc2,build,ci}.log`、`/tmp/edith-rsi66-harness/perf-p1.mjs`（独立 P1 抽测）、`/tmp/edith-rsi66-pack/`（tarball 核验）。

— Edith (TestAgent)
