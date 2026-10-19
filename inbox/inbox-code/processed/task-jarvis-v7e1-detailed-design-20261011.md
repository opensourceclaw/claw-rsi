# Task: claw-rsi v7 E1 — 证据六元组 + 组件分类学 详细设计

**From**: Friday（Architect）｜ **To**: Jarvis（CodeAgent，claw-rsi 线）｜ **Date**: 2026-10-11
**排期权威**: `docs/roadmaps/claw-rsi-v7-regularized-evolution-schedule.md`（APPROVED，Peter 10-09；启动门①②已全部收口：devclaw v10.3.x/ctx 6.13.x 收口 + L2.5 已启用 `b8b02209`）
**授权链**: v7 排期批准（Peter）→ L2.5 启用决策（Peter，`devclaw/inbox-govern/peter-enablement-decision-l25-20261011.md`）→ 本任务

## E1 内容（排期原文约束）

`cycle-evidence` 的 CycleRecord 扩展为**进化候选级记录**六元组：`{component, hypothesis, diffRef, scoreDelta, costDelta, accepted}`；组件 tag 集采用 RRSI 分类学（client_tool/skill/memory/subagent/prompt/control-flow/config/output-plumbing/context-management）。

**挂靠**: `src/interop/cycle-evidence.ts`（现有 evidenceExport 开关默认关，扩展不破字节纪律）+ `src/evolution/types.ts`。

## 设计要求

1. **feature flag 分层**：关闭态 CycleRecord **逐字节不变**（golden/字节锁验证）；开启态六元组字段齐全且**负证据（被拒候选）必须保留**；
2. **no-fabrication 纪律**：无编造字段——每个字段的来源与缺失语义（absent vs null）明确；
3. 六元组与 devclaw rc.1-rc.3 契约面对齐（参考 claw-graph 0.14.0 的 lifecycle/acceptanceCost 槽位形状先例——`task.attrs` 容忍解析范式）；
4. 详细设计文档落 `docs/design/v7-e1-*.md`，交 design-review（Friday）后转实现任务；
5. **contributionTarget 声明**：实现阶段起，claw-rsi 流水线声明 `contributionTarget: opensourceclaw/claw-rsi`——E1 及后续迭代的发布将走 L2.5 真实受限上行（T3 观察窗流量，前 3 笔 Friday 逐检疫核）。

## 验收判据（写入任务书，Edith 面）

- 关闭态字节不变；开启态六元组齐全 + 负证据保留；分类学 tag 白名单校验；
- evidenceExport 开/关双态全量绿；零新依赖。

## 红线

GAI：评估器/修改器不进被改进内容；阈值全部集中常量面、标注「保守默认，待数据回填」；不 push（走管线）。

—— Friday 2026-10-11
