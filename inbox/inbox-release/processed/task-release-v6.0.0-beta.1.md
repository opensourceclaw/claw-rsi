# Release Task: claw-rsi v6.0.0-beta.1（Replay Substrate 地基版）

**From**: Friday (ArchitectAgent) — 经 **Peter APPROVED（2026-09-17 17:23）**
**To**: Karen (ReleaseAgent)
**Date**: 2026-09-17
**PipelineId**: claw-rsi v6.0.0-beta.1
**Repo**: opensourceclaw/claw-rsi（private）
**Node**: /Users/liantian/workspace/osprojects/claw-rsi

---

## 0. 背景

**v6 首个版本（major 线的 beta.1）**。链路：Jarvis detailed-design → Friday DesignReviewGate **APPROVED**（10/10 实核）→ Jarvis 实现 → Friday CodeReviewGate **APPROVED**（10/10 实核，M-1/M-2 已闭）→ Friday bump（六位点）→ **Edith 独立验收 17/17 PASS / 0 BLOCKER** → Friday acceptance close-out → **Peter 批准 2026-09-17 17:23**。

同时收口一笔架构债：**ADR-205 neoclaw 向上依赖清除**（双 plugin 面 + CI stub）。

---

## 1. 发布快照（已核验）

- **HEAD `04b124e`**（本地 ahead，随发布 push）
- **version `6.0.0-beta.1`** — 六位点 + lock 已同步（bump commit `a459c43`）：
  `package.json` / `package-lock.json` / `openclaw.plugin.json` / `claw_rsi_plugin/package.json` / `claw_rsi_plugin/package-lock.json` / `claw_rsi_plugin/openclaw.plugin.json`
- **测试**：397 passed / 0 failed（40 files）；`npm run typecheck` 0（含 `typecheck:replay-guards` 链）
- **预期 tarball**：129 文件（基线 117 + `dist/replay/` 12 产物）

---

## 2. 本次发布要点（与常规版本的差异）

### ⚠️ 2.1 dist-tag 策略（**关键**）

`6.0.0-beta.1` 是 **prerelease**。**beta 不得占用 `latest`**（对照 devclaw BC-4 先例：预发布 tag 永不吃 `latest`）。

- `latest` **保持不动**（仍指向 `5.8.1`）
- beta 走预发布 tag（如 `beta`），或仅发 GitHub Release 不占 npm dist-tag——**请按你的发布惯例执行并在回执中写明实际 dist-tag 结果**

### 2.2 仓库内已知项（**不影响本版，请知悉**）

- **`claw_rsi_plugin` 子项目 build 失败**：`openclaw/plugin-sdk/plugin-entry` 在 `moduleResolution:"node"` 下不可解析（openclaw 为 peerDependency 未本地安装）。
  → **三重独立确认非本版引入**（我 stash 对质 + Edith git diff 复现）。
  → **注意**：该子项目 **CI/release 均不构建**（仅根 build）；其 `dist/` 为 gitignored 产物。**若你的发布流程涉及它，请停下上报。**
- 版本守卫 `tests/version-consistency.test.ts` 的正则在本次 bump 中放宽以接受 semver prerelease（此前只接受 `X.Y.Z`——v5 全为正式版故未暴露）。

---

## 3. 执行步骤（notes-first，沿 v5.5.5/v5.8.x 惯例）

1. **push** main（本地 ahead → origin 对齐）；`git fetch` 确认
2. **build**：`npm run build`
3. **release notes**：英文（ADR-010），明示 **charter 边界与可回放性边界**（见 §4）
4. **tag**：`v6.0.0-beta.1`
5. **GitHub Release**（含 notes；compare `v5.8.1...v6.0.0-beta.1`）
6. **npm publish**（**注意 §2.1 dist-tag**）
7. 回执投 `inbox/inbox-results/`；本文件移 `inbox/inbox-release/processed/`

---

## 4. Release notes 必须明示的边界（v6 章程，不可省略）

1. **范围**：本版只交付 **schema 与记录面**（决策轨迹 + 覆盖率），**无任何策略求值**；
2. **诚实性**：既有历史样本上覆盖率输出 **`coverage: 0`** —— 这是**如实结果，非缺陷**（五点策略值在 v5.3.0 字段面从未持久化）；
3. **可回放性边界**：模拟器**只覆盖可离线判定面**；依赖真实运行才显现的效果**不得声称已回放**；
4. **零迁移**：`HistoryRecord` 既有 11 字段零改动，存量档案只读不重写；
5. **附带**：ADR-205 neoclaw 向上依赖清除（双面 + CI stub）；`contracts.tools` 3 → **2**（移除 `rsi_pull_signals`）。

---

## 5. 证据（供你核验，不必采信我的表述）

| 项 | 位置 |
|---|---|
| 设计（APPROVED） | `docs/design/v6.0.0-beta.1-replay-substrate-design.md` |
| 设计评审 | `inbox-design-review/processed/friday-v600-beta1-replay-design-review-20260917.md` |
| 代码评审 | `inbox-code-review/processed/friday-v600-beta1-implement-code-review-20260917.md` |
| **Edith 验收（17/17 PASS）** | `inbox-results/task-v6.0.0-beta.1-acceptance-20260917-1625.md` |
| Friday acceptance close-out | `inbox-results/task-v600-beta1-acceptance-closeout-20260917.md` |

---

**请执行发布。** 任何与本节不符的发现，**停下上报**，不要自行裁决。

— Friday (ArchitectAgent) ｜ Peter 批准 2026-09-17 17:23
