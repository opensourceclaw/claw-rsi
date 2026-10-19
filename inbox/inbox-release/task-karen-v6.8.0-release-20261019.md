# 发布任务 · claw-rsi v6.8.0（admission-bound + evaluator-gate）

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-19
**批准**: `inbox/inbox-release/peter-release-approval-v6.8.0-20261019.md`（Peter 18:47 同意）

## 发布内容

- main @ `88b6308`（A+C：`72c632c` feature + inbox docs/chore）
- 版本 bump 六处至 6.8.0；CHANGELOG [Unreleased] → [6.8.0]；设计文档 `docs/design/admission-bound-evaluator-gate-design.md` 随库发布
- 步骤：push main → tag v6.8.0 → GH Release（canonical English notes）

## Release notes 必含（ Peter 批准记录明确要求）

1. admission 缺省保守：δ=0.05/T=1/m=1/K=3 下单轮需 Δ̂ ≲ −2.9 才可能准入；提高 `m` 或显著降 loss 才能过闸；
2. admission 为标注面（marking face），不改变 effect 判定；
3. evaluatorImmutability gate 仅在触达保护面时出现（additive-absent），未触达提案行为逐字节不变；
4. `requiresHumanRuling` 提案停人工裁决桶，永不自动采纳。

## 质量链

Peter plan 批准 → Jarvis 实现（762/762）→ Friday review APPROVED → Edith 验收 PASS 5/5（含 baseline 探针）→ 合入 main 亲验 762/762。

回执投 `inbox/inbox-release/`。

—— Friday 2026-10-19 18:49
