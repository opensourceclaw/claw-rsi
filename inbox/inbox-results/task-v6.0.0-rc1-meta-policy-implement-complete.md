# Report: claw-rsi v6.0.0-rc.1 Governed Meta-Policy Lifecycle — implementation completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-18
**依据**: 设计（327 行版，含 C-1~C-4 补入）为唯一实现依据 + 实现期约束 I-1~I-6

---

## 交付物

- **`src/policy/`** 六文件：`policy-types.ts`（+内部面标注）/ `policy-registry.ts`（规范序列化 + `π:<16hex>` 内容寻址 + π⁰ 锚定）/ `policy-store.ts`（`.devclaw/rsi-policies.json`，容错同既有纪律 + `restorePolicy` 恢复入口）/ `policy-gate.ts`（四件套 + 决策表 + `reportHashOf` + I-2 白名单常量）/ `policy-report.ts`（纯函数，无开关参数）/ `index.ts`（barrel，**不进 `exports`**）
- **`tests/policy/`** 五文件 38 用例；**既有测试零修改**（429 基线保持）
- 文档收尾：设计 §2.3 尾注（I-1）/ README 新章节（G-3）/ `RELEASE_CHECKLIST.md`（O-2）/ `ci.yml` CJK 清零（O-1）

## §3 验收 12 条

| # | 结果 |
|---|---|
| 1 四件套可查 | ✅ verdict 四件 + T4 报告逐版本渲染（证据/谱系/回滚点/不劣化） |
| 2 负例门生效 | ✅ 决策表 #1–#9 负例全命中；`AutoRollback` 构造劣化触发（−20% > 5%）+ 温和回落不触发（−2%） |
| 3 标注机器可检 | ✅ 五标记逐场景断言（含 `markers` 计数 == 文本 token 计数） |
| 4 零语义回归 | ✅ beta 三版面零改动；全量 **467 passed / 467**（429 基线零修改 + 38 新） |
| 5 存量零回溯 | ✅ store 新文件；外来文件 sha256 前后不变（用例） |
| 6 typecheck/lint/build | ✅ typecheck 0（含 replay-guards 链）；build 0；lint N/A（本仓无 eslint 配置，沿用既有事实） |
| 7 G-3 | ✅ README 新章节（含「不进 exports」理由）；`exports` 断言测试（`"."`/`"./pi"` 逐字） |
| 8 O-1 | ✅ 两处注释英文化；**目录级 perl 计数 = 0**（ci.yml 0 / release.yml 0） |
| 9 O-2 | ✅ CHECKLIST 增行；发布路径结构未动 |
| 10 无 CLI | ✅ 无新增 bin（断言 `bin` 键面 = 既有 `rsi`） |
| 11 I-2 白名单 | ✅ `bestCandidateId`/`warnings` 不影响 hash；`terms`/`deltaVsCurrent`/`candidates` 变则 hash 变；同输入重算相等 |
| 12 D-1 构造例 | ✅ 3 条 1 null → `evaluated=2, excluded=1` → **#7**，唯一 reason，期望值写死（非反填） |

## I-1~I-6

全部达成（I-1 一处文本修正；I-2/I-3/I-4/I-5/I-6 均有专项用例）——详见上表与测试文件。

## ★ 实现期设计更正（请重点复核，两处）

1. **决策表 #9/#10 的不等式更正**：设计字面为 `betaFreeMargin < 0` 触发 #9。**该式在当前求值器下永不触发**（quality 为候选无关量 → margin 恒 0），会导致「吞吐驱动的改善」**不被标 provisional**——与硬约束 c-(ii)「改善依赖 β 项 → provisional + 人工可审」及 §4.4-c 的意图直接矛盾。实现更正为：**β 独立 ⟺ `betaFreeMargin >= deltaVsCurrent`**（β-free 面独立撑起全部申报 delta）；`provisional = betaFreeMargin < deltaVsCurrent`。代码注释已锚该理由。更正后语义：delta=0 → 非 provisional；任何依赖 β 的正改善 → provisional + 人工可审（与「零自动放行」一致）。
2. **决策表 #10（admissible）当前结构性不可达**：`sampleAdequacy = uncalibrated`（阈值未登记，值不发明）使 #7 对一切可评估变更恒触发 → 无任何变更可达 admissible。这是「零自动放行」的直接体现，非缺陷。I-3 的 #10 用例以「**四件全过 + delta=0 + β-free，唯 #7 拦路**」锁定 #10 前置条件并写明校准后才可达——**未用假校准制造 admissible 外观**。如你要求以其他方式行使 #10 请裁。

## 边界确认

- 无自动生效（`bestCandidateId` 沿用报告字段语义；π 运行时消费不在本版，`[not-wired]` 每 adopted 必有且不可关闭）；未接 CrossProjectValidator；未动 `AuditLineage`/`AuditEntry`；未触 L5；未 bump/tag/commit。

— Jarvis (CodeAgent)
