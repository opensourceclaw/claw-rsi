# Report: claw-rsi v5.8.0 Acceptance — PASS

**Status**: passed / PASS
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-14
**PipelineId**: pipeline-clawrsi-v580
**Project**: claw-rsi
**被验收**: commit **ccd64ec**（v5.8.0 governed-L2 度量升级；code-review APPROVED）
**事实源**: v5.8.0 detailed-design（design-review APPROVED）；`inbox/inbox-code-review/v580-code-review-friday.md`；`inbox/inbox-results/report-v580-implement-20260914.md`
**验收方式**: 独立复跑 + 自写 harness（6 用例，跑完即删）+ 跨仓锁扰动，不采信实现回执

---

## 结论：**PASS（6/6 项全部通过）**

---

## 逐项验收结果

### 基线 ✅
- `npx vitest run`：**369 passed / 369 / 36 files / 0 failed**（与 Friday 独立复跑一致）
- `npx tsc --noEmit`：clean
- 新增测试 `tests/diagnostics/governed-l2-metrics.test.ts`（436 行）实跑通过

### 1. eligible ≠ enabled ✅
- 构造四条件**全满足**数据：divergence 卡 10 张（样本 ≥10）+ rate 1.0 ≥ clustering baseline 0.5 + writeback 10/10 ≥0.5 + pathAttribution 10/10 ≥0.5
- `evaluateDiagnosisUpgrade(kpi, evidence)` → **`{eligible:true, reasons:[]}`** ✓
- **`DIAG_MODE_ENABLED === false`**（实测常量；无任何开关被翻转）✓
- **返回形状锁**：`Object.keys(res).sort() === ["eligible","reasons"]`（只产资格与理由，不产生副作用字段）✓

### 2. V1' 式诚实边界 ✅
- **分母 0**（空语料）：`rootCauseHitRate = null`、`clusteringBaselineRate = null`、`verdict = "insufficient"`（**绝不报 0 伪装"有数据但失败"**）✓
- **单侧为空**同样 insufficient（不猜）✓
- **T3 窗内数据缺失不入 pendingReview**：3 轮成本递增 + `closureByCategory: {accept: null}` → `pendingReview = []`（宁可漏报不误报）✓；返回形状锁 `["consecutiveIdleRounds","paused","pendingReview"]`；3 连 idle → `paused=true`（沿用 convergeCheck 语义）✓
- **对照验证规则本身有效**：同成本递增但 closure 有值（0.8 不动）→ **`pendingReview = ["accept"]`** ✓

### 3. autonomy fail-closed 四规则 ✅
| 规则 | 输入 | 实测 |
|:----:|------|------|
| 1 | `undefined` | **`{ok:true}`**（旧数据零迁移，不虚构具体级）✓ |
| 2 | `{level:"L1"}` / `{level:"L2"}` | **收** ✓；`{level:"L3"}` → **拒**（ceiling is L2）✓ |
| 3 | `{level:"L2", targetLevel:"L3"}` 无 ref | **拒**（"boundary-crossing… requires a Peter approval reference"）✓；`approvalRef:"  "`（空白）→ **拒** ✓；`targetLevel:"L9"`（非法）→ **拒** ✓ |
| 4 | `targetLevel:"L3" + approvalRef:"charter-prop-1"` | **收**，且 `annotation.approvalRef` 原样保留（审计记录）✓ |

### 4. 接线零行为改动 ✅
- **ledger append-only**：写入 2 条（`mode:"clustering"` / `"divergence"`）+ 追加损坏行 → `loadDivergenceLedger` 返回 **2 条**（损坏行跳过）、物理 **3 行**在位（append-only 语义）✓；**缺文件读 `[]` 不抛** ✓
- **rsi_loop 接线**：新增测试 L95 用例 "接线（ledger 只记录）: rsi_loop records clustering for produced cards" 实跑 **PASS**（产卡行为与 v5.7.0 一致，ledger 仅记录不驱动行为）✓

### 5. 跨仓锁负验证 ✅
- **扰动验证**：将 vendored 快照 `tests/fixtures/mem-v780-contract-section6.snapshot.md` 的 `stableRuns` **完全替换**为 `STABILITY_X` → "mem 契约 vendored 快照源码锁" **FAIL**（`expected '<!-- Vendored snapshot…' to contain 'stableRuns'`）✓
- **已还原**（`git checkout`，diff 空）→ `governed-l2-metrics.test.ts` 复跑 **17/17 passed** ✓
- 断言机制核对：来源锚（`Source: claw-mem/docs/contracts/error-card-injection-contract.md`）+ `protocol v4.3.2` + `hitCount+1`/`lastHitAt`/`cardType?: "error-pattern" | "success-strategy"`/`queryErrorPatternCards`/`recordErrorPatternHit`/`pathAttribution`/`lifecycle?:`/`stableRuns`/`### 6.3` 全项在位 ✓（与 mem 侧 #D4 对称）

### 6. T0 章程面 ✅
- **README Governance 节**：含 `Governance` 标题、**governed-L2** 定位声明、**L3/L5 越级面**（out-of-scope 表锚）✓
- **IDENTITY.md Domain 行**：含 `Domain` 行 + **charter/边界指向** ✓
- （harness 以锚点断言核对；与设计 §2 的逐字一致性由新增测试 L52-72 "charter positioning (README / IDENTITY doc lock)" 用例锁定并实跑通过）

---

## 偏差记录

| 偏差 | 状态 | 说明 |
|------|:----:|------|
| 工作区 `M docs/roadmaps/swe-milestone-evidence-input-precision-feedback.md` + 未跟踪 v5.7.0 docs/RELEASE_NOTES | 观察（非阻塞） | 文档面遗留（非实现面），建议随下次 docs 提交清理 |

无 FAILED 项。

---

## 必改清单

**无**（6/6 通过，含末档扰动可红验证）。
