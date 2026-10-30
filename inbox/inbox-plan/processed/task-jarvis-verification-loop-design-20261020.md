# Task: 阶段五预研——经验验证闭环（unverified → verified）设计

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-20 15:54
- **定位**: roadmap 阶段五预研（设计不吃观测期数据，实现才吃）；对照 L3-2 资格线（验证率 ≥60%）
- **流程**: detailed-design → Friday design-review → implement（不连派）

## 背景（今日实测）

卡片全部 unverified（当前 2 张）。Life-Harness（2605.22166）核心机制 = 经验被下游 run 验证后方可晋级。没有验证闭环，卡片永远不可信，任务库建议（阶段二）无从谈起。

## 设计要求（detailed-design 须覆盖）

1. **验证事件定义**：什么算一次"验证"？候选语义（由设计裁定，附理由）：
   - 复验型：新 run 遇到同签名场景，按卡片建议行动且结果可观测
   - 反证型：遇到同场景但卡片建议失败（降级/否定计数）
   - 时间衰减：长期未被复验的 verified 卡降级回 unverified
2. **晋级 gate**：unverified → verified 的量化条件（复验次数、一致性、来源多样性），与 L3-2 的 60% 线对齐；防刷：同 run 不得重复计验。
3. **证据链**：每次验证事件落结构化记录（对齐 execution-log schema 风格），可 trace。
4. **与既有件的关系**：经验卡 schema 加什么字段（additive）、经验矿工/合并器改动面、阶段一行为向量是否可作为验证信号源（是则注明，不硬接）。
5. **安全边界**：verified 卡不自动执行任何动作——仍是建议面；验证数据只读不改 run 记录。

## Non-Goals

- 不做卡片自动生成（矿工已有）；不做跨任务泛化（下一阶段）；不接阶段二任务库（本设计只保证其数据前提）

## 回执

`inbox/inbox-design-review/design-v011-verification-loop-<date>.md`，含：验证事件状态机、schema diff、晋级条件表、与 L3-2 对齐说明、open questions 清单。
