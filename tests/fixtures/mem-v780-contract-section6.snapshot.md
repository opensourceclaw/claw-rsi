<!--
Vendored snapshot of the claw-mem v7.8.0 injection-contract data face — the
frozen writeback semantics (§3) and additive extension (§6) that claw-rsi
v5.8.0 T1/T2 read faces consume (source-lock).

Source: claw-mem/docs/contracts/error-card-injection-contract.md
Captured: 2026-09-14 (from claw-mem working tree, v7.8.0 implementation)
Body (verbatim blocks, §3 + §6, document order):
  §3  hit / avoided writeback (host-driven, at run settlement)
  §6  v7.8.0 additive extension（双侧卡存储 + 策略组合框架）
Body sha256 (concat of the two verbatim blocks): cee685cca3ab04b764fe5b5866328177623fdfe9036a961e8ff9943a48d2f20a

Scope note: §3 is included because the fields T1/T2 aggregate (hitCount /
lastHitAt / avoided semantics) are defined there — §6 alone references the
writeback timing as "时机同 §3". §4/§5 are NOT vendored (not consumed by
rsi). The contract spells avoided-count semantics as "avoided = true"; the
literal identifier "avoidedCount" lives in mem's schema (types.ts), not here.

Variant note (protocol v4.3.2): 依赖仓 .gitignore 面（docs/ 不入库）——clone 依赖仓
≠ 文件可达。claw-mem's .gitignore ignores the whole docs/ tree, so claw-rsi's CI
step that clones claw-mem (ci.yml) still does NOT obtain this file.

Sync responsibility: re-vendor when (a) contract §3/§6 change in claw-mem, or
(b) claw-mem ships a v7.8.0 rework — re-verify the fields T1/T2 consume
(hitCount / lastHitAt / pathAttribution / cardType / lifecycle) stay aligned.
tests/diagnostics/governed-l2-metrics.test.ts asserts against this file only.
-->

## 3. hit / avoided writeback (host-driven, at run settlement)

| Step | Actor | Call / action |
|------|-------|---------------|
| run start | ctx/host | retrieve cards via §1; inject block via §2 |
| run end | host (or host-delegated ctx) | for **each card actually injected this run**: `mem.recordErrorPatternHit(cardId, { avoided, at })` |

**Verdict semantics (explicit — "再犯" definition):**

- **hit** (always): the card was injected — `hitCount+1`, `lastHitAt` set.
  This is "the card was recalled", frequency evidence only.
- **avoided = true**: run completed normally **and** no error event in the run
  matched the card's `errorSignature.symptom` → the card worked (reuse value).
  Avoided hits auto-revive an inactive card (v7.6.0 mechanism).
- **avoided = false ("再犯")**: an in-run error matched the card's symptom
  (literal/agreed symptom matching), or the run failed with a cause consistent
  with the card's `rootCauseCategory`/trigger. A run of HIT_WINDOW consecutive
  non-avoided hits demotes the card (mem-existing, never deleted).

**Verdict authority = the host.** mem and ctx never interpret error semantics
(same discipline as "the graph never judges run success"). The contract locks
fields and timing only. If the host never writes back, statistics simply stop
updating (v7.6.0 status quo) — there is no fabricated-data path.


## 6. v7.8.0 additive extension（双侧卡存储 + 策略组合框架）

**Authority**: `claw-mem/docs/design/v7.8.0-strategy-cards-design.md`（APPROVED
2026-09-14）。全部为 **additive**：缺省路径（v7.7.0 调用方）行为逐字不变。

### 6.1 cardType 维度（schema + 查询）

- `ErrorPatternCard.cardType?: "error-pattern" | "success-strategy"`——缺省 =
  `"error-pattern"`（v7.6.0 卡零迁移；旧卡 metadata 不写 `card_type` 键，字节不变）。
- 成功侧载荷 `successStrategy: { subtype: "procedural" | "strategic" | "tool-usage";
  applicableWhen: string; steps: string[≥1] }`——cardType = `"success-strategy"`
  时必填（写入门 **V1'** 双向校验：成功卡缺载荷拒 / 非成功卡带载荷拒）。
  语义复用：`errorSignature.trigger` = applicableWhen 镜像槽（调用方显式传），
  `resolution` = 策略一句话摘要。
- 查询：`findCardsForInjection({ cardType? })`——缺省 `"error-pattern"`
  （v7.7.0 行为逐字不变）；`queryErrorPatternCards({ cardType? })`——缺省
  `undefined` = 双侧全出（审计面语义）。
- V3a 跨 type 查重仍 warn 不拒（错误卡 + 策略卡并存 = 合法且有价值状态）。

### 6.2 注入格式（✅ 行 + 双侧头）

```
[Experience Cards]                       ← 含策略卡时的块头；纯错误卡仍 [Error Pattern Cards]（逐字不变）
- ⚠️ [<cardId> | root: <category> | from: <source>] <trigger> → <resolution first sentence>
- ✅ [<cardId> | strategy: <subtype> | from: <source>] <applicableWhen> → <steps[0]>…
```

- ✅ 行 sub-type 段与 ⚠️ 行结构平行（cardId 锚 + from 溯源保留，供回写引用）；
  `steps[0]` 后 `…` 仅当还有更多步骤（单步骤不带省略号）。
- 块头双态按内容自适应；纯错误卡列表块头与行**逐字不变**（v7.7.0 兼容锁）。
  截断（whole-card drop / `(+N more suppressed)`）双侧共用。

### 6.3 回写扩展（lifecycle，§3 扩展字段）

`CardEffectiveness.lifecycle?: { stableRuns?: number; backwardRetention?: number;
pathAttribution?: string }`——宿主回写（时机同 §3），本版**只建字段 + 持久化 +
报告透出，不造数**（v7.6.0 T3 诚实边界延续）。

### 6.4 T2 占位

`findCardsForInjection({ statusKey? })`——收下不加权（排序不变；加权待 ctx
消费实测数据后启用，design §3）。

