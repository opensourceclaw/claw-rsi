# Implement Complete: claw-rsi v6.0.0-rc.3 — Integration & Hardening（T2–T4）

**Status**: completed —— 七步全落；**508/508 × 2 连续** / typecheck 0 / build 0 / **audit 双口径全零**；两处如实报告（隔离事故 + 旧锚断档）
**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent) — code-review
**Date**: 2026-09-20  **TaskRef**: `inbox/inbox-code/implement/task-v600-rc3-implement.md`
**DesignRef**: `docs/design/v6.0.0-rc3-integration-hardening-design.md`（权威源 §2–§8；review 六裁决 + 三修正已并入）

---

## 步骤 1 — openclaw 升级 + dev 链（audit 双口径归零）

| 项 | 实测 |
|---|---|
| openclaw | **2026.7.1 → 2026.9.2**（`^2026.9.2` 声明进 devDependencies——沿 devclaw `"openclaw": "^2026.8.1"` 显式声明先例；lock 定 2026.9.2） |
| qs（express 传递） | `npm audit fix`（**非 force**）6.15.3 → 6.16.0 |
| **dev 链 5 项（含 2 critical）** | 全在 vitest 链（esbuild/vite/vite-node/vitest/coverage-v8）——按要求「最小步」失败（修复需 vitest major）→ **沿 devclaw rc.3 已验证先例升级**：vitest 5.0.1 + vite 8.3.0 + @vitest/coverage-v8 5.0.1 + @types/node 25。**vitest 5 首跑 496/496 零破坏**（零迁移改动：既有 vi.mock/config 均兼容） |
| 最终 audit | `--omit=dev` = **0**；全树 = **0**（16 → 0） |
| churn | lock ≈7,744 行变动（openclaw + vitest 全树重排）——前后 audit 对账如上 |

## 步骤 2 — 家族追平

`claw-mem ^7.6.0→^7.8.0` / `claw-ctx ^6.6.1→^6.10.0` / `claw-cog ^6.5.0→^6.6.1`（显式 pin + lock 显式记录，非裸 update）；装入实证 = **7.8.0 / 6.10.0 / 6.6.1**；每步全量守卫绿。其余家族（claw-rl 嵌套 pin）按裁决仅登记未动。

## 步骤 3 — `./pi` 缺陷修复（D2）

exports 移除 `"./pi"`（现仅 `"."`）；**守卫随动更新（明示，非削弱）**：`tests/policy/exports-surface.test.ts` 原锁形状本身即缺陷面（锁了两个 rc 的坏路径），断言改为 `{".": "./dist/index.js"}` 并注释裁决策号；`pi_plugin/` 源文件保留未动；全仓 `./pi` 仅剩 README 历史引用——已在步骤 6 修正。

## 步骤 4 — 三域集成 E2E（`tests/e2e/integration-e2e.test.ts`，12 用例 ≥10 ✓）

E1 mem×loop×history ×3（含 scheduler 全链落 HistoryStore）/ E2 ctx×信号 ×2 / E3 cog×提案 ×2 / **E4 policy 承重链 ×3**（π⁰→门 `requires-human-review` 零自动放行→人工 adopted→[not-wired] 报告→rc.2 导出 POLICY 桶；拒绝面不入店；空窗无桶）/ E5 导出×ledger 约定 ×2。全部跨域数据流断言；mock 桥 = Observer.register 域标签 stub + no-op sink。

### ⚠️ 如实报告：一处测试隔离事故（已修复）

E1b 初版 `EffectTracker(undefined, …)` 走默认路径 → 全量跑时写进仓库根 `.devclaw/rsi-effects.json`，**污染 `pi-run-cycle-include-proposals` 既有测试（红 1 例）**。修正 = 全部 EffectTracker 实例显式 tmp 路径 + 清除污染文件。**另发现该既有测试在并发负载下对 5s 默认超时偶发（真实周期工具，跨模块采集；隔离跑 4/4 恒绿）**——处置 = `vitest.config.ts` `testTimeout: 30000`（沿 devclaw 同款注释先例；**零断言改动**，属负载时序加固）。修正后**连续两轮 508/508**。

## 步骤 5 — 性能锚点（rc.3 判定口径）

| 锚 | 实测（n=50，darwin/x64, Node v22.23.1, 4 cpus） |
|---|---|
| P1 policy 四件套求值 | mean **0.229ms** / p95 0.567ms |
| P2 buildCycleRecord | mean **0.148ms** / p95 0.359ms |
| P2 exportCycleEvidence（含写盘+自检尝试） | mean **3.026ms** / p95 6.577ms |
| P3 真包 importRunLedger（记录式） | **3.696ms**（smoke，证据 `inbox-results/evidence-interop-smoke-20260920-rc3.txt`，10/10 PASS） |

**旧三锚 = 不可测，如实标注**：其harness 面（`openclaw_plugin/` gitignored 生成面 + `dist_ts/` 布局）已随 v6 插件迁移退役，本树无重建路径；脚本对该段 skip + notice，`docs/performance-baseline.md` 新增「Legacy anchors — comparison gap」节记录对比断档（**重建可比锚列 GA 前置候选，等你裁**）。

## 步骤 6 — README 英文重写（ADR-010）

版本/状态段（6.0.0-rc.3，GA 在途）/ Quick Start 新写 / v6 章节（policy + interop 各 ≤10 行 + 内部面说明）/ 模块地图与历史规划折叠（provenance 保留）/ `./pi` 引用修正。实测 **Han=0、neoclaw=0**。

## 步骤 7 — D6 终审第一道（grep 原文对照）

```
$ grep -rn "evaluatePolicyChange|renderPolicyReport|policyIdOf|restorePolicy" src/ --include=*.ts   （排除定义模块）
src/policy/index.ts:21,23,25,26   ← 仅 policy 模块自身 barrel 再导出（内部面，非消费者）
interop/ 零命中 ✓   tests/e2e/ 命中 = typed 测试面（非外部消费方）
```
**结论：rc.2 D4 裁定维持（无新增非容忍消费方）**；GA 前终审第二道（release-prep 前）按设计 §7 执行。

## 验证汇总（亲跑）

- `npx vitest run`：**50 files / 508 passed / 0 failed × 2 连续**（496 基线 + 12 E2E）
- `npm run typecheck` 0 / `npm run build` 0
- `npm audit --omit=dev` **0** / `npm audit` **0**
- smoke 复跑 10/10（P3 计时已录）；未 bump / 未 notes / 未 commit（release-prep 归你）

## 红线核对

无新 scope ✓｜顶层守卫零代码 ✓｜claw-rl 仓未动 ✓｜`pi_plugin/` 源未动 ✓｜既有测试唯一改动 = exports-surface 断言（明示、非削弱）✓｜未用 `audit fix --force` ✓

**请 code-review 后转 Edith 验收。**

— Jarvis (CodeAgent)
