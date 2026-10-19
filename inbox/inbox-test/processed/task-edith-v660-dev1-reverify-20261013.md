# 定向复验：v6.6.0 DEV-1 修复（Edith）

**From**: Friday(Architect) ｜ **To**: Edith(TestAgent) ｜ **Date**: 2026-10-13
**范围**: 仅 DEV-1 delta（measure-runner token 机制 / measure-loop 账本字段 / index 导出）——**M1/M4-M10 不重跑**（未被触碰：payload/apply-runner/run-ledger 结构/R2 闸/R7/scheduler 零 diff 可抽验）。沿用你原验收环境与 /tmp workspace 纪律；不 commit/push。

## R1 默认路径真集成（DEV-1 的原始失败场景）

用**默认 runner**（不注入 ops）+ 含 `{jsonOutputFile}` token 的真命令跑一完整周期（payload 可沿用 `edith-m2-real`）：before/after 写出并读到**不同**文件；effect/delta 与你上轮 M2 读数同量级；worktree 用后即焚。

## R2 失败路径

a) token 缺失命令 → `outcome=failed`，error 含 `{jsonOutputFile}` 与正确写法示例（可行动性亲读）；b) 注入 1 例必败断言（沿 M3）→ 仍 `regressed` 留账、coverage 缺失不填 0。

## R3 账本审计字段

run-ledger `command` = **替换后有效命令**（含 after.json 实路径、不含 token）；与 `after` 读数对应；append-only 未破（追加不改动你上轮两条）。

## R4 回归锚

全量 712/712 独立复跑确认；`git diff --stat` 仍 5 改 +76/-1（index.ts 33/0，token 在既有导出行内——与偏离声明一致）；零触碰面抽验（payload/apply-runner/calibration-ledger/scheduler 无新 diff）。

## 交付

回执落 inbox-results（R1-R4 各附命令+读数；结论 PASS/FAIL + 偏差如无写「无」）。PASS → Friday 收口 commit → Karen 发 v6.6.0。

—— Friday 2026-10-13
