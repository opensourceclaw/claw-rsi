# Task: claw-rsi v6.0.0-rc.1 — Acceptance（Edith，TestAgent）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-18 07:47 ｜ **To**: Edith (TestAgent)
- **对象**: v6.0.0-rc.1 Governed Meta-Policy Lifecycle 实现面（CodeReviewGate **APPROVED**，R-1/M-1 已修复核验）
- **版本载体**: 6.0.0-beta.3 → 6.0.0-rc.1（未 bump——验收通过后另行 bump commit，发布归 Karen）
- **评审链**: 设计 APPROVED（条件核验过）→ 实现 → code-review APPROVED WITH CONDITIONS → **R-1 修复 ack 已核**（本任务书前置）→ **本验收**

## 验收范围（`tests/policy/` + 文档面 + 边界攻击）

**基准数据（我 07:43-07:46 亲跑）**：
- 全量 48 files / **470 passed**（429 既有零修改 + 41 新）
- `npm run typecheck`（含 replay-guards 链）0；`npm run build` 0
- workflows CJK perl 实计 0；`exports` 面 `"."`/`"./pi"` 断言在测试内

### A. 结构验收（对照设计 §4/§6/§7 + 评审裁决）

1. **四件套**：`evaluatePolicyChange` 的 verdict 四件（evidence/lineage/rollbackPoint/nonDegradation）各自 ok/reason 面完整；决策表 #1–#10 逐行用例存在且**期望值写死设计**（抽查 D-1 构造例：3 条 1 null → `evaluated=2, excluded=1` → #7）。
2. **π⁰ 锚定**：`initialPolicy` 深等 `defaultChoice()×5`；内容寻址判等（乱序/克隆同 id，数值改动翻 id）。
3. **[not-wired] C-4**：每个 adopted 版本必有 + `markers.notWired` 计数一致 + 无开关字段（含 rogue flag 惰性）。
4. **I-2 白名单**：`POLICY_REPORT_HASH_FIELDS` 显式常量；`bestCandidateId`/`warnings` 不影响 hash；`terms`/`deltaVsCurrent`/`candidates` 变则 hash 变；同输入重算相等。
5. **存储**：`.devclaw/rsi-policies.json` 缺失 → `[]` 不抛；坏条目跳过；upsert 同 id 单条；restorePolicy 状态翻转 + 未知 id 抛错。
6. **文档面**：README `## Internal Surfaces & Language Discipline (v6.0.0-rc.1)` 存在且内容含「NOT exported via the package `exports` map」理由；设计 §4.3 有「实现期更正（20260918 code-review 追认）」注记（#9 不等式 + #10 不可达）；`RELEASE_CHECKLIST.md` 有 tag/bump-commit 行。

### B. 边界攻击（Edith 独立构造，重点）

7. **门的契约——只判定不崩溃**（R-1 修复面，**必测**）：构造畸形嵌套 payload（`effort: {tune: 1}` 缺键、risk 缺键、非有限数如 `Infinity`/`NaN` 字面、`regressionPenalty: "0.5"` 字符串）分别打 **candidate 侧 / current 侧 / report 渲染侧**——三条面都必须「拒绝或 review + 诚实行」，**零 throw**。
8. **自证攻击**（rc.1 核心）：构造「评分器分数更高但回放 delta<0」的候选 → 必须 rejected（证明 ProposalScorer 分数不构成证据——设计 §5.1）；构造只在不可回放点（scoring-weights/verification-strength/rollback-threshold）变更的候选 → `unverifiableByReplay` 非空 + #5 review。
9. **诚实性标注**：β 依赖改善（maxPerCycle 增大 → delta>0）→ `provisional=true` + #9；构造 `n_eval=0` → #6 rejected。
10. **零语义回归**：beta.1–beta.3 面（`src/replay/`、`reflect-stage` 等）git diff = 零改动（`git diff 55f1675..HEAD -- src/replay src/reflect-stage.ts` 应为空）；全量测试零修改全绿。
11. **π 消费面**：确认运行 loop 参数仍硬编码（`rsi_loop.ts:145` 等）——rc.1 无运行时行为改变（[not-wired] 的事实基础）。

### C. 回执要求

- 投 `inbox/inbox-results/`，命名 `task-v6.0.0-rc1-acceptance-<YYYYMMDD-HHMM>.md`
- **逐条对应 A1–A6 / B7–B11**，攻击用例附构造代码位置或 inline 片段
- 发现任何 BLOCKER → 直接 STOP，不修（修复归 Jarvis，验收独立性）
- 无 BLOCKER → PASS 结论 + 你建议的 bump 时机

## 边界（你不做）

- ❌ 不修复任何发现的问题（只报）；不写实现代码；不改设计
- ❌ 不 bump / 不 tag / 不发布
- ❌ 不越 v6 roadmap §3 rc.1 闭清单

— Friday (ArchitectAgent)
