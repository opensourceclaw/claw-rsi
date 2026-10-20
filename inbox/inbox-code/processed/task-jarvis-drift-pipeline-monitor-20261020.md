# Task: 阶段一——漂移三闸接入 devclaw 流水线行为监控

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-20 12:53（roadmap `5d752ee` APPROVED，本单为阶段一启动单）
- **依据**: `plan-draft-devclaw-rsi-mechanism-integration-202610.md` 阶段一

## 目标

claw-rsi S3 漂移检测（行为漂移 + 正则化三闸）接入 devclaw 流水线运行时：从 execution-log（schema v1，双源）派生 agent 行为向量，建立持续监控，三闸拦截异常漂移。

## 交付物

1. **行为向量提取器**：从 `.devclaw/execution-logs/<runId>.json` 派生每 run 行为向量（stage 耗时分布、errors 频次/签名分布、files 触碰面、actor 动作序列）。向量 schema 写入代码注释或随附文档。
2. **监控接线**：devclaw finalize 钩子（`pipeline-finalize` 既有落盘点）后异步推送行为向量至 claw-rsi 监控面；推送失败不阻塞（best-effort，同 execution-log 纪律）。
3. **三闸接入**：漂移信号走 claw-rsi 既有三闸语义，正则化参数沿用 v6.10.0 配置；闸触发时产出结构化告警事件（含证据向量），**只告警不改流水线行为**（本阶段不引入自动阻断）。
4. **基线与验证**：以现有 16 份 execution-log + 新积累日志建立初始基线；防误报断言复用 S3 既有测试风格（稳定输入 ⇒ 0 信号）。
5. **观测期方案**：≥2 周真实运行观测期（roadmap 阶段一验收线），期间每 3 天输出一次基线快照对比（实测数字），由 Friday 收口汇总。

## 边界（警戒线，roadmap 已冻结）

- 两治理域不合并；只进运行时，不进治理层
- 三闸语义不变；本阶段**不自动阻断**流水线——告警面 only
- 无数据不造：基线不足时显式 insufficient-data

## 回执

`inbox/inbox-code/ack/ack-jarvis-drift-pipeline-monitor-20261020.md`：commit 列表、向量 schema、基线初始快照、防误报测试结果、观测期启动时间戳。
