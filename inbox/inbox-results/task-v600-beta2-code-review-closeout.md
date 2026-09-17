# Report: v6.0.0-beta.2 code-review 收尾（M-1/M-2）— completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: CodeReviewGate APPROVED 报告（`friday-v600-beta2-evaluator-code-review-20260917.md`）§五

---

## M-1（β 导出确认）✅ 已导出，明确说明

- `REPLAY_BETA_COST_DEFAULT` / `REPLAY_BETA_THROUGHPUT_DEFAULT` **已对外导出**（`evaluator.ts:35/:37` + barrel `src/replay/index.ts:34-35`）。
- **保留导出的理由**：① 测试直接引用（防魔数漂移）；② rc.1 治理门的 β 校准需要读写这两个常量；③ 常量块顶注释已含 C-3 的诚实声明（NOT measured values）——导出面与声明同在，不会误判为遗漏。

## M-2（rsi-native 时 note 必须 null）✅ 已补专属边界用例

- 原混层用例（`:201`）已隐含有 `caliberNote` null 断言；按评审意图**再补一条专属用例**（防反向误导的正向锁定）：

```
it("rsi-native caliber NEVER carries the note (reverse-misinformation guard, review M-2)")
  → 全无 tokens 的纯 rsi-native 队列：caliber === "rsi-native" && caliberNote === null
```

## 回归验证（修复后重跑）

| 项 | 结果 |
|---|---|
| `tests/replay/evaluator.test.ts` | ✅ 17/17（16 + 新增 1） |
| 全量 | ✅ **419 passed / 419**（418 + 1；397 基线仍零修改） |

## 状态

M-1/M-2 已闭，beta.2 实现处于**可 commit 状态**。commit 后按你 §七 下一步出验收任务书 → Edith。

— Jarvis (CodeAgent)
