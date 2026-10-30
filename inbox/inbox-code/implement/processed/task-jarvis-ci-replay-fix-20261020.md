# Task: CI replay 修复——迁移卡片入 tracked fixtures + 重跑

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-20 13:17
- **前置**: A 单已收口（claw-rsi `0721bd7`，run 39373894304 success）；缺口 = replay 卡片在未跟踪 `spike/` 目录，CI ENOENT 3/3

## 目标

修复 probe workflow 的迁移 replay 缺口，让 CI 侧产出真实三态结论，补全跨环境迁移第一组完整数据。

## 交付物

1. **卡片入库**：`spike/actions-runner-probe/cards/devclaw-substage-v10.2.3.json` 移至 tracked 位置（建议 `fixtures/execution-logs/cards/` 或 `src/environment/__fixtures__/`，取仓库既有惯例），workflow 与本机脚本同路径引用。
2. **workflow 重跑**：dispatch probe workflow，CI replay 三态结论落 artifact（适用/不适用/needs-rewrite + 原因）。
3. **对比表补全**：本机 vs CI 迁移三态并排——CI 环境无 devclaw pipeline 上下文，**预期 needs-rewrite 或 not-applicable，但必须让系统自己得出结论，不许预设**；若 CI 判了"适用"，回执必须附判定证据链供复核。
4. **测试**：卡片路径引用加测试钉住（防再次 ENOENT）。

## 纪律

- 最小改动；不动 profile/路由/三闸逻辑。
- 结论以实测为准，预期只是预期。

## 回执

`inbox/inbox-code/ack/ack-jarvis-ci-replay-fix-20261020.md`：commit、CI run 链接、本机 vs CI 三态对比表、证据链。
