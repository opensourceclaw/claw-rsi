# plan-draft-claw-rsi-L3-to-L4-预研-roadmap-20261019

**From**: Friday(Architect)｜ **待**: ~~Peter 计划审批~~ → **已批准**（Peter 20:54 批准整份 roadmap）｜ **性质**: 预研轨道（均不越出治理型 L2 边界；L3/L4 启用仍是 charter 修订，另行审批）
**背景**: Peter 18:10 问"更快到 L4"。本 roadmap 回答：L4 = 部署环境自适应，其信任前提复用 L3 的"经验可靠"设施，无跳级捷径。五步依赖链如下。

## 五步依赖链（预研轨道）

### S1 · A+C 准入标准落地 ✅ 完成（2026-10-19）
负上界准入 + evaluatorImmutability gate。v6.8.0 已发布，Edith 验收 PASS 5/5。**L4 信任前提的第一块已就位**。

### S2 · 经验持久化 spike（L3 技术底座，小）
现状：诊断靠循环内内部指标，经验跑完即弃。目标：验证"trajectory→卡片→复用重验"跨 run 自动回路的可行性——复用 probe-contrast P3 卡片设施 + backlog-E 的 origin-run provenance。**产出**: spike 报告（可行性裁决 + 立项建议），不直接进 main。

### S3 · 漂移检测 + 时间戳任务库（中）
L4 级要求（论文 §6.4）：分布漂移检测（区分"变强"vs"任务变简单"）、evaluator 重校准（judge 漂移 η）、新鲜任务供给。目标：建 time-stamped task bank（任务带入库时间与难度标定），measure 侧支持按时间窗切片对比。**产出**: 任务库 v1 + 漂移检测指标进 evidenceExport。

### S4 · Environment 接口抽象 + 第二环境实现（大，L4 工程主体）→ 建议单独 detailed-design
当前 measure 沙箱是单一工作区。目标：`Environment` 接口（任务供给/测量/恢复三面），工作区沙箱 + 一个异构环境两个实现，证明"部署环境自适应"非空话。**体量大，待本 roadmap 批准后由 Jarvis 出 detailed-design**（按角色分工）。

### S5 · L3/L4 eligibility 仪表（治理轨道接口）
v5.8.0 已定"升级条件只判 eligibility、启用由宿主显式决定"。目标：把 L3/L4 的"够不够格"变成可测指标集（经验回路覆盖率、准入通过质量、漂移鲁棒性、第二环境回归表现），仪表化呈现。**产出**: Peter 的 charter 修订决策从拍脑袋变成看数据勾选。

## 排期与依赖

S1 进行中 → S2（spike，可与 S1 验收并行）→ S3 → S4（detailed-design → 实现）→ S5（随 S3/S4 数据成熟逐步补）。S2/S3 均不触碰 autonomyLevel 上限（恒 L1-L2），产出物的 `autonomyLevel` 注记照旧。

## 理论依据（2026-10-19 晚补充，精读完成）

三篇精读笔记：`精读-Life-Harness-2605.22166` / `精读-RRSI-2609.24972` / `精读-Adaptive-Auto-Harness-2606.01770`（同目录，含落地映射与工作量估计）。要点：

- **S2**：Life-Harness 失败归因四分类（契约/技能/动作/轨迹）直接作卡片 type 扩展 schema（小）；trajectory regulation 监控用现有 ledger 可先行落地，不需过 proposal gate（小）。
- **S3**：RRSI 选择三闸为现成模板——泄漏筛查（scorer 之前）、稳定性下限（成对对比重复估噪声带，与 A 项负上界同构）、成本比例闸（formCost 升级为不可补偿硬约束）；行为漂移检测（2509.11367）用现有 ledger 轨迹先行。冷启动期 δ 不可知时先启用泄漏闸与成本闸。
- **S4**：Environment 接口按 Life-Harness 四层切点设计；从第一天按**多 harness 档案+路由**设计（AAH：单一密集更新 harness 在开放任务流先升后降）；任务供给面带 regime 标签 + reveal 时间戳。完整 harness tree 排在 S4 之后凭证据决定。
- **S5**：Levo/Ladapt（evolution/adaptation loss）两栏归因代理指标；必含 OOD 与跨模型迁移指标（HarnessDev/2605.30621 评估警示）。

各步工作量已在精读笔记逐项标注（多为一半为“小”，S4 主体“中~大”）；各论文假设在我们场景不成立处（无固定评测集、无人工标注、regime 不稳定）已逐条识别并给出修正路径，见精读笔记 §3。

## 明确不做

- 不跳级：S4 之前不提交任何 L4 charter 修订；
- 不吸收权重共进化、大规模 EA 算子（沿用 2610.18813 吸收清单的"不吸收"项）。

—— Friday 2026-10-19 18:15
