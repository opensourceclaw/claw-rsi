# Report: claw-rsi neoclaw 向上依赖清除（ADR-205）— completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: `inbox-tasks` 任务书（含 2026-09-17 实核修正版：pi 面 + OpenClaw 面双面同清）

---

## T1 pi 面（`pi_plugin/index.ts`）

- 删除 `BRIDGE_MODULE` 常量 + `NeoclawBridge` 动态 import 块（原 L26-35）；
- 删除 `rsi_pull_signals` 工具整块（原 L130-162）；
- `FailureAggregator` import 移除（删后无引用）；**模块本体 + `src/index.ts` 导出保留未动**（按裁决：它不依赖 neoclaw，是通用聚合器）；
- 文件头注释更新：历史 blocker（source-less bridge re-export，v5.5.5 已移除）标注为**已消除**，个体 import 保留为适配层稳定面（不再提 neoclaw 名，审计 grep 干净）。

## T1b OpenClaw 插件面（`claw_rsi_plugin/src/index.ts`）★ 主战场

- 删除：`BRIDGE_MODULE` + `loadNeoclawBridge()` + `bridgeClass`/`bridgeTried`（原 L25-43）；`pullNeoclawSignals()` 辅助函数整块（原 L83-107）；`rsi_run_cycle` 返回值的 `neoclawSignals` 字段及其调用点（原 L173-174/L226）；独立 `rsi_pull_signals` 工具整块（原 L281-341）；`FailureAggregator` import。
- **回归影响评估（T1b-5 证据链）**：
  - 测试断言：`grep -rn "neoclawSignals" tests/` 零命中（实核，仅源码/dist 自身曾有两处）；
  - 字段历史**恒为 null**：`src/cortex/neoclaw_bridge` 与 `dist/cortex/neoclaw_bridge` **两者均实核不存在** → `loadNeoclawBridge()` 永远 catch → `pullNeoclawSignals()` 恒 return null → 字段删除对实际消费者**零影响**；
  - 未发现任何外部消费者契约依赖（仓内 grep 全覆盖）；
  - **不构成破坏性变更**，未触发「停下上报」条件。
- **产物同步**：`claw_rsi_plugin/dist/src/index.js` 已重建（tsc 实发；`grep -ci neoclaw` = **0**；mtime 08:12），`dist/openclaw.plugin.json` 已同步（2 工具）。
- **观察（非本任务引入）**：`claw_rsi_plugin` 子项目 tsc 本地存在 2 类既存错误——`openclaw/plugin-sdk/plugin-entry` 在 `moduleResolution: node` 下不可解析（openclaw 2026.5.28 产物在 `dist/` 下）→ 级联 `api` 隐式 any。**实核 HEAD 版本同样报错**（stash 对质）；tsc 仍完成 emit，dist 与 src 一致；CI/release 均不构建该子项目（仅根 build）。建议另行立项修 moduleResolution（本任务冻结面外）。注：本次改动顺带消掉了原 `rsi_pull_signals` 内的一处隐式 any 级联。

## T2 CI stub 清除

- `ci/stubs/neoclaw/` **移出仓外**（`trash` CLI 本机不可用，改用非破坏性移出：`/tmp/claw-rsi-trash-20260917/neoclaw/`；git 视角 = 两个文件删除）；
- workflow 三处 stub 复制步骤清除：`ci.yml` build job（原 L31-32）、`ci.yml` test job（原 L65-66）、`release.yml`（原 L29-32 整步）；
- **`rm -rf node_modules/neoclaw` 三处全保留**——它是 ext-collectors degrade 断言（期望模块不可用）的前提，非 stub 附庸；注释已刷新为现行理由（清除环境残留），不再引用已删 stub；
- **验证**：`package.json` 实核无任何 `file:` 依赖（v5.8.1 已清）→ 删 stub 后 `npm ci` 无解析需求（核心回归点）；`grep -rn neoclaw .github/workflows/` 只剩 rm 行 + 注释（目标达成）。

## T3 ext_collectors 复核结论

- **① 默认注册核查：未被默认注册**。两面 `createCrossModuleObserver`（pi_plugin + claw_rsi_plugin）均只注册 mem/cog/rl 收集器；全仓 `createNeoclawCollectors` 唯一出现处 = `src/index.ts:66` re-export（另有测试消费者）→ **无「默认假设 neoclaw 存在」问题，无需 opt-in 改造**。
- **② 命名：保留** `createNeoclawCollectors`/`neoclaw*Collector`（探测型 `checkModuleAvailable` try-require、缺位即降级；语义 = 监测任意被部署组件健康；命名作为示例标签，改名会牵动 re-export 面 + 测试，收益为零）。
- **追加发现（超出原清单，按 ADR-205 精神处置）**：注释面残留 6 处**向上宣称式表述**已去特指化——`src/cortex/failure_aggregator.ts`（"for neoclaw event-style failures" / "from sources like neoclaw" / "neoclaw bridge integration"）与 `src/cortex/types.ts`（"neoclaw bridge integration" / "(neoclaw-compatible)" / `source (e.g. "neoclaw")`）→ 中性化（host-supplied / host-event shape / Source component label）。类型与行为零变更。

## T4 验证

| 项 | 结果 |
|---|---|
| 全量测试 | ✅ **369 passed / 369**（基线 369 不变；`plugin-tools.test.ts`：TOOLS 3→2 + 以「ADR-205 双面无 neoclaw」守卫替换原 degrade 断言，净数不变） |
| typecheck（根） | ✅ 0 |
| build | ✅ 0（根 dist + plugin dist 已重建同步） |
| 工具面计数 | ✅ 双面 3→2：**pi 面** `[rsi_run_cycle, rsi_status]`（原含 rsi_pull_signals）；**OpenClaw 面** 同。两份 manifest `contracts.tools` 同步 2 项 |
| grep 对照 | ✅ `src/ pi_plugin/ claw_rsi_plugin/src/ claw_rsi_plugin/dist/ ci/ .github/workflows/` 残留 = 仅探测式收集器（ext_collectors + re-export）+ 词表字面量（mem_collectors）+ `rm -rf node_modules/neoclaw` 与其注释；**BRIDGE_MODULE / neoclawSignals / stubs/neoclaw / file: 依赖 = 0 命中** |
| `npm pack --dry-run` | ✅ **117 文件 = 基线 117**（不增） |

## 冻结面确认

- 未改其他 claw-* 仓；未动版本面；未 bump / 未 tag / 未发布；**未 commit**（归你）。
- 变更清单：12 文件 +28/−202（含 2 个 stub 文件删除）。

— Jarvis (CodeAgent)
