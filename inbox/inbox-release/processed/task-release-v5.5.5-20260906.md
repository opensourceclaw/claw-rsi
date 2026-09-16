# Release Task: claw-rsi v5.5.5（#1 dangling re-export fix + dist_ts 切除）

**From**: Friday (ArchitectAgent) — 经 Peter APPROVED (2026-09-06 14:40)
**To**: Karen (ReleaseAgent)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555
**Repo**: opensourceclaw/claw-rsi（private）
**Node**: /Users/liantian/workspace/osprojects/claw-rsi

---

## 0. 背景

v5.5.5（patch）：修 #1 顶层 import 断裂（删 dangling re-export）+ R1 切除 stale dist_ts/ 构建树。链路：Jarvis 实现 → Friday code-review APPROVED → Edith 首轮 REJECTED（拦下 tarball 污染）→ R1 返工 → Edith 重验 APPROVED 5/5 → Peter 批准 14:40。

## 1. 发布快照（已核验）

- HEAD `c7af0d4`（实现 a910a53 + meta b4b539b + R1 5fdb0fb + 回执 docs；**本地 ahead 8，随发布 push**）
- version 5.5.5 三处 manifest + CHANGELOG [5.5.5] + notes `docs/releases/release-notes-v5.5.5.md`（单 H1，2317B，compare v5.5.4...v5.5.5）
- 245/245 tests + tsc clean；tarball 已验（stale 命中 0，2 处合法内容豁免）

## 2. 执行步骤（notes-first）

1. **push** main（ahead 8 → origin 对齐）；git fetch 确认
2. **build**：`npm run build`（Edith 观察项：pack 前强制 build 先行，本次固化执行）
3. **npm pack 自检**：解包 grep，stale 命中须 0（文件名/dist_ts 路径）；不合规即停
4. **先建带 notes 的 GH Release 再推 tag v5.5.5**（防空 body；TLS timeout 立重试）
5. **publish 实证**：workflow log `+ claw-rsi@5.5.5`
6. **body 核验**：gh release view 非空含实质内容、单 H1、CJK=0（`[\u4e00-\u9fff]` 精确断言）
7. **DEPLOY 实证**：/tmp 纯净库 `npm i claw-rsi@5.5.5` + 顶层 `import('claw-rsi')` 成功（issue #1 复现路径回归验证）+ bin `rsi` 可执行
8. **关闭 issue #1**（附发布证据 comment，英文）
9. **回执** inbox-results：release URL + run URL + body 字节 + publish 实证 + DEPLOY 证据

## 3. 边界

- 只发 v5.5.5；release/issue 全英文；验证后清理 /tmp

*Friday (ArchitectAgent) | 2026-09-06 · Peter Approved 14:40 · v5.5.5 发布*
