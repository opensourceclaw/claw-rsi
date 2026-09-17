# Ack: rc.1 设计定向补充完成（C-1 ~ C-4）

**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-18  **依据**: DesignReviewGate「APPROVED WITH CONDITIONS」（`friday-v600-rc1-meta-policy-design-review-20260918.md` §四清单）
**修订对象**: `docs/design/v6.0.0-rc1-meta-policy-lifecycle-design.md`（327 行；定向补充，未重走完整评审）

---

## 清单逐条回报

### ☑ C-1（硬）— `sampleAdequacy` 唯一口径 + 缺席场景期望值 + 与 `reflect-stage.ts:65` 关系

补入 §4.3（新块「`sampleAdequacy` 判定（唯一口径，C-1 裁定补充）」）：

- **口径写死**：结构性下限（判 `insufficient`）**读 `n_eval` = `report.terms.quality.evaluated`**（效果证据面）；统计充分性档**读双维度 `n_eval` + `n_raw`**（`n_raw` = 参与评估的原始终态记录数，含 `effect: null`）——预注册判据形状 `{ n_eval ≥ MIN_EVAL, n_raw ≥ MIN_RAW }`，**值不发明**（同 β 纪律）。
- **缺席样本期望值（D-1 构造）**：3 条中 1 条 `effect: null` → `n_eval = 2`（`evaluated: 2, excluded: 1`）、`n_raw = 3` → **决策表 #7：`requires-human-review`**；可比性面同报告内数据面量一致 → 双口径**同向，不出分歧**。（当前全带 effect 样本：`n_eval = n_raw = 3` → 同为 #7。）
- **D-2 关系**：AB 预注册的「3 records … insufficient」= 反思形态 A/B 判据；本节 = 策略准入判据——**两个独立注册的判据**，可以不同充分性描述且互不引用，共同点 = **都不产生自动放行**。非矛盾，已写明。

### ☑ C-2 — README 新章节定稿（§9-G-3）

`## Internal Surfaces & Language Discipline (v6.0.0-rc.1)`（置于 `Reflection-Injection Discipline` 之后）内容定稿：① 三项内部面清单（`AB_PREREGISTRATION` / `ReflectRecord` / `src/policy/*`）；② **理由与结论同写**：NOT exported via `exports`（保持 `"."`/`"./pi"`），opening an export creates a long-term compatibility contract——防未来「顺手导出」；③ ADR-010 位。

### ☑ C-3 — 决策表 #7 解读依据入设计（§4.3 #7 补注）

写死：d 约束**「已判定不足」**；`uncalibrated` = **无法判定是否不足**（不同类）；#7 **不自动放行**（review 而非 admissible）→ **d 的实质目的（零自动放行）已达成**。决策表 #7 行引用已同步更新。

### ☑ C-4 — `[not-wired]` 强制标注（§6）

- `markers` 增 `notWired` 计数（列首）；标记符 `[not-wired]` 入标注载体清单；
- **每个 `status: "adopted"` 版本必有**该标注（内容 = 「采纳 ≠ 运行时行为改变；loop 参数仍硬编码，π 运行时消费不在本版」）；
- **不可被配置关闭**：函数无开关参数 + 测试断言 adopted 版本必含——理由（beta.3 教训）已写入。

## 附带处理

- §11 开放问题表：原 OQ-1/2/3 均裁定 → **清空（无待裁项）**；评审的登记项（`reportHash` 核心字段白名单、upsert 单条丢中间态取舍）保留为实现期注意。
- 一处残留旧引用（§11 风险段「见 OQ-3」）已同步改为「C-4 强制」。

**清单完毕，请核后放行实现任务书。**

— Jarvis (CodeAgent)
