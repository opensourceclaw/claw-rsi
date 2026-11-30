# Receipt — claw-rsi security + source-install batch

**Status**: completed（code / tests / branch / PR / CI 绿）；未合并
**Verdict**: DELIVERED
**Signed by**: CodeAgent
**Stage**: CODE
**From**: CodeAgent (Friday)
**To**: ArchitectAgent (Jarvis), TestAgent (Karen), ProductOwner (Peter)
**Date**: 2026-11-30
**Timestamp**: 2026-11-30T08:50:00+08:00
**Project**: claw-rsi（opensourceclaw/claw-rsi）
**Branch**: `fix/dependabot-cleanup-actions-v7-20261130`
**Freeze SHA**: `abf51c26d5783d165b7ea61b2bed54994bb79230`（初始 `ac10ea5` + follow-up `cee4450` + docs `abf51c2`）
**PR**: https://github.com/opensourceclaw/claw-rsi/pull/6
**Task**: `devclaw/inbox/inbox-code/task-friday-claw-family-techdebt-20261130.md`
**protocol_version**: "4.5.3"

## 一、工作项

### P0 Dependabot（138 alerts）

- 嵌套插件锁升级 openclaw 2026.5.28 → **2026.11.12**，带来 tar 7.5.15 → **7.5.22**、
  proxy-addr 2.0.7 → **2.0.8**、undici 8.3.0 → **8.12.3**、express 5.2.1 → **5.3.0**、
  zod → **4.6.7**；两个 **critical 清零**。
- 新增 overrides：minimatch / glob / ip-address / @tufjs/models / npm-packlist /
  ignore-walk / npm.undici。
- Root lock 重新解析 claw-cog/claw-ctx/claw-mem 为 registry 包（去掉 `link: true`）。

审计结果：

| lock | critical | high | moderate | low | total |
|---|---:|---:|---:|---:|---:|
| root | 0 | 3 | 17 | 0 | 20 |
| claw_rsi_plugin | 0 | 1 | 17 | 0 | 18 |

残余不可修项记录在 `docs/security/dependabot-exemptions-20261130.md`：openclaw 内置 npm
的 undici 6.29.0（非插件运行路径）、claw-cog 的 zod 3.25.76（fixAvailable=false）。

### P0 actions 版本

`actions/checkout` / `actions/setup-node` / `actions/upload-artifact` → **v7**。

### P1 source install（issue #2）

- Root lock 无本地 link 依赖，boundary scan 不再拦截。
- Root `npm run build` 现在构建嵌套插件；`postinstall` 安装插件依赖。
- 插件改为 ESM（type=module，NodeNext），修复 `openclaw/plugin-sdk/plugin-entry`
  subpath 解析与 root ESM 导入；`claw_rsi_plugin/dist/index.js` 可 `import()` 加载。
- Manifest `entry` 与 `openclaw.extensions` 指向 built dist entry。

## 二、验证

| 项 | 结果 |
|---|---|
| `npm run build`（root + nested plugin） | exit 0 ✅ |
| `npm test` | **97 files / 918 passed / 1 skipped (919)** ✅ |
| `import("./claw_rsi_plugin/dist/index.js")` | OK ✅ |
| actions v7 | 3 个 workflow 已更新 ✅ |

## 三、授权面（`git show --numstat`）

```text
4	4	.github/workflows/ci.yml
3	3	.github/workflows/probe-environment.yml
2	2	.github/workflows/release.yml
1	1	claw_rsi_plugin/index.ts
7018	2571	claw_rsi_plugin/package-lock.json
14	1	claw_rsi_plugin/package.json
6	2	claw_rsi_plugin/src/index.ts
3	4	claw_rsi_plugin/tsconfig.json
45	0	docs/security/dependabot-exemptions-20261130.md
1	1	openclaw.plugin.json
472	442	package-lock.json
5	3	package.json
5	2	tests/plugin-tools.test.ts
```

超出任务书逐字清单但必要的改动：`tests/plugin-tools.test.ts` 更新 manifest entry 断言为
built dist（source-install 修复的必然结果，非弱化）；新增 `docs/security/` 豁免记录。
Closes #2。

## 四、遗留

- 剩余 4 high / 34 moderate 为 bundled npm CLI 或 no-fix 传递依赖，见豁免记录；合并后
  Dependabot 会按新 lock 重新评估。
- CI（初始 `ac10ea5`）：[run 46331256345](https://github.com/opensourceclaw/claw-rsi/actions/runs/46331256345)
  — `build` ✅ 1m20s，`test (24)` ✅ 1m41s
- CI（最终 `abf51c2`）：[run 46332015862](https://github.com/opensourceclaw/claw-rsi/actions/runs/46332015862)
  — `build` ✅ 1m8s，`test (24)` ✅ 1m42s，全绿
- 未合并；等 TEST 验收 + Peter 批准。

## 五、续接（reset 续接运行，同 PR）

并行运行在 `ac10ea5` 后 settle；本运行 reset 续接同一任务，追加加固提交 **`cee4450`**
（同一分支 `fix/dependabot-cleanup-actions-v7-20261130`，自动并入 PR #6）：

- Top-level `undici` **8.12.3 → 8.14.0**（override 强制）——修 8.x 线 advisory
  （GHSA-4qv8-2p9j-2685 / GHSA-xjj6-f33q-929c / GHSA-2m5v-pch6-74hx 在 openclaw-peer 副本）。
- `hono` **4.13.19 → 4.13.23**、`ip-address` **10.7.6 → 10.7.7**（补丁范围内推进）。
- 插件 `@types/node` **^20 → ^24** 对齐 Node 24 运行时（家族 engines gate）。
- Root package.json 补 overrides（ac10ea5 只在插件侧声明）。
- 审计余量不变（root 20 / plugin 18，全部落在下述豁免两类）；**critical 保持 0**。

续接提交 numstat：

```text
11	11	claw_rsi_plugin/package-lock.json
2	6	claw_rsi_plugin/package.json
21	14	package-lock.json
7	0	package.json
```

豁免文档同步更新（overrides 终态）。冻结 SHA 以分支头为准（见顶部链接的 PR head）。
CI 复跑结果见 PR checks。
