<!--
Vendored snapshot of the claw-mem v7.8.0 strategy-cards design — the frozen
§2.1/§2.3 card signature and §5 lifecycle field names that claw-rsi v5.7.0
T2/T3 consume (source-lock).

Source: claw-mem/docs/design/v7.8.0-strategy-cards-design.md
Captured: 2026-09-14 (from claw-mem working tree)
Body sha256: aaef7e585565a08632009bb1d91a1a2087d7f5fd53872f445ea4764992412589

Variant note (protocol v4.3.2): 依赖仓 .gitignore 面（docs/ 不入库）——clone 依赖仓
≠ 文件可达。claw-mem's .gitignore ignores the whole docs/ tree, so claw-rsi's CI
step that clones claw-mem (ci.yml) still does NOT obtain this file.

Sync responsibility: re-vendor when (a) the design doc changes in claw-mem, or
(b) claw-mem v7.8.0 ships — re-verify the frozen signature (cardType /
successStrategy.subtype / lifecycle 三字段名) stays aligned. tests/diagnostics/
strategy-discipline.test.ts asserts against this file only.
-->

# claw-mem v7.8.0 详细设计 — 双侧卡存储 + 策略组合框架

**Author**: Jarvis (CodeAgent, B)
**Date**: 2026-09-13
**立项件**: `docs/roadmaps/joint-v7.8.0-x-rsi-v5.7.0-strategy-cards-plan.md`（APPROVED by Peter 2026-09-13）
**版本载体**: 7.7.0（实现完成待验收）→ **7.8.0**（minor）
**配对**: claw-rsi v5.7.0 T2 产卡侧的存储面——**本设计接口签名 = rsi 侧消费契约**（签名稳定性优先）
**Evidence**: CLC 因子实验方法论（仅方法论）；ReasoningBank 记忆项 schema（存储面）；Recuris WM 残留半边

---

## 0. 目标与非目标

**目标**：① `success_strategy_card`（成功策略卡，三子类）存储/查询/注入承接（rsi 产卡侧配对）；② 检索键的状态信号占位（ctx 联动）；③ 记忆策略显式化为可组合槽位 + 因子实验评估协议；④ 卡六维生命周期字段 additive。

**非目标**：不做权重侧任何机制（模型无关）；不做自动调参（评估数据 → 提案+审批）；不改 rsi/ctx/graph 代码；不动 error_pattern_card 既有契约（v7.6-v7.7 兼容硬面）。

---

## 1. 现状实测（2026-09-13，逐件实读）

| 事实 | 落点 | 设计关系 |
|------|------|---------|
| v7.7.0 注入 API：`findCardsForInjection({triggerQuery?, triggerThreshold?, category?, limit?})` / `formatCardsAsReminder(cards, {maxChars?})`（契约 §1/§2，Status: Active） | memory_manager.ts（v7.7.0 追加段） | T1 扩展的基面——**加 cardType 维度需向后兼容（缺省 = 现行为）** |
| 卡 schema（v7.6.0）：`ErrorPatternCard{cardId, errorSignature, rootCauseCategory, resolution, verification?, effectiveness, provenance, createdAt}`；版本链经 `_strategyRegistry.resolve("error_pattern_card").store(record)`（`_commitCard`，result.version 顺延） | types.ts:62-72；memory_manager.ts:1013-1034 | T1 additive 扩展点：同 strategy + `cardType` 字段（§2.1） |
| ADR-006 写入门（V1/V2/V3a/V3b/V3c）+ 拒绝轨迹 | memory_manager.ts:652-738 | success 卡同门复用（provenance 必填自动覆盖——立项件要求） |
| 统计回写 `recordErrorPatternHit`（HIT_WINDOW 降级/avoided 复活） | memory_manager.ts:833-871 | 双侧卡共用生命周期机制 |
| **策略散点实测（T3 显式化对象）**：retention-engine（usage-based scoring，ρ=0.85 miss-decay、streak-cap 5，WMT 源值）；deprecated/decay（旧衰减退役中）；GRACE_PERIOD_DAYS=30（never-hit 降级宽限）；HIT_WINDOW=5（卡降级）；去重/合并（写入 gate 路径内联） | retention/retention-engine.ts、storage/error-pattern-card/constants.ts、memory_manager 写路径 | 「隐式拼盘」属实——参数集中但策略间无组合视图（§4） |
| ctx v6.10.0 已实现 `TaskStatusSignal{taskType?, stage?, recentErrorIds?}` + `statusSignalKey`（导出） | ../claw-ctx/src/engine.ts（v6.10.0 段） | T2 占位的真实形状依据（非猜测） |
| 契约文档 `docs/contracts/error-card-injection-contract.md`（Active） | docs/contracts/ | v7.8.0 扩展后需同步新版契约章节（§2.4） |

---

## 2. T1 success_strategy_card 存储支持（P0，接口定稿 = rsi 消费契约）

### 2.1 Schema（additive，同 strategy 族 + cardType 判别）

```ts
/** v7.8.0 additive——ErrorPatternCard 增判别字段与成功侧载荷（旧卡缺省 = "error-pattern"，零迁移）。 */
export interface ErrorPatternCard {
  // ── v7.6.0 既有字段（不动）──
  cardId: string;
  errorSignature: ErrorSignature;      // 成功侧语义见下
  rootCauseCategory: RootCauseCategory;
  resolution: string;
  verification?: string;
  effectiveness: CardEffectiveness;
  provenance: { source: string; author?: string };
  createdAt: string;
  updatedAt?: string;
  // ── v7.8.0 新增（全可选）──
  /** 卡判别：缺省 "error-pattern"（v7.6.0 卡零迁移）；rsi 产成功卡显式传 "success-strategy"。 */
  cardType?: "error-pattern" | "success-strategy";
  /** cardType = "success-strategy" 时必填（写入校验 V1'）；三子类。 */
  successStrategy?: {
    subtype: "procedural" | "strategic" | "tool-usage"; // 程序性 / 策略性 / 工具使用
    /** 触发场景（何时复用此策略）——复用 ErrorSignature.trigger 槽（errorSignature 语义按 cardType 切换）。 */
    applicableWhen: string;
    /** 策略步骤（程序性）或决策要点（策略性/工具）；≥1 条。 */
    steps: string[];
  };
}
```

- **语义复用**：`errorSignature.trigger` 在成功侧 = applicableWhen 的镜像槽（存储同构，读方按 cardType 解释）；`resolution` = 策略一句话摘要。避免新顶层结构，版本链/索引/序列化零改动。
- **写入门 V1'（additive 校验）**：`cardType === "success-strategy"` ⇒ `successStrategy` 必填且 `steps` 非空、`subtype` ∈ 三子类枚举；`cardType` 缺省/"error-pattern" ⇒ `successStrategy` 必须缺席（防脏双态）。V3a 相似度查重对双侧卡同族生效（跨 type 查重仍 warn——同一触发场景既有错误卡又有策略卡是合法且有价值的并存，不拒绝）。
- 版本链顺延：`_commitCard` 不变（strategy "error_pattern_card" 同族存储，version 自增）。

### 2.2 查询/注入面扩展（向后兼容为硬约束）

```ts
findCardsForInjection(query: {
  triggerQuery?: string;
  triggerThreshold?: number;
  category?: RootCauseCategory;
  cardType?: "error-pattern" | "success-strategy";  // v7.8.0 新增；缺省 "error-pattern"（v7.7.0 行为逐字不变）
  limit?: number;
}): ErrorPatternCard[];

queryErrorPatternCards(filter: {
  category?: string; includeInactive?: boolean; limit?: number;
  cardType?: "error-pattern" | "success-strategy";  // v7.8.0 新增；缺省 undefined = 双侧全出（审计面语义）
}): ErrorPatternCard[];
```

- **注入格式区分（契约 §2 扩展）**：`formatCardsAsReminder` 按 cardType 分行图标——错误卡 `⚠️`（现状不变）、策略卡 `✅ [strategy:<subtype>] applicableWhen → steps[0]…`；块头按内容自适应：纯错误卡 `[Error Pattern Cards]`（现状逐字不变）、含策略卡时 `[Experience Cards]`（双侧统一头；纯策略卡亦用此头）。**缺省路径（v7.7.0 调用方零改动）输出逐字节不变**。
- 统计回写 `recordErrorPatternHit` 双侧通用（hit/avoided 语义对策略卡 = 被想起/被采纳后未再触发同类问题——判定权归宿主，契约同款）。

### 2.3 rsi 消费契约（签名稳定性承诺）

rsi v5.7.0 T2 产卡调用面 = `storeErrorPatternCard({cardType: "success-strategy", successStrategy: {...}, errorSignature: {trigger: applicableWhen, symptom: <结果摘要>}, rootCauseCategory, resolution, provenance})`。**本设计冻结该形状**；rsi 设计文档引用本节即可。

### 2.4 契约文档同步

`docs/contracts/error-card-injection-contract.md` 增 v7.8.0 章节（cardType 维度、✅ 行格式、双侧头规则）；Status 保持 Active（扩展不破坏既有节）。

## 3. T2 状态驱动检索键（P1，接口占位）

- ctx v6.10.0 **已实现**（非未定稿，实测更正立项件）：`TaskStatusSignal` 与 `statusSignalKey` 已导出稳定。
- mem 侧占位签名（本版只定义不接线消费）：`findCardsForInjection` 增可选 `statusKey?: string`（调用方传 ctx `statusSignalKey` 产出）——本版实现为**检索加权预留参数（收下但暂不改变排序）**，排序加权待 ctx 消费实测后启用（立项件「ctx 实现未定稿部分留接口占位」→ 实测更新：形状已定稿，加权逻辑仍留待数据）。

## 4. T3 记忆策略组合框架（P1，CLC 方法论）

### 4.1 策略槽位显式化（保什么 × 存哪里 × 何时退役）

| 槽位 | 现状策略（实测散点） | 显式化落点 |
|------|---------------------|-----------|
| RETAIN（保什么） | 重要性打分（importance.ts）、usage-based scoring | `MemoryPolicySlot { id, dimension: "retain"|"store"|"retire", params, enabled }` |
| STORE（存哪里） | storage strategies（episodic/semantic/procedural 路由） | 同上（strategy 名 + 路由参数） |
| RETIRE（何时退役） | retention ρ=0.85/streak 5、GRACE_PERIOD_DAYS=30、HIT_WINDOW=5、deprecated/decay | 同上（参数即现值——显式化不改行为） |

- 交付形态：`src/policy/composition.ts`——`PolicyComposition { slots: MemoryPolicySlot[] }` + `describeActivePolicies()`（从现散点**读出**当前有效组合，只读投影）；`apply(composition)` 本版仅支持「原样回放」（不改行为），可配置 = 槽位参数可被配置文件覆盖（生效需重启，无热切换）。
- **本版不做**：组合间自动切换/调参（立项件明示）。

### 4.2 因子实验评估协议（可测量；机制引用 CLC，仅方法论）

- 度量面：每策略组合 → 观测指标集（检索命中率/卡降级率/存储增长/复活率——全部来自既有统计，零新采集）。
- 协议：单因子轮换（一次只动一个槽位参数）× 固定观测窗 → 记录主效应；**交互效应**记录为「组合对」差异（互补 = 超加性 / 互抵 = 次加性，CLC 实证两态都存在）。输出 = 结构化实验记录（JSON，落 `memory/policy-experiments/`，append-only）——**反哺 v11.2 基线报告的 mem 域协议**。
- 本版交付 = 协议 + 记录格式 + 一个空跑样例（不产结论）。

## 5. T4 卡六维生命周期字段（P2，additive 不造数）

`CardEffectiveness` 增可选统计字段（与 hitCount/avoidedCount 族并存，系统写、调用方不可设——沿 ADR-005 立场）：

```ts
lifecycle?: {
  stableRuns?: number;        // 纵向稳定性：注入后未再触发同类问题的连续 run 数
  backwardRetention?: number; // 向后保留：跨版本仍被召回的证据计数
  pathAttribution?: string;   // 路径归因：该卡被采纳的最近 run 标识（宿主供给透传）
};
```

- 数据源 = 宿主回写（契约 §3 扩展字段），本版**只建字段 + 持久化 + 报告透出，不造数**（v7.6.0 T3 诚实边界延续）；与 rsi v5.7.0 T3 六维验收门、v11 证据包事件族字段同源对齐（跨仓一致性测试入 stub 源码锁）。

## 6. 冻结面

| 面 | 承诺 |
|----|------|
| error_pattern_card 既有契约 | v7.6/v7.7 行为逐字不变（缺省 cardType 路径全兼容；formatCardsAsReminder 缺省输出字节不变） |
| ADR-006 写入门 | 规则集只增 V1'（additive），既有 V1/V2/V3a/V3b/V3c 判定不变 |
| rsi/ctx/graph | 零代码改动 |
| 策略行为 | T3 显式化只读投影，不改任何现行为（ρ/streak/grace/HIT_WINDOW 值原样） |

## 7. 测试计划（≥20）

| 组 | 覆盖 | 数 |
|----|------|----|
| schema additive | 成功卡创建/编辑/版本链顺延；V1' 双向校验（success-strategy 缺 payload 拒 / error-pattern 带 payload 拒）；旧卡零迁移读回（4） | 4 |
| 类型过滤 | findCardsForInjection cardType 过滤（缺省 error-pattern 逐字兼容）；queryErrorPatternCards 双侧审计面（3） | 3 |
| 注入格式 | ⚠️/✅ 行格式逐字；双侧块头 `[Experience Cards]`；纯错误卡输出字节不变（v7.7 兼容锁）（3） | 3 |
| 统计/生命周期 | 双侧卡 recordErrorPatternHit；lifecycle 字段持久化与报告透出；宿主不回写不造数（3） | 3 |
| T2 占位 | statusKey 收下不影响排序（缺省行为锁）；statusSignalKey 形状与 ctx 导出一致（stub 源码锁）（2） | 2 |
| T3 槽位 | describeActivePolicies 读出现值（ρ=0.85/streak 5/grace 30/HIT 5 逐值）；apply 原样回放零行为差；实验记录落盘 append-only（4） | 4 |
| 兼容 | v7.6 卡 fixture 全量回归；v7.7.0 注入 API 签名兼容（旧参数对象调用逐字行为）（2） | 2 |

合计 21 ≥ 20 ✓。

## 8. 裁决项 / 开放问题

| # | 项 | 建议 |
|---|----|------|
| 1 | 成功侧复用 errorSignature.trigger 槽（applicableWhen 镜像）vs 新顶层字段 | 复用——存储/索引/查重零改动，读方按 cardType 解释 |
| 2 | V3a 跨 type 查重仍 warn（不拒绝） | 采纳——错误卡+策略卡并存是合法且有价值状态 |
| 3 | 注入块头双态（纯错误 `[Error Pattern Cards]` / 含策略 `[Experience Cards]`） | 采纳——v7.7 调用方零破坏优先于命名统一 |
| 4 | T2 statusKey 本版「收下不加权」 | 采纳——排序加权等 ctx 消费实测数据 |

---

— Jarvis (CodeAgent)
