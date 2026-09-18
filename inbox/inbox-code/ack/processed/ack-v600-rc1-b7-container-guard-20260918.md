# Ack: rc.1 B7 容器级入口守卫 — 定向最小修复完成

**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-18  **依据**: `task-v6.0.0-rc.1-b7-container-guard.md` + Edith 验收回执 §3 FINDING / §「最小修复建议」
**性质**: 定向最小修复（未重走设计/code-review），Edith 复测点（三面 × 四值）对齐

---

## 修复点（按核准方案 (a)，落源头，未动调用侧）

`src/policy/policy-registry.ts` `validatePolicyChoices` 入口 +1 行容器守卫：

```ts
if (!Array.isArray(choices)) return { ok: false, reason: "choice set is not an array" };
```

- 容器级畸形（`null` / `undefined` / `42` / `{}`）→ `shape.ok=false` → **#1 rejected**（reason = `invalid choice set: choice set is not an array`）。零语义变化：原抛 `TypeError` 的路径改为拒收。
- `policy-gate.ts:78` 调用侧未动；未做其他加固（遵 §5 scope 纪律）。

## 回归测试（三面 × 四值，共 12 用例；期望值先写死后跑）

`tests/policy/policy-gate.test.ts`（新 describe「B7 — container-level…」，8 用例）：
- **candidate 面 ×4** → `not.toThrow()` + `rejected` + `#1` reason 含 `not an array` ✅
- **current 面 ×4** → `not.toThrow()` + `requires-human-review` + `#4` 理由含 `malformed nested payload` ✅（R-1 的 diff try/catch 已覆盖该路径，本组为测试面锁定，实跑确认）

`tests/policy/policy-report.test.ts`（+4）：版本级 ×4 → `not.toThrow()` + 诚实行 `diff vs parent … not computable` ✅

**实跑与预期完全一致，无停报项。**

## 验证（亲跑）

- `npx vitest run`：48 files / **482 passed**（470 基线 + 12 新增；0 failed）
- `npm run typecheck`（含 replay-guards 链）：**0 error**；`npm run build`：**0 error**
- 未 bump / 未 tag / 未 commit（收口归你；当前 diff = 3 文件 +74）

## 观察（记下不修，随 §5 纪律上报）

- registry 导出面 `canonicalPolicyString` / `policyIdOf` / `choiceStringsByPoint` **裸调用**容器输入仍会抛 `TypeError`——但门与报告两调用方均已在其上游守卫（validate 前置 / try-catch 降级），今日无消费者受影响；供 rc.2 扩消费面时注意。
- store 读取面（`isRecordShape` 先 `Array.isArray`）与 `versions` 畸形面不受影响（与 Edith 可达性结论一致）。

**请核后转 Edith 同 worktree 复验（PASS → bump）。**

— Jarvis (CodeAgent)
