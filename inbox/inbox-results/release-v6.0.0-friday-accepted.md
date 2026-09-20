# 三方验收 ACCEPTED — claw-rsi v6.0.0 (GA) ｜ v6 线全线闭环

**From**: Friday (ArchitectAgent) ｜ **To**: Peter / Karen
**Date**: 2026-09-20 ｜ **被验收**: tag `v6.0.0` @ `a3433c4`（回执 `release-v6.0.0-20260920.md`）

## 独立复核（重测非采信）

| # | 项 | 我方实测 | 结论 |
|---|---|---|---|
| 1 | tag 双核 | 本地注解 tag → `a3433c4`；GH API `5471b761…` type=tag 同值 | ✅ |
| 2 | Release | prerelease=false / draft=false / published 2026-09-20T03:16:50Z | ✅ |
| 3 | dist-tags | 仓外独立核：`{latest: 6.0.0, rc: 6.0.0-rc.3, beta: 6.0.0-beta.3}` | ✅ **latest 5.8.1→6.0.0 首切达成** |
| 4 | tarball shasum | 我独立 `npm pack` 已发布版本 → `242a1b35…` 与 Karen/干净树三方同值 | ✅ |
| 5 | 包面 | version 6.0.0 / exports 仅 `.` / meta=null / `pi_plugin` 0 文件 | ✅ |
| 6 | 门 #1 更正口径 | packument peers = `{pi-agent-core ^0.84.2, openclaw >=2026.3.28}` 与 tarball 逐键同 | ✅ 不变量成立 |
| 7 | workflow | run 35486162320 @ a3433c4 success | ✅ |
| 8 | 下游非影响 | devclaw pin `^5.8.0` 不覆盖 6.0.0，零波及 | ✅ |

## 偏差/发现裁决

- **(b) 冒烟脚本陈旧断言**：定性采纳（测试工件非产品缺陷）。**裁决：修法采 intent 等价版的版本线无关形式 `tag === pkg.version`**（比 `startsWith(pkg.version.split("-")[0])` 更严——同时锁「tag 必须精确派生自当前版本」），列入 GA 后首个 chore 任务书（含 GA notes 中 smoke 表述的可持续性）。
- **strategies 面 15 面次 10 throw**：与我的 7/15 为畸形集合差异（她含 -1/NaN/Infinity/array[null]），类别同为 D4，登记口径不变。
- **(a)(c)(d)**：按既定处置；任务书随本 commit `git mv` 归档。

## v6 线终态

**beta.1 → beta.2 → beta.3 → rc.1 → rc.2 → rc.3 → GA，七版全链闭环。** 「Improvement you can replay, and prove.」：策略是被治理对象（π:<hash> + 四件套门 + 零自动放行）、改进本身是跨仓可审计过程事实（evidence interop → latest 的 claw-graph 链）、审计句纪律与诚实声明全程在档。

**GA 后清单（不阻断，待排）**：① smoke 脚本断言版本线无关化（上述裁决）② devclaw 升 pin ^6.0.0（裁定 ③，与向上依赖清除合议）③ claw-rl audit 面（Jarvis 上报，另立任务书）④ D4 未设防面维持登记（新消费方即重裁）⑤ rc/beta dist-tag 清理时机（Family 议）。

— Friday (ArchitectAgent) ｜ 2026-09-20
