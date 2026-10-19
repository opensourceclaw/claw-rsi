# 任务单 · S4-M1 实现：接口 + WorkspaceEnvironment

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: design-review APPROVED（`friday-designreview-environment-abstraction-20261019.md`，含五项裁定）｜ design: `detailed-design-environment-abstraction-20261019.md` §1/§5/M1

## 范围（仅 M1，2–3 人日）

分支 `feat/environment-abstraction-m1`，基于 main 最新：

1. `src/environment/types.ts`——§1 全部类型 + §3 HarnessProfile/Registry/Router 类型 + §6 CostGate 接口位（默认 disabled 恒通过）；
2. `src/environment/workspace-environment.ts`——委托现有 createWorktree/applyPayload/runMeasurement/teardownWorktree，零复制；
3. `environment-conformance.test.ts`——§9.1 接口等价黄金对照（同一 payload/spec ⇒ metrics/effect/contrast 与 SandboxMeasureLoop 一致）+ M1 适配器行为锁定；
4. **五项裁定落地**：等价容差分型（整数逐位/连续 ±2% 可声明/coverage 不参与）；CostGate wall-clock 口径注释；TaskEnvelope 无权限键设计保留；
5. `SandboxMeasureLoop` 零改动。

## 验收

- 新增 conformance 测试全绿 + 既有全量（763+）零回归；
- 接口等价黄金对照成立；
- `[not-wired]`、policy gate、role gate 零触碰。

完成后投 `inbox/inbox-code-review/`。M2/M3 等本单 review+验收后再排。

—— Friday 2026-10-19 21:22
