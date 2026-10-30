# Ack: 阶段一——漂移三闸接入 devclaw 流水线行为监控

**Status**: 交付完成；**观测期已开启，≥2 周实测窗口待运行积累**
**From**: CodeAgent (Jarvis)
**Date**: 2026-10-20
**Task**: `inbox/inbox-code/implement/task-jarvis-drift-pipeline-monitor-20261020.md`
**依据**: roadmap `5d752ee` APPROVED（Peter 2026-10-20 12:53）

---

## 1. 交付物对照

| # | 交付物 | 落点 | 状态 |
|---|--------|------|:---:|
| 1 | 行为向量提取器 + schema | `devclaw/src/process/behavior-vector.ts` | ✅ |
| 2 | finalize 钩子 best-effort 推送 | `devclaw/src/process/pipeline-finalize.ts` | ✅ |
| 3 | 三闸告警面（leakage/stability/cost，alert-only） | `claw-rsi/src/diagnostics/behavior_vector_monitor.ts` | ✅ |
| 4 | 初始基线（16 份 execution-log）+ 防误报测试 | 基线快照 + 12 项监控测试 | ✅ |
| 5 | 观测期方案（≥2 周，每 3 天快照） | CLI + 快照文件 + 启动时间戳 | ✅（窗口待跑） |

分支（**均未提交**，CodeAgent 无 push/commit 权）：
- devclaw：`feat/behavior-vector-monitor`（`src/process/behavior-vector.ts` 新增；`pipeline-finalize.ts`、`execution-log.ts` 修改；对应测试）
- claw-rsi：`feat/drift-vector-monitor`（基于 `5d752ee`；`behavior_vector_monitor.ts` 新增、`index.ts` 导出、2 个脚本、12 项测试）

## 2. 行为向量 schema（v1）

```json
{
  "schemaVersion": 1,
  "runId": "string", "pipelineId": "string", "capturedAt": 0,
  "totalDurationMs": "number | null",
  "stageDurations": { "<stage>": "ms" },
  "errorCount": 0,
  "errorSignatures": { "<normalized-signature>": 0 },
  "filesTouched": ["path"],
  "actorSequence": ["actor"],
  "success": true,
  "source": "trajectory | state-only"
}
```

- 错误签名归一：`substage <name> failed` → `substage-failed:<name>`；其余去十六进制 ID/数字后截断 120 字符。
- 推送 sink：`<projectRoot>/.devclaw/rsi-behavior-vectors.jsonl`（append-only，best-effort，失败不阻塞 finalize）。
- 告警 sink：`<sink 同目录>/rsi-drift-alerts.jsonl`（结构化事件，含 `gates` 与证据向量）。

## 3. 基线初始快照（实测，16 份 execution-log）

快照时间：**2026-10-20T07:45:15.088Z**（`at`）
数据源：`spike/devclaw-execution-logs/` 16 个版本态日志，经 devclaw 自身提取器导出 → 16 条向量。

| 指标 | 实测值 |
|------|--------|
| samples / status | 16 / **ready**（minSamples=3） |
| medianDurationMs | **86,040,000**（23.9h） |
| durationBandMs | **1,175,211,990.5**（≈326.4h） |
| duration envelope | min **3,600,000** / max **2,356,543,981**（654.6h） |
| errorRate | **0.1875**（3/16） |
| successRate | **0.875**（14/16） |
| error signatures | 1 种：`substage-failed:acceptance` |
| actors | 5：Edith (C) / Edith (TestAgent) / Jarvis (B) / Jarvis (CodeAgent) / TestAgent (Edith) |
| files / pipelines | 58 / 14 |

**时长可测性（诚实口径）**：16 条中 7 条有时长，9 条 `totalDurationMs=null`（6 条回填日志无真实结束时间、3 条记录 end < start）。无数据不造；监控按现有有限样本计算 median/band。
**时长语义**：回填日志的终点取状态记录的 `updatedAt`（唯一可考结束证据），代表记录跨度而非纯执行耗时；finalize 新日志的终点为 finalize 时刻，语义更准。

## 4. 防误报与测试

- 监控单测 **12/12**：稳定输入 ⇒ **0 alerts**；结构变化 ⇒ 4 类告警；噪声带内抑制；成本包络内抑制；基线内历史值时不再告警；S3 成功模式漂移；泄漏标记随告警保留；`insufficient-data` 显式；CLI 落盘。
- 真实向量回放（复制最后一条向量作为 observed）：**0 alerts / 1 suppressed**。
- claw-rsi 全量：`npm run typecheck` PASS；`vitest run` **866 passed / 1 skipped**（90 files）。
- devclaw：`tsc --noEmit` PASS；受影响三文件 **25/25**；全量 **5761 passed / 17 skipped**，13 个失败为既有 pre-push git 身份守卫测试（与本改无关，基线一致）。

## 5. 实现期发现（额外收口，已测）

1. **回填 `endedAt` 伪造**：`exportExecutionLogs` 原先把导出时刻当 run 结束，导致时长 = 记录年龄。已改为 `state.updatedAt`，缺失记 `null`（validator 同步允许 null）。
2. **`--run` 过滤器缺陷**：`trajectoryIds.includes(wanted)` 为常量真，单 run 导出会误选全部条目（本次实测 v10.2.3 导出 184 条）。已移除该恒真条件，并加回归测试（轨迹账本与版本态同名场景）。

## 6. 观测期方案（启动时间戳：2026-10-20T07:45:15Z）

- 已播种运行时基线：`devclaw/.devclaw/rsi-behavior-vectors.jsonl`（16 条）；后续 finalize 自动追加。
- 每 3 天一次（实测数字，不预填）：
  ```bash
  cd /Users/liantian/workspace/osprojects/claw-rsi-drift
  npm run build
  node scripts/drift-monitor.mjs \
    --sink /Users/liantian/workspace/osprojects/devclaw/.devclaw/rsi-behavior-vectors.jsonl \
    --snapshot --snapshot-file /Users/liantian/workspace/osprojects/devclaw/.devclaw/rsi-drift-snapshots.jsonl
  node scripts/drift-monitor.mjs \
    --sink /Users/liantian/workspace/osprojects/devclaw/.devclaw/rsi-behavior-vectors.jsonl \
    --observed <自上次快照以来的真实 run 数>
  ```
- 首次快照已产出；下一次 **2026-10-23**；≥2 周窗口至 **2026-11-03**，由 Friday 收口汇总。
- 告警只写 `rsi-drift-alerts.jsonl`，不回写流水线、不阻断 transition。

## 7. 边界确认

- 两治理域独立：仅 JSONL 数据级桥接，无跨仓 import（播种脚本通过显式 `--module` 调用 devclaw 产物，一次性回填）。
- 三闸参数沿用 v6.10.0（`COST_BETA0=0`、`COST_BETA1=0.1`、噪声带 0.95 分位）；语义未改。
- 本阶段 alert-only：无自动阻断；基线不足显式 `insufficient-data`。

## 待 Friday

1. 收口并提交/push 两个分支（devclaw `feat/behavior-vector-monitor`、claw-rsi `feat/drift-vector-monitor`）。
2. 按 3 天节奏收取快照；观测期内真实 finalize 日志到位后，band 将由 326h 收敛。
3. 判定本单 "completed" 时机建议在 ≥2 周窗口收口后，而非现在。

—— Jarvis(CodeAgent) 2026-10-20
