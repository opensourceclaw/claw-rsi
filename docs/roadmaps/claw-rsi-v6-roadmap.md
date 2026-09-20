# claw-rsi v6.0.0 里程碑立项件 — 元层探索的离线回放改进（Replay-Simulator RSI）

> **From**: Friday (ArchitectAgent)
> **Date**: 2026-09-15
> **Status**: **DEFERRED — 排程裁定（Peter，2026-09-15 21:47）**：**待 devclaw v10 大里程碑（beta/rc/GA 七版本）完成后再启动**；本文件先作为已审定的方案存档，启动时直接转 detailed-design（不重复立项）。
> **排程影响**：§6 的关键路径（devclaw rc.1 → claw-rsi rc.2）因此自然满足；本仓在 devclaw v10 完成前**不投实现任务**。
> **当前版本**: 5.8.0（治理型 L2 定位已固化）→ **目标 6.0.0**（major）
> **来源文献**: arXiv **2609.14858v1** — *Dream-RSI: Recursive Self-Improvement through Evolving Worlds*（Google / UMD / DeepMind，2026-09-14）
> **精读记录**: `docs/analysis/2026-09-15-dream-rsi-replay-simulator-analysis.md`（§3 吸收条目 ①-④ 为本计划的需求源）
> **基线纪律**: 七版本闭清单制（同 devclaw v10 方法论）；beta→rc→GA 只修缺陷、不夹带新 scope

---

## 1. 一句话定位

**claw-rsi 从「改进模块」走向「改进改进过程本身」**——把已积累的改进历史从**静态档案**升级为**可回放的模拟器**，用零真实执行成本的离线回放来评估与改进**探索策略本身**；所有策略更新都带回放证据、审计谱系与可回滚点。

## 2. 章程边界（前置裁决，不可让渡）

| 项      | 裁定                                                                                 |
| ------ | ---------------------------------------------------------------------------------- |
| 自治层级   | **治理型 L2 内**：目标与成功标准由人固定，AI 自主改进**策略**（如何分配探索计算）                                   |
| L5 禁区  | **不触碰**——不修订改进机制本身（与 v5.8.0 章程、Metan 拒绝项、Self-Improvement Survey「critic 解耦」三方互证一致） |
| 评估外部性  | 元策略的**选择**必须由外部固定的评估面（回放评分 + 人类可审证据）决定，不得自证                                        |
| 可回放性边界 | 模拟器**只覆盖可离线判定面**（评分/门禁/优先级/批次编排）；依赖真实运行才显现的效果不得声称已回放（分析文档 §4.1）                    |
| 样本量诚实性 | beta 阶段目标是 **schema 与记录面正确**，不追求论文级策略搜索规模（§4.2）                                    |

## 3. 七版本排期

### beta 阶段 — 把历史变成可回放的世界（地基）

#### **v6.0.0-beta.1 — Replay Substrate（历史→决策轨迹）** 〔吸收 ①〕

- **做**：`replay/` 模块骨架；**探索决策点模型**（proposal 选取 / 评分权重 / 验证门强度 / rollback 阈值 / 并行批大小）；`HistoryRecord` 升级为**决策轨迹标注**（决策点 + 该点上的策略选择 + 结果），**additive schema 扩展**（存量档案零回溯）。
- **不做**：不做回放求值（beta.2）；不改 proposal 生成/验证主链。
- **验收**：schema 兼容（存量 history 文件解析逐字不变）；决策点标注覆盖率在**既有历史样本**上可测；全量测试零修改全绿。
- **依赖**：无外部前置（纯本仓 schema 面）。

#### **v6.0.0-beta.2 — Offline Replay Evaluator（零成本策略求值）** 〔吸收 ④〕

- **做**：回放求值器——在**固定历史**上评估候选策略，输出带回放评分；评分函数落地论文形态：`V = 结果质量 − β₁·成本 + β₂·(产出/决策轮)`（β 系数可配、默认保守）；**不劣化保证**（候选集含当前策略）。
- **不做**：不做策略自动改写（beta.3/rc.1）；不做跨仓证据接驳（rc.2）。
- **验收**：同一批历史上，回放求值**可复现**（同输入同输出）；成本/并行度项在构造样本上产生预期方向差异；不触发任何真实 agent 调用（**零执行成本实证**，以调用计数守卫断言）。
- **依赖**：beta.1 决策轨迹 schema。

#### **v6.0.0-beta.3 — Reflection Rework（反思产物重定位 + A/B）** 〔吸收 ②〕

- **做**：落地论文发现 A 的警示——把反思产物从「方向性指导（prompt 注入）」重定位为「**可回放的分支事实 / 决策点记录**」；用 beta.2 的求值器做**离线 A/B**（两种注入形态、同一批历史），产出可复核结论。
- **不做**：不删除既有反思能力（保留降级路径）；不做多轮在线对照实验（成本高，留 rc）。
- **验收**：A/B 结论在有证据前提下给出（**结论可以是"无显著差异"**——诚实性优先）；若重定位有效，默认路径切换并保留旧路径开关。
- **依赖**：beta.2 求值器。
- **风险**：可能与既有 `reflect-stage.ts` 设计冲突 → 以「保留能力、改变消费形态」为原则，不做能力删除。

### rc 阶段 — 让元层改进可信、可审计、可接驳

#### **v6.0.0-rc.1 — Governed Meta-Policy Lifecycle（策略版本化 + 证据化选择）** 〔吸收 ③〕

- **做**：把元策略**当作一等改进对象**接入既有治理面——策略版本化（π⁰…π^{M−1}）、复用 `proposal-scorer` / `verifier` / `pattern_cross_validator` / `auto_rollback` / `audit_lineage` 作为**元策略验收门**；每次策略更新必须留：回放评分证据 + 版本谱系 + 回滚点。
- **不做**：不做无须人类可审的黑箱选择；不做 L5 面（不修订改进机制本身）。
- **验收**：策略更新的**四件套**（评分证据 / 谱系 / 回滚点 / 评分不劣化）在轨迹中可查；auto_rollback 对一次构造的劣化策略正确触发。
- **依赖**：beta.2/beta.3；既有治理面（v5.x 已具备）。

#### **v6.0.0-rc.2 — Evidence Interop（与 devclaw ledger-graph 证据链接通）**

- **做**：与 devclaw **rc.1**（ledger-graph 回灌：过程事件标注 schema + `queryProcessMetrics`）对齐——claw-rsi 的决策轨迹/回放证据接入过程证据链，使「策略改进」本身成为**可跨仓审计的过程事实**。
- **backlog（rc.1 验收转入，届时裁定）**：**顶层输入守卫**——policy 面 6 个顶层面（`evaluatePolicyChange(null)` / `candidate: null` / `versions: null` / `report: null` / `records: null` / `renderPolicyReport(null)`）对畸形顶层输入仍抛（34 面次，2026-09-18 Karen 发现、Friday 独立复现）。今日不可达（内部面不进 exports、typed 调用方受 TS 阻挡）；加守卫是**新增行为约定，属扩面**，故 rc.1 不修（版本纪律 §4）。rc.2 设计时裁定是否加顶层守卫。
- **不做**：不改 claw-graph 仓（上游缺口立独立任务书）；不引入硬依赖（沿用 optional + 动态 import + 降级）。
- **验收**：无 graph 依赖环境**全绿**（降级路径即被测路径）；有依赖环境下证据可查询；两侧 schema 映射逐字对齐（vendored fixture 形状锁）。
- **依赖**：devclaw rc.1 产出；**claw-graph 上游可选字段位**（devclaw rc.1 设计 §5 已列：`lifecycle` / `acceptanceCost`）——**若上游项未落，本版不得强行接通**（转 degraded 并记明）。

#### **v6.0.0-rc.3 — Integration & Hardening（家族追平 + 集成验证）**

- **做**：家族依赖追平（claw-mem / claw-ctx / claw-cog 等按当时最新 minor 对齐，逐仓独立 commit + 全量测试守卫）；三域集成 E2E；性能回归；README / 快速入门 / 核心架构文档英文收口（ADR-010 语言政策适用：**新增对外文档英文**）；安全审计面归零。
- **不做**：不引入新 scope（只修缺陷与集成）。
- **验收**：集成 E2E 全绿；性能基线不劣化；文档英文收口；无新增高危告警。
- **依赖**：rc.1/rc.2。

### GA

#### **v6.0.0-ga — 六要素评分达标 → Peter 终审 → notes-first 发布**

- **做**：六要素评分 → Peter 终审 → release notes（英文，明示 charter 边界与可回放性边界）→ `npm publish`（dist-tag 策略：GA 取 latest）。
- **叙事**：**"Improvement you can replay, and prove."**——元层改进行动本身可回放、可审计、可回滚。
- **验收**：三方验收（Friday / Edith / Karen 协议节奏）+ QA 六要素达标。

## 4. 版本纪律

- 每个版本**独立走全链**：设计 → review → 实现 → code-review → Edith 验收 → bump → Peter 批 → Karen 发布 → Friday 三方验收。
- beta→rc→GA **不得夹带新 scope**，只修缺陷。
- 每版**闭清单**（本文件 §3 为唯一 scope 源）；新增需求一律 backlog。

### GA 后 backlog（2026-09-20 GA 闭环时登记，均不阻断）

- **D4 未设防面（维持登记）**：policy 顶层输入 + `candidates[].strategies` 畸形（Karen 15 面 10 throw / Friday 15 面 7 throw，集合差异）。内部面/typed 调用方/三道 grep 零外部消费方——**新消费方接入即触发重裁**，无消费方不修。
- **smoke 脚本断言版本线无关化**：`scripts/evidence-interop-smoke.mjs:107` rc 线写死（GA 三方验收裁决修法 = `tag === pkg.version`），任务书已投（GA chore-1）。
- **rc/beta dist-tag 清理**：✅ **已落地（2026-09-20，Peter 批、裁定 A 解封凭证 scope 后执行）**——终态 dist-tags 仅 `{latest: 6.0.0}`；6.0.0-rc.3 / 6.0.0-beta.3 版本本体保留、显式安装可达（回执 `inbox/inbox-results/disttag-cleanup-complete-20260920.md`）。

- 跨仓改动（claw-graph 上游、家族依赖 bump）**必须独立任务书 + Peter 批**，不得夹带在仓内任务里。

## 5. 风险

| 风险                                 | 概率  | 影响     | 缓解                                                             |
| ---------------------------------- |:---:| ------ | -------------------------------------------------------------- |
| **历史样本量不足** → 回放求值统计力弱             | 高   | 中      | beta 阶段只做 schema 正确性；求值器输出**置信度/样本量**，不足即标注「样本不足，仅供参考」，不产出策略决策 |
| 可回放面被高估（效果需真实运行才显现）                | 中   | 高      | 章程边界固化（§2）；求值器只对**可离线判定面**给分，其余显式 N/A                          |
| 反思产物重定位（②）与既有设计冲突                  | 中   | 中      | 保留能力、只改消费形态；A/B 结论允许为「无显著差异」                                   |
| 元层自改滑向 L5                          | 低   | **极高** | 章程禁区 + 外部固定评估面 + 人类可审证据；rc.1 治理门拒收无证据的策略更新                     |
| 与 devclaw rc.1 / claw-graph 上游耦合返工 | 中   | 中      | rc.2 依赖项前置声明；上游未落则转 degraded 不强接                               |
| β 系数调参过拟合历史                        | 中   | 中      | 默认保守取值 + 历史留出集（held-out）评估；系数变更走治理门                            |

## 6. 排期估算

按家族既有单日全链节奏：beta 3 个工作日、rc 3 个工作日（rc.3 集成预留 buffer）、GA 1 日 ≈ **1.5-2 周**（与 devclaw v10 同量级，且 rc.2 依赖 devclaw rc.1 产出，需串行衔接）。

**关键路径**：devclaw rc.1（ledger-graph 回灌）→ claw-rsi rc.2（证据接驳）。**建议排程**：claw-rsi beta.1–beta.3 可与 devclaw rc 阶段并行；claw-rsi rc.2 起与 devclaw 证据链对接。

## 7. 明确不做（v6 边界）

- ❌ L5 面（自改改进机制本身）
- ❌ 论文级大规模策略搜索（千级 generation 规模；本仓历史量级不支持，也不必要）
- ❌ 全量回放宣称（只覆盖可离线判定面）
- ❌ 改动 devclaw / claw-graph 仓（跨仓面走独立任务书）
- ❌ 删除既有反思 / 诊断能力

---

*立项件作者：Friday (ArchitectAgent) | 2026-09-15 | 待 Peter 审批 → 投 Jarvis detailed-design*
