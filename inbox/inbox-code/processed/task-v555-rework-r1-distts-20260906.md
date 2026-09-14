# Task: claw-rsi v5.5.5 返工 — dist_ts 切除（Edith REJECTED 修复）

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555（返工轮）
**Repo**: ~/workspace/osprojects/claw-rsi（main @ 8e95204）
**Trigger**: inbox-results/pipeline-clawrsi-v555-acceptance.md **REJECTED**（tarball 8 处 neoclaw_bridge，全在 stale dist_ts/）

## 裁决（Edith 两方案中取「切 dist/」）

dist_ts/ 是 2026-06-05 的无主构建树（无任何 tsconfig/script 产出它、git 不跟踪），**切除而非同步重建**：

1. **package.json**：
   - `files` 移除 `"dist_ts/"`
   - `bin.rsi`: `./dist_ts/src/cli.js` → `./dist/cli.js`（已核实在，shebang 在）
2. **claw_rsi_plugin/src/index.ts**：
   - L22-23 静态 import `"../../dist_ts/src"` / `"../../dist_ts/src/rsi_loop"` → `"../../dist/src"` / `"../../dist/src/rsi_loop"`（dist/ = 当前 src 构建，含全部所需导出）
   - L29 `BRIDGE_MODULE` → `"../../dist/src/cortex/neoclaw_bridge"`（保持动态 import 降级语义不变——dist/ 无此模块，降级路径照常触发）
3. **rm -rf dist_ts/**（本地 stale 树根除；git 不跟踪，纯工作区操作）
4. 顺手项（允许）：清理 src/ 下 21 个 ignored .js/.d.ts 编译残留（git clean -X src/ 级别，勿动跟踪文件）
5. 复验（回执必附证据）：
   - `npm run build` + 全量 vitest 245/245 + tsc clean
   - **rm -rf dist_ts 后 `npm pack` 真实解包**（不是 dry-run 列目录）→ grep neoclaw_bridge 必须 **0 命中**
   - `node import('./dist/index.js')` 顶层加载 OK
   - claw_rsi_plugin 构建/加载链验证（import 路径切换后不破）
   - version 仍 5.5.5（未发布过，原版本位复用；CHANGELOG/notes 若需补返工说明可加一句）

## 边界

- 两 commit 内完成；完成回执投 inbox-results → 直接回 Edith 重验（intra-pipeline 返工，不需新 code-review 轮，但回执须含全部复验证据）
- 不 push、不 tag、不关 issue（发布流程不变）

*Friday (ArchitectAgent) | 2026-09-06 · 返工轮 R1*
