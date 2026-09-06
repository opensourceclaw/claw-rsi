# Report: claw-rsi v5.5.5 — 修复 #1 dangling re-export 完成

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555
**TaskRef**: inbox-code/task-v555-fix-issue1-20260906.md

---

## Completed

| 项 | 产出 | commit |
|---|---|---|
| 修复 | 五处改动(见下)+ dist 干净重建 + tarball 核验 | `a910a53` |
| Release | version 5.5.5 三处 manifest + CHANGELOG [5.5.5] + `docs/releases/release-notes-v5.5.5.md`(1,805B,单 H1,compare v5.5.4...v5.5.5) | `b4b539b` |

1. **`src/index.ts`**:删除 `export { NeoclawBridge } from "./cortex/neoclaw_bridge.js"`(issue 根因;实现自 v4.1.0 已删,发布 tarball 的 dist/index.js 引用不存在的模块 → 顶层 import module-not-found)
2. **`src/cortex/neoclaw_bridge.d.ts`**:git rm 孤儿声明(任务书第 2 步);`.gitignore` 对应 negate 规则(注释「index.ts exports it, so it must reach CI」的前提已消失)一并删除
3. **全仓 grep**:源码面残留清零——但见 Deviations 第 1 条
4. **验证**(见下表)
5. **version bump** 5.5.4 → 5.5.5:package.json + 根 `openclaw.plugin.json` + `claw_rsi_plugin/openclaw.plugin.json`(5.5.4 位点清单;claw_rsi_plugin/package.json 独立轨道 5.5.2 未动,与 decb4bf 同惯例);CHANGELOG + release notes

## Verify 结果

| 验证项 | 结果 |
|--------|------|
| `npx vitest run` | ✅ **30 files / 245/245 passed** |
| `npm run build` | ✅ exit 0(tsc) |
| 顶层 import(issue 复现路径) | ✅ `node import('./dist/index.js')` 成功,71 exports,neoclaw 前缀仅剩 4 个合法 ext-collector |
| tarball 核验 | ✅ `npm pack` 解包:dist/index.js 无 neoclaw_bridge 引用;`dist/cortex/neoclaw_bridge.{js,d.ts}` 陈旧产物(tsc 不清理 outDir 的残留)已从 dist/ 与后续 tarball 清除 |
| git | ✅ 两 commit 只 commit 不 push、不 tag |

## Deviations / 执行注记

1. **全仓 grep 发现任务书未列的 2 处插件文件残留**(任务书第 3 步断言「无其它残留」未计插件入口):`claw_rsi_plugin/src/index.ts`(静态 import `NeoclawBridge` from dist_ts index)与 `pi_plugin/index.ts`(动态 import,已优雅降级)。处理:pi_plugin 维持既有降级模式;claw_rsi_plugin 的静态 import 若保留,re-export 删除后运行时将拿到 `undefined` 并在 `rsi_pull_signals` 工具调用时抛 TypeError(注释明示其契约是 "Gracefully degrades if neoclaw is unavailable")。故两侧统一为**变量路径动态 import + 降级**(type-checkers 永不解析故意缺席的模块;桥缺失时工具返回 `{ available: false }`)。回执声明,code-review 可审。
2. **`dist_ts/` 陈旧产物未清理**:dist_ts 含历史嵌套残留(含旧 neoclaw_bridge.js,曾掩盖 issue #1 于本地)。它被 `claw_rsi_plugin` 源码编译期 import 引用且 `files` 声明携带、不可由 `npm run build` 再生——超出本任务面,保持原状(其内容对修复后行为无影响:tarball 顶层入口 = dist/index.js,已干净)。
3. **claw_rsi_plugin 独立 tsc 报错为既有问题**(moduleResolution node 无法解析 openclaw 子路径 exports + 2 处隐式 any),非本任务引入;该插件由 openclaw 宿主转译加载,主仓 build/test 链不含它。未处理,可另派任务。
4. 验收标准 #4(发布后关闭 issue #1)归发布流程(Karen),本回执不关 issue。

## 下一步

回执投 inbox-results → Friday code-review → Edith 验收 → Karen 发布(patch 全流程)。push 含本地 ahead 3 docs commits,按惯例随发布 push。
