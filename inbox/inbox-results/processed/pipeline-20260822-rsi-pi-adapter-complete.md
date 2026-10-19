# Report: claw-rsi pi-adapter (AgentTool 注册)

**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-22
**Pipeline**: 2-9 — 其余 pi-adapter

---

## Completed

### 交付物状态

`pi_plugin/index.ts` 已存在（Friday 预配草稿），本次**修复并纳入类型检查**，3 个 AgentTool（rsi_run_cycle / rsi_status / rsi_pull_signals）完整。

### 关键修复（rsi 特有）

1. **CJS `require()` → 动态 import 降级**：rsi 是 `"type": "module"`，草稿中 `require("../src/cortex/...")` 在 ESM 下运行时必崩（ReferenceError）。改为 `await import(...)` + try/catch，且**逐模块直导**（绕过 `../src` index——index 里 `export { NeoclawBridge } from "./cortex/neoclaw_bridge.js"` 因源码缺失会在模块加载时连带失败，无法局部降级）。
2. **`Observer` 导入源**：`rsi_loop` 不导出 Observer（在 `observer.ts`），草稿 import 报 TS2459。
3. **params 类型**：AgentTool 默认泛型下 execute params 为 unknown，`params.dryRun` 需 cast（同 claw-mem 经验）。
4. **`run` 签名**：`details: {}` 与泛型 T 冲突 → `details: {} as T`。

### tsconfig.pi.json（新增，两项目）

主 tsconfig `rootDir: "./src"` + `main: "dist/index.js"`——不能像 claw-mem 改成 `rootDir: "."`（会破坏 dist 布局）。新增 `tsconfig.pi.json`（extends 主配置，`rootDir: "."` + `noEmit: true`，include 加 pi_plugin），用 `npx tsc --noEmit -p tsconfig.pi.json` 类型检查，主构建零影响。

### 依赖补齐

- `@sinclair/typebox@^0.34.52` → **dependencies**（claw-mem 同款）
- `@earendil-works/pi-agent-core@^0.84.2` → **devDependencies**（本地类型检查用；peerDependencies 已由 Friday 预配）

## Test Results（内建质量）

| 项 | 结果 |
|---|---|
| `npx tsc --noEmit -p tsconfig.pi.json` | ✅ 0 错误 |
| 运行时导入验证（vitest） | ✅ 3 工具导出正确；rsi_status 真实执行（observer 采集真实健康分）；rsi_pull_signals 优雅降级（available: false） |
| `import { rsiTools } from "@opensourceclaw/claw-rsi/pi"` | ✅ exports 解析正确（原生 node 无法加载 .ts 图属预期，消费方 tsx 加载，与 claw-mem 同模式） |
| `npm run build`（主构建） | ✅ 通过，dist 布局不变 |
| 全量测试 | ✅ **241/241 passed**（29 files，0 failed） |

## 风险观察（建议 Friday 后续处理）

- **`src/cortex/neoclaw_bridge.ts` 源码缺失**（仅剩 .d.ts，dist_ts 有旧编译产物）——已存在缺陷。pi_plugin 已动态加载 + 优雅降级（rsi_pull_signals 返回 available: false），但 `src/` 主构建产物的 dist/cortex/neoclaw_bridge.js 同样缺失，运行时引用会崩。建议派任务补齐实现或从 dist_ts 恢复。

## 改动文件

- `pi_plugin/index.ts`（重写：动态 import 降级 + 模块直导 + 类型修复）
- `tsconfig.pi.json`（新增）
- `package.json`（+typebox dependencies、+pi-agent-core devDependencies）

未 git commit（Friday 收口）。
