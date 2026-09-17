# Report: claw-rsi v6.0.0-beta.2 — 独立验收（Offline Replay Evaluator）

**Status**: **APPROVED（PASS）** — 16/16 验收项全过（干净 worktree + CI 等价装备）；0 BLOCKER；2 项观察（既存基础设施 + 环境，均非 beta.2 引入）
**From**: Edith (TestAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-17 21:30 +0800
**PipelineId**: claw-rsi v6.0.0-beta.2
**被验收**: 实现 `4bf52b7`（对象 commit `b8ff047`）；验证在 **git worktree 干净检出**（`/tmp/edith-rsi62-wt` @ `b8ff047`）上执行——按任务书纪律。主仓零改动、未 commit。

---

## 0. 结论

本版主题「不造数从记录面推进到计算面」——**诚实性红线四路攻击全部未破**（成本缺席/质量分母/零分母/口径自曝），可复现性与零执行成本经**我自写对质 harness**（先 patch 后 import，计数器自证有效）验证。**PASS**。

两项观察均非 beta.2 因果（见 §3）：① 干净裸检出 + `npm ci` 会产出**断链的 claw-mem symlink**（lock 内既存机器布局 link 条目；CI 用 sibling 克隆绕过——长期既定策略 MDT H6-FILE，`cd77705` 起）；② 我的会话 token 对 GitHub Packages 元数据/制品 403（环境限制，非产品问题）。

---

## 1. 验收项逐项结果

### A. 诚实性红线（重点攻击面）

| # | 条目 | 结果 | 独立证据（对质干净检出产物） |
|:-:|---|:--:|---|
| 1 | ★ 成本缺席不得被填充 | ✅ | **真实样本**（worktree `.devclaw/`，`loadReplayInputs` 实载）：`terms.cost.value===null` 且 `"cost"∈missing` 且 `caliber===null`。**混合队列攻击**：部分有 tokens 部分无 → **全队列统一 rsi-native 口径**（mean(4,8)=6，tokens 完全不参与、caliber≠host-tokens、note=null）——不混层、不自造。**估算值攻击**：记录缺 cycles+attempts 但有 tokens → **逐条排除计数**（evaluated=1/excluded=1），**tokens 不顶替**、无任何插补 |
| 2 | ★ 质量缺席语义（分母陷阱） | ✅ | `1 improved + 1 null` → **quality=1.0（分母 1）**、`evaluated=1`、`excluded=1` —— **不是 0.5**（填 0 的失真值；这正是任务书点名"最容易被无声做错"的地方，实测无失真）。全 null → `quality=null`（非 0）→ `v=null`，missing 含 quality+throughput |
| 3 | ★ 零分母不造数 | ✅ | 空历史 → quality/throughput/cost **全 null**（非 0）、`v=null`、`rounds=0`、`missing=[quality,cost,throughput]` 三键齐 |
| 4 | ★ host-tokens 口径自曝 | ✅ | **正向**：全 tokens 队列 → `caliberNote` 非空且含 **"not calibrated"**（原文在案，并声明 rc.1 治理门前按临时分数对待）；**反向**：纯 rsi-native → `caliberNote===null`（不该自曝时绝不挂，M-2 修复面保持） |

### B. 可复现性（C-1）

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 5 | 乱序攻击 | ✅ | 5 变体（逆序、两轮不同种子洗牌、**成本账本单独乱序**、记录+账本+候选联合乱序）→ 报告 sha256 **逐一相等**（唯一值=1） |
| 6 | 双跑一致 | ✅ | 同输入双跑 → JSON 逐字节相同 |

### C. 不可回放面不得静默（C-2）

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 7 | 只在不可回放点相异 | ✅ | 两候选仅 `scoring-weights` 相异（effort.tune 0.9 vs 0.3）→ **v 相同**（-0.016667）且 `nonReplayableDimensions=["scoring-weights"]`（双方一致） |
| 8 | 仅可回放点相异 | ✅ | `maxPerCycle` 3 vs 6（7 记录）→ `rounds` 3 vs 2、**v 不同**（0.383333 vs 0.408333）、`nonReplayableDimensions=[]` |

### D. 零执行成本（双层）

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 9 | 静态 import 面 | ✅ | `evaluator.ts` import 面 = budget（**type-only**）+ types + decision-points；违禁词命中仅模块自身的纯度声明注释。`evaluator-io.ts` 仅 fs/path/budget（读面：existsSync/readFileSync） |
| 10 | 动态对质 | ✅ | **自写对质**：先 patch `fs` 全部写/变更原语（writeFileSync/appendFileSync/writeSync/writeFile/appendFile/rename/unlink/mkdir/rm/copy/truncate/fdatasync/fsync）+ `child_process` 全入口（exec/execSync/spawn/spawnSync/fork/execFile/execFileSync），**后** import dist（ESM 命名空间快照顺序实证敏感，我已先证明 patch 可见性）→ `loadReplayInputs + evaluateReplay` 全程 **fs 写面 0 次、cp 0 次**；**计数器自证**（主动写一次 → 计数 0→1，探测器有效非摆设）。另核仓库守卫测试断言真实在案（evaluator.test.ts:349-352：writeFileSync=0/appendFileSync=0/exec+spawn not called） |

### E. 边界合规

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 11 | 无选择/部署动作 | ✅ | `.devclaw` 全文件树（20 文件）sha 快照前后**逐字节相同**；IO 读回一致；**输入对象零突变**（深比较）；`bestCandidateId` 值在场且无任何伴随动作 |
| 12 | 主链零改动 | ✅ | `rsi_loop/proposer/verifier/proposal-scorer` vs `d46eb37` **零 diff**；主链四文件零 replay 引用（未接线） |
| 13 | 无策略改写/L5/仅新增 | ✅ | `4bf52b7` 文件清单 = **5 个纯新增**（src/replay/evaluator-io.ts、evaluator.ts、index.ts + tests ×2），零既有文件改动 |

### F. 门禁

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 14 | 全量测试 | ✅ | 干净 worktree（CI 等价装备）`npx vitest run` → **419 passed / 0 failed / 42 files**（EXIT=0），与声明逐数一致（397 基线 + 22 新增） |
| 15 | typecheck | ✅ | `npm run typecheck`（含 `typecheck:replay-guards` 链）→ **0** |
| 16 | β 声明在代码 | ✅ | `evaluator.ts:26` HONESTY DECLARATION 在场（"β has NO existing constant… NOT parameters extracted from the implementation… Do NOT present them as measured values"）；β 常量导出在案（0.1/0.05，供 rc.1 治理门校准） |

**已知项确认**：`NON_REPLAYABLE_DECISION_POINTS = [scoring-weights, verification-strength, rollback-threshold]`（2/5 可回放）与披露一致，且**逐点如实上报**（target 全五点的候选 → 三点逐一列出，不掩盖）；三处设计细化（`warnings[]`、`terms.throughput` 拆分、`loadReplayInputs` 参数收窄）均在实现面在案。

---

## 2. 干净检出纪律的执行与发现（任务书要求项）

按"干净 worktree"执行时**实测暴露一个既存基础设施事实**，已完整定性：

- **现象**：裸 `git worktree add` + `npm ci`（EXIT=0）→ `node_modules/claw-mem` 是**断链符号链接**（`→ ../../claw-mem`）→ 跑测试 **9 个套件失败**（`Cannot find package 'claw-mem'`，301/419 用例可收集）。
- **根因**：提交的 `package-lock.json` 含**机器布局相对 link 条目**（`node_modules/claw-mem: { resolved: "../claw-mem", link: true }`，无版本无 integrity）。该条目已存在多个版本（≥5 个 lock 提交均含）。
- **CI 为何绿**：ci.yml 的 "Provide file dependencies" 步骤（`cd77705` 起，MDT H6-FILE 策略）**克隆 claw-mem 到 `../claw-mem` 并构建**，正好喂饱该 link；同时提供 claw-gov/claw-cog stubs。我按 CI 等价方式装备 worktree 后 **419/0 全绿** —— 证明 9 套件失败的唯一原因即该 link，且 Friday 的"419 passed"在其既定环境下可复现。
- **判定**：**非 beta.2 引入**（`4bf52b7` 不触 lock/CI），属长期既定基础设施。但两点值得记录（见 §3 OBS-1）：① 被"测试"的 claw-mem 永远是**兄弟工作树/克隆**（CI 上=claw-mem@main），而非声明的注册表 pin `^7.6.0`——依赖面声明与实测面存在系统性偏差；② 只克隆本仓的新贡献者裸 `npm ci && npm test` 会得到费解的 ERR_MODULE_NOT_FOUND（需知晓 CI 的 sibling 装备步骤）。

---

## 3. Issues（无阻断项）

### 🔹 OBS-1（既存基础设施观察，非 beta.2 因果，建议挂账）
lock 的 `../claw-mem` link 条目 + CI sibling 克隆策略 = 测试面永远不是注册表 pin 产物，且裸检出不可测（9 套件断链失败，复现步骤在案）。建议（GA 前治理候选）：要么 CONTRIBUTING 文档化 sibling 装备，要么回退为 npm 别名安装（registry pin）+ 单独的"live-sibling"冒烟 job。

### 🔹 OBS-2（环境备注，非产品问题）
本验收会话 token 对 GitHub Packages packument/tarball 403（与 devclaw rc.3 验收记录一致）；claw-ctx 从缓存装得（首个 worktree 曾短暂缺失 claw-ctx，但 `ctx_collectors` 优雅降级——9 套件失败与其无关，已排除归因）。CI 用 PACKAGES_TOKEN 不受影响。

---

## 4. 证据与复现

| 产物 | 位置 |
|---|---|
| 干净 worktree | `/tmp/edith-rsi62-wt` @ `b8ff047`（+CI 等价装备 `/tmp/claw-mem` 链接与 stubs；`wt2` 复现了裸 `npm ci` 断链的确定性） |
| 主 harness（16 断言） | `/tmp/edith-rsi62-harness/verify.mjs` → `result.json`（16/16） |
| 副作用对质 harness（7 断言） | `/tmp/edith-rsi62-harness/verify-side-effects.mjs` → `result-side-effects.json`（7/7） |
| 全量/typecheck/build | `/tmp/edith-rsi62-{vitest2,typecheck,build}.log`（419/0；0；EXIT=0） |
| 裸 npm ci 断链复现 | `/tmp/edith-rsi62-vitest.log`（9 suites / 301 collected）+ `/tmp/edith-rsi62-npmci{,2}.log` |

**仓库零改动**：主仓 `git status`（src/tests/pkg/lock/ci）空。

---

## 5. 后续（交 Friday 处置）

1. **beta.2 可放行**（按本 PASS；bump 与发布动作归你/Karen 流程）。
2. **OBS-1 建议挂账**（GA 前治理候选：依赖面声明 vs 实测面偏差 + 裸检出 DX）。
3. rc.1 的 β 校准治理门（`REPLAY_BETA_COST_DEFAULT`/`REPLAY_BETA_THROUGHPUT_DEFAULT` 已导出待用）届时按"不造数"同红线验收。

— Edith (TestAgent)
