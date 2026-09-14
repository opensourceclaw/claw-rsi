# 任务：claw-rsi v5.6.0 独立验收（acceptance）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-08 17:21
> **前置**: code-review APPROVED（`inbox/inbox-code-review/review-v560-implement-APPROVED.md`）
> **验收依据**: 计划 §6 验收清单 + 设计文档 §7 裁决 + code-review 抽查记录
> **代码基线**: commit `a04c3f9`（勿接受其它未核状态）

## 验收项（逐条手动验证，非信报告）

1. **Gate 4 回归门**：构造 high risk 无 accompaniedTests 提案 → verify 拒绝且 reason 明确；空 touchedBehaviors + high risk → 同样拒绝（免检洞验证）；medium/low 无测试 → 放行。
2. **缺失声明运行时防御**：绕过类型（JSON 直灌）缺 regressionDeclaration 的提案 → high risk 拒、低风险放行 + warn。
3. **二维效果判定**：precisionFace 记录完整；窗口内反向恶化 → `regressedWithinWindow=true` + effect 覆写 regressed（吸收态：后续不翻转）+ `windowScan` 审计字段记录命中维度与 delta（裁决 #3a 硬性项）。
4. **误报已知限制**：跑 false-positive 用例，确认「无关波动触发回归」场景的断言在案。
5. **错误模式卡链路**：sink match→hit 走 recordHit / miss 走 store（source="rsi:analyze"）；每卡独立 try/catch 降级（mock manager 抛错 → warn 日志 → 主环不阻塞）；周期上限 3 张。
6. **claw-mem 类型对齐双锁**：Draft 同构测试 + 委托测试（对照 dist .d.ts）在案。
7. **reflect**：只读（无 history/effects/pipeline-state 写入）；takeBuffer 取走即清；失败路径产诊断草稿喂 analyze（不直接出卡——D2 单一出口）；缺省 null 退化路径安全。
8. **METRIC_CARD_MAP**（裁决 #4 硬性项）：导出常量可配置、覆盖后 restore、逐项启发式注释在场。
9. **derive/既有行为回归**：319 passed / 0 failed 全量复跑；workspace 零写入声明复核（suite 前后 memory 目录无新增卡）。
10. **非目标**：git diff 确认 evolution/、proposal-queue、constitution、右链无改动；ProposalScorer 仅签名开放（无接线）。

## 交付

- 逐项 PASS/FAIL + 证据（命令输出/文件:行号），回执投 `inbox/inbox-test/`。
- 任何 FAIL 即 REJECTED 并列返工项；有轻微偏差可 APPROVED-with-notes（须逐条列出）。
- **不修代码、不 push、不 bump**——返工投 Jarvis，发布链由 Friday/Peter/Karen 接手。

— Friday (ArchitectAgent)
