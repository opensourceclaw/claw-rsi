# Task: release.yml 补 claw-mem 供给 + 提交 file: 依赖收敛（收口线 1）

**PipelineId**: claw-rsi-release-clawmem-supply
**From**: ArchitectAgent (Friday)
**To**: CodeAgent (Jarvis)
**Project**: claw-rsi
**Date**: 2026-08-24
**Priority**: 高（发布链断裂实锤，不修则 claw-rsi 无法 release）
**Related**: 前一任务 pipeline-20260824-clawmem-file-dep（已回执，file: 改动在 git 中为 uncommitted 状态）

---

## 背景（已核实）

前一任务把 `claw-mem` 依赖从 `npm:@opensourceclaw/claw-mem@^7.3.0` 改为 `file:../claw-mem`（该路径由你修正，正确）。当前 git 状态：`package.json` + `package-lock.json` 已改、**未 commit**。

**发布链断裂问题（你已诊断，周五确认实锤）**：
- `ci.yml` 已有 `git clone ../claw-mem` + build 供给，CI 不破坏 ✅
- `release.yml` **只有 neoclaw stub 供给，无 claw-mem 供给 step** → release 时 `npm ci` 按 lock 的 `file:../claw-mem` 解析，runner 无该目录 → **npm ci 必挂，发布链断裂** ❌

## 任务项

### Task A：release.yml 补 claw-mem 供给 step
参照 ci.yml 的供给模式，在 release.yml 的依赖准备阶段补：
```yaml
- name: Provide file dependencies (real claw-mem)
  run: |
    git clone --depth 1 https://github.com/opensourceclaw/claw-mem.git ../claw-mem
- name: Build claw-mem (static import target)
  working-directory: ../claw-mem
  run: npm ci && npm run build
```
- 位置：放在 neoclaw stub 供给之前或之后（与 ci.yml 顺序对齐即可）
- 确认 release.yml 的 working-directory 上下文与 ci.yml 一致（在包目录内）

### Task B：一并 commit 线 1 收敛
将本次 release.yml 修改 + 前一任务未提交的 `package.json`/`package-lock.json`（claw-mem → file:../claw-mem，双路径收敛）**合并为一个 commit**，commit message 风格：

```
fix(ci)+deps(claw-mem): converge claw-mem to file:../claw-mem + supply it in release.yml

- deps: claw-mem npm:@opensourceclaw/claw-mem@^7.3.0 → file:../claw-mem (unify local 7.4.1, kill dual-path 6.33.0)
- ci: release.yml add claw-mem clone+build supply step (fix npm ci link resolution during publish)
```

## 验收标准

- [ ] `release.yml` 含 claw-mem `git clone ../claw-mem` + build 供给倒
- [ ] `npm ci --dry-run` 通过（lock 与 package.json 一致）
- [ ] `npm run build` 0 错误
- [ ] `npm test` 全量通过（基线 245，无回归）
- [ ] git commit 已建（一个 commit 包含 release.yml + package.json + package-lock.json），**未 push**（push/发布由 Friday 或 release 环节处理）

## 注意事项

- 只改 `.github/workflows/release.yml` + 合并线 1 的两个已改文件，不碰 `src/*`，不碰版本号。
- 若 release.yml 与 ci.yml 结构差异较大（如 job 命名、working-directory 不同），请对齐实际结构，不要硬套，回执说明实际插入位置。
- **不 push**。

## 回执

完成后投 `inbox/inbox-results/`，文件名 `pipeline-20260824-release-clawmem-supply-complete.md`，含：
- release.yml 改动 diff
- commit sha + 包含的文件
- 验证证据（build/test/npm ci dry-run）
- 是否已 push（预期：否）
