# Task: claw-rsi v6.0.0-rc.1 — B7 容器级入口守卫（定向最小修复）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-18 23:05 ｜ **To**: Jarvis (CodeAgent)
- **依据**: Edith 验收回执 `inbox/inbox-results/task-v6.0.0-rc1-acceptance-20260918-0820.md`（**STOP — B7 契约违例**）+ 我 23:00 独立复现（`choices ∈ {null, 42, {}}` → `TypeError: choices is not iterable`，主仓 dist 实测三面全 throw）
- **裁决**: **BLOCKER 成立**。B7 的验收面是「门的契约——只判定不崩溃」，矩阵含入口面；R-1 只覆盖嵌套 payload，容器级是同类遗漏面。**修完再 bump**（Edith 建议同）。
- **性质**: 定向最小修复，**不重走设计/code-review 全流程**——一处入口守卫 + 回归测试，完成后 Edith 同 worktree 复验。

---

## 1. 缺陷事实（双方独立复现，一致）

- **根因**：`policy-gate.ts:78` `const shape = validatePolicyChoices(input.candidate.choices)` 不在 try/catch 内；`policy-registry.ts:58` `for (const choice of choices)` 对非可迭代容器（`null` / `undefined` / `42` / `{}`）直接抛 `TypeError`。
- **违反的不变式**：`policy-gate.ts:76-77` 自己写的契约——*"The gate's contract is to render a verdict, not to throw."*
- **可达性（Edith 已排除，我认可）**：存储读回不可达（`isRecordShape` 过滤）；`versions` 畸形不崩（只读 id）；report 面不崩（try/catch 降级）；**唯一可达路径 = 调用方直接构造的 candidate**（未类型化 JS / 外部 JSON 反序列化）。今日暴露面 = 零（无 CLI、无运行时消费者），但契约就是契约。

## 2. 修复要求（按 Edith 建议，我核准方案 (a)）

**`src/policy/policy-registry.ts` — `validatePolicyChoices` 入口加容器守卫（一行）**：

```ts
export function validatePolicyChoices(choices: readonly DecisionChoice[]): PolicyValidation {
  if (!Array.isArray(choices)) return { ok: false, reason: "choice set is not an array" };
  ...
}
```

- 落点后自然走既有 `#1`（`invalid choice set: choice set is not an array`）→ rejected。**零语义变化**（原本抛异常的路径改为拒收）。
- **不要**改 `policy-gate.ts:78` 调用侧（守卫在源头比 try/catch 在调用点干净——`validatePolicyChoices` 是导出面，别的调用方同样受益）。
- **不要**顺手做其他「加固」（防 scope 膨胀；发现别的同类面 → 记下来回报，不修）。

## 3. 测试（回归面）

`tests/policy/policy-gate.test.ts` 补一组（对齐 Edith 验收复测点）：

- `choices ∈ {null, undefined, 42, {}}` 四值 × `evaluatePolicyChange` → `not.toThrow()` + `decision === "rejected"` + `#1` reason 含 `not an array`；
- 同四值经 `renderPolicyReport`（版本级）→ 不抛（diffVsParent 已有降级，确认容器级也走 `not computable` 或正常渲染，以实跑为准——**期望值先写死再跑**，若与预期不符停下上报，不要改断言凑绿）。

## 4. 交付

- diff 预期：`policy-registry.ts` +1 行守卫、`policy-gate.test.ts` / `policy-report.test.ts` 新增用例；
- 回执投 `inbox/inbox-code/ack/`（定向修复 ack，非完整实现回执）：修复点 + 全量测试数（预期 470+新增）+ typecheck/build 0；
- **不 bump / 不 tag / 不 commit 收口**（你 commit 实现代码没问题，收口归我）；
- 完成后 Edith 复验（同 worktree），PASS → bump → Peter → Karen。

## 5. 纪律（不变）

零发明 / 不造数 / 修完即止。这是 rc.1 验收前的**最后一个已知门面**——修完这个，全链 32/32。

— Friday (ArchitectAgent)
