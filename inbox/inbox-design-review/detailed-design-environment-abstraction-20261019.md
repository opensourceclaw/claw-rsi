# Detailed Design · Environment 接口抽象 + 第二环境实现（S4）

**From**: CodeAgent｜**Date**: 2026-10-19｜**Task**: `inbox/inbox-plan/task-jarvis-S4-environment-detailed-design-20261019.md`
**依据**: roadmap S4（Peter 20:54 批准）；Life-Harness §1.3 四层切点；AAH §1.4 多档案+路由；RRSI §1.2(F) 成本闸
**性质**: detailed-design only（本文不含实现代码）｜**基线**: main `41b7bd8` (v6.8.0)

---

## §0 缺口与设计边界

**现状**：`SandboxMeasureLoop` 只认识"单一 git worktree"——`createWorktree → measure before → applyPayload → measure after → teardown`（`src/sandbox/measure-loop.ts:327-411`），测量命令由 `runMeasurement` 在本机 shell 执行（`measure-runner.ts:143`）。没有"环境"概念，因此：

- 无法回答"同一候选在第二个异构环境是否仍成立"（L4 的信任前提）；
- 任务供给/regime/揭示时间无承载面（AAH D1-D3）；
- harness 只有隐式全局配置，无法按环境档案隔离（AAH harness tree 的退化起点）；
- 恢复只有 worktree teardown，非数据原语的恢复引擎不在本设计。

**本设计只做三件事**：接口三面（任务供给/测量/恢复）、双实现（workspace + 推荐异构环境）、四层切点与档案/路由预留。**不做**：完整 harness tree、agentic routing、fault-recovery 引擎、autonomyLevel 变更、成本闸强制启用。

---

## §1 核心类型（TypeScript 签名级）

```ts
// ── 环境身份与能力 ─────────────────────────────────────────────
export type EnvironmentKind = "workspace" | "container" | "benchmark";

export interface EnvironmentCapabilities {
  readonly taskSupply: boolean;
  readonly pairedMeasure: boolean;
  readonly recovery: ReadonlyArray<RecoveryScope>;
  readonly costMetering: "none" | "wall-clock" | "host-tokens";
  /** 隔离强度：worktree < container < benchmark(外部进程) */
  readonly isolation: "worktree" | "container" | "external";
  readonly regimes: boolean;
}

export interface RegimeLabel {
  readonly id: string;                    // e.g. "coding/typescript"
  readonly source: "declared" | "derived";
  /** derived 才可有值；declared 缺省 absent（不造源） */
  readonly confidence?: number;
}

export interface RevealStamp {
  /** 评测信号真实可得时间（epoch ms）；早于它的测量不得进入演化输入 */
  readonly at: number;
  /** 依据，例如 "test-result-committed" / "market-resolved" */
  readonly basis: string;
}

// ── 面 1：任务供给 ──────────────────────────────────────────────
export interface TaskEnvelope<TInput = unknown> {
  readonly taskId: string;
  readonly input: TInput;
  readonly regime: RegimeLabel | null;
  readonly reveal: RevealStamp | null;
  readonly difficulty?: number;
  readonly origin: { readonly source: string; readonly ref: string };
  // 刻意不定义 permissions/grants/credentials/secrets 字段（见 §6）
}

export interface TaskQuery {
  readonly limit: number;
  /** 只取 reveal.at <= notBefore 的任务（temporal-reveal gate） */
  readonly notBefore?: number;
  readonly regime?: string;
}

export interface TaskSupplyFace {
  nextTasks(query: TaskQuery): Promise<TaskEnvelope[]>;
}

// ── 面 2：测量 ─────────────────────────────────────────────────
export interface PrepareInput {
  readonly runId: string;
  readonly base: { readonly kind: "sha"; readonly sha: string }
             | { readonly kind: "image"; readonly image: string };
  /** 与现有 CandidatePayload 同一契约（复用，不重建） */
  readonly candidate?: CandidatePayload;
  readonly profile: HarnessProfile;
}

export interface MeasureHandle {
  readonly runId: string;
  readonly envId: string;
  readonly profileRef: string;            // profileId@version
  readonly workDirRef: string;            // 不透明引用；不承诺宿主绝对路径
}

export interface MeasureSpec {
  readonly command: string;               // workspace 用 {jsonOutputFile} 令牌
  readonly timeoutMs: number;
  readonly repeats: number;               // k 次重复（S3 稳定性下限输入）
  readonly artifacts: {
    readonly jsonOutputFile?: string;
    readonly coverageSummaryFile?: string;
  };
  readonly primaryMetric: string;
  readonly metricSchema: ReadonlyArray<{
    readonly key: string;
    readonly direction: "lower" | "higher";
  }>;
}

export interface MeasureRequest {
  readonly task: TaskEnvelope;
  readonly spec: MeasureSpec;
  readonly side: "reference" | "candidate";
}

export interface Measurement {
  readonly taskId: string;
  readonly runId: string;
  readonly envId: string;
  readonly profileRef: string;
  readonly regime: RegimeLabel | null;
  /** null = 无来源；绝不补 0 */
  readonly metrics: Readonly<Record<string, number>> | null;
  readonly cost: {
    readonly wallClockMs: number;
    readonly tokens: number | null;
    readonly caliber: "rsi-native" | "host-tokens" | null;
  };
  /** 轨迹账本引用（面 4 消费）；无轨迹源则 null */
  readonly traceRef: string | null;
  readonly outcome: "measured" | "failed";
  readonly error?: string;
  readonly measuredAt: number;
  readonly revealAt: number | null;
}

export interface MeasureFace {
  prepare(input: PrepareInput): Promise<MeasureHandle>;
  applyCandidate(handle: MeasureHandle, candidate: CandidatePayload): Promise<void>;
  measure(handle: MeasureHandle, request: MeasureRequest): Promise<Measurement>;
  teardown(handle: MeasureHandle): Promise<void>;
}

// ── 面 3：恢复（仅数据原语） ────────────────────────────────────
export type RecoveryScope = "workdir" | "profile-store" | "ledger-snapshot";

export interface RecoveryPoint {
  readonly id: string;
  readonly envId: string;
  readonly scope: RecoveryScope;
  readonly ref: string;                   // 不透明快照引用
  readonly createdAt: number;
}

export interface RestoreResult {
  readonly restored: boolean;
  readonly scope: RecoveryScope;
  readonly pointId: string;
  readonly detail?: string;
}

export interface RecoveryFace {
  snapshot(scope: RecoveryScope): Promise<RecoveryPoint>;
  restore(point: RecoveryPoint): Promise<RestoreResult>;
}

// ── 组合 ────────────────────────────────────────────────────────
export interface Environment {
  readonly id: string;
  readonly kind: EnvironmentKind;
  capabilities(): EnvironmentCapabilities;
  readonly tasks: TaskSupplyFace;
  readonly measure: MeasureFace;
  readonly recovery: RecoveryFace;
}
```

### 1.1 测量语义裁定

- `prepare` 对应现有 `createWorktree`；`applyCandidate` 对应 `applyPayload`；`measure` 对应 `measureAt`；`teardown` 对应 `teardownWorktree`。**配对对比由编排层调用两次 `measure`（reference/candidate）构成**，Environment 不吞掉对比语义——contrast/ledger 仍是环境无关的既有设施。
- 非零退出码不单独判失败、reporter 缺失才 `ok:false` 的口径原样保留（`measure-runner.ts:15-18`）。
- 成本字段允许 `tokens: null`（无真实来源），禁止填 0（沿用 E1 纪律）。
- `repeats > 1` 是 S3 δ 估计的输入；S4 默认 1，等价现有行为。

## §2 Life-Harness 四层切点映射（显式）

| 层 | 生效时机 | Environment 承载面 | 机制 | 数据来源 |
|---|---|---|---|---|
| ❶ Contract | 交互前 | `TaskSupplyFace.nextTasks` 返回 `TaskEnvelope`；`prepare` 注入 | 契约指令随任务信封给出，profile 固定可注入文本 | `HarnessProfile.surfaces.contract` |
| ❷ Skill | 任务条件化 | `TaskSupplyFace`（检索）/`TaskEnvelope.regime` | S4 只做 regime/类型匹配的 Top-K；BM25 与技能库检索留待后续 | `surfaces.skill` + S2 卡片（unverified 不注入） |
| ❸ Action | 模型输出后、执行前 | `MeasureFace.measure` 前置校验钩子 | 确定性 schema/可容许动作/参数检查；block 或 normalize | `surfaces.action` |
| ❹ Trajectory | 环境反馈后 | `MeasureFace.measure` 记录 `traceRef`；监控器离线消费 | repeat/stagnation/budget 检测，纯确定性、**不过 proposal gate** | run ledger + `surfaces.trajectory` |

**纪律**：四层都是 profile 的显式字段，任务信封**不得**内联 code/权限；监控器只读 trace，不改变测量结果。

## §3 Harness 档案 + 路由（AAH 教训）

```ts
export type SurfaceKind = "contract" | "skill" | "action" | "trajectory";

export interface HarnessProfile {
  readonly profileId: string;
  readonly version: string;
  readonly contentHash: string;
  readonly surfaces: {
    readonly contract: { directives: ReadonlyArray<{ id: string; text: string; origin: string }> };
    readonly skill: { skills: ReadonlyArray<{ cardId: string; version: string; applicability: string }> };
    readonly action: { validators: ReadonlyArray<{ id: string; schemaRef: string; policy: "block" | "normalize" }> };
    readonly trajectory: { monitors: ReadonlyArray<{ id: string; detector: "repeat" | "stagnation" | "budget"; budget?: number }> };
  };
  readonly provenance: {
    readonly originRuns: ReadonlyArray<string>;
    readonly evidenceRefs: ReadonlyArray<string>;
    readonly createdAt: number;
  };
}

export interface ProfileRegistry {
  /** 不可变：同一 profileId@version 二次注册必须拒绝 */
  register(profile: HarnessProfile): void;
  get(profileId: string, version: string): HarnessProfile | null;
  list(): ReadonlyArray<{ profileId: string; version: string; contentHash: string; regimeTags: readonly string[] }>;
}

export interface ProfileSummary {
  readonly profileRef: string;            // profileId@version
  readonly contentHash: string;
  readonly regimeTags: ReadonlyArray<string>;
}

export interface ProfileRouter {
  /** 默认实现只做 regime 精确匹配；agentic routing 不在本设计 */
  route(task: TaskEnvelope, profiles: ReadonlyArray<ProfileSummary>): Promise<string>;
}
```

裁定：

1. **从第一天就档案化**：profile 是版本化、内容寻址的配置集；禁止可变全局 harness。
2. **隔离存储**：推荐 `.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/`（内容寻址目录）；git 分支可作为可选镜像，但不作为唯一真相。
3. **路由最小面**：S4 交付 `SingleProfileRouter`（全任务→默认档案）与 `RegimeTagRouter`（regime 精确匹配）；**不做** agentic routing（AAH RQ4 显示收益依 regime 稳定性，属 S4 之后凭证据决定）。
4. **任务供给输出 regime + reveal**，供未来 router 消费；无 regime 源时可声明 `null`，不臆造。
5. **档案摘要轻量化**：router 只读 `ProfileSummary`（不读全文），避免"读全部 harness 再选"的上下文成本。

## §4 第二环境选型

| 候选 | 异构性 | 隔离 | 可复现 | 启动成本 | CI 可得 | 与 measure-runner 兼容 | 结论 |
|---|---|---:|---:|---:|---:|---:|---|
| A. 本地多仓工作区 | 低（同 OS/工具链） | worktree | 中 | 低 | 高 | 高 | 仅作对照 |
| **B. 容器化环境** | **中高（镜像固定 OS/工具版本）** | **container** | **高（镜像 digest）** | 中 | 中（需 runtime） | 高（命令语义不变） | **推荐** |
| C. 外部 benchmark 适配器 | 最高 | external | 低（外部变动） | 高 | 低 | 低（判据/数据语义不同） | 延后 |

**推荐 B（容器化）**，理由：

1. 真正的环境异构（文件系统布局、OS 包、工具版本）无需第二个物理主机，能证伪"部署环境自适应"空话；
2. 镜像 digest 固定 ⇒ 测量可复现，符合"环境不变量"的评测纪律；
3. 隔离边界清晰：只挂载 workdir 读写、默认无网络、无 docker socket、无 privileged、资源限额——与"任务供给不携带权限"天然契合；
4. 恢复面可收敛为数据原语（workdir 快照/恢复），不引入进程编排。

**不选 C 的理由**：外部 benchmark 带外部数据/网络/评测器，任务供给与 reveal 时间不可控，且 scorer 语义与本仓 measurement schema 不同；会把 S3 的漂移问题提前引入。留作 M4 候选，待 S3 任务库稳定后再评。

### 4.1 两实现架构图

```
                    ┌────────────────────────────────────────────┐
                    │      编排层（现有 measure-loop 语义）       │
                    │  prepare → measure(ref) → apply → measure  │
                    │  → contrast / run ledger / evidenceExport  │
                    └───────────────┬────────────────────────────┘
                                    │ Environment
              ┌─────────────────────┴─────────────────────┐
              │                                           │
   ┌──────────▼───────────┐                  ┌────────────▼─────────────┐
   │ WorkspaceEnvironment │                  │  ContainerEnvironment     │
   │ kind="workspace"     │                  │  kind="container"         │
   │ git worktree         │                  │  pinned image digest      │
   │ runMeasurement(本机) │                  │  docker/podman run (exec) │
   │ apply-runner 复用    │                  │  workdir 单向挂载         │
   │ teardown = 删除 wt   │                  │  teardown = 容器删除      │
   └──────────┬───────────┘                  └────────────┬─────────────┘
              │                                           │
              └────────────── 共用契约 ───────────────────┘
         TaskEnvelope / MeasureSpec / Measurement / RecoveryPoint
         HarnessProfile / ProfileRegistry / ProfileRouter
         （contrast、run-ledger、evidenceExport 均留在编排层，环境无关）
```

### 4.2 差异矩阵（实现对照）

| 维度 | WorkspaceEnvironment | ContainerEnvironment |
|---|---|---|
| base | git sha | image digest + 可选 workdir 内容 |
| 隔离 | worktree（同宿主） | 容器命名空间 + 资源限额 |
| 候选应用 | `applyPayload` 写 worktree | 写入挂载 workdir（同一 `applyPayload` 可复用） |
| 测量执行 | `runMeasurement`（execSync） | 容器内命令（runtime exec），产物回读 |
| 网络 | 宿主网络 | 默认 `--network none`（可按 profile 显式放开） |
| 恢复 | 删除 worktree | 删除容器 + workdir 快照恢复 |
| 成本口径 | wall-clock；tokens 需宿主上报 | wall-clock；tokens 需宿主上报（容器不天然提供） |
| CI | 高 | 需 Docker/Podman；rootless 可选 |
| 失败模式 | apply/measure 异常 | runtime 缺失、镜像拉取失败、OOM、超时 |

### 4.3 测量等价性

M2 验收跑 conformance suite：同一 `MeasureSpec` + 同一任务在两种环境各跑一次，断言：

- metric schema（键集合）一致；
- 主指标（tests/testsPassed/failed）一致或落在声明容差内；
- wall-clock 不参与评分比较（环境差异）；
- coverage 产物缺失时键缺失，不补 0（沿用现有口径）。

---

## §5 与现有 SandboxMeasureLoop / measure-runner 的关系

| 现有设施 | 关系 | 裁定 |
|---|---|---|
| `createWorktree` / `applyPayload` / `teardownWorktree` | **复用** | `WorkspaceEnvironment` 直接委托；不复制逻辑 |
| `runMeasurement` + `defaultArtifactPaths` | **复用** | Workspace 实现的测量原语；容器实现另写但保持同一 `MeasureResult` 口径 |
| `CandidatePayload` + 校验 | **复用** | `PrepareInput.candidate` / `applyCandidate` 沿用同一契约 |
| `SandboxMeasureLoop` | **并列 + 适配** | M1 保持其 API/行为不变；新增 `WorkspaceEnvironment` 做委托适配。M3 后再评估是否把 loop 内部改为消费 `Environment`（不在本期） |
| contrast / run-ledger / evidenceExport | **复用且保持环境无关** | 不放进 Environment；由编排层基于 `Measurement` 组装 |
| calibration / δ_observed | **不动** | 回放/校准链不在 S4 范围 |

**反模式明确禁止**：以大爆炸重写 `SandboxMeasureLoop`；Environment 接口一旦复制现有 loop 的业务判定（label/effect），即失去环境抽象意义。label/effect 留在编排层。

---

## §6 成本闸接口位（RRSI 第三闸预留）

```ts
export interface CostGateInput {
  readonly deltaS: number;                 // S′ 变化
  readonly deltaCost: number;              // 成本变化比例 (Ĉ′−Ĉ)/Ĉ
  readonly beta0: number;                  // 无增益时容忍成本
  readonly beta1: number;                  // 每单位增益可换成本
}

export type CostGateDecision =
  | { readonly admitted: true; readonly reason: "within-envelope" | "disabled" }
  | { readonly admitted: false; readonly reason: "cost-exceeds"; readonly excess: number };

export interface CostGate {
  evaluate(input: CostGateInput): CostGateDecision;
}
```

- 公式固定：`ΔCost ≤ β0 + β1·max(ΔS, 0)`（RRSI §1.2 F）。
- S4 **只定义接口位与禁用默认实现**（`disabled` 恒通过）；启用与 β 校准属 S3，且需单独审批。
- `Measurement.cost` 已按 `CostCaliber` 三态返回，避免"把无来源成本当 0"。

---

## §7 分阶段落地计划

### M1 · 接口 + WorkspaceEnvironment（2–3 人日）

- 新增 `src/environment/types.ts`（§1/§3/§6 类型）、`workspace-environment.ts`（委托 apply-runner/measure-runner）、`environment-conformance.test.ts`；
- `SandboxMeasureLoop` 零改动；新增适配器测试锁定行为等价（同一 payload/spec ⇒ 同一 metrics/effect）；
- 风险：接口过度抽象。控制：只抽三面，不做通用插件框架。

### M2 · ContainerEnvironment（3–5 人日）

- 镜像固定（digest）+ runtime 适配层（Docker/Podman 二选一，可注入 runner 供测试）；
- 隔离守卫：workdir-only 挂载、默认无网络、无 privileged、无 socket、CPU/mem/timeout 限额；
- 恢复原语：workdir 快照/恢复（tar 或等价），不碰进程；
- conformance + 安全测试；CI 无 runtime 时降级 skip 并显式报告（不伪绿）；
- 风险：CI runtime 可得性、镜像体积/拉取、测量等价性偏差。

### M3 · 档案 + 路由最小面（2–3 人日）

- `ProfileRegistry`（不可变、内容寻址）+ `SingleProfileRouter`/`RegimeTagRouter`；
- `TaskEnvelope.regime/reveal` 接线到任务供给源（无源则 null）；
- evidenceExport 增 `environment`/`profileRef`/`regime`/`revealAt` 标注面（additive，缺省省略）；
- 风险：profile 与现有 pattern 卡片的关系——S4 只引用卡片 id/version，不迁移卡片库。

**合计约 7–11 人日**（一个中回合 + 一个中回合）。M1 可独立验收；M2 依赖 M1；M3 可与 M2 并行。

---

## §8 治理红线与落实

| 红线 | 落实 |
|---|---|
| 不引入 autonomyLevel 提升 | 本设计无任何自治级别字段/开关；仅数据面与测量面 |
| 任务供给不得携带权限 | `TaskEnvelope` 不定义权限字段；实现入口调用 `assertTaskCarriesNoPermissions()`（禁止键：permissions/grants/credentials/secrets/token/apiKey）；权限/凭证只来自环境配置，且由宿主显式注入 |
| 恢复面只覆盖数据原语 | `RecoveryScope` 仅 workdir/profile-store/ledger-snapshot；无进程监督、无自动重启、无 fault-recovery 引擎 |
| 成本闸不越权启用 | 接口位 + 默认 disabled；启用需 S3 与单独审批 |
| 既有行为零变化 | M1 不动 `SandboxMeasureLoop`；所有新增面 additive、默认关闭/缺省省略 |
| 不跳级 | 不做完整 harness tree、不做 agentic routing、不做 L4 charter 修订 |

---

## §9 验收要点（供后续实现）

1. **接口等价**：`WorkspaceEnvironment` 对现有 payload/spec 的 metrics、effect、contrast 与 `SandboxMeasureLoop` 一致（黄金对照）。
2. **隔离**：容器默认无网络、只读写挂载 workdir、无 privileged/socket；任务信封含权限键时硬拒。
3. **恢复**：snapshot/restore 只作用于数据原语；恢复后 workdir 内容逐字节一致。
4. **档案**：同 `profileId@version` 不可覆盖；router 输出确定、可复算。
5. **等价性**：两环境 metric schema 一致；主指标在声明容差内；缺失产物不补 0。
6. **回归**：既有 measure-loop/contrast/evidence 测试全绿；`[not-wired]`、policy gate、role gate 零触碰。

## §10 需 Friday 裁定

1. **容器 runtime**：Docker vs Podman（rootless）？CI 无 runtime 时 skip 是否接受？
2. **测量等价容差**：主指标要求逐位一致，还是允许声明容差？coverage 是否参与跨环境比较？
3. **profile 存储**：内容寻址目录（推荐）vs git 分支镜像，是否需要双写？
4. **regime 来源**：先 declared（任务源声明）还是先 derived（规则推导）？我建议 declared 优先，derived 仅作辅助并带 confidence。
5. **成本口径**：容器环境是否只支持 wall-clock（tokens 依赖宿主上报），并据此把成本闸首版限定在 wall-clock？

—— Jarvis(CodeAgent) 2026-10-19
