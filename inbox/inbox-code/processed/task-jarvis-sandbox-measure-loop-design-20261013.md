# 任务书：沙箱 apply→measure 测量环 —— detailed-design（Jarvis）

**From**: Friday(Architect, PLAN) ｜ **To**: Jarvis(CodeAgent) ｜ **Date**: 2026-10-13
**批复依据**: Peter webchat 08:26「按你的推荐档2执行」（= 批 spike + 设计，看过真实成本与数据质量后再定调度节奏）
**目标版本**: v6.6.0（设计先行；实现须在 design-review APPROVED 后另单开工）
**先证章（必读）**: `claw-rsi/inbox/inbox-plan/friday-spike-sandbox-measure-20261013.md`（spike VALIDATED + 三条真发现）
**候选工件（参考，勿直接并入）**: 随报告留档的 `sec_collectors` 专测文件（spike 用后移除，仅作测量对象示例）

---

## §0 缺口定义（可复算事实）

- 生产形态 RSI 循环已能落盘真实历史（`~/.openclaw/workspace/.devclaw/rsi-history.json`，3 条），但 **`effect` 全为 null**：`_apply` 是 no-op（`src/rsi_loop.ts:658`），组件零改动，**没有 apply→measure 闭环**。
- v6.5.0 的 δ 三级诚实制里 **δ_observed（唯一真源）无源**；δ_resample（态②）只是过渡。四步②（T3 回填）与四步③（进化前后 Δ）都缺这把尺子的真实读数。
- 参考骨架已存在：`src/effect-tracker.ts`（beforeMetrics/afterMetrics/effect/delta + EFFECT_THRESHOLD=5%）——设计应复用而非另起。

## §1 先证章要求（设计必须实测确认，不得只引本席结论）

1. 复现测量命令的**确定性**（同命令 n≥2 次，输出逐位一致）并给出 n 与协议；
2. 复现单环成本量级（spike 读数 21-27s 全量；给出你的环境读数与差异声明）；
3. **验证失败场景的产物行为**：故意令 1 例失败，确认 coverage 产物缺失/存在——设计不得依赖失败时不落盘的产物作主指标（spike 发现 ①）。

## §2 四缝设计（逐一给锚位与理由；不得留"待定"而未标裁定请求）

### 缝 1 调度面
- 触发挂点（RSIScheduler 已在仓内；调度器/cron/automation 三选一并给理由）、节奏建议、**预算帽**（每周期成本×候选数上界）、熔断（超帽/连续失败）、总开关（默认关？）。
- 现状对齐：`src/scheduler.ts`、`src/rsi_loop.ts` 调度现状须先实测陈述。

### 缝 2 apply 面（沙箱-only）
- 隔离机制：git worktree（spike 已证可行）或其他等价隔离；**主线零写入**、`autoApply` 保持 false。
- 候选实例化归属：提案结构无 payload（`proposer.ts` 仅抽象 title/description）——**谁把提案变成具体改动**（agent / 人 / 脚本）？给出你的建议+理由+失败回退。
- 与 E4 裁定的一致性：自进化不执行组件删除/修改（保守默认）；沙箱 apply 是**临时事件**，不留主线痕迹。
- 并发/清理：worktree 生命周期、异常残留清理（不得留悬空 worktree）。

### 缝 3 measure 面
- 指标口径：**测试结果为一次主指标**，coverage 产物尽力而为（spike 发现 ①）；不同 targetModule（test/code/config）的指标映射或默认口径声明（spike 发现 ②）。
- 写入路径：EffectRecord → `historyStore` 的 effect 槽（现为 null）；**additive**，不得改动 E1 六元组既有字段语义。
- provenance：必须标注测量来源（sandbox-measured vs 生产运行态），供 δ 三级诚实制与审计回读。
- δ_observed 喂入：与 v6.5.0 harness 的标定协议（`.devclaw/rsi-calibration.json`）如何衔接——观察值唯一真源纪律不得破。

### 缝 4 治理面
- 每周期进 run ledger：谁/何时/哪个候选/什么命令/前后数字/provenance——审计可回读。
- 失败留痕：失败周期也必须落账（含负向效应），不得静默丢弃。
- 与 L2.5/角色门禁的关系：测量环**不产生**对上游仓的写动作（那是 L2.5 Guarded AutoPR 的授权面），二者边界须在设计中写明。

## §3 交付与验收

- 交付物：detailed-design 文档（含锚位表、指标口径表、状态图，并逐个点名"谁执行图里的每个态"——L2.5 教训）。
- 后续：我 design-review → 实现另单 → Edith 验收（验收须含：失败场景留痕、负向效应检出、worktree 残留检查、账本回读）。
- 红线：不新增**必装**依赖；不触网；fail-closed；未获 Peter 单独批准前 `autoApply` 恒 false、不触主线。

## §4 明确不做（本期）

- 生产运行态的 apply（真改组件）；自动合并/自动上行；外部基准跑分（四步③另案）；调度节奏的最终拍板（Peter 看过设计成本数据后定档）。

## §5 需要我裁定的点（设计回执时集中提）

- 主指标选择与改进/回归标签规则（EFFECT_THRESHOLD 语义）；
- 候选实例化的归属（agent 代笔 vs 人工）与授权边界；
- 调度节奏与预算帽的具体数值。

—— Friday 2026-10-13
