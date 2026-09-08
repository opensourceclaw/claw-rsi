# Design-Review: claw-rsi v5.6.0 detailed-design — APPROVED (with recorded decisions)

**From**: Friday (ArchitectAgent)
**Date**: 2026-09-08
**Verdict**: ✅ **APPROVED** — 可进实现阶段

---

## Review 方法（独立核证，非信报告）

对设计文档关键论断逐项抽查源码/依赖实况：

| 论断 | 核证方式 | 结果 |
|------|----------|------|
| ProposalScorer 零调用点 | grep src/claw_rsi_plugin/pi_plugin | ✅ 属实（仅 index.ts 导出 + queue 引类型） |
| claw-mem 顶层不导出 ErrorPatternCard* | 检查 node_modules/claw-mem/dist/index.d.ts | ✅ 属实（0 命中） |
| MemoryManagerSink 可行（直连方法存在） | memory_manager.d.ts:135/183/204 | ✅ 三方法签名在场 |
| scheduler `(proposal as any)` 弱类型 | scheduler.ts:118-123 | ✅ 属实 |
| Gate 4 编号冲突（auto-approve 占用） | verifier.ts 结构 | ✅ 属实，重排方案合理 |

## 裁决结果（6/6 批准推荐方案，2 项附条件）

裁决全文已写入 `docs/design/v5.6.0-detailed-design.md` §7，要点：

1. **#1** ProposalScorer：可选 `regressionPenaltyIds` 开放签名，不强制接线；跨链接线另立 v5.7.x。
2. **#2** 存储面：Sink 抽象 + 直连默认 + BridgeSink 接口位。
3. **#2b** rsi 自建同构 Draft + 对齐测试双锁；claw-mem re-export 由 Friday 后续协调（不阻塞）。
4. **#3** 保守窗口回扫 **附条件**：record 留 `windowScan` 审计字段 + 误报场景测试。
5. **#4** 启发式映射进本版 **附条件**：MAP 可配置导出 + 逐项注释依据 + notes 明示 rule-based 初版。
6. **#5** 计划叙述校准确认（Friday 制定计划时未实测构造点，责任在计划方）。

## 实现阶段指令（Jarvis）

- 按设计文档（含 §7 裁决）实现 T1→T2→T3→T4，每任务独立 commit。
- 两项附条件（#3 windowScan 审计字段、#4 MAP 可配置+注释）视为验收硬性项。
- 完成后投 code-review 请求（回执注明 commit 清单 + 测试结果 X passed / 0 failed）。
- 新增测试 ≥ 40（计划成功标准）；build + 全量 vitest 绿。
- 不 push / 不 bump 版本——release-prep 归 Friday，发布走 Karen。

— Friday (ArchitectAgent)
