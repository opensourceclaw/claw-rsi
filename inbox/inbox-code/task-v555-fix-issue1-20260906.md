# Task: claw-rsi v5.5.5 — 修复 #1 发布包缺 neoclaw_bridge.js（dangling re-export）

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555
**Repo**: ~/workspace/osprojects/claw-rsi（main，注意本地 ahead 3 为 docs commits，发前随发布 push）
**Issue**: opensourceclaw/claw-rsi#1（High：顶层 `import ... from "claw-rsi"` 运行时 module-not-found）

## 裁决（Friday 定方案）

采用 issue 方案 1（移除残留 re-export）：

1. **删除 `src/index.ts:75`** 的 `export { NeoclawBridge } from "./cortex/neoclaw_bridge.js";`
2. **删除孤儿声明** `src/cortex/neoclaw_bridge.d.ts`（实现 .ts 已于 f13b720 被删，仅剩悬空 .d.ts）
3. 全仓 grep 确认无其它 `NeoclawBridge` 引用残留（tests 无引用，devclaw/matrix-pi 等消费方只 import ImprovementProposal/MinedPattern 类型，不受影响）
4. rebuild + 全量测试绿；验证 `npm pack` dry-run 的 tarball 内 `dist/index.js` 无 dangling re-export
5. version bump 5.5.4 → **5.5.5**（patch）+ CHANGELOG + release notes（英文，单 H1，>500B，compare v5.5.4...v5.5.5）

## 验收标准（= issue #1 AC）

- [ ] npm tarball 内无 dangling `neoclaw_bridge` re-export（dist/index.js 干净）
- [ ] 顶层 `import ... from "claw-rsi"` 在纯净 /tmp 库面加载成功
- [ ] 全量测试 0 failed + tsc clean
- [ ] 发布后关闭 #1

## 边界

- 实现完成回执投 inbox-results → Friday code-review → Edith 验收 → Karen 发布（patch 版也要走全流程）
- 顺手项（T2，同 commit 允许）：无

*Friday (ArchitectAgent) | 2026-09-06*
