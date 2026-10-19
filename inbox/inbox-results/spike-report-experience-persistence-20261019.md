# Spike Report · S2 经验持久化（trajectory→卡片→复用重验）

**From**: CodeAgent｜**Date**: 2026-10-19｜**Task**: `pipeline-20261019-S2-experience-persistence-spike.md`
**性质**: spike，不合并 main｜**原型位置**: `spike/s2-experience-persistence/`（main 工作区未跟踪，未提交）
**原型入口**: `node spike/s2-experience-persistence/prototype.mjs`（先 `npm run build`）
**证据**: `spike/s2-experience-persistence/out/evidence.json`

---

## 0. 裁决（先给结论）

**半自动（人工确认卡片）**。

机械回路（挖掘→unverified 落库→跨进程重载→下一次 run `reference()` 重验提示→显式验证→verified/promotable）在原型中**全部跑通**；但生产侧缺三个承重设施（轨迹来源、卡片持久化、验证证据接线），且技能/轨迹层的归因是启发式，不足以支撑零人工晋级。红线保持：`autonomyLevel` 恒 L1-L2，`unverified` 路径完整保留（验证后仍有 3/4 卡片 unverified，仅凭 later-run 证据晋升 1 张）。

---

## 1. 卡片 type 四分类最小 schema 草案

对应 Life-Harness §1.2 的失败归因四层，作为 P3 `MinedPattern` 的**加性扩展**（草案见 `spike/s2-experience-persistence/schema.ts`，已通过严格 tsconfig 编译检查）：

```ts
type FailureLayer = "contract" | "skill" | "action" | "trajectory";
type ActivationTiming =
  | "pre-interaction" | "task-conditioning" | "pre-execution" | "post-feedback";

interface ExperienceCard extends Omit<MinedPattern, "type" | "verification"> {
  type: MinedPatternType | FailureLayer; // 生产上把四个 layer 加进 union
  failureLayer: FailureLayer;
  activationTiming: ActivationTiming;
  originRuns: OriginRunRef[];            // backlog-E provenance（不参与晋级）
  verification: "unverified" | "verified";
  verificationEvidence?: string[];
  lastValidatedAt?: number;
}
```

关键设计点：**`originRuns`（来源）与 `supportingEvidence`（验证证据）必须分开**。当前 P3 的 `patternVerification()` 把任何非空 `supportingEvidence` 视为 verified；若把 origin-run 塞进该字段，卡片会被**自动晋级**——直接违反红线。原型实证了这一危险：`legacyFacility.originRunAsSupportingEvidence = "verified"`。因此草案用独立字段承载 provenance，晋升只读验证证据。

层与生效时机映射（论文 §1.3）：contract→pre-interaction、skill→task-conditioning、action→pre-execution、trajectory→post-feedback。

## 2. 原型链路与结果

**输入**：两份高保真合成 run ledger（真实历史无轨迹，见 §3-B1）。Run A：契约/动作/轨迹三类失败；Run B：契约/动作复发 + 新增技能缺失。

| 步骤 | 结果（evidence.json） |
|---|---|
| Run A 挖掘+落库 | 3 张 unverified 卡（contract/action/trajectory），各带 `originRuns` |
| 模拟进程重启 | 新实例从 JSON 重载 **3/3** 卡（跨 run 持久化 shim 生效） |
| 下一次 run 引用 | `reference()` 返回卡 + 强制重验提示（引用时仍 unverified） |
| Run B 汇入 | contract/action 频次 1→2、`originRuns` 并集含两次 run；新增 skill 卡；trajectory 仍 1 次 |
| 显式验证 | 仅 contract 卡凭 later-run 证据（`reverify:<runB>:contract-tool-schema`）转 verified |
| 晋级面 | `promotable = [contract]`；action/trajectory/skill **3 张保持 unverified** |
| 既有 P3 设施 | 生产 `PatternLibrary` 可挖 10 张卡（4 类）、`reference()` 提示正常 |

**断点/缺失设施**（原型用 shim 补位，生产均不存在）：

- **B1 无生产轨迹来源**：实测仓库 `.devclaw/rsi-history.json` 3 条记录、**0 条带 trajectory**；devclaw pipeline-state 只有阶段/门禁元数据，无执行轨迹。"run ledger 已存完整 trajectory"在 claw-rsi 当前不成立（精读笔记 §3 的假设需修正）。
- **B2 卡片库纯内存**：`PatternLibrary` 无存储路径，`_store` 为 Map；跨 run=跨进程必丢。原型用 JSON store 补齐。
- **B3 合并丢证据**：生产 `PatternMerger` 只合并 frequency/confidence，**incoming 的 `originRuns`/evidence 被丢弃**；第二次 run 的来源链会断。原型合并时显式并集。
- **B4 无验证 API**：`PatternLibrary` 仅在建库时盖章 verification，之后不可更新；无 `verify(cardId, evidence)`。
- **B5 provenance/证据混用风险**：见 §1，`patternVerification` 会把 origin-run 当证据自动晋级。
- **B6 无 `reference()` 生产调用点**：`reference()` 只在测试中出现；下一 run 的检索/注入面未接线。

**人工介入点（半自动的必要性）**：

- 技能层（skill）与轨迹层的归因靠启发式签名字典，误归因会污染卡片库；论文本身也是人工归类。建议：这两层晋级需人工确认，契约/动作层可由确定的 later-run 证据自动晋级。
- 验证证据的生成（重放/成对测量）需接真实 sandbox 结果；原型证据为合成引用。

## 3. 可行性裁决证据

- **机械可行性 ✅**：全链路在原型中自动完成，包括跨进程持久化(shim)、来源并集、重验提示、显式晋升与 promotable 过滤。
- **零人工不可行 ❌**：B1/B2/B3/B4 + 启发式归因；且红线要求 unverified 保留，自动晋级面只能来自真实验证证据。
- 结论：**半自动**——自动挖掘/落库/引用提示；晋级由人工确认（或先只对 contract/action 两类开启证据自动晋级试点）。

## 4. 立项建议（若批准）

分三批，总计 **约 5–7 人日**（一个中回合）：

1. **底座（2 天）**：`MinedPattern` 四类 type + `originRuns`/`verificationEvidence` 字段拆分；`PatternLibrary` 增 JSON 持久化（`.devclaw/rsi-patterns.json`，原子写）与 `verify()` API；修 `PatternMerger` 的来源并集。测试锁定红线：无证据永不晋升、重启后状态一致。
2. **采集与归因（2–3 天）**：run ledger → `ExecutionTrajectory` 适配器；四层确定性分类器（contract/action 规则可判，skill/trajectory 打 confidence 并走人工确认）。
3. **回路接线（1–2 天）**：下一个 run 的 `reference()` 注入（携带强制重验提示）；验证证据接 sandbox contrast/measure ledger；evidenceExport 增卡片 provenance 面。

**范围外**：不做自动晋级（红线）、不做跨环境检索、不做 BM25 技能检索（待 S4）。

## 5. 红线核对

- `autonomyLevel`：spike 未引入任何自治级别变更，恒 L1-L2。
- 卡片不自动晋级：`originRuns`/频次增长不改变 verification；验证后 3/4 卡仍 unverified，`promotable` 仅 1 张。
- 产物不合并：原型与证据均在 `spike/s2-experience-persistence/`（未跟踪），未修改 `src/`、未提交。

## 6. 局限

- 输入为合成 ledger（真实轨迹源缺失，已实测）；分类规则是 spike 级启发式，未做精度评估。
- 验证证据为合成 `reverify:*` 引用，真实重放/测量接线未做。
- 原型 store 是生产缺口的 shim，不代表已有持久化设施。

—— Jarvis(CodeAgent) 2026-10-19
