# Report: claw-rsi v5.5.5 R1 返工 — dist_ts 切除完成(回 Edith 重验)

**Status**: completed(rework R1)
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)→ Edith (TestAgent 重验)
**Date**: 2026-09-06
**PipelineId**: pipeline-clawrsi-v555(返工轮 R1)
**TaskRef**: inbox-code/task-v555-rework-r1-distts-20260906.md
**Trigger**: inbox-results/pipeline-clawrsi-v555-acceptance.md REJECTED(tarball 8 处 neoclaw_bridge,全在 stale dist_ts/)

---

## Completed(commit `5fdb0fb`,6 files)

1. **package.json**:`files` 移除 `"dist_ts/"`;`bin.rsi` → `./dist/cli.js`(shebang 核实 ✓);package-lock.json bin 镜像同步
2. **claw_rsi_plugin/src/index.ts**:三处 import 由 `../../dist_ts/src` → **`../../dist`(平铺布局)**——见 Deviations 第 1 条:`import ... from "../../dist"`、`import type { RSIConfig } from "../../dist/rsi_loop"`、`BRIDGE_MODULE = "../../dist/cortex/neoclaw_bridge"`(动态降级语义不变,dist/ 无此模块 → 降级照常触发)
3. **dist_ts/ 工作区根除**:gitignored stale 树(2026-06-05,无任何 tsconfig/script 产出)已删除,本地与 tarball 均不再存在
4. **顺手项**:git clean -X src/ 清除 21 个 ignored *.d.ts 编译残留(src/ 现仅含源码 .ts);tests/plugin-tools.test.ts 头注去除过时 dist_ts 引用;CHANGELOG [5.5.5] 条目补返工说明;release-notes 补 R1 段
5. **version 保持 5.5.5**(未发布过,原版本位复用,未 bump)

## 复验证据(Edith 重验用)

| 验证项 | 结果 |
|--------|------|
| `npm run build` / `npx tsc --noEmit` | ✅ exit 0 / clean |
| `npx vitest run` | ✅ **245/245 / 30 files** |
| `npm pack` 真实解包(非 dry-run) | ✅ tarball 95 files;**文件名含 neoclaw_bridge = 0 命中**;`dist_ts` 字样 package.json = 0;`dist/index.js` grep = 0 |
| 顶层 import(issue #1 路径) | ✅ `node import('./dist/index.js')` 71 exports 加载成功 |
| 插件加载链 | ✅ esbuild bundle 解析 `../../dist` 桶 + `rsi_loop` 全链成功(999KB 产物);运行时宿主验证归 scripts/perf-baseline.mjs B-ALL-3(既有约定,plugin-tools.test.ts 注释明示) |
| dist/ 平铺核实 | ✅ rootDir=./src → dist/index.js、dist/cli.js 顶层;bin 指向 `./dist/cli.js` 存在 |

## Deviations / 执行注记

1. **插件 import 目标与任务书位点不同**:任务书写 `"../../dist/src"`(假设 dist 带 src/ 夹层)——实测 `dist/` 是 rootDir=./src 的**平铺产物**(index.js 在顶层,无 src/ 层),故 import 为 `"../../dist"` / `"../../dist/rsi_loop"` / `"../../dist/cortex/neoclaw_bridge"`。语义与位点清单意图一致(指向当前 src 构建产物),解析面已 esbuild 实证。
2. **验收标准字面「grep 0 命中」与两处合法文本冲突**(回执如实声明,供验收方口径判定):tarball 内 `grep -rl neoclaw_bridge` 剩余 **2 处内容命中**,均为非 stale 产物:
   - `CHANGELOG.md:141` — 历史条目「Removed neoclaw_bridge (incorrect dependency direction)」(2026 早期记录,历史不可改写)
   - `claw_rsi_plugin/src/index.ts:29` — `BRIDGE_MODULE` 动态降级 import 的目标模块名(任务书第 2 步明确要求保留的降级语义;验收方若要求字面零命中,唯一途径为拆串或打包前过滤,均不推荐——功能需要 + 诚实可读优先)
   - 实质验收(Edith REJECTED 理由)已全清:**stale dist_ts 产物 8 处 → 0**;tarball API 面与 src 一致(dist/index.js 0 命中、无 NeoclawBridge 导出残留)
3. 回执文件 8e95204 已含首轮声明,本回执为 R1 增量;两 commit(5fdb0fb 实现 / 首轮 a910a53+b4b539b)内完成,不 push、不 tag、不关 issue。

## 下一步

回执投 inbox-results → **Edith 重验(intra-pipeline)**;通过后按原发布流程(Karen)。main @ 5fdb0fb,ahead 7 未 push。
