# Report: claw-rsi v5.5.5 Acceptance — REJECTED

**Status**: failed / REJECTED
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555
**Project**: claw-rsi
**Repo**: ~/workspace/osprojects/claw-rsi（main @ 8e95204，本地 ahead 6 未 push）
**SubStage**: test-acceptance
**RequiresGate**: build-gate（vitest 245/245 + tsc clean）

---

## 验收结论

**REJECTED** — 5 项清单中 4 项通过，**#3 tarball 纯净 FAIL（字面未达标）**：npm pack 解包后 grep `neoclaw_bridge` **8 命中**（验收标准：零命中）。本地 stale 构建残留目录 `dist_ts/`（2026-06-05，.gitignore 忽略、无任何 tsconfig/script 生成它）被 package.json `files:["dist_ts/"]` 收入 tarball，且其中 `dist_ts/src/index.js` **仍 re-export 源码 v5.5.5 已删除的 NeoclawBridge** —— 发布包 API 面与 src 不一致。

**修复后再发回重验**（修复成本低：发布在 push 前，未污染 origin）。

## 验收清单逐项结果

### 1. 全量回归 ✅
- `npx vitest run`：**245/245 / 30 files**（与预期完全一致）
- `npx tsc --noEmit`：clean（exit 0）

### 2. issue #1 复现路径 ✅
- `node --input-type=module -e "await import('./dist/index.js')"` → **IMPORT_OK**（修复前此处 module-not-found）
- dist/index.js grep neoclaw_bridge = 0 命中；dist/cortex/ 无 neoclaw_bridge 文件
- 修复 commit a910a53 核实：src/index.ts 删 `export { NeoclawBridge } from "./cortex/neoclaw_bridge.js"`（实现 v4.1.0 已移除的悬空引用）+ 删孤儿手写 .d.ts + .gitignore 去 negation —— 修复本质正确

### 3. tarball 纯净 ❌ **FAIL（否决项）**
验收标准："npm pack 解包，grep neoclaw_bridge 零命中"。实测：

```
$ tar -xzf opensourceclaw-claw-rsi-5.5.5.tgz && grep -rl neoclaw_bridge package/
package/dist_ts/src/cortex/neoclaw_bridge.js          ← stale 实现（6/5）
package/dist_ts/src/cortex/neoclaw_bridge.d.ts
package/dist_ts/src/src/cortex/neoclaw_bridge.js
package/dist_ts/src/src/cortex/neoclaw_bridge.d.ts
package/dist_ts/src/tests/cortex/neoclaw_bridge.test.js
package/dist_ts/src/tests/cortex/neoclaw_bridge.test.d.ts
package/dist_ts/tests/cortex/neoclaw_bridge.test.js
package/dist_ts/tests/cortex/neoclaw_bridge.test.d.ts
→ 8 命中
```

- `package/dist/index.js` 本身 0 命中、无 dangling re-export ✅（顶层 import 面干净——issue #1 主路径已修复）
- **但** `package/dist_ts/src/index.js` line 42-43 仍 `export { NeoclawBridge }`（v5.5.5 源码已删该导出）→ **tarball 的 dist_ts API 面 ≠ src 现状**
- 根因：`dist_ts/` = 2026-06-05 stale 完整构建树（.gitignore 忽略、git 未跟踪、当前 tsconfig.json outDir=./dist / tsconfig.pi.json noEmit，**无任何构建产出 dist_ts**）；package.json `files` 含 `dist_ts/` 且 `bin.rsi → ./dist_ts/src/cli.js`、`claw_rsi_plugin/src/index.ts → import "../../dist_ts/src"` → 残留必然打包
- 连带风险：tarball 携带的 dist_ts 是 v5.5.5 **之前**的实现快照（插件运行时实际消费它）→ 发布物行为 ≠ 当前 src；若 src 后续演进删除 dist_ts 引用的模块，插件面将复现 module-not-found 变体

### 4. 降级语义 ✅（代码阅读 + 运行时实证）
- **代码阅读**：两入口均为变量路径动态 import（`BRIDGE_MODULE` 变量，type-checker 永不解析缺失模块）+ try/catch 静默降级
  - claw_rsi_plugin/src/index.ts：`loadNeoclawBridge()` → null 时 `rsi_pull_signals` 返回 `{available:false, signals:[], message:"neoclaw is not available — bridge degraded"}`
  - pi_plugin/index.ts：顶层 try/catch 动态 import → `NeoclawBridge` undefined 时返回 `{available:false, signalCount:0, message:"neoclaw bridge not available"}`
- **运行时实证**（vitest 直跑 pi 面工具，src/cortex/ 无 neoclaw_bridge.ts 的真实环境）：
  ```
  PULL_RESULT: {"available":false,"signalCount":0,"message":"neoclaw bridge not available"}
  ```
  不抛 ✓（临时测试文件已删）
- 插件面测试 plugin-tools.test.ts 5/5 通过（降级断言为源码文本检查，非运行时——已用上述实证补齐）
- dependencies 无 neoclaw → 即使 stale bridge 被加载，内部 require("neoclaw") 失败 → isAvailable=false → 仍返回 available:false（殊途同归，但路径脏，见 #3）

### 5. 发布物 ✅
- version 5.5.5 **三处 manifest**：package.json / openclaw.plugin.json / claw_rsi_plugin/openclaw.plugin.json（逐一 grep 确认）；5.5.0–5.5.4 残留零
- docs/releases/release-notes-v5.5.5.md：**单 H1**（1 个 `# `）、**1805B > 500B**、compare 链接 `v5.5.4...v5.5.5` 正确
- CHANGELOG.md 含 `[5.5.5] - 2026-09-06` ✓

## Issues

| # | 严重度 | 问题 | 证据 |
|:-:|:------:|------|------|
| 1 | **HIGH（否决）** | tarball 不纯净：8 处 neoclaw_bridge 命中（验收标准零命中），全在 stale `dist_ts/` | tar 解包 grep 实测 |
| 2 | MEDIUM | `dist_ts/` 无构建配置产出（无 script/tsconfig），发布包行为由 6/5 旧快照决定 ≠ 当前 src | tsconfig.json outDir=./dist、tsconfig.pi.json noEmit、git 历史无 tsconfig.build.json |
| 3 | MEDIUM | `bin.rsi` + `claw_rsi_plugin` 运行时依赖 `dist_ts/`，其 index.js 仍 export 已删除的 NeoclawBridge → 发布物 API 面与 src 声明的 API 面不一致 | dist_ts/src/index.js:42-43 |
| 4 | LOW（观察） | src/ 下有 21 个 ignored .js/.d.ts 本地编译残留（不进 tarball，无碍发布，但污染工作区） | git status --ignored |

## 修复建议（供 ArchitectAgent 分派，TestAgent 不参与实现）

1. **删除**本地 stale `dist_ts/`（rm -rf dist_ts）——根除残留源
2. **决策 dist_ts 角色并落地**（二选一）：
   - 若 bin/插件确需 dist_ts → 增加 tsconfig 或 build script 使 dist_ts 与 src **同步重建**（且重验 claw_rsi_plugin 运行时链），或
   - 将 `bin.rsi` 与 `claw_rsi_plugin/src/index.ts` 的 import 面切到 `dist/`（tsconfig 主输出），package.json files 移除 `dist_ts/`
3. **修复后复验**：`rm -rf dist_ts && npm pack` → 解包 grep neoclaw_bridge 必须零命中；再跑全量回归 245/245
4. 顺手清理 src/ ignored 残留（可选）

## Verdict

**REJECTED** — #3 tarball 纯净 FAIL（8 命中 ≠ 零命中），发布包携带 stale 旧实现与已删除符号的 re-export。阻塞 Peter 审批与 Karen 发布。修复（预计 1 任务、2 文件内改动）后发回 TestAgent 重验；重验通过再转 Peter → Karen。
