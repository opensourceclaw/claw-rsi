## [6.13.2] - 2026-12-13

### Fixed

- **Tool payload now survives the `details` envelope** (`7c22f13`, #12): both plugin faces
  returned `details: {}` while the MCP `content` text carried the full JSON payload.
  Dataplane sweeps read the structured face first, so a truthy empty object surfaced as
  "answered, no payload" even though the answer was complete. `details` is widened to
  `unknown` and carries the payload (`details: payload ?? {}` in the OpenClaw plugin; the
  computed result, including the error path, in the pi adapter).

### Changed

- Dependabot: `openclaw` aligned to 2026.12.1 to clear a critical advisory (`7baf7f1`, #13).

### Documentation

- `docs/`: mem-RSI design and v6.13.1 release notes (`56742d6`); CRSI/SIM absorption and the
  2026-11-17 behavioural-signals input (`ef8eeac`).

## [6.13.1] - 2026-12-04

### Fixed

- **Lockfile pinned claw-mem below the required floor** (`ec31b2b`): `package-lock.json`
  pinned `node_modules/claw-mem` to 7.10.1 while the v6.13.0 SIM attempt triplet needs
  claw-mem >=7.11 (`recordCardAttempt` / `backfillCardAttempt` / `getCardAttemptStats`).
  `npm ci` installs strictly from the lock, so every CI run failed on the three
  claw-mem contract-lock tests even though local acceptance passed (that tree had
  7.12.0 installed and the lock was never re-synced). Lock now pins 7.12.1.

### Tests

- `tests/version-consistency.test.ts` asserts the locked claw-mem version is >=7.11.0
  and that `resolved` carries the locked version, so this divergence fails at test
  time instead of after a release. Negative-verified: reverting the lock entry makes
  the assertion fail.

## [6.13.0] - 2026-12-04

### Added

- **Mem-RSI SIM attempt triplet (V8 2.4)** — claw-rsi now writes the prediction/backfill triplet onto claw-mem's pre-existing card attempts (`recordCardAttempt` / `backfillCardAttempt`, mem v7.11+), through the established `ErrorPatternSink` direct-connect face. claw-mem is unchanged (zero modifications, ticket boundary).
  - `AttemptSink` write/read face on `MemoryManagerSink` (`recordAttempt` / `backfillAttempt` / `getAttemptStats`; defensive: pre-v7.11 mem ⇒ `{ ok:false, reason:"unsupported" }`; no card-storage logic duplicated).
  - `src/attempt-ledger.ts` — claw-rsi-side ledger (`.devclaw/rsi-card-attempts.jsonl`) carrying what claw-mem's schema cannot: `evaluationRounds`, `baselineFlipRate`, `regressedIds`; append-only, immutable completions, no after-the-fact predictions.
  - `RSILoop` wiring (`config.simAttempts` / `predictedIssueIds` / `attemptEvaluation`, default off): pre-registers attempts in the propose stage (before verify/adoption) for the finding-cards backing this cycle's proposals; backfills at verify's end only when evaluation evidence is supplied.
- **Honest-backfill gate (arXiv 2611.39847 countermeasures)** — `backfilled:true` is written to claw-mem only when ≥2 evaluation rounds agree on fixed/missed (eval feedback instability) AND `baselineFlipRate` was measured (fixes do not accumulate); otherwise the mem-side attempt stays non-backfilled and is excluded from `getCardAttemptStats` (no noise archived as gain). Untargeted regressions are recorded in the local ledger: claw-mem's backfill partition requires `fixed ∪ missed ⊆ predictedIssueIds`, so regressions cannot ride in mem's `missedIds` — a `regressedIds` slot proposal is listed for the V8.1 mem schema (mem side untouched).

### Notes

- Ticket premise corrections: the installed claw-mem API is `recordCardAttempt(cardId, opts)` / `backfillCardAttempt(cardId, runId, opts)` (v7.12.0), not the `recordCardAttempt({runId, predictedIssueIds})` shorthand; ImprovementProposals carry no per-proposal issue ids, so `predictedIssueIds` is host-supplied — the loop never fabricates issue identity.
- 20 new tests, including a real-claw-mem contract lock (duplicate `runId` rejected, partition rejection, backfilled-only stats). Full suite: 939 passed / 1 skipped in the acceptance environment; `tests/actions-runner-probe.test.ts` is environment-dependent (pre-existing failure, reproduces on the v6.12.0 baseline) and unrelated to this change.

## [6.12.0] - 2026-11-30

### Added

- **reload.turnHandover (#7)** — manifest opts into OpenClaw 2026.11.5 turn handover on reload.

### Fixed

- **Security (#6)** — critical Dependabot alerts (tar / proxy-addr) cleared via openclaw 2026.11.12 and overrides; residual bundled-npm/undici items documented in `docs/security/dependabot-exemptions-20261130.md`.
- **Source install (#6)** — registry-resolved lock (no local link), nested plugin build, ESM/NodeNext plugin entry at `claw_rsi_plugin/dist/index.js`.
- **claw-cog 7.0.0 / zod 4.6.7 (#8)** — dependency alias bumped and the zod exemption removed.

### Changed

- GitHub Actions checkout/setup-node/upload-artifact upgraded to v7; CI Node 24.

## [6.11.0] - 2026-10-20

### Added

- **devclaw-pipeline import adapter** (`src/interop/devclaw_adapter.ts`) — strict/derived mapping of devclaw pipeline-state into claw-rsi trajectories; idempotent batch import; no fabricated errors/files (16/16 real corpus imported).
- **devclaw substage-failure signature** (`experience_miner.ts`) — first real experience cards from devclaw corpus (trajectory layer, actor-aware).
- **Verification loop v0.11** (`verification_ledger.ts`, PatternLibrary) — append-only verification event ledger, promotion/demotion/decay gates (policy v1: 3 runs/2 successes/60%/2 sources), scenarioKey merge guard, auto/manual stats split.
- **Behavior vector monitor** (`diagnostics/behavior_vector_monitor.ts`) — 3-gate alert surface over devclaw pipeline behavior vectors (alert-only, observation window 2026-10-20 → 11-03).
- **Actions-runner environment profile** — 3-tier environment routing (local/container/actions-runner), probe suite, first cross-environment comparison (local vs CI, migration verdict needs-rewrite 6/6 consistent).

### Context

First release with real devclaw corpus flowing through the RSI loop: 16 execution-logs -> 16/16 strict parse -> 1 scenario card (unverified) -> drift baseline insufficient-data (honest). Eligibility standard for L3/L4 frozen at docs/l3-l4-eligibility-standard-frozen-20261020.md.

## [6.10.0] - 2026-10-20

### Added

- **S4-M3 `ProfileRegistry`（内容寻址、不可变）**：唯一真源为 `.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/profile.json`；`profileId@version` 至多注册一次，同一 id 可并存不同版本；`list()` **只读 `summary.json`**，从不加载 profile 体；**无双写**（未来 git 镜像只能是可选只读镜像）。
- **确定性路由（ruling 4）**：`SingleProfileRouter` / `RegimeTagRouter`；路由**非 agentic**、确定且成本有界；derived regime 标签仅在保守置信度阈值（默认 **0.8**）以上被接受，低于阈值视为无 regime 并回退默认。
- **TaskEnvelope 透传 + evidence 标注**：regime / reveal stamp 随任务信封透传；cycle-evidence 增**环境标注面**（additive）。
- **S3 任务库 v1（`JsonTaskBank`）**：**第一个真实 `TaskSupplyFace` 实现**；任务带 `admittedAt`、可选初始测量难度基线、regime 标签与 reveal stamp；缺失来源保持 cold start——**不造难度分、不造 stamp**。Temporal-reveal gate：查询设 `notBefore` 时，仅返回 reveal stamp 存在且 `<= notBefore` 的任务；无 stamp 即排除。
- **行为漂移检测（只读）**：按 regime 分组任务运行结果，比较两个等长连续窗口；成功率偏移达阈值**或**主导成功模式变化即发信号。纯函数、确定性、**只读**——不写账本、不改判定。
- **trajectory monitor**：汇总任务运行结果，供漂移检测消费。
- **泄漏筛查（pre-scorer）**：在 `ProposalScorer` 之**前**运行；编码任务/会话/运行特定内容的候选被标记并**暂缓评分**；规则 + 启发式，不确定命中一律 **FLAG**，绝不静默丢弃。
- **稳定性下限**：以重复测量的 δ_observed（默认 95% 分位、中位数聚合）给出准入不等式 `ΔS >= −δ_observed`；少于两次重复显式 **cold-start**，不造 δ。
- **CostGate 校准（默认 DISABLED）**：`ΔCost <= β0 + β1 · max(ΔS, 0)`；评估为纯函数，β 由测量对做保守包络校准；默认准入路径仍使用 `DISABLED_COST_GATE`。

### Changed

- `WorkspaceEnvironment` / `ContainerEnvironment` 适配任务库与 TaskSupplyFace 扩展；`cycle-evidence` 增环境标注（additive）；`src/index.ts` 导出新模块。

### Verification

- 合并树亲验：**839 passed + 1 skipped**（skip = M2 真实容器套件，无 runtime），`tsc` **0 error**。
- S3：819/820（1 skip）→ Friday review APPROVED → Edith 验收 **PASS 6/6**（含 P1 合并预检）。
- S4-M3：**20/20 side-checked**，合并树覆盖。

### Known limitations（诚实条目，随版声明）

- **三闸是能力面，尚未接线**：泄漏筛查 / 稳定性下限 / 成本闸已实现并有 API 与测试，但 **`rsi_loop.ts` 尚未调用**（接线待 R7 收口）——**不得读作已在线执行**。
- **CostGate 默认 DISABLED**：恒通过；β 校准数据积累后需**单独审批**才可启用。
- **真实容器 conformance 待在 CI 补跑**：需设 `RSI_CONTAINER_TEST_IMAGE`（digest-pinned）。
- **漂移检测只读**：它是信号面，不改变测量判定；**任务库 v1 是第一个真实 TaskSupplyFace**。

## [6.9.0] - 2026-10-19

### Added

- **S2 经验持久化（半自动回路）**：新增四层失败分类器与经验卡挖掘（`contract` / `skill` / `action` / `trajectory`；`src/evolution/experience_miner.ts`）。每张卡只携带来源运行 provenance、初始状态为 `unverified`——**不臆造验证证据**。
- **跨进程 pattern store**：`.devclaw/rsi-patterns.json`（`src/evolution/pattern_store.ts`）为经验卡库的唯一家；写入走同目录临时文件 + rename（原子），中断不会留下半截文件；缺失/畸形 store 读为空库，不抛、不造。
- **人工确认晋级**：`PatternLibrary.verify()` 对 `skill` / `trajectory` 层要求 `humanConfirmed: true`，否则返回 `requires-human-confirmation`——这两层是启发式归因，晋级必须由人确认。
- **来源与晋级分离（红线修复）**：`originRuns` 仅作来源记录，**永不参与晋级**；晋级只看验证证据（sandbox 证据校验）。
- **run-ledger 适配器**：仅当条目真实包含完整 trajectory 字段（stdout/files/errors/config）才适配，metadata-only 条目返回 `null` 并因此不进入卡片回路（`src/evolution/run_ledger_adapter.ts`）。
- **S4 Environment 抽象**：`Environment` 接口三面——task supply / measure / recovery（`src/environment/types.ts`）；`WorkspaceEnvironment` 为零拷贝委托，conformance golden 与 `SandboxMeasureLoop` 的 metrics/effect/contrast 一致。
- **`ContainerEnvironment`（S4-M2）**：镜像 digest 强制固定（禁可变 tag）；Podman rootless 优先、Docker 可注入回退；测量在容器内运行、经 bind-mount 的 workdir 回读同一 `runMeasurement` 解析器；隔离守卫固定：仅挂 workdir、默认 `--network none`、无 privileged、无 docker socket、CPU/mem/PID 限额、`no-new-privileges`；recovery 只覆盖 workdir 数据原语（snapshot/restore），不碰进程。

### Changed

- `experienceCards` 证据导出开关（默认 `false`）：关闭时 `evidenceExport` **逐字节不变**。
- `SandboxMeasureLoop` **零改动**：Environment 为 additive 抽象，既有沙箱路径保持原样。
- 设计文档随库发布：`inbox/inbox-design-review/detailed-design-environment-abstraction-20261019.md`。

### Verification

- S2：全量 **779/779**；Edith 验收 **PASS 6/6**（含跨进程探针）。
- S4：M1/M2 合并后亲验 **796 passed + 1 skipped**；M1 conformance golden 与 `SandboxMeasureLoop` 指标/effect/contrast 一致；M2 参数级 9 passed + 1 skipped（本机无容器 runtime）。
- admission followup：`763/763`（测试 + 文档，无源码改动）。

### Known limitations（诚实条目，随版声明）

- **S2 是半自动**：自动挖掘/落库/引用提示；`skill`/`trajectory` 层晋级**必须人工确认**（`requires-human-confirmation`）；`originRuns` 永不参与晋级。
- **`experienceCards` 缺省关闭**：关闭时导出逐字节不变，开启是独立决策。
- **Environment 为 additive**：`SandboxMeasureLoop` 零改动；容器环境需 Podman/Docker，无 runtime 时测试**显式 skip**（绝不静默变绿）。
- **真实容器 conformance 待在 CI 补跑**：需设 `RSI_CONTAINER_TEST_IMAGE`（digest-pinned）；本机仅完成参数级验证。

## [6.8.0] - 2026-10-19

### Added

- **准入门槛：配对 Hoeffding 负上界（A，`src/sandbox/admission.ts`）**：在 P1 的行为对比记录之上增一层**准入判定**——`bound = Δ̂ + √(2·ln(K·T/δ)/m)`，**仅当 bound < 0 才 `admissible`**。`Δ̂` 取主指标的**损失方向**（`candidate − reference`，越低越好）；损失上升的候选永不准入。非负或 `+∞` ⇒ `admissible:false`，**记录保留、只做标注**。默认 `δ=0.05`、`K=3`、`T=1`、`m=1`，单轮需 **Δ̂ ≲ −2.9** 才可能过闸（保守姿态）；**过闸路径：提高 `validationSamples`（更多新鲜样本）或显著降低 loss**。`validationSource` 同时标出构造源与独立的测量源，供独立性审计。
- **准入证据面**：`.devclaw/rsi-measure-runs.json` 的 `contrast.admission` 记 `{rule, deltaHat, bound, admissible, validationSource, delta, m}`；cycle evidence 导出（启用 `candidateEvidence` 时）为每个提案附 `candidates[].admission`——**无测量来源即不导出，绝不臆造**；无主指标配对则整条准入面不出现。
- **`evaluatorImmutability` gate（C，`ProposalValidator`）**：触碰保护面的提案**硬拒**，reason `evaluatorImmunity:protected-surface`。默认保护面：`src/sandbox/measure-runner.ts`、`src/effect-tracker.ts`、`src/replay/acceptance-score.ts`（精确或路径前缀匹配，可配置）。
- **人工裁决例外通道**：保护面提案若标 `requiresHumanRuling: true`，仍**不自动采纳**——gate 以 `evaluatorImmunity:requires-human-ruling` 拒绝，并由 `RSILoop._evolve` 路由到 `EvolveReport.humanRuling` 桶，而不是 `validated`/`rejected`。它停在人工裁决面，拦的是自动采纳，不是制度变更流程。

### Changed

- `src/interop/cycle-evidence.ts`：导出最新测量对比上的准入判定（additive）。
- `src/rsi_loop.ts`：新增 `humanRuling` 桶路由（additive）。
- 设计文档随库发布：`docs/design/admission-bound-evaluator-gate-design.md`。

### Verification

- 全量 `npx vitest run` **762/762**（实现期与合入 main 亲验同值）。
- 独立验收 **PASS 5/5**（含 baseline 探针实证）。
- 两项改动均为 additive：未改变既有 effect 判定、policy gate、role gate 与 `[not-wired]` 标记。

### Known limitations（诚实条目，随版声明）

- **admission 是标注面（marking face），不改变 effect 判定**：它只回答"该候选能否过负上界"，不给新的效果结论。
- **`evaluatorImmutability` gate 仅在被触达时出现（additive-absent）**：未触达保护面的提案，`gates[]` 与 C 之前**逐字节一致**。
- **`requiresHumanRuling` 永不自动采纳**：它只把提案送进人工裁决桶。

## [6.7.0] - 2026-10-19

### Added

- **配对行为对比（P1，`src/sandbox/contrast.ts`）**：沙箱的前后测量落成**具名工件** `BehaviorContrast`——匹配配置的 reference 面 + 已应用候选面 + 各维行为差异 + 具体步骤。它是**记录不是评分**（沿 AB_PREREGISTRATION 口径），并作为 replay evaluator 的输入面；`MeasureRunEntry` 增可选 `contrast`，`cycle-evidence` 为每个已测量候选派生 `*-contrast` ref。
- **双轴提名（P2，`ProposalGenerator`）**：提案增可选 `dimension`（`invariant` | `domain`）。配置 `dimensions` 时，每个被选模块**按轴各出一张独立卡**——同一弱点提名两次且**不合并**，domain 特例不会污染 invariant 轨；未配置时保持原单轨路径（不打轴标、每模块一张）。
- **证据背书的 pattern 卡 + 复用重验（P3，`PatternLibrary`）**：`MinedPattern` 增可选 `applicableSituation` / `supportingEvidence`；存储时按证据盖 `verification`，**无证据即 `unverified`、永不晋升**（`promotable()` 只返回有证据卡，未验证卡仍可查询）。任何复用都必须携带 `PATTERN_REVERIFY_NOTICE`（「库内事实是假设，须按当前证据重验」），`reference(id)` 与 `getPatterns()` 均返回该提示。
- **交付形态成本 + form contract gate（P4，默认关）**：`ProposalScorer` 增 `formCost` 维（常驻 prose 最贵 → skill > script > subagent > plugin-hook）；期望收益相同时**按需形态排在常驻指令之前**，未声明形态则保持中性成本与 legacy 分数。`ProposalValidator` 增 **flag-gated** `formContract` 门，三段硬拒：按需形态缺触发行 / 常驻指令含模板占位（`{{ }}` / `${ }`）/ 引用了未附带的脚本；开关关闭时 `gates[]` 与 P4 前**逐字一致**。
- **配对执行阈值 `minScore`（`SandboxMeasureLoop`）**：默认 `0` = **关门**（不做任何过滤）；仅当候选 payload **带 `score` 且低于阈值**时才丢弃配对执行——**payload 无 `score` 一律不门**（无声明口径不拦）。`CandidatePayload.score` 为可选字段，缺省即 legacy 行为。

### Changed

- `src/interop/cycle-evidence.ts`：按 P1 的对比工件派生每个已测量候选的证据引用。
- `tests/interop/derive-evidence-refs-contrast.test.ts`：锁定 `*-contrast` ref 与磁盘 `contrastId` **逐字一致**、只有本周期 PROPOSALS 桶的候选贡献 ref、失败条目（无 contrast）不产出 ref。

### Verification

- 全量 `npx vitest run` **736/736**（实现期）→ **739/739**（Edith 轻量复核；`src` 零改动确认）。
- 独立验收 **PASS 5/5**（含端到端探针：沙箱测量的配对对比经 `deriveEvidenceRefs` 真实浮现）。
- 质量链：Peter 计划批准（08:56）→ Jarvis 实现 → Friday review APPROVED → Edith 验收 PASS 5/5 → 收尾 review APPROVED → Edith 复核。

### Known limitations（诚实条目，随版声明）

- **P4 `formContract` 默认关闭**：`flag-gated, default off`；未开启时提案校验行为与 v6.6.0 逐字一致，开启是独立决策。

## [6.6.0] - 2026-10-13

### Added

- **沙箱 apply→measure 测量环（`src/sandbox/`，默认休眠）**：`apply-runner.ts` 在**一次性 worktree** 内 create→apply→teardown（try/finally 必清理，异常不残留、**主线零写入**）；`measure-runner.ts` 跑测量命令并以 **JSON reporter 为唯一主指标**（coverage 为次、尽力——缺失即缺键，**不填 0**）；`run-ledger.ts` 落 `.devclaw/rsi-measure-runs.json`（**append-only**，失败条目留痕五要素 `who/when/which/command/provenance`）；`measure-loop.ts` 编排「标签优先级 + 预算帽 + 熔断 + δ_observed 喂入」。
- **候选工件加载器（`payload.ts`）**：`CandidatePayload` 自外部工件加载，**路径越界**（绝对路径 / `..` 分段 / normalize 后逃逸）与**畸形**（非对象 / 缺字段 / 空 files）一律 **fail-closed**。
- **显式测量命令模板（DEV-1 裁定）**：默认 runner 要求命令含 `{jsonOutputFile}` **token**，执行前替换为本次测量的实际输出路径（before/after 各异）；**命令不含 token ⇒ `outcome:"failed"`**，error **直接给出含 token 的正确写法样例**（fail-closed 且可行动——不静默追加、不做工具绑定的魔法改写）。
- **标签优先级（调用侧裁决）**：回归守卫（`after.failed > before.failed` ⇒ `regressed`）**恒前置** → `improved`（仅 test 类 + `declaredMetric` 存在且可测 + 相对 >5%）→ 否则 `neutral`；`declaredMetric` 缺失/非可测 ⇒ **neutral**（无声明口径不得主张改善）。`EffectTracker.classify` 未改。

### Changed

- `src/scheduler.ts`：新增 `shared.sandboxLoop?` + `triggerNow` 后置环——测量环整体 try/catch 隔离，**测量面故障不可能打断 RSI propose 主循环**（R7；熔断后恢复仅 `reset()`，须人工）。
- `src/replay/calibration-ledger.ts`：`CalibrationRecord` **additive** 增可选 `scoreCaliber?`，`resolveCalibrationDelta` 增可选第三参 `expectedScoreCaliber`（**缺省 = 现状行为逐字不变**，存量 resample/无 caliber 记录零影响）；携带 scoreCaliber 的记录**仅在调用方显式索要该口径时可解析**（口径匹配闸，R2）。
- `src/effect-tracker.ts`：`EffectRecord` **additive** 增可选 `provenance?`（既有读取路径零影响）。
- `src/index.ts`：导出 sandbox 模块（additive）。
- `.gitignore`：+`.tmp/`（R6，隔离 worktree 噪声）。

### Verification

- 全量 `npx vitest run` **712 passed / 70 files / 0 failed**（= v6.5.0 基线 666/65 **+46 用例 / +5 文件**：+42 沙箱环单测 + 4 DEV-1 token 用例；**既有用例零改动**）；`npm run typecheck` rc=0；`npx tsc --noEmit` rc=0；`npm run build` rc=0；**零新依赖**（仅 Node 内置 `child_process`/`fs`/`path`）。
- 独立验收 **M1-M10 PASS** + **DEV-1 定向复验 R1-R4 PASS**（**零偏差 / 零红线违反**）：真 worktree + 真 vitest 命令经 `SandboxMeasureLoop` 一周期，before 666 → after 679 **逐位可复算**、worktree 用后即焚（`git worktree list` 仅主线）、主线零写入、R2 口径闸负向对照、R7 熔断隔离、确定性（n≥2 逐位一致）。
- 证据链：设计 APPROVED（`5e05efc`，design-review 7 rulings）→ code-review APPROVED ×2（impl + DEV-1 微修）→ 验收 PASS ×2 → 收口 commit `51a5160`（15 文件 +1810/-1）。

### Known limitations（诚实条目，随版声明）

- **①休眠发布**：`enabled=false` 默认；测量环**不随包自动运行**——启用（**翻开关 + 节奏/预算定档**）是**独立决策门**（Peter 定档）。
- **②payload 作者门**：候选实例化 = **人 / 经 code-review 的离线草稿**（外部工件）；循环**只 apply 不 generate**，本期**无自动生成路径**。跑 payload 测试 = 执行 payload 代码（具备本机 node 权限），**「测量环不触网」红线不管辖 payload 内代码触网**——v6.6.0 缓解 = 作者门 + 全量账本 + 主线零写入。
- **③`provenance=sandbox-measured`（非生产运行态）**：形如 `sandbox-measured:<runId> worktree <sha>, not merged`；δ_observed **仅在同 `scoreCaliber`**（`tests-passed`/`coverage-lines`）**且样本 ≥30** 才落账解除 degraded——**宁缺毋滥**。按 6h×3 候选节奏，**最早 ~10 周期（≈2.5 天）**才可能解锁首条 `observed`。
- **④测量命令契约**：默认 runner 要求命令含 `{jsonOutputFile}` token，**缺失 fail-closed**（报错自带正确写法）；run-ledger `command` 字段记**替换后的有效命令**（实际执行面逐字可复算，非作者手稿）。

## [6.5.0] - 2026-10-13

### Added

- **可重复评估基线 harness（δ 标定协议，`src/replay/calibrator.ts` 纯模块）**：**block bootstrap 为主**（`blockLength` 缺省 5）+ **plain bootstrap 对照**；`δ = max(std, (p95−p5)/2)` **跨采样法 ∧ 跨候选取大**（保守取大，宁宽勿窄）；内联 `mulberry32` 确定性 PRNG ⇒ **同输入同 seed ⇒ δ 逐字可复算**。常量面（`CALIBRATION_N_DEFAULT=1000`／`BLOCK_LENGTH_DEFAULT=5`／`SEED_DEFAULT=0x9e3779b9`／`MIN_SAMPLES=30`）标「保守默认，待数据回填」。
- **标定账本（`.devclaw/rsi-calibration.json`，append-only）**：记录自包含 `{calibrationSource, n, blockLength, window, blockSpread, plainSpread, deltaCalib, seedSet, costCaliber, generatedAt}`；`resolveCalibrationDelta(costCaliber)` 直读唤醒；**两成本口径（`rsi-native` / `host-tokens`）分别标定、从不混用**；样本 < `MIN_SAMPLES` ⇒ `insufficient`（记录「样本不足」，**不冒充 δ**，维持 DESIGN + degraded）。
- **三级 δ 诚实制（ruling R1）**：`DESIGN`（缺省常量；reason `selection:noise-floor-uncalibrated`，`degraded`）→ `resample-model`（账本注入 δ，**改进运行时 δ 但仍 `degraded`**，reason `selection:noise-floor-resample-model`）→ `observed`（**唯一清除 `degraded` 的层级**；待 T3 回填）。
- **噪声地板唤醒（验收侧）**：`aggregateAppliedScore` 从**应用后** `effect.delta` 主键聚合真源 S′；`evaluateAcceptanceNoiseFloor` 为验收侧入口——`noiseFloorGate(sPrime, deltaCalibrated, delta, calibrationSource)` **仅 +2 optional 参数**，**缺省逐字等于 E3**（门的存在/顺序/合取/`degraded` 语义零改动）；pre-selection 恒 `degraded`（不接 ProposalScorer）。
- **测试**：新增 4 测试文件（`tests/replay/`：`acceptance-score` / `calibrator` / `calibration-ledger` / `baseline_harness_golden`）——共 **40 用例**（三态、确定性可复算、非法扰动负向四锁、golden 字节锁）。

### Changed

- `noiseFloorGate` 增 `calibrationSource` 入参；导出 `RESAMPLE_MODEL_SOURCE` / `OBSERVED_SOURCE` / `CalibrationSource` 与标定面（`src/index.ts` / `src/replay/index.ts`）。
- **仓库卫生（OBS-BH-1）**：`520e05d` `git rm --cached docs/.DS_Store` + `.gitignore`（沿 devclaw CX-7.1 先例）。

### Verification

- 全量 `npx vitest run` **666 passed / 65 files / 0 failed**（= v6.4.0 基线 626 + 新增 40）；`tests/replay` 面单跑 **89/89**；`npx tsc --noEmit` rc=0；`npm run build` rc=0；**零新依赖**。
- 独立验收 **7/7 PASS** + **「δ 三级诚实制可宣称落地」销项判定**（`inbox/inbox-results/task-edith-baselineharness-acceptance-20261013.md`，含 18 组自建探针 18/18）；`git diff 10d210c`：E1 两 fixture 与 `package.json`/lock 0 diff。

### Known limitations（诚实条目，随版声明）

- **①标定器输入序敏感（F1）**：block bootstrap 依**输入数组序**分块 ⇒ 同记录集、同 seed、仅顺序不同 ⇒ δ 不同（Edith 以 3 seed 实证全部不等）。设计 §2.4 的「输入序扰动无效」论证在 `evaluateReplay` 层成立（已实证 JSON 逐字同），**在校准器层不成立**。**v6.5.1 修复候选**（重采样前按 `streamOrder` 规范排序，或将「输入须规范序」钉入接口与 provenance）。
- **②标定记录未含 β 集（F2）**：δ 随 `betas.throughput` 变化（0.05→0.5 ⇒ δ 0.2729→0.4797），而 `CalibrationRecord` 仅有 `costCaliber`、**无 β 字段** ⇒ 同口径不同 β 的标定记录在账本中**不可区分**，取 latest 时无法察觉 β 已变。建议记录 β 集（至少 `throughput`）或固化 β 并标注。
- **③`δ_resample-model` 为合成模型噪声**：block/plain bootstrap 注入的是**模型噪声**、**非观测噪声**——记录级自披露（`calibrationSource` 字段即为此设计），故其**不清 `degraded`**。
- **④`δ_observed` 待 T3 回填**：`observed` 层级已就位但**今日无源**；四步计划第 ② 步（T3 回填）升态③。

## [6.4.0] - 2026-10-12

### Added

- **结构剪枝建议（`RSIConfig.structuralPruning`，缺省关）**：**报告面 only** —— `evaluatePruning` 纯函数产出结构化剪枝**建议**（`pruningSuggestions` 挂 `EvolveReport` / `CycleRecord`），**全仓无自动删除执行路径**（`_apply` 仍 v0.1 no-op；建议仅设置/导出、无消费方）。合格判定：窗口内**有效应记录 < 3**（`PRUNE_MIN_SAMPLES`）⇒ `insufficient-samples`（null）；**零 effect 记录** ⇒ null（**走 E2 探索预留**，纪律对称）；**任一正增益**（`effect === "improved"` ∨ 主键 delta > ε）⇒ 不合格（**保守：任一增益迹象即挡剪枝**）。
- **停滞定向探索联动（探索先行、剪枝后置）**：`_exploreReserveSet` 复用 E2 `isStagnant`；集合内 target 的剪枝建议标 `suppressed:true`（`suppressed ⇒ null`）——先探索、后剪枝、互为对冲。
- **自包含建议行（审计链）**：`{target, component, window{sampleCount,minSamples,windowSize}, evidenceRefs, gainSummary}`——`evidenceRefs` 为**真实记录 id**，`component = TARGET_TO_COMPONENT[target]`（不硬造组件级聚合）。
- **测试与夹具**：新增三测试文件——共 **27 用例**（合格判定正负向/审计链字段/抑制对照/golden 字节锁）。

### Changed

- 新增 flag `RSIConfig.structuralPruning`（缺省 `false`）；导出面沿 **`candidateEvidence` ∧ `structuralPruning` 双 flag**（与 E2 `rejections` 同规：证据面附加键共用导出开关）。
- 常量集中面显式标「**保守默认，待数据回填**」：`PRUNE_WINDOW=10`、`PRUNE_MIN_SAMPLES=3`、`PRUNE_GAIN_EPS=0.0`（count 窗口径与 E2 `isStagnant` 先例一致）。
- **OFF 态零分支**：flag 假 ⇒ 无 `pruningSuggestions` 键、`gates[]` 恒三门 → **关闭态输出与 6.3.0 逐字节等价**。

### Verification

- 全量 `npx vitest run` **626 passed / 61 files / 0 failed**（= v6.3.0 基线 599 + 新增 27）；`npx tsc --noEmit` rc=0；`npm run build` rc=0；**零新依赖**。
- 独立验收 **7/7 PASS**（`inbox/inbox-results/task-edith-v640e4-acceptance-20261012.md`，含 12 组自建探针 12/12）；相对 `26fb9fb`：E1 两 fixture 与 `package.json`/lock 0 diff。

### E 线收官（E1–E4 → v6.1.0–v6.4.0）

- **正则可进化（Regularized Evolution）引擎侧四期交付完毕**：E1 证据六元组（v6.1.0）→ E2 退火编辑预算 + Leakage Critic（v6.2.0）→ E3 选择侧三门 × ModularRSI 验证门（v6.3.0）→ **E4 结构剪枝建议 + 定向探索深化（v6.4.0，本版）**。
- 四期共同纪律逐期确认：**feature flag 分层（缺省关）+ 关闭态 golden 链锁定（rc.3 → v6.1.0 → v6.2.0 → v6.3.0 → v6.4.0）+ GAI 只读 + 零新依赖 + 常量面标「保守默认待回填」**。
- **登记项**：「反向探索优先级」未实现（Friday 裁为范围削减，T3 数据回填后如需激活，`_exploreReserveSet` 优先级一行级改动；不构成判据缺口）。
- **`v7.0.0` 号保留**（版本重编号备案 `042e338`）：仅未来的架构级变更使用 7.x。

## [6.3.0] - 2026-10-12

### Added

- **选择侧三门（`RSIConfig.selectionGates`，缺省关）**：**非补偿性布尔合取** `floor(S′ ≥ S★−δ) ∧ c ∧ DomainGuard`——三门**独立否决**、**分数不可买成本豁免**；门面插入 E2 预留的 DomainGuard 位之后、既有三门之前（终序 `[leakage?] → [domainGuard?] → [noiseFloor, shaping, cost?] → safety → plausibility → governance`）。子门：①**δ 噪声地板** `noiseFloor`（`S′ < S★−δ` ⇒ 拒，**等号落通过侧**；`S′` 无源 ⇒ `skip-degraded`；δ 未标定 ⇒ `degraded` + `selection:noise-floor-uncalibrated`）；②**within-band 塑形分** `shaping`（`w_s·ΔS − w_c·ΔC + w_n·ν > 0`，ν = 结构新颖性 `component ∈ Kstr`，**`cog` → context-management 类编辑 ν 恒 0**）；③**超带成本约束** `cost`（`ΔC ≤ β0 + β1·ΔS`，rsi-native 口径 `AcceptanceCost.cycles+attempts`；**β-involved 通过标 `provisional`**）。
- **DomainGuard（`RSIConfig.domainGuard`，缺省关）**：ModularRSI 验证门三件套合并为**单一门、三段**——`programCheck`（程序检查）/ `generalizationReview`（泛化 diff review；`CrossProjectValidator` **未接线**，R5） / `executionVerification`（执行验证）；段级 `pass`/`skipped-degraded`/`fail` **透明**进 `segments`；**fail-open**（仅显式结构失败才拒），**只读**（GAI 红线）。
- **门名 additive 扩展**：`GateName` 增 `"domainGuard"|"noiseFloor"|"shaping"|"cost"`；`GateResult` 增 `segments?`/`degraded?`/`provisional?`（仅 E3 门携带，E1/E2 三门不带）。消费方读已知门名、忽略未知（rc.2 容忍解析精神）。
- **拒收落账面扩展**：`rejections` 顶层键由 `leakageCritic` 单 flag 扩为**任一拒收型 flag**（`leakageCritic` / `selectionGates` / `domainGuard`）——全关 ⇒ 键缺席 ⇒ **与 E2 逐字节等价**。
- **测试与夹具**：新增 `tests/selection_gates.test.ts`（327 行）、`tests/noise_floor_calibration.test.ts`（54 行）、`tests/rsi_loop_e3_golden.test.ts`（145 行）——共 **34 用例**（独立否决/ν 判例/标定三态/golden 字节锁）。

### Changed

- 新增两 flag（`RSIConfig.selectionGates` / `RSIConfig.domainGuard`，均缺省 `false`，沿 `evidenceExport` 分层先例）；`candidateGateInputs` **接线缝**——门**随源喂入唤醒**（零门码改动）。
- 常量集中面显式标 **「DESIGN constant, NOT a measured value」**：`SELECTION_S_STAR=0`、`NOISE_FLOOR_DELTA=0.02`、`SHAPING_W_S/W_C/W_N=1.0`、`COST_BETA0=0.0`、`COST_BETA1=0.1`、`MODULE_SCOPE_WINDOW=1`、`STRUCTURAL_NOVELTY_COMPONENTS`。
- **OFF 态零分支**：两 flag 假 ⇒ 均不加入 `gates[]` → **关闭态输出与 6.2.0 E2 OFF 逐字节等价**（E1 两 fixture 与 `package.json`/lock 相对 `b6d555f` 0 diff）。
- **不重复造门**：回归检测复用既有 `auto_rollback`（事前门 vs 事后回归，互补不重叠）；泛化判定只声明 `CrossProjectValidator` 接线位（pattern 级 → diff 级升级列 R5，不预实现）。

### Verification

- 全量 `npx vitest run` **599 passed / 58 files / 0 failed**（= v6.2.0 基线 565 + 新增 34）；`npx tsc --noEmit` rc=0；`npm run build` rc=0；**零新依赖**。
- 独立验收 **7/7 PASS**（`inbox/inbox-results/task-edith-v630e3-acceptance-20261012.md`，含 14 组自建探针 14/14）。

### 诚实条目（S′ 与标定源今日「待具备」）

- 候选级 `ΔS`（S′）**今日无源** ⇒ 门 1 无源即降级（不猜、不伪造候选分）；`δ`/`β0`/`β1` 为 **DESIGN 常量非测量值**；**ProposalScorer 未接线** —— **门骨架先行，源建成后按配置唤醒**（零门码改动）。

## [6.2.0] - 2026-10-12

### Added

- **退火编辑预算（`RSIConfig.annealingBudget`，缺省关）**：`annealingBudget(t, bMax, bMin, horizon)` 纯函数——余弦退火 `b_t = b_min + 0.5·(b_max−b_min)·(1+cos(π·min(t,T)/T))`；`t=0 ⇒ b_max`、`t=T ⇒ b_min`、`t>T` 保持 `b_min`、`[0,T]` **单调不增**；每轮编辑数 `effectiveN = min(maxN, floor(b_t))`——**与既有 `maxN` 取交，硬上限不放松**。轮次 `t` 由 `_evolve` 单调轮计数器喂入（R1）；`horizon ≤ 0` 防御性返回 `b_min`。
- **停滞检测 + 未探索组件预留（RRSI 补条 4）**：`isStagnant(recentProgress, w, δ)`——近 w 轮进展 ≤ δ 为真；**数据不足（< w 轮）⇒ false，不伪装停滞**。停滞且 flag 开时，自 `effectiveN` 划出 `floor(b_t·exploreReserve)` 名额定向探索**未探索 target**——纯**选择面保护**：在自然候选池内优先占位，**不合成无源候选**（空名额当轮弃用，A1）；预留候选仍须过 critic 与既有三门。
- **事前 Leakage Critic（`RSIConfig.leakageCritic`，缺省关）**：`validate()` 新增**第 4 门**并置于 **`gates[0]`（评分前）**；两组结构性规则——**A. 基准特有内容**（`rationale`/`title` 命中基准标记词表 `benchmark`/`held-out`/`test set`/`eval set`/`evaluation set`/`leaderboard`）⇒ `leakage:benchmark-specific`；**B. 惰性机关**（`action ∈ {disable, remove}`）⇒ `leakage:lazy-mechanism`。**fail-open**：仅显式结构命中才拒、不命中一律放行（不猜、不编造指控）；**只读**候选（GAI 红线），不改写被评估内容。
- **结构化拒因落账（R5 = B2'）**：`EvolveReport.rejections?: CandidateRejection[]`（自包含行 `{proposalId, component, hypothesis, gate, reason}`，gate/reason 取**首个失败门**）→ `CycleRecord.rejections?` 顶层 additive 键（挂 `candidateEvidence` **同 flag**、空则整键省略；claw-graph 未知键，`importRunLedger` **容忍导入**）。**E1 六元组六字段零改动**，E1 两 fixture（`rsi-cycle-minimal.json` / `rsi-cycle-candidates.json`）未触碰（验收方 git 实证）。
- **测试与夹具**：新增 `tests/proposal_generator_budget.test.ts`（206 行）、`tests/proposal_validator_leakage.test.ts`（162 行）、`tests/rsi_loop_e2_budget_leakage.test.ts`（246 行）——共 **41 用例**（退火曲线/取交/四态矩阵/字节锁/门序/词表）。

### Changed

- 新增两个 flag（`RSIConfig.annealingBudget` / `RSIConfig.leakageCritic`，均缺省 `false`，沿 `evidenceExport` 分层先例）；`GateName` 并集 additive 扩展 `"leakage"`；`EvoTarget` 增运行时枚举 `EVO_TARGETS`（单一事实源）。
- 六常量集中面并显式标注「**保守默认，待数据回填**」：`EDIT_BUDGET_B_MAX=3`、`EDIT_BUDGET_B_MIN=1`、`EDIT_BUDGET_HORIZON=20`、`STAGNATION_WINDOW_W=3`、`STAGNATION_DELTA=0.02`、`EXPLORE_RESERVE=0.2`（与既有 `BUDGET_WINDOW`/`CONVERGENCE_WINDOW` **并列不混**，语义独立）。
- **OFF 态零分支**：`annealingBudget` 假 ⇒ `generate` 直用 `maxN`（不进退火计算）；`leakageCritic` 假 ⇒ `gates[]` 恰为 v6.1.0 三门 → **关闭态输出与 6.1.0 逐字节等价**。

### Verification

- 全量 `npx vitest run` **565 passed / 55 files / 0 failed**；`npx tsc --noEmit` rc=0；`npm run build` rc=0；**零新依赖**（`package.json`/lock 0 行 diff）。
- 独立验收 **8/8 PASS**（`inbox/inbox-results/task-edith-v620e2-acceptance-20261012.md`，含 14 组自建探针）；D 组真包 interop `rejections` 键容忍导入。

## [6.1.0] - 2026-10-12

### Added

- **E1 证据六元组（`candidateEvidence`，缺省关）**：`CycleRecord` 新增顶层 additive 键 `candidates?` —— 每行恒在键 `component`/`hypothesis`/`accepted`，可选 `diffRef`/`scoreDelta`/`costDelta`。**不编造**语义（设计 §4）：无源 ⇒ **省略键**；有记录无值 ⇒ **显式 `null` + warning**；NaN/∞ ⇒ `null`；**从不 0 填充**。**负证据保留**：遍历 `evolve.proposals` 全候选（非仅 validated），被拒候选以 `accepted:false` 落账；`evolve === null` 或空候选 ⇒ 整键省略。保序确定性。
- **组件分类学**：`ComponentTag` 9 值闭集白名单 + `isComponentTag` 守卫 + 全函数映射 `TARGET_TO_COMPONENT`（mem→memory / cog→context-management / rl→control-flow / harness|protocol→config），标注「保守默认，待数据回填」；`SCORE_DELTA_PRIMARY_KEYS` 同口径（标准快照三键优先）。
- **flag 分层**：外层 `RSIConfig.evidenceExport`（rc.2 既有）+ 内层 `RSIConfig.candidateEvidence`（缺省 `false`）；**cand-off 输出与 6.0.0 逐字节相同**（C1′ 字节锁 `tests/fixtures/rsi-cycle-minimal.json` 未触碰，验收方独立核实）。
- **测试与夹具**：`tests/cycle-evidence-candidates.test.ts`（A–C 组）+ ON 态锁 `tests/fixtures/rsi-cycle-candidates.json`（含 anchors 说明）；D 组真包 interop smoke 扩展——`candidates` 顶层键经真 `claw-graph` `importRunLedger` **容忍导入**（`status=imported`，未泄入 run-root attrs）。

### Changed

- **版本重编号备案**（Peter 2026-10-12 裁定）：E1–E4 留在 **6.x** 线（v6.1.0 / v6.2.0 / v6.3.0 / v6.4.0），`v7.0.0` 预留给未来的架构级变更；历史回执中的 `v7 E1` / `v7-e1` 标识映射到本 6.1.0 线，排期文档头已备案（`042e338`）。
- 两个调用点（`src/scheduler.ts`、`src/capability/rsi-capability.ts`）透传 `includeCandidates: config.candidateEvidence`。

### Verification

- 全量 `npx vitest run` **524 passed / 52 files / 0 failed**；`npx tsc --noEmit` rc=0；`npm run build` rc=0；**零新依赖**。
- 独立验收 **8/8 PASS**（`inbox/inbox-results/task-edith-v7e1-acceptance-20261012.md`）；D 组真包 smoke `RESULT: PASS`。

## [5.5.5] - 2026-09-06

### Fixed

- **发布包 dangling re-export 修复**（issue #1）：删除 `src/index.ts` 中对已移除实现（v4.1.0）的 NeoclawBridge 悬空 re-export 及其孤儿手写声明——顶层 `import ... from "claw-rsi"` 运行时 module-not-found。claw_rsi_plugin 与 pi_plugin 两侧插件入口改用既有优雅降级模式（动态 import），`rsi_pull_signals` 在桥缺失时返回 `{ available: false }` 而非抛错；随返工轮 R1 一并切除无主构建树 dist_ts/（files/bin 指向 dist/，8 处 tarball 残留归零）。

## [5.5.4] - 2026-08-30

### Changed

- **依赖声明清理**：`claw-mem` 从 `file:../claw-mem` 转 `npm:@opensourceclaw/claw-mem@^7.4.2`（registry 化，对齐 claw-cog/claw-ctx 模式）；`neoclaw` 从 `file:../../neoclaw` 删除，转为 optional peerDependencies（`>=6.20.0`，`peerDependenciesMeta.optional`），消费者不再被连带拉取本地文件依赖。

## [5.5.0] - 2026-08-23

### Added

- **`rsi_run_cycle` 可选参数 `includeProposals`**（`pi_plugin/`）: `true` 时透出完整 `proposals` 数组（`ImprovementProposal[]`，含 id/domain/riskLevel/description），供消费方（如 matrix-pi 决策循环）做真实提案归一化；缺省/`false` 返回形状零变化。新增 `tests/pi-run-cycle-include-proposals.test.ts` 4 用例。

## [5.4.0] - 2026-08-22

### Added

- **pi agent adapter** (`pi_plugin/`): tools wrapped as pi `AgentTool` definitions（TypeBox schema），`package.json` exports `./pi`，`tsconfig.pi.json` 隔离类型检查。依赖 `@earendil-works/pi-agent-core >= 0.84.2`（peer），`@sinclair/typebox`（dev）。

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [5.3.0] - 2026-08-09

### Added
- **HistoryStore**: Unified persistent store queryable by module/action/risk/effect/status/time
- **PatternAnalyzer**: Action effectiveness, module hotspots, recurring issues, category correlations
- **SuccessRateStats**: Success rate by targetModule/action/risk/pairs + ROI ranking
- **RLFeedback**: claw-rl learning signals (positive/negative/neutral) from history
- Scheduler auto-records proposals to HistoryStore + rsi_status includes historySummary

### Changed
- 161 -> 186 tests (25 new), package.json: 5.2.0 -> 5.3.0

## [5.2.0] - 2026-08-09

### Added

- **EffectTracker** (`src/effect-tracker.ts`): Before/after metrics recording with automatic effect classification
  - `storePending()`/`recordAfter()`: Capture and compare metrics snapshots
  - Effect classification: >5% gain = improved, >5% drop = regressed, otherwise neutral
  - Persistence to `.devclaw/rsi-effects.json` with load support
- **ProposalScorer** (`src/proposal-scorer.ts`): Proposal scoring by impact × effort × risk
  - impact: gap between currentValue and expectedValue
  - effort: based on EvoAction (tune=easy, replace=hard)
  - risk: based on EvoRisk (low=0.9, medium=0.5, high=0.2)
- **ProposalQueue** (`src/proposal-queue.ts`): Proposal lifecycle management
  - Status: pending → approved → applied → verified / rejected / rolled_back
  - `next()` returns highest-scored approved proposal
  - Full status filtering via `getAll(status?)`
- **Scheduler Effect Tracking**: triggerNow() captures before/after health snapshots for applied proposals
- **rsi_status tool**: Now includes effect tracking summary

### Changed

- `RSIScheduler.getStatus()` now includes `effects: EffectSummary`
- `RSIScheduler` constructor accepts optional `Observer` parameter
- `package.json`: 5.1.0 -> 5.2.0
- Plugin manifests: 5.1.0 -> 5.2.0

### Test Results

- Build: Clean
- Tests: 161 passed (137 existing + 24 new)

## [5.1.0] - 2026-08-09

### Added

- **RSIScheduler** (`src/scheduler.ts`): Automatic scheduled RSI cycle trigger with interval-based execution
  - Configurable interval (default: 6h), dry-run mode (default: true), max proposals per cycle (default: 5)
  - `start()`/`stop()`: Manage scheduled execution
  - `triggerNow()`: Immediate cycle trigger with optional dry-run override
  - `updateConfig()`: Runtime configuration changes
  - `getStatus()`: Full state reporting (status, lastRun, nextRun, config)
- **3 DevClaw Plugin Tools**:
  - `rsi_run_cycle`: Trigger an RSI cycle with dry-run support
  - `rsi_status`: Report scheduler state, last cycle, and health snapshot
  - `rsi_pull_signals`: Pull health metrics and analysis report
- **Capability Layer**: RSICapability integrates scheduler with start/stop/status methods

### Changed

- `RSICapability` now creates RSIScheduler automatically
- Capability interface (`IRSICapability`) includes scheduler methods
- `package.json`: 5.0.1 -> 5.1.0
- Plugin manifest: 5.0.1 -> 5.1.0

### Test Results

- Build: Clean
- Tests: 137 passed (119 existing + 18 new)

## [5.0.1] - 2026-08-05

### Fixed

- Plugin manifest: version sync 3.0.0 -> 5.0.1
- Plugin manifest: activation.onStartup set to true
- Plugin manifest: added rsi_status tool to contracts
- package.json version: 5.0.0 -> 5.0.1

## [5.0.0] - 2026-06-20

### Added

- **IRSICapability**: DevClaw capability layer migration (`src/capability/`)
  - `IRSICapability` interface with `runCycle()`, `getStatus()`, `pullSignals()`
  - `RSICapability` implementation wrapping RSILoop
- **DevClaw inbox protocol**: project-level inbox structure
- **Governance collectors**: `gov_collectors.ts` for claw-gov metrics

### Changed

- **BREAKING**: Migrated to DevClaw Plugin Tool architecture
- Plugin manifest format updated to OpenClaw standard
- CLI entry point updated for DevClaw integration

### Tests

- 119 tests across 15 test files

## [4.2.0] - 2026-06-19

### Changed

- **BREAKING**: Removed REST API (PatternQueryAPI) - returned to pure component approach
- Removed `src/api/` (server.ts, routes.ts, index.ts)
- Removed `src/store/pattern_store.ts`
- Removed `src/cortex/cross_domain.ts`
- Removed express dependency
- Removed CLI --serve command
- Removed neoclaw_bridge (incorrect dependency direction)

### Note

claw-rsi now returns to pure component/library approach.
neoclaw/devclaw/deepclaw should import claw-rsi directly.

## [4.1.0] - 2026-06-19

### Added

- PatternQueryAPI: Express REST API for pattern queries (7 endpoints)
- PatternStore: JSON file storage for mined patterns (using claw-mem)
- CrossDomainPatterns: cross-project pattern recognition via Jaccard similarity
- CLI: `rsi serve [port]` command to start PatternQueryAPI

### Changed

- *Reverted in v4.2.0*

## [4.0.6] - 2026-06-19

### Fixed

- RSI data collection fixes

## [4.0.5] - 2026-06-19

### Added

- neoclaw collectors

## [4.0.4] - 2026-06-19

### Added

- eva, obs, link, net collectors

## [4.0.3] - 2026-06-19

### Added

- sec + gov collectors

## [4.0.2] - 2026-06-19

### Added

- ctx_collectors for claw-ctx

## [4.0.1] - 2026-06-19

### Fixed

- ESM fix build

## [4.0.0] - 2026-06-08

### Changed

- **Major**: Migrated from CommonJS to ES Modules
- Added `"type": "module"` to package.json
- Compatible with devclaw ESM ecosystem

## [3.0.1] - 2026-06-19

### Fixed

- ESM/CommonJS compatibility: removed stale CommonJS `.js` build artifacts from `src/`
  (conflicted with `"type": "module"` in package.json)
- Added missing `memCacheSizeCollector` export in `mem_collectors.ts`
- Fixed test assertion in `tests/evolution.test.ts` (message text mismatch)

## [3.0.0] - 2026-05-31

### Added

- **Pattern Evolution** (`evolution/`): 4 new modules for pattern learning:
  - `PatternMiner`: Extract coding patterns from execution trajectories (5 extractors: api_usage, architecture, code_style, error_recovery, config_pattern)
  - `PatternMerger`: Jaccard similarity dedup (threshold 0.7), frequency merging, pattern generalization
  - `CrossProjectValidator`: Multi-project verification gate (≥2 projects required)
  - `PatternLibrary`: mine→merge→validate→store pipeline with type/confidence queries and auto-trim (max 100)
- **ExecutionTrajectory types**: Structured trajectory format with commands, files, errors, config changes

### Tests

- 101 vitest tests across 6 test files (18 new for pattern evolution)

### Dependencies

- Zero external npm dependencies (pure heuristic algorithms)

## [2.0.0] - 2026-05-31
