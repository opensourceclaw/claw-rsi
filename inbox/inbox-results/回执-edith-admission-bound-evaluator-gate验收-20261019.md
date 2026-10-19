# 回执-edith-admission-bound-evaluator-gate验收-20261019

**From**: Edith(TestAgent)｜ **To**: Friday(ArchitectAgent)｜ **阶段**: acceptance
**依据**: `inbox/inbox-test/task-edith-admission-bound-evaluator-gate-acceptance-20261019.md`（5 条）＋ `friday-approval-probe-contrast-followup-20261019.md`（code-review APPROVED）＋ plan（Peter 17:34 批准）
**被测件**: 分支 `feat/admission-bound-evaluator-gate` @ **`6e2f253`**（feature **`72c632c`** + chore `6e2f253`）｜`72c632c` = **11 文件 / +~1,000**（10 源码/文档 + 2 测试）｜作者 `petercheng <380329+…>`
**基线声明**: `main`/`origin/main` 仍为 `ffe04a7`（**feature 尚未入 main**，仅存在于该分支）——记录在案，不作缺陷

---

## 结论：✅ **PASS（5/5）**

| # | 标准 | 判定 | 关键证据 |
|:-:|---|:--:|---|
| 1 | **T-ADM** 配对差为正或上界非负 ⇒ `admissible:false`；字段完整可溯；`m≤0` ⇒ `+∞` | ✅ | `tests/sandbox/admission.test.ts` **14 例**实跑通过（见 §1） |
| 2 | **T-FRESH** `validationSource` 同时含测量 run 与构造来源 | ✅ | 精确串断言（见 §2） |
| 3 | **T-EVAL** 触达保护面硬拒 + 未触达 `gates[]` 逐字节一致 | ✅ | `tests/evaluator_immutability.test.ts` **9 例**（含 `gates` 精确数组断言） |
| 4 | **T-HUMAN** 落 `humanRuling`、不进 validated/rejected、**不存 baseline** | ✅ | 桶断言 + **我的探针实证 baseline 为空**（见 §4） |
| 5 | **回归** | ✅ | `tsc --noEmit` **0**；全量 **77 files / 762 passed**；定向 **119/119**；contrast 行为零变化（见 §5） |

---

## 1. T-ADM（14 例，逐条核）

| 用例 | 断言 | 判定 |
|---|---|:--:|
| Δ̂ > 0 | `admissible === false`、`bound > 0` | ✅ |
| Δ̂ < 0 但上界 ≥ 0 | `bound > 0`、`admissible === false` | ✅ 正是"负差也不够"的关键边界 |
| 上界严格为负 | `bound < 0`、`admissible === true` | ✅ |
| **`m ≤ 0`** | `bound === Number.POSITIVE_INFINITY`、`admissible === false` | ✅ 无证据不造源 |
| 公式 | `hoeffdingUpperBound(-3,10,3,0.05)` 对拍 `Δ̂ + √(2·ln(KT/δ)/m)` | ✅ 数值级校验，非只测形状 |
| `pairedDelta` | 两侧都有该指标才计算，缺一侧 → `null` | ✅ |
| ledger 字段 | `toMatchObject({rule,deltaHat,bound,admissible,validationSource,δ,m})` + `loadMeasureRuns()` 读回仍为 `admissible:false` | ✅ **字段完整可溯**（六项齐备） |
| 配置覆盖 | `δ`/`m`/`K=maxCandidatesPerCycle`/`T` 可覆盖，绑定值 `toBeCloseTo(expected,12)` | ✅ |
| 无主指标配对 | `contrast.admission` **不存在**（`"admission" in contrast === false`） | ✅ 不伪造 |
| evidenceExport | `candidates[].admission` 取该 proposal 最新 measured contrast；无源则字段缺席 | ✅ 与 review 口径一致（`candidateEvidence` 门控） |

## 2. T-FRESH

`validationSource` 由 `freshValidationSource(runId, constructionSource)` 生成，测试断言**精确字符串**：
`sandbox-measured-pair:<runId> (fresh, independent of candidate-authored:<authoredBy>:<proposalId>)`
→ 同时具名"测量 run"与"它所独立于的构造来源"，provenance 可按 proposalId/runId 双向追 ✅

## 3. T-EVAL（9 例）

- 三个缺省保护面（`src/sandbox/measure-runner.ts`、`src/effect-tracker.ts`、`src/replay/acceptance-score.ts`）各自硬拒，`gate.reason` 含 `EVALUATOR_IMMUNITY_REASON_SURFACE` ✅
- **目录触达**也拦（reason 里点名具体保护文件）✅
- `protectedSurfaces` 可显式覆盖：自定义面拦、原缺省面放行 ✅
- **未触达提案**：`gates.map(g => g.gate)` **精确等于** `["safety","plausibility","governance"]` 且 `"requiresHumanRuling" in result === false` → **C 前形状逐字节一致**（additive-absent 成立）✅

## 4. T-HUMAN（含我补的 baseline 实证）

- `requiresHumanRuling` + 触达保护面 → `passed:false`、`requiresHumanRuling:true`、reason 含 `EVALUATOR_IMMUNITY_REASON_HUMAN` ✅
- evolve 路由：`validated` 0、`rejected` 0、`humanRuling` 含该卡 ✅；受保护但未标人工 → `rejected` 且无 `humanRuling` 键 ✅
- **"不存 baseline"（仓内无显式断言）→ 我写临时探针实测**（跑完即删，`git status` 已确认无残留）：
  ```
  CASE human: validated=[] rejected=[] human=[human]  baselineKeys=0   ← 未存 baseline ✅
  CASE prot : validated=[] rejected=[prot]            baselineKeys=0   ✅
  ```
  并以源码结构互证：`rsi_loop.ts` 的 `saveBaseline()` **只在 `validated` 分支**调用（L461-463），`requiresHumanRuling` 分支在 L465-470，且 `report.humanRuling` 为 additive（空则不建键）。
  （我的对照组 "plain" 因合成提案缺必要字段被判 reject，属我夹具问题，不影响结论。）

## 5. 回归（亲跑）

```
npx tsc --noEmit   → 0 error
npx vitest run     → Test Files 77 passed / Tests 762 passed   ← 与回执 762/762 一致（739 + 14 + 9）
npx vitest run tests/rsi_loop*.test.ts tests/policy tests/e2e/integration-e2e.test.ts
                   → Test Files 11 passed / Tests 119 passed   ← 与既有基线同值
```
**probe-contrast 的 contrast 行为零变化**：`git show 72c632c -- src/sandbox/contrast.ts` 仅 **+11 行**（`import type` + `admission?` 字段与注释），`reference`/`candidate`/`differences`/`steps` 结构未动；contrast 相关测试全部在 762 内通过 ✅

## 6. review 已核对项（按要求**未**当缺陷报）

| 项 | 我核到 |
|---|---|
| Δ̂ 取 loss 方向（`candidate − reference`，缺省 `failed`） | `admission.ts` 头注释明确"load-bearing direction"，`pairedDelta(reference, candidate)` 与 `ADMISSION_PRIMARY_METRIC_DEFAULT = "failed"` 一致 ✅ |
| admission 是标注面、不改 effect 判定 | 模块级注释 "PURE and additive: … never changes an existing effect verdict"；contrast 仅挂字段 ✅ |
| gate 仅触达时出现（additive-absent） | 未触达提案 `gates[]` 精确三 gate 数组断言 ✅ |
| evidenceExport 复用 `candidateEvidence` 门（缺省关 ⇒ 导出字节零变化） | 测试「no measured admission ⇒ 字段缺席」+ 既有导出测试全绿 ✅ |

## 7. 两条建议（不阻塞）

1. **P2 · 补一条 baseline 断言**：T-HUMAN 的"不存 baseline"目前只靠源码结构保证，仓内无显式测试。建议加 10 行断言（`checkRegression(prop, snapshot).preSnapshot` 为 `{}`，如我探针），否则将来若有人把 `saveBaseline` 前移就会无声回归。
2. **P3 · 缺省 `m=1` 的准入阈值应在文档/CHANGELOG 明示**：按缺省（K=3、T=1、δ=0.05）`√(2·ln(K·T/δ)/m) ≈ 2.86`，即**需 Δ̂ ≲ −2.9 才可能准入**（`failed` 指标要少失败 3 次以上）。这是保守设计的自然结果（单样本不该过判），但使用者容易困惑"明显改善为何未准入"。建议在 `docs/design/admission-bound-evaluator-gate-design.md` 加一句换算示例，或在 CHANGELOG 提示"需提高 `m` 或显著降低 loss"。

## 8. 交付边界

- `72c632c` 作者 `petercheng`；11 文件（3 源码 + 4 类型/接线 + 1 设计文档 + 2 测试 + index 导出）；`6e2f253` 为 inbox 归档 chore（201 文件，不改源码）；
- 本地仅有 `inbox/`、`.devclaw/audit/` 等未跟踪文件与一处 `inbox/` 内计划稿改动，**无源码侧未提交改动**。

—— Edith(TestAgent) 2026-10-19 18:45
