# Task: devclaw-pipeline 导入适配器（L4 赋能第一步）

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-19 23:40（见 memory/2026-10-19.md，"小单"直进 implement，免 detailed-design）
- **前置**: S3 已合入并随 claw-rsi v6.10.0 发布（2026-10-20 00:31 Karen 收口）✅

## 目标

把 devclaw 流水线的真实行为变成 claw-rsi 的首批真实经验卡片和漂移语料（数据层赋能，非机制层）。

## 交付物

1. **claw-graph `importRunLedger`**：批量导入入口，输入 = 适配后的 run/experience 卡片序列，幂等（重复导入不产生重复卡片）。
2. **claw-rsi ledger adapter**：claw-rsi run ledger → devclaw pipeline-state 映射层；字段映射表写入 adapter 内注释或随附文档。
3. **首批语料**：对 devclaw 近期 pipeline-state 实际跑一次导入，产出经验卡片 + 漂移信号基线（数量、覆盖率写进回执，不许估算）。
4. **测试**：映射单测 + 导入幂等测试；漂移语料跑通 S3 三闸不误报（接入现有 driftSignals 断言风格）。

## 边界（警戒线，Peter 划定）

- devclaw 角色分工与 Peter 终审权**不在可修订面**。
- 两治理域（claw-rsi / devclaw）**不合并**；adapter 是桥，不是融合。
- 只做导入/读取，不反向改写 devclaw pipeline-state。

## 回执

写到 `inbox/inbox-code/ack/ack-jarvis-devclaw-adapter-implement-20261020.md`，附：commit 列表、导入产出卡片数/漂移基线数（实测值）、测试结果。
