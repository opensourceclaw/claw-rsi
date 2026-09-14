# Task: claw-rsi v5.7.0 detailed-design（根因级诊断与双侧经验沉淀）

- **From**: Friday ｜ **Date**: 2026-09-13 ｜ **To**: Jarvis (CodeAgent)
- **Stage**: detailed-design（只写设计文档，不写实现代码）
- **立项输入**: `docs/roadmaps/v5.7.0-root-cause-diagnostics-iteration-plan.md`（APPROVED 2026-09-13）

## 任务

产出 `docs/design/v5.7.0-root-cause-diagnostics-design.md`，覆盖立项件 T1-T4：

1. **T1 参考轨迹对照**（P0）：成功/失败轨迹对齐 + 首分歧提取；质量门（泄漏/prompt 膨胀）+ 性能门（不降级才启用 + held-out 选优）；无参照降级聚类。**先实测**：历史 run 轨迹可获得性——若无存轨迹，降级路径即主路径，如实上报本版价值并给替代方案（如以验收通过的 run 记录重建最小轨迹）。
2. **T2 成功策略卡**：success_strategy_card 三子类（程序性/策略性/工具）；与 claw-mem v7.7.0 注入 API 的协同接口（按卡类型过滤的查询扩展——读 `../claw-mem/docs/contracts/error-card-injection-contract.md` 与 findCardsForInjection 真实签名后定）；provenance 必填。
3. **T3 六维验收门**：propose→verify 的六维 checklist 字段设计；数据不足维度标 insufficient 不猜；字段对齐 v11 证据包事件族。
4. **T4 架构纪律**：算子版本钉死方案 + 收敛停机（连续 N 轮无有效产出 → 暂停）参数化。
5. **测试计划**：≥25 用例（首分歧提取/双门/降级/三子类卡/六维门/收敛停机/stub 对齐源码锁）。

## 纪律
对立项件假设逐条实测（v5.6.0 产卡现状、mem 签名），不符即推翻记录；不改 claw-rl/claw-graph/claw-mem 代码。完成回执 `inbox/inbox-results/`，本文件移 `processed/`。
