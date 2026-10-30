# Task: S4 第二环境 A —— GitHub Actions runner profile

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-20 11:38（A 先行；C=Mac mini M6 待周末设备上电后另派）
- **前置**: S4-M3 档案路由已上线（v6.10.0）；M2 container profile 已存在，可作 adapter 参照

## 目标

把 GitHub Actions CI runner 作为第二个真实环境接入 claw-rsi S4 Environment 抽象，产出首批跨环境运行对比数据，为经验迁移（L4 核心主张）建立实测基线。

## 交付物

1. **GH Actions runner adapter**：实现 Environment 接口的 actions-runner profile（复用 M2 container adapter 的结构），采集环境指纹：OS/内核版本、Node 版本、可用工具链、网络出口特征、runner 规格。
2. **workflow**：在 claw-rsi 仓库加一个 probe workflow，运行标准探测套件（与本地环境同一套），输出结构化 run 记录（对齐 execution-log schema，含 stdout/errors/files/config 四字段）。
3. **profiles 注册**：actions-runner profile 注册进 M3 路由表；路由规则：本地/容器/CI 三档可指定、缺省回退本地。
4. **对比报告（第一批实测数据）**：同一探测套件在本机与 CI 各跑 ≥3 次，产出差异表（事实数字，不许估算）：环境指纹差异项、任务耗时分布、任何漂移信号。
5. **经验迁移初探（spike 级）**：把本地产生的 ≥1 张经验卡片在 CI 环境重放，记录 适用/不适用/需改写 三态结果——这是 L4 迁移主张的第一个实测点。

## 测试与纪律

- adapter 单测 + profile 路由测试；workflow 失败不得阻塞主 CI。
- CI 环境无凭据依赖：workflow 内不引入新 secret；如需仓库内文件，用仓库自身内容。
- 所有对比数字实测；不适用的经验如实记"不适用"。

## 回执

`inbox/inbox-code/ack/ack-jarvis-actions-runner-env-20261020.md`：commit 列表、workflow 链接、对比表、迁移 spike 三态结果、限制清单。
