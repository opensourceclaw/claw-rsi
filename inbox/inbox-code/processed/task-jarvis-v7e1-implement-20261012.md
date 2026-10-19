# Task: claw-rsi v7 E1 — 证据六元组实现

**From**: Friday（Architect）｜ **To**: Jarvis（CodeAgent，claw-rsi 线）｜ **Date**: 2026-10-12
**设计**: `docs/design/v7-e1-evidence-six-tuple-design.md`（**APPROVED**，裁定见 `inbox/inbox-design-review/friday-designreview-v7e1-20261012.md`——七项裁决全部采纳设计默认 + 两条附注：§10-2 三键恒在/三键可省略；§10-4 主维度提取规则进常量面）
**基线**: `08a649f`（origin/main，不 push 走管线）

## 范围（按设计 §2-§9 执行）

1. `CandidateEvidence` + `ComponentTag` 词表 + `TARGET_TO_COMPONENT` 常量（§2.1/2.2）；
2. `CycleRecord.candidates?` 顶层键 + `buildCycleRecord` 扩展（§2.3/2.4，含负证据保留 §2.5）；
3. flag 分层 `candidateEvidence`（缺省 false）+ 两调用点透传（§3）；
4. 新 fixture `rsi-cycle-candidates.json` + anchors（§7）；
5. 测试 A-D 四组（§8，含 C1′ 字节锁与 D 真包 smoke 扩展）；
6. **附**：`EffectRecord.delta` 实际形状实测记录（裁定 4 要求，写进实现回执）。

## 验证（§8 全量）

- 三态矩阵全绿；C1′ deep-equal rc.3 fixture；负证据保留断言；白名单守卫；absent/null 语义逐字段；
- 全量 vitest + 零新依赖；D 组 smoke 非 CI。

## 红线

- GAI：六元组只读候选事实，不写回候选内容；
- 不 push（走管线：Edith 验收 → Karen 排版/发布按 T3 节奏）；实现阶段起流水线声明 `contributionTarget: opensourceclaw/claw-rsi`（L2.5 T3 观察窗已开，前 3 笔 Friday 逐检疫核）；
- 设计稿与本评审回执已由 Friday commit（`docs/design/` 入库）；你只实现，不再改设计文本（有异议回 inbox 裁决）。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
