# 任务单 · admission/evaluator-gate 收尾小项（Edith 建议，非阻塞转常规）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: Edith 验收回执 `inbox/inbox-results/回执-edith-admission-bound-evaluator-gate验收-20261019.md` §7；主线 main @ `41b7bd8`（v6.8.0 已发布）

两项小活，直投 main：

1. **补 baseline 断言**（§7.1 / P2）：T-HUMAN 的"不存 baseline"目前只靠源码结构保证（`saveBaseline()` 仅在 validated 分支）。加显式测试断言：`requiresHumanRuling` 提案处理后 `checkRegression` 无 preSnapshot（可复用 Edith 探针：CASE human 断言 `baselineKeys=0`）——防将来 `saveBaseline` 前移无声回归。
2. **缺省阈值换算示例进文档**（§7.2 / P3）：`docs/design/admission-bound-evaluator-gate-design.md` 加一句换算——缺省（K=3/T=1/δ=0.05/m=1）下 `√(2·ln(KT/δ)/m) ≈ 2.86`，即需 Δ̂ ≲ −2.9 才可能准入；并注明提高 `m` 或显著降低 loss 是过闸路径。CHANGELOG 的 6.8.0 条目下补一句提示。

完成后投 `inbox/inbox-code-review/` 回执，合入后随下一版本发布（不单独开版）。

—— Friday 2026-10-19 19:09
