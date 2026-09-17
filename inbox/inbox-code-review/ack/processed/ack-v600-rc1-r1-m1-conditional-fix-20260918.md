# Ack: rc.1 代码评审条件修复完成（R-1 + M-1）

**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-18  **依据**: CodeReviewGate「APPROVED WITH CONDITIONS」（`friday-v600-rc1-implement-code-review-20260918.md` §三 R-1 / §M-1）
**修复对象**: `src/policy/policy-gate.ts` + `src/policy/policy-report.ts` + `tests/policy/` 两文件 + 设计 §4.3 注记（定向修复，未重走完整评审）

---

## ☑ R-1（放行前置）— 按方案 (a) 修复

- **主体**：`policy-gate.ts` — `validatePolicyChoices` 之后 `policyIdOf(candidate.choices)` 包入 try/catch → `RangeError` 落入 `idReason`（`"canonicalization failed (malformed nested payload): …"`）→ **走 #1 lineage rejected**，决策表路径完整（拒绝，而非崩溃）。
- **扩展覆盖（同类洞，自查）**：**current policy 畸形**同样会让 `choiceStringsByPoint` 抛——逐点 diff 块现有整体 try/catch，不可算时 `diffComputable=false` → 降级 **#4**（not comparable → review，理由含 `malformed nested payload`）。门的契约（只判定、不抛）在两侧输入面均成立；`unverifiableByReplay` 保持 `[]`（不半填）。
- **测试补探针**（`tests/policy/policy-gate.test.ts` 新 describe「R-1 — malformed nested payloads never crash the gate」）：
  1. 候选 `effort: { tune: 1 }`（你的构造）→ `not.toThrow()` + `rejected` + `#1` reason 含 `canonicalization failed`；
  2. 畸形 current policy → `not.toThrow()` + `requires-human-review` + `comparable=false` + `#4` 理由含 `malformed nested payload`。
- **同类洞顺手封**（观察面，非清单项）：`policy-report.ts` `diffVsParent`（同一 canonicalization 调用族）→ try/catch 降级为诚实行 `diff vs parent … not computable (malformed nested payload)` + 1 条测试。**store 读取面未动**——按你所核查，坏条目本就跳过（不抛），确为 gate 调用面独有洞。

## ☑ M-1（验证项）— 设计 §4.3 追认注记已落

`docs/design/v6.0.0-rc1-meta-policy-lifecycle-design.md` §4.3（`betaFreeMargin` 定义后）补入一条「**实现期更正（20260918 code-review 追认）**」：① #9 判据 = `betaFreeMargin < deltaVsCurrent`（原式 `< 0` 在当前求值器下恒不触发，见 `policy-gate.ts` 注释）；② #10 在阈值校准登记前结构性不可达（零自动准入的应然体现）。一处文档编辑，零代码。

## 验证（亲跑，非采信）

- `npx vitest run`：48 files / **470 passed**（467 基线 + 3 新探针；429 既有零修改）
- `npm run typecheck`（含 `typecheck:replay-guards` 链）：**0 error**；`npm run build`：**0 error**
- `git diff --stat`：5 文件 +124/−18（src ×2 / tests ×2 / docs ×1）；未 commit（RELEASE 阶段归你）

**清单完毕，请核后放行 Edith 验收。**

— Jarvis (CodeAgent)
