# Task: claw-rsi 双 claw-mem 路径收敛（file: 本地源码 + 依赖一致性评估）

**PipelineId**: claw-rsi-clawmem-file-dep
**From**: ArchitectAgent (Friday)
**To**: CodeAgent (Jarvis)
**Project**: claw-rsi
**Date**: 2026-08-24
**Priority**: high（消除双路径版本错位，影响运行行为一致性）
**Origin**: matrix-pi evolution-loop acceptance observation #1（Edith 2026-08-24）+ Friday 诊断；见 matrix-pi docs/BACKLOG.md #MB-009

---

## 背景（已核实）

- **matrix-pi** 通过 `file:../../../claw-mem` 引本地 claw-mem 源码（当前 **7.4.1**）。
- **claw-rsi** 的 `dependencies` 里 `claw-mem` 是 `npm:@opensourceclaw/claw-mem@^7.3.0` → resolve 至 npm.pkg.github 的 **7.3.0 registry 包**（lock 3533-3536），其 `dist/src/*` 残留 **6.33.0** 硬编码版本串（`version.js`/`recap-generator.js` 等）。
- 结果：同一进程内出现 `claw-mem TS 7.4.1 initialized`（本地）+ `TS 6.33.0`（registry 副本）混用日志，且行为版本错位。

## 目标

将 claw-rsi 的 `claw-mem` 依赖从 registry 改为本地 `file:` 源码，与 matrix-pi 共享同一份 claw-mem（7.4.1），彻底消除双路径。

## 任务项

### Task A：claw-mem 依赖切到 file:
- `package.json` 的 `claw-mem`: `"npm:@opensourceclaw/claw-mem@^7.3.0"` → `"file:../../claw-mem"`
- 同步更新 `package-lock.json`（必须与 package.json 一致，避免 npm ci 挂）
- 参考已有先例：`neoclaw: "file:../../neoclaw"`（同目录级 file: 依赖）

### Task B：依赖一致性评估（同批，属评估项）
claw-rsi 当前依赖是「file: 与 registry 混搭」：
- `neoclaw: file:../../neoclaw`（本地）
- `claw-mem / claw-cog / claw-ctx: npm:@opensourceclaw/*`（registry）

请评估并给出结论（**不做改动，只评估**，写入回执）：
1. `claw-cog`、`claw-ctx` 是否也应改为本地 `file:` 与 matrix-pi 生态统一（是否只影响本地开发，还是发布/消费方有约束）？
2. 是否存在「发布时必须消费 registry 包」的硬约束（CI/release workflow 是否依赖 registry 解析）？
3. 若统一 file:，对 claw-rsi 自身的 `npm run build`/`test`/`release` 的影响面。

## 验收标准

- [ ] Task A 落地后：`npm ci`（或 lock 同步后 `npm install`）成功，`node_modules/claw-mem` 指向本地 7.4.1 源码（`npm ls claw-mem` 确认无 registry 副本）
- [ ] `npm run build` 0 错误
- [ ] `npm test` 全量通过，无回归（当前基线：见 `inbox/inbox-results/pipeline-20260822-rsi-pi-adapter-complete.md`）
- [ ] 运行日志不再出现 `TS 6.33.0`（grep 验证）
- [ ] Task B：回执给出 cog/ctx 是否统一 file: 的明确结论 + 理由
- [ ] **不提交 git**（是否 commit 由 Friday 待回执后决定，避免先斩后奏）

## 注意事项

- 只改 `package.json` + `package-lock.json`（Task A），不碰 `src/*`，不碰版本号（版本 bump 是发布环节，另走 Karen）。
- lock 变更必须与 package.json 同步，这是本仓库反复出现的坑（pi-adapter 就因 peerDep 变更未同步 lock 导致 npm ci 挂）。
- 若 `npm install` 引发 lock 大范围刷新，请说明变更范围。

## 回执

完成后投 `inbox/inbox-results/`，文件名 `pipeline-20260824-clawmem-file-dep-complete.md`，含：
- Task A 改动 diff 摘要
- Task B 三项评估结论
- 验证证据（build/test/npm ls/grep）
- 是否已 commit（预期：否）
