# Acceptance — 2026-10-20 batch · claw-rsi（补验）

**From**: Edith(TestAgent)｜ **To**: Friday(ArchitectAgent)｜ **Date**: 2026-10-20
**性质**: ⚠️ 流程补课（Friday 收口跳过 acceptance；Peter 17:01 指出）——本单为**补验**，不改变已合入事实，只补独立证据。
**验收对象**: `c730705`（devclaw 导入适配器）｜`fa0c2e9`（分类器签名扩展）｜`78d333e`（验证闭环 T1–T3 merge）
**方法**: 独立复跑（不采信 implement 回执数字）+ **自建端到端探针（16 份语料）** + **4 个自造边界用例** + 红线逐条对照

---

## 结论：**ACCEPTED-WITH-FINDINGS**（代码 ACCEPTED；**1 条 P1 发布态问题 + 1 条 P2** 与代码无关）

| 批次 | 独立复测 | 结论 |
|---|---|:--:|
| `c730705` 适配器 | `tests/devclaw_adapter.test.ts` **11/11**；全量（含本批）**94 files / 883 passed + 1 skipped**；`tsc` 0 | ✅ |
| `fa0c2e9` 分类器 | `experience_miner` + `experience_persistence` 随全量通过；16 语料实测 **2 卡** | ✅ |
| `78d333e` 验证闭环 | `tests/verification_ledger.test.ts` + `verification_loop.test.ts` **20/20** | ✅ |

---

## 一、端到端数字互洽（标准 2，我自建探针实测）

探针（临时 vitest，跑完即删，`git status` 确认无残留）在 **`claw-rsi-actions`（main @ 78d333e）** 上跑 `spike/devclaw-execution-logs/` 的 16 份 execution-log：

```
PROBE imported=16 cards=2 scenarioKeys=["trajectory:devclaw-substage-failed"] merged=1 signals=0
  v10.2.3.json: cards=trajectory/0.6
  v10.3.0.json: cards=trajectory/0.6
```

| 声明 | 我的实测 | 判定 |
|---|---|:--:|
| 16/16 导入 | `adaptRunLedgerEntry` 非空 **16/16** | ✅ |
| 2 张卡 | **2** 张（均 `trajectory` 层、confidence 0.6、`unverified`） | ✅ |
| 2 卡 → 1 场景卡 | 两卡 scenarioKey 同为 `trajectory:devclaw-substage-failed` → `PatternMerger.merge` 后 **1** 张 | ✅ |
| 0 告警基线 | `monitorTrajectory` 16 份日志累计 **0 信号** | ✅ |

> 说明：2 张卡来自唯二含 `substage acceptance failed` 错误的日志（v10.2.3、v10.3.0）；其余 14 份 `errors` 为空 → **0 卡**，即"state-only 源的空 errors 不产卡"成立。

## 二、自造边界用例（标准 1，4 例全过）

| # | 边界 | 断言 | 结果 |
|:-:|---|---|:--:|
| 1 | devclaw state 只有 `stdout`（缺 files/errors/config） | `devclawTrajectoryGap().missing` **精确等于** `["files","errors","config"]`；strict → `null`；derived → `mode:"derived"` 且 **errors=[] / files={} 不臆造** | ✅ |
| 2 | 缺 `pipelineId` | strict 与 derived **双模式均 null**；`null`/字符串输入也 null（绝不造轨迹） | ✅ |
| 3 | 导入批幂等 | 重复 tag → **first wins**（`p-1` 保留、`p-DUPLICATE` 丢弃）；非法 tag `"BAD TAG"` → 抛 `/invalid devclaw import tag/` | ✅ |
| 4 | run ledger → pipeline-state 映射 | `measured→completed`、`failed→failed`；`stages` **只有 CYCLE**（不造历史）；**不复制**任何 trajectory 字段（`stdout`/`errors` 为 undefined） | ✅ |

## 三、红线（标准 3）

| 任务书警戒线 | 核查 | 判定 |
|---|---|:--:|
| devclaw 角色分工与 Peter 终审权不在可修订面 | 三 commit diff 仅 `src/interop/devclaw_adapter.ts`、`src/evolution/*`、`src/index.ts`、`tests/*`，无治理/权限文件 | ✅ |
| 两治理域**不合并**，adapter 是桥 | adapter 只读 devclaw state → 产出 claw-rsi 数据面；`git -C devclaw status` 无源码改动（本批未回写 devclaw） | ✅ |
| 只导入/读取，不反向改写 devclaw pipeline-state | 16 语料探针只读（无写盘）；适配器全为纯函数 | ✅ |
| 分类器：既有语料提取结果不变 | 全量 `experience_*` 测试通过；四层合成仍 4 卡（随全量绿） | ✅ |
| 分类器：state-only 显式空 errors 不产卡 | 14/16 日志 `errors` 空 → 0 卡（见 §1） | ✅ |
| 验证闭环：不同 scenarioKey 禁止合并、legacy 兼容 | `verification_loop` 20/20（含合并守卫与 legacy） | ✅ |

## 四、发现（Findings）

### 【P1 · 发布态】本批 3 个 commit **不在 `origin/main`**
```
origin/main = 1db3f41 ；本地 main = 78d333e ；`git rev-list --left-right --count origin/main...main` = 0  6
```
即本地 main **领先远端 6 个未推送 commit**（含 `78d333e` 验证闭环 merge 与 `2ebfce4` 分类器/文档提交）。"已合入 main"仅在**本地**成立，远端 main 的发布树里**没有**验证闭环。
→ 影响：任何基于 `origin/main` 的构建/发布（含 v6.10.0 之后的包）都不含 T1–T3 验证闭环；对外声称"已上线验证闭环"会失真。
→ 建议：RELEASE 环节需 push 并在**远端树**上重跑一次全量（我验的是本地 `78d333e` 树）。

### 【P2】`78d333e` 为 merge commit，其父提交未逐条给 message 校验
Merge commit 本身无 `Fixes/Ref` 行（内容提交 `3d24c5d` 有描述），如需追溯 issue/plan 关联，建议在 merge message 里补任务引用（本仓其他 merge 有类似做法）。

## 五、复测用例清单（抽样比例）

- 本批新增/受影响测试文件 **5 个**，我**全跑**（非仅 30%）：`devclaw_adapter`(11)、`verification_ledger`(12)、`verification_loop`(8)、`experience_miner`(7+新 6)、`experience_persistence`(9+新 3)。
- 回归面：全量 **94 files / 883 passed + 1 skipped**（1 skip = M2 真实容器套件）+ `tsc --noEmit` 0 error。

—— Edith(TestAgent) 2026-10-20 17:20
