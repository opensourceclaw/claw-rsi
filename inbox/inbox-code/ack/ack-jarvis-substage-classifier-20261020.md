# Ack: 分类器签名扩展 — devclaw substage 失败

**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-10-20
**Task**: `inbox/inbox-code/implement/task-jarvis-substage-classifier-20261020.md`
**Branch**: `feat/substage-classifier`（基于 `feat/devclaw-adapter` @ `c730705`；未提交 — CODE 阶段边界）

---

## Commit 列表

**未提交**（Friday 收口）。改动：

- `src/evolution/experience_miner.ts`：多签名表 + `classifyFailureSignature()` / `parseActor()`；新增 `devclaw-substage-failed` 签名
- `src/evolution/types.ts`：`MinedPattern.actors?: string[]`（additive）
- `src/evolution/pattern_merger.ts`：合并时 union actors（跨 run 不丢）
- `src/index.ts`：导出新 API
- `tests/experience_miner.test.ts`、`tests/experience_persistence.test.ts`
- 证据：`spike/devclaw-execution-logs/`（16 份真实副本 + `acceptance.json`，未跟踪）

## 1 · 层归属取舍

`substage <name> failed` 归入 **trajectory** 层（`devclaw-substage-failed` 签名），**不新增第五层**：

- 它是 run 自身流程序列的失败，不是模型层 contract/action 缺陷；
- 保持 Life-Harness 四层分类闭合，避免为 devclaw 特例扩 schema；
- 签名 id 保留区分度（卡片 source = `experience-miner:trajectory:devclaw-substage-failed`）。

actor 从 error context 解析（`actor=TestAgent (Edith)`），写入 `MinedPattern.actors`；无 actor 源则缺席。

## 2 · 新卡片实测（16 份 execution-log）

| runId | 层 | actor | frequency | 签名 | 状态 |
|---|---|---|---:|---|---|
| v10.2.3 | trajectory | TestAgent (Edith) | 2 | devclaw-substage-failed | unverified |
| v10.3.0 | trajectory | TestAgent (Edith) | 1 | devclaw-substage-failed | unverified |

- 16/16 日志可被适配器解析；**产出 2 张 unverified 卡**（≥ 预期 2）；
- 其余 14 份（含 8 份 state-only、errors 显式空）**0 卡**；
- 卡片携带 `originRuns`，无验证证据。

## 3 · 回归对比

| 语料 | 改动前 | 改动后 |
|---|---:|---:|
| S2 合成 run-a（contract/action/trajectory） | 3 卡 | **3 卡（不变）** |
| 四层合成测试 | 4 卡 | **4 卡（不变）** |
| devclaw 16 份 execution-log | 0 卡 | **2 卡（新增，均为真实 substage 失败）** |
| state-only 日志（errors=[]） | 0 卡 | **0 卡** |

全量：**89 files / 854 passed + 1 skipped**；`npm run typecheck` PASS；定向 19/19。

## 4 · 漂移基线

- trajectory monitor：**0 信号**（16 份日志）；
- behavior drift：样本 0 → **insufficient-data**，0 信号；未造结论。

## 5 · 红线

只改分类器/提取器；claw-rsi 治理门禁与 S3 三闸语义未动；卡片一律 unverified 起步；无验证证据、无造源。

—— Jarvis(CodeAgent) 2026-10-20
