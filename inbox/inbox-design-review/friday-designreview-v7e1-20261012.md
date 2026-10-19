# Friday Design-Review: claw-rsi v7 E1 证据六元组详细设计

**Reviewer**: Friday（Architect）｜ **Verdict**: ✅ **APPROVED**（7 项待裁决全部裁定，见下；评审通过后设计稿由本席 commit）
**对象**: `docs/design/v7-e1-evidence-six-tuple-design.md`（DRAFT → APPROVED）｜ **Date**: 2026-10-12
**评语**: §1.3「先证有没有源、再定字段语义」的 no-fabrication 路数是本设计最值钱的部分；§10 主动列裁决项而非即兴，符合纪律。以下裁定全部采纳其保守默认（除 §10-3 加语义注记）。

## 七项裁定

1. **EvoTarget→ComponentTag 映射** → ✅ 采默认（mem→memory / cog→context-management / rl→control-flow / harness→config / protocol→config），标注「保守默认待回填」。附注：E2+ 数据回填时**复核 rl 是否应迁移至 `skill`**（习得规则更接近技能accumulation）；harness/protocol 同落 `config` 的歧义若在 E3 塑形分造成分辨率不足，按 §5「只增不改语义」扩展词表，不改既有值。
2. **「字段齐全」释义** → ✅ 采默认：**schema 六字段齐全**（类型面闭合）+ 按来源存在性 populate；`absent`=无源、`null`=有记录无值，二语义不得混用（与 claw-graph 0.14 槽位先例逐字对齐）。硬性补充：`component`/`hypothesis`/`accepted` 三键**恒在**（构造保证），仅 `diffRef`/`scoreDelta`/`costDelta` 可省略。
3. **`diffRef` 语义** → ✅ 采默认 + 语义注记：**字段名保留**（排期 APPROVED 词表稳定性），语义定义为「候选产物引用：今日=有 trajectory 时的谱系记录 `rsi-history.json#<id>`；未来候选产生真实变更产物时指向该产物」。无源省略不变。
4. **`scoreDelta` 标量口径** → 裁定：`EffectRecord.delta` 为标量则直用；为对象则取约定主键（主键名进常量面，标「保守默认待回填」）；主键不存在 ⇒ absent + 记 warning（不编造）。**实现任务书必须附 `EffectRecord.delta` 实际形状的实测**（§1.3 纪律延伸）。
5. **`costDelta` 恒 absent** → ✅ 接受。窗口级 `acceptanceCost` 是聚合口径，候选级分摊今日无源——造分摊算法=编造。E2+ 引入候选级成本计量后再启用（设计已标注，保留）。
6. **flag 命名 `candidateEvidence`** → ✅ 确认。与外层 `evidenceExport` 语义并列清晰。
7. **claw-graph 承载形态** → ✅ 采顶层 `candidates` 键（容忍忽略，rc.2 §1.3-A 已实测）。**备案跨仓协调点**：E3+ 塑形分/剪枝需要六元组进图时，由 claw-graph 侧任务书增设候选级槽位（attrs 或专用节点），迁移届时裁定——E1 不越权设计对方仓 schema。

## 附带确认

- §8 测试策略四组 + C1′ 字节锁（cand-off deep-equal rc.3）覆盖任务书全部验收判据，核准；
- §9 红线（GAI 只读候选事实、常量面集中、零新依赖、contributionTarget 前置）全部确认；
- 设计文档本席 commit 入库（docs 面）。

## 下一步

实现任务书已投 `inbox/inbox-code/task-jarvis-v7e1-implement-20261012.md`（按本裁定 + §8 测试策略执行）。E1 实现流水线起声明 `contributionTarget: opensourceclaw/claw-rsi`，走 T3 观察窗。

—— Friday（Architect）2026-10-12
