# Report: claw-rsi v5.5.5 R1 Re-acceptance — APPROVED

**Status**: passed / APPROVED (R1 rework)
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555 (R1 重验)
**Project**: claw-rsi
**Repo**: ~/workspace/osprojects/claw-rsi（main @ c7af0d4，本地 ahead 8 未 push）
**SubStage**: test-acceptance
**RequiresGate**: build-gate（vitest 245/245 + tsc clean）
**RulingRef**: rework-r1-architect-ruling-20260906.md（验收标准按裁定口径：stale 产物命中=0；CHANGELOG 历史 + BRIDGE_MODULE 降级目标 2 处内容命中为合法豁免）

---

## 验收结论

**APPROVED** — R1 返工后按修正口径独立重验（非信裁定报告，全部实测）：**5/5 清单通过**。首轮 REJECTED 的实质理由（stale 旧实现入包、发布包 API 面 ≠ src）已全清。可转 Peter 审批 → Karen 发布（push + tag v5.5.5 + GH Release + publish 实证 + 关 issue #1）。

## 重验清单逐项结果（独立执行证据）

### 1. 全量回归 ✅
- `npx vitest run`：**245/245 / 30 files**（实测，与预期一致）
- `npx tsc --noEmit`：clean（exit 0）

### 2. issue #1 复现路径 ✅
- `node --input-type=module -e "await import('./dist/index.js')"` → **IMPORT_OK**；顶层 **71 exports**（与修复声明一致）
- dist/index.js grep neoclaw_bridge = 0；dist/cortex/ 无 neoclaw_bridge 文件
- R1 修复 commit 5fdb0fb 核实：package.json files 去 `dist_ts/`、`bin.rsi → ./dist/cli.js`（5607B 实测在位）、claw_rsi_plugin imports `../../dist_ts/src` → `../../dist`（平铺：rootDir=./src 产 dist/index.js 于顶层）、BRIDGE_MODULE → `../../dist/cortex/neoclaw_bridge`（dist/ 永不含该模块 → 降级路径真实可达）

### 3. tarball 纯净 ✅（按裁定口径）
独立 `npm pack` + 解包实测（非信 Friday 数字）：
- **文件名含 `neoclaw_bridge` / 含 `dist_ts` 路径：零命中**（find 实测）
- tarball 顶层结构：CHANGELOG.md / LICENSE / README.md / claw_rsi_plugin / dist / openclaw.plugin.json / package.json —— **无 dist_ts/**
- **内容命中恰 2 处**（与声明逐字一致）：
  1. `CHANGELOG.md:141`「- Removed neoclaw_bridge (incorrect dependency direction)」= 历史条目，合法豁免
  2. `claw_rsi_plugin/src/index.ts:29`「const BRIDGE_MODULE = "../../dist/cortex/neoclaw_bridge"」= 任务书要求的降级 import 目标名本体，合法豁免
- dist/ 下 neoclaw 文件 0；dist/index.js 内容命中 0（无 dangling re-export）

### 4. 降级语义 ✅（代码阅读 + 运行时实证）
- **代码阅读**：两插件入口均为变量路径动态 import + try/catch 静默降级；BRIDGE_MODULE 目标（`../../dist/cortex/neoclaw_bridge`、pi 面 `../src/cortex/neoclaw_bridge`）均为**真实缺失模块** → 降级路径必然触发
- **运行时实证**（vitest 直跑 pi 面 rsi_pull_signals，桥真实缺失环境）：
  ```
  PULL_RESULT: {"available":false,"signalCount":0,"message":"neoclaw bridge not available"}
  ```
  不抛 ✓（临时测试文件已删）
- claw_rsi_plugin/src/index.ts 面：bridgeClass null → `{available:false, signals:[], message:"neoclaw is not available — bridge degraded"}`
- plugin-tools.test.ts 5/5（含于 245 全量）

### 5. 发布物 ✅
- version 5.5.5 **三处 manifest**：package.json / openclaw.plugin.json / claw_rsi_plugin/openclaw.plugin.json（逐一实测）；5.5.0–5.5.4 残留零
- docs/releases/release-notes-v5.5.5.md：**单 H1**、**2317B > 500B**、compare 链接 `v5.5.4...v5.5.5` 正确
- CHANGELOG.md 含 `[5.5.5] - 2026-09-06` ✓

## 首轮 REJECT 项关闭情况

| 首轮 Issue | 状态 | 关闭证据 |
|-----------|:----:|---------|
| HIGH: tarball 8 处 neoclaw_bridge 命中（stale dist_ts/） | ✅ 已清 | dist_ts/ 工作区根除；files 去 dist_ts；tarball 文件名命中 0 |
| MEDIUM: dist_ts 无构建配置、发布物=6/5 旧快照 | ✅ 已清 | dist_ts 不再入包；插件/bin 面全切 dist/（tsconfig 主输出） |
| MEDIUM: dist_ts/src/index.js 仍 export 已删 NeoclawBridge（API 面不一致） | ✅ 已清 | stale 树整体出包；发布 API 面 = dist/index.js（71 exports 与 src 一致） |
| LOW: src/ 21 个 ignored 残留 | ✅ 已清 | R1 commit 顺带清理（commit msg 声明，工作区实测无碍） |

## Issues

无阻塞问题。观察项（非阻塞，供后续版本参考）：
- claw_rsi_plugin 运行时消费 `dist/` 平铺产物，与 openclaw 加载 TS 入口的转译面耦合——建议发布流程固化「build 先行再 pack」顺序（npm pack 前强制 tsc），避免未来再出现产物与 src 漂移
- 顶层 try/catch 动态 import 在 pi 面为模块加载期副作用（非惰性）；openclaw 面为惰性一次尝试（bridgeTried 门闩）——行为等价，实现不对称，未来可统一

## Verdict

**APPROVED** — R1 重验 5/5 通过（修正口径下）。请转 Peter 审批（release-approval）→ Karen 发布；发布流程建议：clean build → npm pack 复核 → push + tag v5.5.5 → GH Release → npm publish 实证 → 关 issue #1。
