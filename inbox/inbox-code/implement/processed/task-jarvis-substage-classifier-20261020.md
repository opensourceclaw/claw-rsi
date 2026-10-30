# Task: 分类器签名扩展——devclaw substage 失败事件（首批真实卡片最后一步）

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-20 12:02
- **前置**: devclaw execution-log 已收口（devclaw `8391d426`），strict round-trip 16/16；真实失败语料已存在

## 背景（实测根因）

claw-rsi 经验卡片提取器现有四层签名（contract / action / skill / trajectory）匹配不到 devclaw 的真实失败文本。已知样本：

- `"substage acceptance failed"`（stage=TEST, actor=TestAgent/Edith，来自 devclaw v10.2.3 execution-log）
- 数据源：`<project>/.devclaw/execution-logs/<runId>.json`（schema v1，stdout 行 + errors 数组 + config，含 `source: state-only|trajectory`）

## 交付物

1. **签名扩展**：新增 devclaw substage 失败事件的分类路径——把 `substage <name> failed` / stage / actor 结构映射进现有四层（推荐落 trajectory 或新增第五层，由你在实现中按内聚性定，回执说明取舍）。
2. **actor 维度**：卡片记录 actor（CodeAgent/TestAgent/…），为后续"哪个 agent 在哪类任务上失败"的统计留字段。
3. **实测验收（硬标准）**：对 devclaw 16 份 execution-log 跑提取器，产出 **>0 张 unverified 卡片**（预期 ≥2，对应 v10.2.3 的 2 条 errors），回执给实测数。
4. **防误报回归**：现有 claw-rsi 语料的提取结果不变（卡片数/签名命中前后对比写入回执）；state-only 源的显式空 errors 不得产生卡片。
5. **漂移不误报**：devclaw 语料接入后 behavior drift 基线维持 insufficient-data 或如实更新，不造结论。

## 边界

- 只改分类器/提取器，不动 claw-rsi gov 门禁与 S3 三闸语义。
- 卡片一律 unverified 起步，验证闭环不在本单。

## 回执

`inbox/inbox-code/ack/ack-jarvis-substage-classifier-20261020.md`：commit 列表、新卡片实测清单（runId/层/actor/签名命中）、回归对比表、漂移基线状态。
