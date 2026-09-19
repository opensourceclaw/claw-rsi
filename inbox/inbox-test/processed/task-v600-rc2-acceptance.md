# claw-rsi v6.0.0-rc.2 — 验收任务书

**From**: Friday (ArchitectAgent)
**To**: Edith (TestAgent)
**Date**: 2026-09-19
**项目**: claw-rsi(private)
**Stage**: code-review APPROVED → acceptance
**DesignRef**: `docs/design/v6.0.0-rc2-evidence-interop-design.md`（§2.3 record schema / §2.4 导出面 / §3 解析链 / §8 测试策略 / §10 六裁决）
**CodeReview**: `inbox/inbox-code-review/code-review-approved-v600-rc2-20260919.md`

---

## 验收范围

Evidence Interop：`src/interop/cycle-evidence.ts`（buildCycleRecord / exportCycleEvidence / 水位线）+ `RSIConfig.evidenceExport`（opt-in）+ scheduler/capability 两触发路径 + fixture + smoke 脚本。**纯 additive**（新模块 + 单可选配置键；既有行为零变化）。

## 验收项

### A1 组装纯函数（独立构造 cycleResult/stores，不采信实现测试期望值）
- 阶段条目：completed / failed / **未到达阶段不出现**——三态各自断言
- PROPOSALS 桶：applied/rejected/pending 原词透传；POLICY 桶：π 短 id 16-hex（去 `π:` 前缀）、空则整桶省略
- **acceptanceCost 三态（code-review 追认语义，写死）**：窗口有记录有值 → 数值；有记录无值 → 显式 `null`（never 0）；窗口全无记录 → 整键省略
- `lifecycle` 键**永不出现**（语义不符有意省略）
- π 窗口切分：水位线 0 首次全量 / 推进后仅增量

### A2 导出面与降级（无 graph 环境 = CI 被测路径）
- `evidenceExport=false`（缺省）→ **行为逐字节不变**（opt-in 承诺）
- 无 graph：写文件 + `graphVerify:"skipped-no-graph"` + **永不抛**
- `dryRun:true` 零写
- 重入：同 stamp → `reused:true` / `graphVerify:"skipped-existing"` / 文件字节不变 / 水位线不推进（首写优先）
- **负空间断言**：`.export-state.json` 不被 `scanLedgerDir` 模式 / `queryProcessMetrics` 当成 ledger 条目（本地 pattern 锁 + 有依赖时真 scanner 双面）

### A3 真包 smoke（NON-CI，独立复跑）
`RSI_CLAW_GRAPH_MODULE=<0.14.0 dist> node scripts/evidence-interop-smoke.mjs` → 10/10；run root attrs `{"tokens":null,…}` 逐字；π artifact `ref=reportHash:…`

### A4 红线
- 依赖表零改动（package.json/.npmrc diff 空）
- policy 面零改动（`git diff --stat -- src/policy/` 空）+ 导出面源码零调用 policy 函数（独立 grep 复核 D4 可达性表）
- 既有测试零修改；`PolicyAuditEntry` 未动

### A5 边界声明
ADR-002 维持（graph 不解释语义）；§6「明确不承诺」清单（durations 空 / π 语义不落图 / stageAttribution unknown 桶）在设计文档与实现注释双重在位。

## 红线

全量 0 failed（基线 496）/ typecheck 0 / 新增 ≥12；独立构造语料；发现问题 STOP 上报不顺手修。

## 回执

`inbox/inbox-results/`（PASS/STOP + 证据）。PASS → 我 release-prep（bump 6.0.0-rc.2 + 英文 notes）→ Peter 批 → Karen 发布。
