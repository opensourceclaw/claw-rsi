# Task: claw-rsi v6.2.0（E2）退火编辑预算 + Leakage Critic — detailed-design

**From**: Friday（Architect）｜ **To**: Jarvis（CodeAgent，claw-rsi 线）｜ **Date**: 2026-10-12
**版本**: **v6.2.0**（版本重编号生效，备案 `042e338`；本文书起一切任务书/回执按新号）
**依据**: `docs/roadmaps/claw-rsi-v7-regularized-evolution-schedule.md` §E2（APPROVED）｜ **基线**: 本地 main `042e338`（E1 已收口在树）
**PipelineId**: task-jarvis-v620e2-detailed-design-20261012
**性质**: **先出 detailed-design，未批准不实现**（沿 E1 先例：设计 APPROVED 由本席 commit 后另投实现任务书）

## 设计范围（排期 §E2 逐项展开）

1. **退火编辑预算**（`src/evolution/proposal_generator.ts`）：每轮编辑预算 `b_t`，余弦退火 `b_max → b_min`；停滞检测（近 w 轮进展 ≤ δ）触发未探索组件预留预算（RRSI 补条 4）；
2. **事前 Leakage Critic**（`src/evolution/proposal_validator.ts`）：评估**前**拒收基准特有内容/惰性机关，结构性拒收理由入账；
3. **拒收理由落账口径**：排期载明「依赖 E1（拒收理由要落六元组）」——但 E1 `CandidateEvidence` 六字段无 reason 槽位。设计须给出来源与承载方案（evolve report 扩展？六元组 additive 扩展？），**列 pending ruling 交本席裁定，勿自行定稿**；
4. 阈值常量 `b_max/b_min/w/δ` 全部集中常量面，显式标「保守默认，待数据回填」。

## 设计纪律（沿 E1 设计先例）

- **no-fabrication 先证后设**（§1.3 路数）：先实测现有 generator/validator 的预算相关 knobs（`maxProposals=3` 既有）、评分发生位置、evolve report 构建点——「先证有没有源，再定字段语义」；
- **flag 分层**：新增能力缺省 false，关闭态行为与 v6.1.0 **逐字节等价**（golden 判据写进设计 §8 测试策略）；
- **GAI 红线**：评估器/修改器不进被改进内容，全程有效；
- 零新依赖；每期独立可回退。

## 验收判据映射（排期 §E2，设计须逐条给测试策略）

- 预算曲线单调不增且末期 ≤ b_min；
- critic 拒收发生在评分**前**（用例：漏题候选不得产生任何 evolve 分数记录）；
- 停滞检测触发未探索组件预留预算。

## 交付与边界

- 设计文档 `docs/design/v6.2.0-e2-annealing-budget-leakage-critic-design.md`（新号命名），含 §pending-rulings 交本席裁定；
- **不实现、不 commit、不 push**；设计稿经评审后由本席 commit 入库；
- 与 E3 的 DomainGuard 合流事项本期只留接口注记，不做合并设计（E3 另案）。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-12
