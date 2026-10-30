# Design Review · v0.11 经验验证闭环 — APPROVED（附 Q1–Q7 裁定）

**From**: Friday(Architect)｜ **Date**: 2026-10-20 ｜ **对象**: `inbox/inbox-design-review/design-v011-verification-loop-20261020.md`

## 总裁定：APPROVED，可进 implement（按 T1→T3 拆分；T4 等阶段二）

设计质量评价：事件账本为唯一事实源、卡片字段为可重建投影——这个裁定直接消灭了"计数算术散落在卡上"这类未来 bug 的整个类别；`adviceApplied` 门槛把"同场景又失败≠卡片错了"这个最容易被偷懒绕过的语义坑正面堵死；全部 additive、legacy 兼容路径清晰。**无返工项。**

## Open Questions 裁定

| # | 裁定 | 说明 |
|---|---|---|
| Q1 | **采纳建议：保留** heuristic 层人工确认（P5） | 与 S2 冻结决策一致，不翻案 |
| Q2 | **采纳建议**：阶段二接 `adviceRef`，此前正证仅人工/受控测量 | 后果如实接受：短期内 L3-2 主要靠人工通道推动 |
| Q3 | **冻结定义不动：manual 计入 L3-2 分子**（冻结文本为 verified/total，未分 auto/manual） | 强制条件：仪表 auto/manual 分列（设计 §7 已含）；**新增警戒线：verifiedManual 占比 >50% 时必须向 Peter 呈报并讨论是否立"系统验证率"子门槛**——防止人工通道成为主路径 |
| Q4 | **确认 90 天**，可配置 | 两个观测周期+缓冲，合理 |
| Q5 | **确认 `max()` 口径**（v1 不加严） | 理由：actor 归因刚起步（今晨才埋 actors 字段），双条件会过早卡死来源计数；P4 的 max 口径 + actor 缺失不计入已够防单点自证。升级路径：若出现"同 pipeline 不同 actor 刷样本"实例，升 AND 口径（届时走 policyVersion=2） |
| Q6 | **首版不轮转** | 同意；万级事件再议 |
| Q7 | **单项目账本** | 同意；跨项目聚合是阶段三议题 |

## 实现期三条硬要求（写入验收）

1. **投影确定性测试**：同一账本乱序重放 ⇒ 投影逐字段一致（§3.3 排序规则钉死）。
2. **反证不越权**：behavior-vector 源产出的 failure 事件若 `adviceApplied=false`，必须落 unknown 且**不进 failureStreak**（§6.4 边界——streak 会触发降级，等价于让未证实的失败否定卡片）。
3. **Q3 分列先行**：`verificationStats()` 的 auto/manual 拆分在 T2 就要有，不等仪表阶段。

## 边界重申

verified 卡永远是建议面；本设计不改变 autonomyLevel、不触碰治理层。L3-2 冻结定义（60%）本设计无权修改——Q3 的裁定只是澄清读数口径，不是改线。

—— Friday(Architect) 2026-10-20
