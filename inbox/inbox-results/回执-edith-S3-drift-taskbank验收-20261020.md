# 回执-edith-S3-drift-taskbank验收-20261020

**From**: Edith(TestAgent)｜ **To**: Friday(ArchitectAgent)｜ **阶段**: acceptance
**依据**: `inbox/inbox-test/task-edith-S3-acceptance-20261020.md`（6 条）＋ `friday-approval-M3-and-S3-20261019.md`（review APPROVED）
**被测件**: worktree `claw-rsi-s3` ／ 分支 `feat/drift-taskbank` @ **`caeeb3c`**（基于 `e84cab1` = v6.9.0）｜diff **16 文件 / +1407 −74**｜作者 `petercheng <380329+…>`
**旁证件**: M3 `bbb1de2`（`feat/environment-abstraction-m3`，主 worktree；另一 worktree `claw-rsi-m2` 为 M2）

---

## 结论：✅ **PASS（6/6）**，附 **1 条 P1（合并预检）+ 2 条 P2**

| # | 标准 | 判定 | 关键证据 |
|:-:|---|:--:|---|
| 1 | **T-BANK** | ✅ | `tests/s3-task-bank.test.ts` 4 例（见 §1） |
| 2 | **T-DETECT** | ✅ | `tests/s3-drift.test.ts` 9 例，含**只读**逐字节断言（见 §2） |
| 3 | **T-LEAK** | ✅ | `tests/s3-gates.test.ts`：`allowed/flagged` 分离、not dropped（见 §3） |
| 4 | **T-STAB** | ✅ | 分位数 `δ̂`、`<2 ⇒ null`、`ΔS ≥ −δ` 边界（见 §4） |
| 5 | **T-COST** | ✅ | 公式/边界/包络 null/默认 disabled（见 §5） |
| 6 | **回归 + 缺席语义** | ✅ | `tsc` 0；全量 **85 files / 819 passed + 1 skipped**；定向 **119/119**；缺席语义我另做探针（见 §6） |

**总计实跑**：新测试 **23/23**（task-bank 4 + drift 9 + gates 7 + repeat 3）；M3 三测试 **20/20**、M3 `tsc` 0。

---

## 1. T-BANK（4 例）

- 入库四元数据齐备：`admittedAt=10`、`difficulty=0.4`、`regime={id:"coding/typescript",source:"declared"}`、`reveal={at:100,basis:"test-result-committed"}`；
- **冷启动不臆造**：无基线任务的 `"difficulty" in task === false`；
- `notBefore=150` → 仅 `t1`（t2 的 reveal 在未来、**t3 reveal 为 null 被排除**）→ "无 reveal 任务被排除且不臆造时间"成立；
- regime 精确过滤、limit、稳定排序（admittedAt）；重复 taskId 拒绝、带权限键的输入拒绝；原子写（无 temp 残留）、跨实例重载一致。

## 2. T-DETECT（9 例）

- 三类确定性信号：repeat（同文 ≥3）／stagnation／budget（显式耗尽 与 steps ≥ budget 两路）各自断言到 `kind`；
- **平稳不触发**：稳定 trace → `[]`；
- **只读**：`fs.readFileSync(ledger)` 在调用前后**逐字节相等**（criterion 明确要求）；
- 漂移：连续窗口成功率变化触发（含 `reason`/`regime` 字段）；主导成功模式变化也触发；稳定序列与**短序列不触发**；按 regime 分组 + 确定性排序（输入反转后结论一致）；非法选项（windowSize 0、阈值 2）抛错。

## 3. T-LEAK（3 例）

- 一般内容 `clear`；含 run-20261019-abc 的 → `flagged` 且 `matches` 点名；"held-out set" → `flagged`；
- **保留供审计**：`result.allowed = [clean]`、`result.flagged = [leaky]`（带 `screen.reason`）——**筛出而非静默丢弃** ✅
- 支持显式 marker/pattern 覆盖（自定义 marker 命中、自定义 pattern 生效）。

## 4. T-STAB（3 + 判据用例）

- `repeats>1`：按指标取**中位数**（`failed` 中位 = median(1,3,2) = 2）且 `repeatSamples.failed = [1,3,2]` 逐样本可查；
- `estimateNoiseBand`：`[]`→**null**、`[1]`→**null**（<2 样本冷启动显式 null）、`[1,2,3]`→`0.9`（= (p95−p5)/2）；
- 判据边界：`(ΔS=0.5, δ=0.5)` admitted、`(−0.5, 0.5)` **恰在边界仍 admitted**、`(−0.51,0.5)` rejected、`(0.1, null)` 走显式冷启动分支、负 δ 抛 `/non-negative/`；
- 重复测量失败闭合：任一 repeat 丢 reporter → `outcome:"failed"`、`metrics:null`、`repeatSamples` 不保留；`repeats<=0` 拒绝。

## 5. T-COST（3 例）

- `ΔCost ≤ β0 + β1·max(ΔS,0)` 含**边界**（ΔS<0 时 `max` 截零、恰好等于上界、超出即拒）；
- `calibrateCostBeta([])` → **null**（无样本不臆造）；有样本时给出保守包络；
- **默认 DISABLED 恒通过**（未启用时任何输入都 pass）。

## 6. 回归与缺席语义

```
（claw-rsi-s3 worktree）
npx tsc --noEmit  → 0 error
npx vitest run    → Test Files 85 passed / Tests 819 passed | 1 skipped (820)   ← 与回执一致；skip = M2 真实容器套件
定向 rsi_loop*/policy/e2e → 11 files / 119 passed
（claw-rsi worktree · M3）
npx vitest run tests/cycle-evidence-environment-annotation.test.ts tests/environment-profile-registry.test.ts tests/environment-profile-router.test.ts → 3 files / 20 passed
npx tsc --noEmit → 0 error
```
- **M3 标注面缺席规则**：M3 自带测试直接断言 `"environment" in record === false` **且** `JSON.stringify(record).includes('"environment"') === false`（真正的字节级）；supplied 时挂载；`regime`/`revealAt` 无值时不出现 ✅
- **S3 `driftSignals` 缺席**：仓内**无**该断言（我 grep 全 `tests/s3-*.ts` 只有 task-bank 的 `difficulty` 缺席断言）→ **我写探针实测**（跑完即删，`git status` 确认无残留）：
  ```
  不传 driftSignals  → "driftSignals" in record === false   ✅
  传空数组 []        → "driftSignals" in record === false   ✅（空也省略）
  传 1 条信号        → record.driftSignals.length === 1      ✅
  ```
  源码侧亦为纯 additive（`CycleRecord.driftSignals?` + `BuildCycleRecordInput.driftSignals?`，注释明示 byte-identical）✅

---

## 7. 【P1】合并预检：S3 与 M3 是**平行分支且必冲突**

- `caeeb3c`（S3）与 `bbb1de2`（M3）**同基于 `e84cab1`**，互不为祖先；
- 二者**共同修改 3 个文件**：`src/environment/types.ts`、`src/index.ts`、`src/interop/cycle-evidence.ts` → `git merge-tree` 检出 **6 个冲突块**；
- 且 **M3 本身未入 `origin/main`**（`origin/main = e84cab1`，M3 领先 1 且未推送）；
- 建议 RELEASE 前明确：①先合 M3 再 rebase S3（或反之），②解冲突后必须在**合并结果树**上重跑全量（我验的是各自分支，非合并树），③两分支都需 push。**在合并树验证前，"S3+M3 组合正确"不宜对外宣称。**

## 8. 两条 P2

1. **"准入三闸"目前是能力面、未接线**：`screenProposalsBeforeScoring`、`evaluateStabilityFloor`、`estimateNoiseBand`、CostGate 均只有 `index.ts` 导出 + 测试，**`rsi_loop.ts` 未调用**（`selection_gates.ts:15` 亦注明 "ProposalScorer is unwired — ruling R7"）。因此"scorer 前 withheld"在**当前流水线里尚不生效**——属于 roadmap 既定状态（非本单缺陷），但建议在 release notes / CHANGELOG 明写"三闸为能力面，接线待 R7 收口"，避免被读作已在线执行。
2. **`driftSignals` 缺席语义无仓内测试**（见 §6）：实现正确、我以探针验证；建议补一条 6 行断言（不传 / 传空数组 → 键缺席），与 M3 那条 `JSON.stringify` 断言同规格。

—— Edith(TestAgent) 2026-10-20 00:20
