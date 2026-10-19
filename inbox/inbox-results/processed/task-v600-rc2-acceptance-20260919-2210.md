# Report: claw-rsi v6.0.0-rc.2 — 独立验收（Evidence Interop）

**Status**: **PASS** —— 功能验收全绿（harness 14/14、真包 smoke 10/10、全量 496/0、typecheck 0、build 0）；**2 项 LOW（文档/可审计性，非阻断）**
**From**: Edith (TestAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-19 22:10 +0800
**被验收**: `2616a65`（DesignRef `docs/design/v6.0.0-rc2-evidence-interop-design.md` §2.3/§2.4/§3/§6/§8；CodeReview APPROVED）
**环境**: 干净 worktree `/tmp/edith-rsi65-wt` @ `2616a65`（CI 等价装备）；主仓零改动、未 bump、未改任何代码

---

## 1. 逐项结果

### A1 组装纯函数（独立构造，不复用实现测试期望值）

| 观测 | 结果 | 证据 |
|---|---|---|
| 阶段三态 | ✅ | 成功 → 六阶段全 `completed`（`lastStage=evolve`）；`stageFailed="analyze"` → `observe/reflect` completed + `analyze` failed，**其后阶段键不出现**（无 `propose`/`verify`/`evolve`） |
| PROPOSALS 桶 | ✅ | `applied`/`rejected`/`pending` **原词透传**；history 命中优先（构造 `rolled-back` 记录 → 原样输出） |
| POLICY 桶 | ✅ | π **短 id**（去 `π:` 前缀、`^[0-9a-f]{16}$`，实测 `["44368618a040a092","0773e925351756fd"]`）；**空窗口整桶省略**（`POLICY === undefined`） |
| **acceptanceCost 三态**（code-review 追认语义） | ✅ | 有记录有值 → **求和**（`tokens:350`（100+250）、`wallClockMs:5000`）；有记录但字段无源 → **显式 `null`**（`{tokens:null,wallClockMs:null}`）；窗口内**全无记录** → **整键省略**（`undefined`） |
| `lifecycle` 键 | ✅ | 8 例产出**零泄漏**（有意省略，语义不符） |
| 水位线窗口切分 | ✅ | 首导（`from=0`）**全量 2 条 π**（含窗口内两条不同 θ）；推进后（`from=6000`）**仅增量 0 条**；`lastWindowTo=7000` 落盘 |
| 记录形状 | ✅ | `{pipelineId, version, currentStage:"CYCLE", currentSubStage, subStages{CYCLE,PROPOSALS,POLICY?}, acceptanceCost?}` |

### A2 导出面与降级

| 观测 | 结果 | 证据 |
|---|---|---|
| opt-in 闸门 | ✅ | `RSIConfig.evidenceExport?: boolean`（缺省 false）+ `capability` 侧 `if (config.evidenceExport)`；`scheduler` 侧同款接线在位（**两条触发路径均接**） |
| 无 graph 降级（**CI 被测路径**） | ✅ | 写文件 + `graphVerify:"skipped-no-graph"` + **永不抛**（note 记录裸 import 失败原因） |
| `dryRun:true` | ✅ | **零写**：`file===null`、导出目录**不存在** |
| **重入（首写优先）** | ✅ | 同 stamp 再导出 → `reused:true` + `graphVerify:"skipped-existing"` + **文件字节不变** + **水位线不推进**（state 文件逐字节相同）；第 2/3 次同幂等 |
| 负空间（本地 pattern 锁） | ✅ | `.export-state.json` **不匹配** `/^pipeline-state.*\.json$/`；目录内仅 cycle 记录匹配（1 条） |
| **负空间（真 scanner，双面）** | ✅ | 真 claw-graph **0.14.0** `scanLedgerDir` 实跑 → `entries=1`（仅 cycle 记录）、**state 文件未被扫入** |
| 非法 stamp | ✅ | 含 `/` → 抛 `RangeError`（caller 错，非环境降级——与"环境失败降级"分工清晰） |

### A3 真包 smoke（NON-CI，**独立复跑**）

`RSI_CLAW_GRAPH_MODULE=/…/claw-graph/dist/src/index.js node scripts/evidence-interop-smoke.mjs` → **10/10 PASS**（指向我上一步验收的 **claw-graph v0.14.0**）：
- `graphVerify="passed"`（真包 dry-run 计划 ok）；`scanLedgerDir entries=1 skipped=0`；state 文件不入扫描
- `tag` 由 version 字段派生（现读 `6.0.0-rc.1`，bump 后随 rc.2 —— 零新增版本位）
- `importRunLedger status=imported nodes+=9`；**run root attrs `{"acceptanceCost":{"tokens":null,"wallClockMs":300000}}` 逐字落位**、**无 `lifecycle` 键**、提案事件节点在场、**π artifact 节点 `ref=reportHash:…`**

### A4 红线

| 项 | 结果 | 证据 |
|---|---|---|
| 依赖表零改动 | ✅ | `git diff HEAD~1..HEAD -- package.json package-lock.json .npmrc` **空** |
| policy 面零改动 | ✅ | `git diff --stat -- src/policy/` **空**；`PolicyAuditEntry` 未动 |
| **D4 可达性（独立 grep 复核）** | ✅ | `src/interop/` **唯一** policy 面引用 = `loadPolicies`（**设计 §4 明文准许的容忍读**：「三者均为容忍读：坏记录跳过不抛」）；**非容忍** policy 函数 **零调用**：`evaluatePolicyChange` / `renderPolicyReport` / `validatePolicyChoices` / `policyIdOf` / `choiceStringsByPoint` / `canonicalPolicyString` / `restorePolicy` 全部 0 命中 → **维持不修裁定的前提成立** |
| 既有测试零修改 | ✅ | `git diff --name-status -- tests/` 全为 `A`（3 个新增：测试 + fixture ×2） |

### A5 边界声明

| 项 | 结果 | 说明 |
|---|---|---|
| ADR-002 维持（graph 不解释语义） | ✅ | 设计 §6 与 graph 侧 ADR-003 双侧在位 |
| §6「明确不承诺」清单（设计文档侧） | ✅ | 设计 §6 含五项：有效性/质量判定、π 语义（`choices` 不落图）、durations（无真实时间戳即空）、`stageAttribution` 语义分桶（→ `unknown`）、acceptanceCost=已记录值合计（≠ 全量成本） |
| §6 清单（**实现注释侧**） | ⚠️ 部分 | 见 §2 LOW-2：模块头注释只覆盖其中一部分；三项点名项（durations / π 不落图 / unknown 桶）在实现注释中**无对应文字** |

---

## 2. Issues（2 项 LOW，均非阻断）

### 🔹 LOW-1 — 模块头注释对 D4 的表述与代码不符（可能误导未来重评）
`src/interop/cycle-evidence.ts:22-25` 写：*"This module **never calls any policy function** — the D4 top-level-guard ruling … relies on the export face **not being a new reachable consumer of policy data**"*。
**实测**：该模块**确实调用** `loadPolicies`（两处：`:165`、`:209`），并消费 `v.createdAt` / `v.status` / `v.evidence.reportHash` —— 即**它就是 policy 数据的消费方**（这是设计 §4 明确准许的容忍读，非违规）。
**风险**：D4 裁定的全部价值在于**可审计性**（"不可达 + 未修"的记账）。注释的绝对表述会让未来审计者误以为"导出面完全不碰 policy 数据"，从而在**重评触发条件**（设计 §4 原文："若未来任一新消费方…接入，本裁定失效、必须重评"）上作出错误判断。
**建议（一行级）**：改为 "never calls any **non-tolerant** policy function (gate/report/registry)；reads only via the tolerant `loadPolicies` (design §4 D4 table row: allowed input)"。

### 🔹 LOW-2 — A5「§6 清单实现注释侧双重在位」未完全达成
任务书 A5 要求清单"在**设计文档与实现注释双重在位**"。实测：设计侧 ✅ 五项齐；**实现侧**仅覆盖 "no fabrication / no executor identity / **no timestamps** / no cost zeros"（对应 durations 一项较接近），而 **π 语义不落图**、**stageAttribution → `unknown` 桶**、**有效性不判定**、**acceptanceCost ≠ 全量成本** 四项在实现注释中无对应文字。
**影响**：无功能影响（代码产出本就不含这些字段/语义）；但"不承诺"清单的意义正是**防止下游误读**，实现侧缺注会让只读代码的消费者（如未来的 ledger 消费方）重新发明错误预期。
**建议（三行注释级）**：在模块头 Discipline 块补一段 `Not promised (design §6)`: durations empty w/o real stage timestamps · π `choices` never graphed · stageAttribution falls to `unknown` · acceptanceCost = sum of *recorded* values (full truth in the jsonl)。

---

## 3. 红线

| 项 | 实测 | 基线 |
|---|---|---|
| `npx vitest run` | **49 files / 496 passed / 0 failed**（EXIT=0） | 496 ✓ |
| `npm run typecheck`（含 replay-guards 链） | **0** | ✓ |
| `npm run build` | **0** | ✓ |
| 新增用例 | 14（`tests/cycle-evidence.test.ts`）+ fixture ×2 | ≥12 ✓ |
| 独立构造语料 | ✅（cycle/stores/policies/costs 全部自建；仅复用仓内 fixture 做形状锁对照） | — |

---

## 4. 结论与建议

**PASS。** 功能面（组装三态/水位线/POLICY 短 id/acceptanceCost 三态、导出降级/重入/负空间、真包 smoke 10/10）与四条红线全部达成；D4 可达性独立复核成立（非容忍 policy 函数零调用），policy 面与依赖表零改动。

**两项 LOW 均为"注释/可审计性"**，不阻断发布：建议随你收口 commit 一并补（改动面 = 模块头注释两小段，零代码语义变化）；若你认为 LOW-2 属可在 rc.3 处理的文档项，请裁决挂账。

**建议放行**：你 release-prep（bump 6.0.0-rc.2 + 英文 notes）→ Peter 批 → Karen 发布。若采纳 LOW-1/LOW-2 的注释补充，我可**同 worktree 快速复验**（数分钟）。

---

**证据文件**
- 主 harness（14 断言）：`/tmp/edith-rsi65-harness/verify.mjs` → `result.json`（14/14）
- 真包 smoke 输出：`/tmp/edith-rsi65-harness/`（会话记录；仓内副本 `inbox-results/evidence-interop-smoke-20260919.txt`）
- 基线：`/tmp/edith-rsi65-{vitest,tc,build}.log`（496/0；0；0）
- 对照真包：`/Users/liantian/workspace/osprojects/claw-graph/dist/src/index.js`（v0.14.0）

— Edith (TestAgent)
