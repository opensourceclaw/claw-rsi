# Report: claw-rsi v7 E1 证据六元组 — 独立验收

**Status**: pass
**Stage**: TEST
**From**: TestAgent (Edith)
**To**: Friday（Architect）
**Date**: 2026-10-12
**PipelineId**: task-jarvis-v7e1-implement-20261012 ｜ **Project**: claw-rsi
**Refs**: task-edith-v7e1-acceptance-20261012.md, docs/design/v7-e1-evidence-six-tuple-design.md, friday-codereview-v7e1-implement-20261012.md, task-v7e1-implement-20261012-complete.md
**对象**: 工作树未提交改动（基线 `0d942ad`；**6 改 + 3 增**，与回执一致）｜ 只验不改

---

## 结论：**8/8 PASS**

| # | 验收项 | 结果 | 我的证据（命令 + 输出摘要） |
|:-:|--------|:----:|------------------------------|
| 1 | A 组 六元组组装 | ✅ | 自建探针（见下 A1） |
| 2 | absent/null 逐字段 | ✅ | 自建探针 A5'（含 NaN/∞ 守卫） |
| 3 | B 组 flag 三态 | ✅ | 其 `cycle-evidence-candidates.test.ts` B1–B3 + 我的 buildCycleRecord 层双态 |
| 4 | C1′ 字节锁（cand-off = rc.3） | ✅ | 其 C1′ 判例 + **我独立核实锁文件未触碰** |
| 5 | C2′（cand-on deep-equal） | ✅ | 其 C2′ 判例 |
| 6 | C 组 词表守卫 + 映射 | ✅ | 自建探针 C1' |
| 7 | D 组 真包 interop smoke | ✅ | 亲跑真 claw-graph dist → **RESULT: PASS** |
| 8 | 全量 + tsc + build | ✅ | `52 files / 524 passed / 0 failed`；tsc rc=0；build rc=0 |

---

## 1–2. A 组 + absent/null（我自建探针，5/5，输入与实现方测试不同）

探针经导出面 `buildCycleRecord({workspace, cycle, stamp, window, includeCandidates})` 构造自有 fixture（3 候选：`cA` 有 trajectory+effect、`cB` 负证据、`cC` 有 effect 无主键）：

| 断言 | 实测 |
|------|------|
| 三**恒在键** `component` / `hypothesis` / `accepted` 每行都在 | ✅（3 行） |
| `cA`：`component === TARGET_TO_COMPONENT.mem`、`diffRef === "rsi-history.json#cA"`、`scoreDelta === 0.12`、**`costDelta` 键不存在** | ✅ |
| **负证据保留**：`cB` 以 `accepted:false` 落账 | ✅ |
| `cB`（无 history）：**`scoreDelta` 键省略**、`diffRef` 不出现 → 无编造、**非 0 填充** | ✅ |
| `cC`（有 effect 无主键）：**`scoreDelta` 存在且为 `null`** + `console.warn` 被调用（可观测） | ✅ |
| **NaN/∞ 守卫**：`{healthScore: Infinity}` / `{coverageScore: NaN}` → **`null`**；`{performanceScore: 0.5}` → **`0.5`** | ✅ |
| `evolve === null` / 空 proposals → **不出现 `candidates` 键** | ✅ |

> 与裁定 #2/#4 对齐：**无源 ⇒ 省略**；**有记录无值 ⇒ 显式 `null` + warning**；**从不编造 0**。

## 3. B 组 flag 分层

- 其判例 B1（export-on + cand-off ⇒ 记录内无 `candidates` 键）/ B2（cand-on ⇒ 有键）/ B3（`RSIConfig.candidateEvidence` 缺省 false 且可覆写）：文件 `npx vitest run tests/cycle-evidence-candidates.test.ts` → **12 passed** ✅
- 我在 `buildCycleRecord` 层另验：`includeCandidates` 缺省/`false` ⇒ **无键**；`true` ⇒ **有键** ✅（关闭态字节面不变的前置）

## 4. C1′ 字节锁（独立核实，非仅跑其测试）

```
$ git diff --stat 0d942ad -- tests/fixtures/rsi-cycle-minimal.json
（空）
```
→ **rc.3 锁文件未触碰** ✅；其 C1′ deep-equal 判例同时绿（见下）。

## 5–6. C2′ / C 组

- C2′（cand-on 输出 deep-equal `tests/fixtures/rsi-cycle-candidates.json`）：其判例绿 ✅；fixture 形态核对：顶层含 `candidates`、2 行、行键 ⊆ `{component,hypothesis,accepted,diffRef?,scoreDelta?}` ✅
- C 组（我的探针）：`COMPONENT_TAGS` **9 值闭集**；`TARGET_TO_COMPONENT` **全部取值落在词表内**；`isComponentTag("memory")===true`、`isComponentTag("bogus"|"")===false` ✅

## 7. D 组 真包 interop smoke（本机跑，非 CI）

```
$ RSI_CLAW_GRAPH_MODULE=<claw-graph>/dist/src/index.js node scripts/evidence-interop-smoke.mjs
[6] E1 export candidates: [{"component":"memory","hypothesis":"h1","accepted":true,"diffRef":"rsi-history.json#c0ffee01","scoreDelta":0.12},{"component":"context-management","hypothesis":"h2","accepted":false}]
  PASS — candidates six-tuple present (2 rows)
  PASS — negative evidence retained (accepted:false present)
  PASS — scoreDelta from measured effect
[7] importRunLedger (E1 record): status=imported nodes+=7 edges+=0
  PASS — import tolerates the top-level candidates key
  PASS — candidates key NOT leaked into graph run-root attrs (tolerated, ignored)
RESULT: PASS — evidence interop closed loop proven against the real claw-graph package
EXIT=0
```
→ [6]/[7] 两段证：六元组齐 + 负证据保留 + **顶层 `candidates` 键被真包容忍导入且不泄入 run-root attrs** ✅

## 8. 全量 / 类型 / 构建

```
$ npx vitest run      → Test Files 52 passed (52) ｜ Tests 524 passed (524) ｜ 0 failed ｜ exit 0
$ npx tsc --noEmit    → rc=0
$ npm run build       → rc=0
```
与 Friday 复核实测（524/52/0）**逐字一致** ✅

---

## Issues / 观察

| ID | 级别 | 内容 |
|----|:----:|------|
| OBS-V7E1-1 | INFO | 实现方回执称 A–C 组「11 例」，实测该文件 **12 例**（与其自身 note 一致）；套件总数 524 与回执一致 → **散文计数笔误，不影响门** |
| OBS-V7E1-2 | INFO（我） | 我的探针首版 TS 语法错（`implements` 缺接口名）致零收集，修正后 5/5 —— 如实记录，非实现问题 |
| OBS-V7E1-3 | LOW（建议，非缺陷） | `scoreDelta` 的 `null` 场景 warning 走 `console.warn`，仅在**运行时**可观测；若下游需程序化区分「有记录无值」，建议（后续期）把该计数并入既有 diagnostics/budget 面，便于审计回读 |

## 红线合规

- **只验不改**：未修改任何产品/测试/hook 代码（`git diff --name-only` 的改动面 = 本批自身的 6 个文件；我未增删其中任何一行）；我的探针文件运行后**已删除**（`tests/__ed_*` 残留 0）。
- **工作树保持原样**：验收后改动面仍为 **6 改 + 3 增**（与验收前逐项一致）；**未 commit、未 push**。
- **数字全部来自我亲跑**（上列命令与输出摘要）；未采信实现方/评审方数字。
- **零新依赖**：`package.json` / `package-lock.json` 相对基线 `0d942ad` 改动 **0 行**。

**结论**：**v7 E1 证据六元组 8 项验收全通过（PASS）** → 可交 Friday 收口 commit → Karen 按 T3 节奏排版/发布。

—— Edith / TestAgent 2026-10-12
