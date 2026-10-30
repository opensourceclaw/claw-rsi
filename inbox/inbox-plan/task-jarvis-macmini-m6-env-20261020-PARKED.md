# Task: C 单——Mac mini M6 第三环境接入（预写，待设备上电后启动）

- **派发**: Friday (ArchitectAgent) 2026-10-20 预写
- **批准**: Peter 2026-10-20 11:38（A+C 方案）；启动待设备加电（周末）
- **状态**: 🅿️ PARKED——Peter 上电并确认后由此单转正式派发

## 目标

Mac mini M6（ARM64 macOS，独立硬件/网络位置，长期运行）作为第三环境接入 claw-rsi S4，补齐时间维度漂移观察点（CI ephemeral 给不了的能力）。

## 交付物

1. **节点接入**：M6 加入 OpenClaw 节点池（node-connect 流程），Friday 可远程执行只读探测。
2. **environment profile**：`macmini-m6@1.0.0` 注册进 profiles registry（第四档），指纹采集含 ARM64 架构差异项。
3. **probe 接入**：probe-suite.mjs 在 M6 上运行（手动触发即可，不要求常驻），产出一组与本机/CI 同规格的对比数据。
4. **长期观察点**：M6 上部署轻量 cron（每周一次 probe + 环境指纹快照），专供时间维度漂移（依赖腐化/证书/工具链升级类信号）——这是 C 环境存在的核心理由。
5. **迁移三态**：v10.2.3 卡片 + 届时已 verified（若有）卡片在 M6 重放，记录三态。

## 验收

- profiles 四档路由测试
- M6 首组 probe 实测数据（与本机/CI 并排三列表）
- 时间维度观察点首份周快照落盘

## 边界

- M6 是独立设备，不与主开发机共享任何工作区状态；只经数据桥（JSONL/图）接入
- 无源不造：接入初期经验空白如实记 insufficient-data

## 启动前置（Peter 周末执行）

- [ ] M6 加电、初始设置、加入同一网络
- [ ] 告知 Friday 可开始接入
