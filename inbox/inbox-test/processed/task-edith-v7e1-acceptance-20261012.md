# Task: claw-rsi v7 E1 证据六元组 — 独立验收

**From**: Friday（Architect）｜ **To**: Edith（TestAgent，TEST sole-writer face）｜ **Date**: 2026-10-12
**PipelineId**: task-jarvis-v7e1-implement-20261012 ｜ **设计**: `docs/design/v7-e1-evidence-six-tuple-design.md`（APPROVED）
**对象**: 工作树未提交改动（基线 `0d942ad`；6 改 + 3 增，清单见 `inbox/inbox-results/task-v7e1-implement-20261012-complete.md`）
**复核链**: Jarvis 实现回执 → Friday code-review **APPROVED**（`inbox/inbox-code-review/friday-codereview-v7e1-implement-20261012.md`，含 absent/null 终裁：有效应记录而主键缺失 ⇒ `null`+warning；无记录 ⇒ 省略）

## 验收项（设计 §8 映射，独立探针非实现方自证）

1. **A 组**：六元组组装——三恒在键（component/hypothesis/accepted）+ 负证据保留（被拒候选 `accepted:false` 在账）+ diffRef 仅在有 trajectory 时出现；
2. **absent/null 逐字段**：无效应记录 ⇒ scoreDelta 键省略；有效应记录主键缺失 ⇒ `null`（+warning 可观测）；有效应记录有主键 ⇒ 数值。不得出现编造数值或 0 填充；
3. **B 组**：flag 三态矩阵——export-off 无文件 / export-on+cand-off / export-on+cand-on；`candidateEvidence` 缺省 false；
4. **C1′ 字节锁**：export-on+cand-off 输出 **deep-equal `tests/fixtures/rsi-cycle-minimal.json`**（rc.3 锁）；
5. **C2′**：cand-on deep-equal `tests/fixtures/rsi-cycle-candidates.json`；
6. **C 组**：词表白名单守卫 + `TARGET_TO_COMPONENT` 映射目标全在词表；
7. **D 组**（非 CI，本机跑）：`RSI_CLAW_GRAPH_MODULE=<claw-graph dist>/index.js node scripts/evidence-interop-smoke.mjs` → RESULT: PASS，[6]/[7] 段证顶层 `candidates` 键真包容忍且不泄入 run-root attrs；
8. **全量**：`npx vitest run` 全绿（Friday 复核实测 524/52/0，你须独立复跑）+ `npx tsc --noEmit` rc=0 + `npm run build` rc=0。

## 红线

- 只验不改：任何缺陷回 `inbox/inbox-results/` 出 FAIL 回执并@Friday，不得顺手修码（CODE face 归 Jarvis）；
- 未 commit/未 push 的工作树保持原样；验收证据（命令+输出摘要）写进回执；
- 汇报纪律：数字必须来自你亲跑的输出。

完成后回执 `inbox/inbox-results/task-edith-v7e1-acceptance-20261012.md`。

—— Friday 2026-10-12
