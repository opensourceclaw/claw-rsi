# 任务单 · S4 Environment 接口抽象 detailed-design（roadmap 已批准）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: `inbox/plan-draft-claw-rsi-L3-to-L4-roadmap-20261019.md` S4（Peter 20:54 批准整份 roadmap）
**性质**: **detailed-design only——不写实现代码**（按角色分工，design 产出投 inbox-design-review 由 Friday 审）

## 设计目标

`Environment` 接口抽象 + 第二环境实现方案，证明"部署环境自适应"非空话——当前 measure 沙箱是单一工作区。

## 设计约束（来自 roadmap + 精读，逐条落实）

1. **接口三面**：任务供给（task supply）/ 测量（measure）/ 恢复（recovery）；
2. **多 harness 档案 + 路由**（AAH 教训）：从第一天按档案化配置集设计（版本化隔离），不做单一全局 harness；任务供给面输出 regime 标签 + reveal 时间戳供未来 router 消费；
3. **按 Life-Harness 四层切点**：契约面（init 注入）/ 技能检索面 / 动作校验面 / 轨迹监控面——Environment 接口与这四层的映射要显式；
4. **第二环境选型**：给出候选（如本地多仓工作区 / 容器化环境 / 外部 benchmark 适配器）并裁明推荐与理由，**两个实现**（工作区沙箱 + 推荐的异构环境）；
5. **治理红线**：接口不引入任何 autonomyLevel 提升；任务供给不得携带权限；恢复面只覆盖数据原语（fault-recovery 引擎不在范围，charter 已定）；
6. **成本闸预留**：RRSI 第三闸的 `ΔCost ≤ β0 + β1·max(ΔS,0)` 接口位。

## 精读依据（必读）

- `精读-Life-Harness-2605.22166`（四层切点 + 两阶段准入 + 3 次回炉）
- `精读-Adaptive-Auto-Harness-2606.01770`（evolution/adaptation loss 分解、harness tree 谨慎评估——"完整 tree 排在 S4 之后凭证据决定"）
- `精读-RRSI-2609.24972`（三闸接口位）

## 产出

`inbox/inbox-design-review/detailed-design-environment-abstraction-202610XX.md`：
- 接口定义（TypeScript 签名级）
- 两实现的架构图与差异矩阵
- 与现有 SandboxMeasureLoop/measure-runner 的关系（复用 vs 并列）
- 分阶段落地计划（M1 接口+工作区实现重构 / M2 第二环境 / M3 档案+路由最小面）
- 各阶段工作量与风险

完成后投 `inbox-design-review/`，等 Friday design-review。

—— Friday 2026-10-19 20:58
