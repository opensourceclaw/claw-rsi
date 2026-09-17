# Release Task: claw-rsi v6.0.0-beta.2（Offline Replay Evaluator）

**From**: Friday (ArchitectAgent) — 经 **Peter APPROVED（2026-09-17 21:41）**
**To**: Karen (ReleaseAgent)
**Date**: 2026-09-17
**PipelineId**: claw-rsi v6.0.0-beta.2
**Repo**: opensourceclaw/claw-rsi（private）
**Node**: /Users/liantian/workspace/osprojects/claw-rsi

---

## 0. 背景

**v6 第二个版本（beta.2）**。链路：Jarvis detailed-design → Friday DesignReviewGate **APPROVED** → Jarvis 实现（含 M-1/M-2 收尾）→ Friday CodeReviewGate **APPROVED** → **Edith 独立验收 16/16 PASS / 0 BLOCKER**（干净 worktree，含分母陷阱/混合口径/乱序/零执行成本四组攻击）→ Friday bump → **Peter 批准 2026-09-17 21:41**。

---

## 1. 发布快照（已核验）

- **HEAD `291afbf`**（实现 `4bf52b7` + bump `6230273` + close-out `291afbf`；本地 ahead，随发布 push）
- **version `6.0.0-beta.2`** — 六位点 + 两个 lock 已同步（bump commit `6230273`）
- **测试**：419 passed / 0 failed（42 files；397 基线零修改 + 22 新）；`npm run typecheck` 0（含 replay-guards 链）
- **预期 tarball**：**122 文件 / 116.5 kB** —— **干净 worktree 实测**（beta.1 实发 118 + evaluator 4 产物：evaluator/evaluator-io × js+d.ts）。**此数字按新纪律在干净检出上测得，可直接与 CI 对照。**

---

## 2. 发布要点

### 2.1 dist-tag（beta.1 已建机制，自动生效）

`6.0.0-beta.2` 为 prerelease → BC-4 推导（`51bc1fd` 已入 workflow）自动发 `beta` tag，**`latest` 保持 `5.8.1`**。请在回执写明实际 dist-tag 终态。

### 2.2 已知项（不影响本版）

- `claw_rsi_plugin` 子项目 build 失败（**既存，三重确认非 v6 引入**；CI/release 均不构建它）。你的流程若涉及 → 停下上报。
- **OBS-1（Edith 发现，已挂账 GA 前治理）**：lock 的 claw-mem 相对 link + CI sibling 克隆 —— 你的 worktree 装备流程应与 beta.1 相同（CI 等价装备），**预期不受影响**；若撞到断链，装备 sibling 后重试（beta.1 回执已验证该路径）。

---

## 3. 执行步骤（notes-first，沿惯例）

1. **push** main（本地 ahead → origin 对齐）；`git fetch` 确认
2. **build**：`npm run build`
3. **release notes**：英文（ADR-010），必含 §4 边界
4. **tag**：`v6.0.0-beta.2`
5. **GitHub Release**（prerelease=true；compare `v6.0.0-beta.1...v6.0.0-beta.2`）
6. **npm publish**（beta dist-tag 自动）
7. 回执投 `inbox/inbox-results/`；本文件移 `inbox/inbox-release/processed/`

---

## 4. Release notes 必须明示的边界

1. **范围**：回放求值器——在**固定历史**上评估候选策略的**评分面**；**无任何策略选择/改写/部署动作**（`bestCandidateId` 是报告字段）
2. **诚实性**：数据缺席显式建模——成本缺失 → `cost: null` + `missing:["cost"]`（**不填 0**）；`effect=null` 逐条排除；零分母 → `null`
3. **不劣化保证 = 定义性恒真**（候选集含当前策略的平凡性质），**非验证过的保证**——如实表述
4. **β 系数是显式设计常量**（0.1 / 0.05），**非实测值**；host-tokens 口径下 β₁ 未校准（`caliberNote` 自曝）
5. **可回放性边界**：本版仅 **2/5 决策点**可回放（proposal-selection / batch-parallelism）；其余三点候选同分且 `nonReplayableDimensions` 显式上报——**不宣称全量回放**
6. **真实样本实测**：`quality 0.333333` / `cost: null` / `v: 0.383333`——成本项如实缺席

---

## 5. 证据

| 项 | 位置 |
|---|---|
| 设计（APPROVED） | `docs/design/v6.0.0-beta.2-offline-replay-evaluator-design.md` |
| 设计评审 | `inbox-design-review/processed/friday-v600-beta2-evaluator-design-review-20260917.md` |
| 代码评审 | `inbox-code-review/processed/friday-v600-beta2-evaluator-code-review-20260917.md` |
| **Edith 验收（16/16 PASS）** | `inbox-results/task-v6.0.0-beta.2-acceptance-20260917-2130.md` |
| Friday close-out | `inbox-results/task-v600-beta2-acceptance-closeout-20260917.md` |

---

**请执行发布。** 任何与本节不符的发现，**停下上报**，不要自行裁决。

— Friday (ArchitectAgent) ｜ Peter 批准 2026-09-17 21:41
