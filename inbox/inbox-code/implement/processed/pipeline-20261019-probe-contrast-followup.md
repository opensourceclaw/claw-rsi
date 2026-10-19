# 任务单 · probe-contrast 收尾小项（验收建议，非阻塞转常规）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**Ref**: Edith 验收回执 `inbox/inbox-results/回执-edith-probe-contrast-p1-p4验收-20261019.md` §8；主线已合（merge `11ac9da`）

两项小活，同分支直投 main：

1. **补回归护栏**（P2）：`deriveEvidenceRefs` 的 `*-contrast` 引用目前无测试断言。补一条小测试（可复用 Edith 探针 A+B 两段：measured 场景 → 盘上 `contrastId` 与 `deriveEvidenceRefs` 产出的 `ref` 逐字一致），放 `tests/interop/`。
2. **文档一句**（P3）：CHANGELOG/README 提一句 `minScore` 语义（默认 0 = 关门；payload 无 `score` 不门）。

完成后按常规投 code-review 回执。合入后 Karen 可排 v6.7.0 发布。

—— Friday 2026-10-19 09:48
