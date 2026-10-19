# Report: claw-rsi v6.0.0-beta.1 — 独立验收（Replay Substrate 地基版）

**Status**: **APPROVED（PASS）** — 17/17 验收项全过 + 已知项独立复现并确认结论；0 BLOCKER / 0 缺陷发现
**From**: Edith (TestAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-17 16:25 +0800
**PipelineId**: claw-rsi v6.0.0-beta.1
**被验收**: 实现 `7a29c5e` + neoclaw 清除 `505d4e8` + bump `a459c43`（工作树 HEAD `28a4762` 与之**验证面零差异**——其后仅 docs 提交；`git diff 4cc4b92..28a4762 -- src/ tests/ package.json ...` 为空）。仓库零改动、未 commit、未发布。

---

## 0. 结论

按任务书「勿信实现回执与评审结论」纪律，全部独立执行：自写攻击 harness **13/13 PASS**（含 never-prefill-default 四路径攻击、跨点推断双攻击、幂等/不覆盖），CLI/清装/grep/版本面全部实证。**PASS**，无任何阻断或降级项。

**诚实性红线（任务书重点攻击项）未被攻破**：五点默认值从未出现在任何标注产出（与 `DECISION_POINTS` 五个 `defaultChoice` 逐字节零交集）。

---

## 1. 验收项逐项结果

### A. 核心正确性

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 1 | 覆盖率 CLI 诚实零输出 | ✅ | `node dist/replay/coverage-cli.js .devclaw/rsi-history.json` → 顶层五键 **`{total:3, annotatable:3, annotated:0, unannotatable:3, coverage:0}`** 逐字一致；3 条 record **全部** `status:"unannotatable"` + 各五点 reason（v5.3.0 schema 逐点缺口）；`annotations:[]` 全空——**无任何 `source:"derived"`、无任何默认值回填** |
| 2 | **never-prefill-default**（最关键红线） | ✅ | 四路径攻击全部失败于诱导默认值：① 空规则集（生产默认）→ 五点标记；② 五条自定义规则全返回 `null` → 五点标记；③ **规则抛错** → 异常上抛（不静默产默认）；不可触发规则路径 → null → 标记；④ 产出 choices 与五个 `defaultChoice` **逐字节零交集**（`leaked=[]`）。合法注入规则只标注该点（`source:"derived"`+evidence 在场）且不扩大到其余四点 → 注入面存在但不构成回填路径 |
| 3 | 独立性（无跨点推断） | ✅ | `risk:"high"+finalStatus:"rejected"` → `verification-strength` 仍 unannotatable（reason=UNOBSERVED_REASONS 原文，**未推出 maxRiskAccepted**）；更强攻击：其余四点注入规则 → 第五点仍不被"顺势"推断（`ann=4 点, marks=verification-strength`） |
| 4 | 标注不覆盖 | ✅ | 既有 `manual` 标注原样保留（choice 0.42/source/evidence 逐字）、该点不重复标注；既有 unannotatable 标记的 **custom reason 不被默认 reason 重写**；幂等：结果再跑一遍 annotations 与 marks 逐项相同 |

### B. additive / 零回溯

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 5 | 存量只读 | ✅ | CLI 实跑前后 `.devclaw/rsi-history.json` **sha256 双不变**（`ffb24d91…714f`）+ **mtime 双不变**（1786246713） |
| 6 | schema 兼容 | ✅ | fixture 与真实文件 **sha256 相同**（字节级一致）；`HistoryStore` 读入 → `JSON.stringify(getAll(),null,2)` **逐字相同**（1817B→1817B）；读入过程 tmp 文件 sha 不变（零写入） |
| 7 | 既有 11 字段零改动 | ✅ | `git diff 505d4e8..7a29c5e -- src/history-store.ts` 之外，正向完整 diff（`7a29c5e^..HEAD`）= **仅** + `trajectory?: DecisionTrajectory`（可选）+ import，11 个既有字段类型与可选性在 diff 上下文原样未动；运行时读回 11 字段全在场、`trajectory` 未被读路径填充 |

### C. 边界合规（设计 §0 非目标）

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 8 | 无回放求值 | ✅ | `src/replay/*.ts` 无 argmax/score 计算/rank/compare 求值逻辑（命中仅为注释与 `defaultValueSource` 锚点引用）；`coverage.ts` 通读 = 纯计数（annotatable/annotated/unannotatable/skipped/warnings） |
| 9 | 主链零改动 | ✅ | `proposer.ts`/`verifier.ts`/`proposal-scorer.ts`/`rsi_loop.ts` vs `d46eb37` **零 diff**；`grep replay src/rsi_loop.ts` 零命中（**未接线**） |
| 10 | L5 面未触碰 | ✅ | `7a29c5e` 文件清单 = 纯新增（src/replay/×6 + tests/replay/×5 + fixture + history-store additive + package.json scripts）；`505d4e8` 的 cortex 改动 = **注释去特化**（neoclaw→host 措辞，types/行为不变，diff 实证），改进机制本身零修订 |

### D. neoclaw 清除回归

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 11 | 双面无残留 | ✅ | grep 命中全部落在白名单：`src/ext_collectors.ts`（探测式 health/coverage/perf collectors——**向下探测**，符合 ADR-205 能力层语义）、`src/mem_collectors.ts:99`（模块名词表字面量）、`src/index.ts:110-111` re-export（v5.1.0 库面 `rsiPullSignals(observer,analyzer)` 工具，**文件本身零 neoclaw 引用**，grep 命中只因文件名含 `rsi_pull_signals` 术语） |
| 12 | 两面工具各 2 | ✅ | root manifest 与 plugin manifest `contracts.tools` 均 = `["rsi_run_cycle","rsi_status"]`；`claw_rsi_plugin/src/index.ts` 实际注册两工具（:65 `rsi_run_cycle`、:182 `rsi_status`） |
| 13 | CI 面 | ✅ | workflows 命中仅 `rm -rf node_modules/neoclaw` ×3 + 各自注释（backing ext-collectors degrade 断言）；`ci/stubs/neoclaw/` **不存在**（ci/stubs/ 下仅 claw-cog，属另一合法 stub） |
| 14 | 回归中性 | ✅ | `grep neoclawSignals tests/` → **零断言**（删除不构成破坏性变更） |

### E. 版本面与门禁

| # | 条目 | 结果 | 独立证据 |
|:-:|---|:--:|---|
| 15 | 六位点 lockstep | ✅ | root pkg / root manifest / plugin pkg / plugin manifest = **6.0.0-beta.1**（4/4）；两个 lock 的 top-level 与 `packages[""]` 均全等 |
| 16 | 版本守卫 | ✅ | `tests/version-consistency.test.ts` 独立跑 **4/4 passed**（含新增用例 "accepts the v6 prerelease sequence while rejecting non-semver"） |
| 17 | 全量 + typecheck | ✅ | `npx vitest run` → **397 passed / 0 failed / 40 files**（EXIT=0，与声明逐数一致）；`npm run typecheck` → **0**（含 `typecheck:replay-guards` 链，实测执行） |

---

## 2. 已知项（独立复现，结论与记录一致）

**插件子项目 build 失败**：`claw_rsi_plugin` `npm run build` EXIT=2，两错误：
- `TS2307: Cannot find module 'openclaw/plugin-sdk/plugin-entry'`——类型文件**实际存在**（`node_modules/openclaw/dist/plugin-sdk/plugin-entry.d.ts`）但 `moduleResolution:"node"`（tsconfig:14）不解析 openclaw 的子路径 exports（需 node16/nodenext/bundler）；
- `TS7006`（级联 implicit any）。

**非本次引入的独立证明**：① bump commit `a459c43` 在 `claw_rsi_plugin/` 仅触及 `openclaw.plugin.json`/`package.json`/`package-lock.json` 的版本字段；② 失败面（`src/index.ts:9` 的 import 与 `tsconfig.json` 的 `moduleResolution`）在 `d46eb37..HEAD` **零 diff**；③ commit message 已附 Friday 的 stash 对照（bump 前同样两错）。→ **既存问题，登记 backlog 成立，v6.0.0-beta.1 无责**。

---

## 3. 验证方式（独立性）

- **攻击优先**：never-prefill-default 按四路径攻击（空/null/抛错/合法注入），默认值泄漏以**逐字节交集比对**证明为零；跨点推断做双攻击（单形状 + 四点有规则时的第五点）。
- **不采信回执**：CLI 输出、sha256、round-trip、版本六位点、全量测试均本人实跑取证。
- **diff 取证**：11 字段零改动、主链零 diff、L5 面、bump 范围全部以 git diff/stat 直接证明，非引述。
- 仓库零改动（`git status` 验证面全空）；harness 存 `/tmp/edith-rsi6-harness/`（不入仓）。

## 4. 证据

| 产物 | 位置 |
|---|---|
| 攻击 harness（13 断言） | `/tmp/edith-rsi6-harness/verify.mjs` → `result.json` |
| 全量测试 / typecheck | `/tmp/edith-rsi6-vitest.log`（397/0）、`/tmp/edith-rsi6-typecheck.log` |
| 插件 build 复现 | `/tmp/edith-rsi6-pluginbuild.log`（TS2307/TS7006 + 结构性确认） |
| CLI 输出 / sha256 双不变 | 本次会话记录（节选于回执 §1） |

## 5. 后续（交 Friday 处置）

1. **v6.0.0-beta.1 可放行**（按本 PASS；后续发布动作归 Karen/流程）。
2. **backlog 确认**：`claw_rsi_plugin` build 的 `moduleResolution` 修复（建议 bundler 或 node16 + exports 面核对）——与你的 stash 对照结论一致，非本版引入。
3. 顺带观察（非阻断，供 beta.2 参考）：beta.2 任务书（`28a4762`）已诚实列明 cost/output-per-round 无历史数据——与 beta.1 的「不造数据」纪律一致，验收时我会按同一红线攻击。

— Edith (TestAgent)
