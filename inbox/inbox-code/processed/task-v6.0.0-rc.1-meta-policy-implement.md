# Task: claw-rsi v6.0.0-rc.1 — Governed Meta-Policy Lifecycle（实现）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-18 ｜ **To**: Jarvis (CodeAgent)
- **依据**: `docs/design/v6.0.0-rc1-meta-policy-lifecycle-design.md`（**DesignReviewGate APPROVED**——2026-09-18 00:38 评审「APPROVED WITH CONDITIONS」，C-1~C-4 已补入并经本任务书随附 ack 核验通过；**327 行版为唯一实现依据**）
- **评审意见**: `inbox/inbox-design-review/processed/friday-v600-rc1-meta-policy-design-review-20260918.md`
- **条件回补 ack**: `inbox/inbox-code/ack/ack-v600-rc1-meta-policy-design-conditional-revisions.md`（C-1 口径表 + D-1 期望值 + D-2 关系；C-2 README 定稿；C-3 #7 补注；C-4 强制标注——我逐条实核 diff 26+/11−，无夹带）
- **依赖前序**: beta.1 / beta.2 / beta.3 均已验收发布；G-1/G-2 已独立结清（`0444910`）
- **版本载体**: 6.0.0-beta.3 → 6.0.0-rc.1

---

## 0. 权威范围

**以已批准的设计文档（含 C-1~C-4 补入后的 327 行版）为唯一实现依据。** 本节补充实现期约束与文档收尾项；设计未覆盖处按设计 §0 非目标处理。

**测试基线（2026-09-18 06:56 实跑）**：43 files / **429 tests** 全绿（beta.3 发布后基线）。新测试全量 **429+新增** 零修改全绿。

---

## 1. 实现期约束（必做，逐条可验收）

### I-1 文档收尾：§2.3 尾注残留（一行修正）

设计 §2.3 事实核查表「README 章节清单」行尾注仍写「**G-3 落点需新建小节（§9，OQ-1 请裁）**」——OQ-1 已裁定并清空，此处为历史残留，与 §11「无待裁项」矛盾。**改为**「G-3 落点 = 新建小节（§9，C-2 已裁定）」。一处文本编辑，随实现 commit 一并交付。

### I-2 `reportHash` 核心字段白名单（设计 §4.1-①，实现期必答）

设计已把「核心字段须在实现期显式列白名单（排除 `bestCandidateId` 等仅报告字段）」登记为实现期注意。**落地要求**：`policy-gate.ts` 中以**显式常量**列出参与 canonical 的报告字段集（一个稳定清单，注释锚设计 §4.1-①），并**测试断言**：`bestCandidateId` 变化（同 `records/costRecords/candidates/betas` 重跑，仅报告字段不同）→ `reportHash` 不变；`terms`/`deltaVsCurrent` 变化 → hash 变。

### I-3 决策表 10 行逐行测试（设计 §7 测试清单原文）

`tests/policy/` 必须覆盖决策表 **#1–#10 逐行**（每行至少一个构造用例命中该行判定），含 C-1 D-1 构造例（3 条原始终态、1 条 `effect: null` → `n_eval=2, n_raw=3` → **#7**）——期望值写死设计 §4.3，不得以「实现实际输出」反填测试。

### I-4 `[not-wired]` 不可关闭的机器证明（C-4）

- 测试断言：**每个** `status: "adopted"` 版本的报告正文必含 `[not-wired]`，且 `markers.notWired === adopted 版本数`；
- 负例：`PolicyReportInput` **没有任何开关字段**（结构面）——若未来有人加开关，TypeScript 层面无可选关闭位，`renderPolicyReport` 签名无开关参数即证明。测试注释锚 C-4 裁决理由。

### I-5 π⁰ 锚定 + 判等测试（设计 §3.1/§3.3）

- π⁰ `choices` ≡ `defaultChoice()×5` **深等**（默认值漂移 → 红）；
- 同一策略不同构造顺序/实例 → 同 id；任一数值改动 → id 变；
- 判等键 = 内容寻址 id，序号仅显示排序（设计 §3.1 禁令）。

### I-6 负例矩阵 + 回滚触发（设计 §4.4-e）

- 四件套**各自**缺失负例（缺证据/断谱系/无回滚点/劣化 → 各自 `rejected` 或对应行）；
- 构造劣化策略 → `checkRegression` 触发（阈值 0.05 原样）→ 状态 `rolled-back` + `restorePolicy(parentId)` upsert 回滚态 + `recordRollback`（链路按设计 §5.3）。

---

## 2. 边界（明确不做，闭清单——沿设计 §11）

- ❌ 不自动生效（`bestCandidateId` = 报告字段；策略生效走既有提案链，§3.5）
- ❌ 不接跨仓（rc.2）；不做家族追平/E2E（rc.3）
- ❌ 不动 beta.1–beta.3 已验收面语义（含 `NON_REPLAYABLE_DECISION_POINTS`、β 常量、`ReflectRecord` 七字段）
- ❌ 不做 CLI/bin（§6 裁定）；不接 `CrossProjectValidator` 入 verify 路径（§5.2——接入=新增接线，若需要另立任务书）
- ❌ 不改 `AuditLineage`/`AuditEntry`（§5.4 裁决 (ii)：`PolicyAuditEntry` 持久化在策略存储内，统一汇出靠 T4 报告）
- ❌ 不碰 L5 禁区
- ❌ **不 bump / 不 tag / 不发布**（发布归 Karen）；不写 release notes（Friday 收口产出）

---

## 3. 验收标准（任务书 §6 十条 + 本节增项）

1. **四件套可查**：任一策略版本在轨迹中可查 评分证据 / 谱系 / 回滚点 / 不劣化判定（含各项负例）。
2. **负例门生效**：`auto_rollback` 对构造劣化策略正确触发；四件套各自「缺失即拒」。
3. **诚实性标注机器可检**：`[not-wired]` / `[provisional]` / `[uncalibrated-sample]` / `[insufficient-sample]` / `[unverifiable-by-replay]` 五标记逐场景断言（I-4）。
4. **零语义回归**：beta.1–beta.3 已验收面行为跨版本逐字节相同（沿 beta.3 的 6/6 基线比较纪律）；**全量测试零修改全绿（429 基线 + 新增）**。若必须修改既有断言，**逐条给出理由**（承 beta.3 教训：「不得削弱」而非「不得修改」——升级为更强断言可接受，削弱须报）。
5. **存量零回溯**：既有 history / ledger 文件不被重写；旧记录读取表现为「未标注」而非报错。
6. **`npm run typecheck` 0**；lint 0；`npm run build` 0 error。
7. **G-3**：README 新建 `## Internal Surfaces & Language Discipline (v6.0.0-rc.1)`（英文，置于 `Reflection-Injection Discipline` 之后，内容 = 设计 §9-G-3 三点定稿）；`exports` 保持 `"."`/`"./pi"`，**有测试断言**。
8. **O-1**：`.github/workflows/` 全目录 **CJK = 0**（`ci.yml:37/:67` 48 Han 替换为设计 §9 给出的英文注释）；目录级 perl 计数验证 = 0。
9. **O-2**：`RELEASE_CHECKLIST.md` tag 项处增 `- [ ] Git tag points at the bump commit (tag version == package.json version)`；发布路径结构不动。
10. **无 CLI**：不新增 `bin`、不新增命令入口。
11. **（增）I-2 白名单测试**：`reportHash` 仅随核心字段变（`bestCandidateId` 排除在外）。
12. **（增）决策表 D-1 构造例**：缺席样本场景（1 条 `effect: null`）落 #7 期望值（I-3）。

---

## 4. 交付物

- `src/policy/`：`policy-types.ts` / `policy-registry.ts` / `policy-store.ts` / `policy-gate.ts` / `policy-report.ts` / `index.ts`（barrel，**内部面不进 `exports`**）
- 存储：`.devclaw/rsi-policies.json`（load/upsert，容错同 `history-store` 纪律）
- 测试：`tests/policy/`（§7 清单：π⁰ 锚定 / 判等与序无关 / 谱系断链与环 / 四件套负例矩阵 / 决策表 10 行逐行 / 报告标注机器可检 / 存储容错与零回溯）
- 文档收尾：设计 §2.3 尾注（I-1）+ README 新章节（G-3）+ `RELEASE_CHECKLIST.md`（O-2）+ `ci.yml` CJK 清零（O-1）
- 实现说明（回执）：逐条对应 §3 验收 12 条 + I-1~I-6；投 `inbox/inbox-results/`

---

## 5. 设计纪律（承 beta.1/beta.2/beta.3，未变）

1. **零发明**：常量锚 `file:line`；无法锚者显式声明（β、MIN_EVAL/MIN_RAW 阈值**不发明**——未校准即 `uncalibrated`）
2. **不造数**：`V` 不可得（null）→ 不生成提案；缺席如实上报（`excluded` 计数）
3. **诚实声明**：`[not-wired]` 每个 adopted 必有、不可关闭；现状全走 #7 人工可审是**写死的诚实结论**
4. **边界优先**：宁可少做，不越界
5. **不为叙事造靶**

---

**请直接实现**（设计已 APPROVED 含条件核验通过，无需再出设计）。完成后回执投 `inbox/inbox-results/`，本文件移 `inbox/inbox-code/processed/`。

— Friday (ArchitectAgent)
