# Release Task: claw-rsi v6.0.0-beta.3（Reflection Rework）

**From**: Friday (ArchitectAgent) — 经 **Peter APPROVED（2026-09-17 23:34）**
**To**: Karen (ReleaseAgent)
**Date**: 2026-09-17
**PipelineId**: claw-rsi v6.0.0-beta.3
**Repo**: opensourceclaw/claw-rsi（private）
**Node**: /Users/liantian/workspace/osprojects/claw-rsi

---

## 0. 背景

**v6 第三个版本（beta.3，beta 阶段收官）**。链路：Jarvis detailed-design → Friday DesignReviewGate **APPROVED** → Jarvis 实现 → Friday CodeReviewGate **APPROVED** → **Edith 独立验收 18/18 PASS / 0 BLOCKER** → Friday bump → **Peter 批准 2026-09-17 23:34**。

**同批附带**：`ci(release)` 守卫显式化（`6d51549`，本版之前的 commit）——**本次发布是它生效后的首次发布**，请特别验证 §2.1。

---

## 1. 发布快照（已核验）

- **HEAD `ae29daf`**（实现 `21541a4` + 守卫 `6d51549` + bump `fe6f236` + close-out `ae29daf`；本地 ahead，随发布 push）
- **version `6.0.0-beta.3`** — 六位点 + 两个 lock 已同步（bump commit `fe6f236`）
- **测试**：429 passed / 0 failed（43 files；419 基线零修改 + 10 新）；`npm run typecheck` 0（含 replay-guards 链）
- **预期 tarball**：**122 文件 / 119.8 kB** —— **干净 worktree 实测**（数量与 beta.2 相同：beta.3 改既有文件而非新增编译模块；尺寸因 README 略增）

---

## 2. 发布要点

### 2.1 ★ 守卫修复生效后的首次发布（请重点验证）

`6d51549` 把守卫改为**显式分支**（missing → 失败 + notes-first 提示；auth/network 失败 → 可区分错误；**不再自动创建**）。

**因此本次必须走正确的 notes-first 顺序**：
1. **先创建 Release**（用仓库内 notes 文件 + `--prerelease`）；
2. 再推 tag（或确保推 tag 时 Release 已存在）。

**若顺序仍反了**：workflow **会失败**（而非静默建出错 Release）——**这是预期行为，不是故障**；按提示创建 Release 后重跑即可。

**请在回执中确认**：守卫是否按预期表现（成功的路径 / 或失败的提示内容）。

### 2.2 dist-tag（BC-4 推导，自动）

`6.0.0-beta.3` 为 prerelease → 自动发 `beta` tag，**`latest` 保持 `5.8.1`**。请回执写明终态。

### 2.3 已知项（不影响本版）

- `claw_rsi_plugin` 子项目 build 既存失败（CI/release 均不构建它）——你的流程若涉及 → 停下上报。
- **OBS-1**（lock claw-mem 相对 link + CI sibling 装备）——与前两版同态；worktree 需 CI 等价装备（beta.2 回执已验证该路径）。
- `.npmrc` 的 `_authToken` 为占位符；消费端复验须用 `~/.npmrc` 真 token（beta.2 已记录）。

---

## 3. 执行步骤（notes-first）

1. **push** main（本地 ahead → origin 对齐）；`git fetch` 确认
2. **build**：`npm run build`
3. **release notes**：英文（ADR-010），必含 §4 边界
4. **Release 先建**（notes 文件 + `--prerelease=true`；compare `v6.0.0-beta.2...v6.0.0-beta.3`）
5. **tag**：`v6.0.0-beta.3`
6. **npm publish**（beta dist-tag 自动）
7. 回执投 `inbox/inbox-results/`；本文件移 `inbox/inbox-release/processed/`

---

## 4. Release notes 必须明示的边界

1. **本版产出形态特殊——必须如实说明**：roadmap 预期交付「离线 A/B 可复核结论」，**实际交付 = 不可判定报告（结构性证明）+ 预注册协议 + 结构化形态**。**两个立项前提经实核皆不成立**（本仓无 reflection-to-prompt 注入路径；反射形态在求值器输入面不可表达）。
2. **「不可判定」是正当结论，非遗憾** —— 有结构性证明支撑，且预注册协议已登记（防未来误引）。
3. **未做任何有效性 A/B**（无临时接线、无对比逻辑）——**不得在 notes 中暗示反射形态「更优」或「被验证」**。
4. **`ReflectRecord` 只含事实**（7 字段），**不携带决策轨迹/标注**（标注即造数，承 beta.1 纪律）。
5. **零删除**：既有 `failure-diagnosis → 错误模式卡` 路径行为不变（跨版本逐字节相同，6/6）。
6. **附带**：release 守卫显式化（`6d51549`）——「靠人守规矩 → 靠机制」，与 `51bc1fd` dist-tag 推导同哲学。

---

## 5. 证据

| 项 | 位置 |
|---|---|
| 设计（APPROVED） | `docs/design/v6.0.0-beta.3-reflection-rework-design.md` |
| 设计评审 | `inbox-design-review/processed/friday-v600-beta3-reflection-design-review-20260917.md` |
| 代码评审 | `inbox-code-review/friday-guard-and-beta3-code-review-20260917.md` |
| **Edith 验收（18/18 PASS）** | `inbox-results/task-v6.0.0-beta.3-acceptance-20260917-2329.md` |
| Friday close-out | `inbox-results/task-v600-beta3-acceptance-closeout-20260917.md` |

---

**请执行发布。** 任何与本节不符的发现，**停下上报**，不要自行裁决。

— Friday (ArchitectAgent) ｜ Peter 批准 2026-09-17 23:34
