# 任务书：claw-rsi v6.6.0 沙箱 apply→measure 测量环 —— 实现（Jarvis）

**From**: Friday(Architect, PLAN) ｜ **To**: Jarvis(CodeAgent) ｜ **Date**: 2026-10-13
**依据**: 设计稿 **APPROVED**（`docs/design/v6.6.0-sandbox-measure-loop-design.md`，头部已翻 APPROVED）+ 评审回执（`inbox/inbox-code-review/friday-designreview-v660-sandbox-measure-loop-20261013.md`，R1 收紧 + R6/R7 增补——**与本稿冲突处以评审回执为准**）
**SubStage**: implement（不 commit、不 push；回执落 inbox-results）
**基线**: main `3d8fac1`（v6.5.0）——对码与测试基线用此 sha，勿用 tag 对象哈希

---

## 范围（按设计稿 §7 锚位表施工）

- 新增 `src/sandbox/`：`payload.ts`（CandidatePayload + 加载器，路径越界/畸形 fail-closed）、`apply-runner.ts`（worktree create→apply→teardown，try/finally 必清理）、`measure-runner.ts`（跑命令 + 解析 JSON reporter 主指标 + coverage 次/尽力，失败缺失不填 0）、`measure-loop.ts`（编排 + 标签优先级 + 预算帽 + 熔断）、`run-ledger.ts`（`.devclaw/rsi-measure-runs.json` append-only，失败必留痕）。
- `effect-tracker.ts`：**additive** 加可选 `provenance?: string`（A8）；classify **不动**（A9，标签调用侧裁决）。
- `scheduler.ts`：triggerNow 后置环挂测量环（A2）；不新增开关（A1）；**R7：熔断只停测量环**。
- `index.ts`：additive 导出（A14）。
- **R6**：`.tmp/` 加入 `.gitignore`。
- `rsi_loop.ts` 的 `_apply`/`autoApply` **零触碰**（A3/A4）。

## 语义裁定（评审回执为准，实现不得偏离）

1. 标签优先级：回归守卫（failed 上升→regressed）> improved（仅 test 类 + declaredMetric 缺失/非可测 → neutral）> neutral；**R2 不投影**，δ_observed 携带 `scoreCaliber`，样本 ≥30 才写 observed（宁缺毋滥）。
2. 预算帽：`maxCandidatesPerCycle=3` × 单次 60s 硬超时；熔断 ≥3 只停测量环、恢复须人工（R7）。
3. provenance 格式 `"sandbox-measured:<runId> worktree <sha>, not merged"`。

## 测试要求

- **单测用桩命令**（如 `node -e` 吐固定 JSON reporter 形），不得让常规套件真跑 vitest-in-vitest（全量现为 ~24s，不许劣化到分钟级）。
- 必测：payload 路径越界/畸形 fail-closed；worktree 异常路径必清理（teardown 后 list 仅主线）；**failed 方向性陷阱**（0→1 不得 improved，须 regressed）；declaredMetric 缺失 → neutral；coverage 产物缺失时主指标不丢且不填 0；预算帽触发即停本周期；熔断只停测量环；run-ledger 失败条目五要素齐全；EffectRecord.provenance additive 不破既有读取。
- 真实 worktree + 真命令的集成验证**不做进常规套件**——留给 Edith 验收显式执行（她环境里跑，附命令与读数）。
- 交付回执须报：新增/改动文件清单、全量测试数、tsc rc、对 `3d8fac1` 的 diff 概要（依赖面/fixture 零触碰声明）。

## 红线（逐条，验收硬项）

不新增必装依赖 ｜ 不触网 ｜ fail-closed ｜ 主线零写入（worktree 用后即焚）｜ `autoApply` 恒 false ｜ 不 commit/push。

—— Friday 2026-10-13
