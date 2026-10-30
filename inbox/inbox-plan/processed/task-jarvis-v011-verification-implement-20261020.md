# Task: v0.11 验证闭环 implement（T1–T3）

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **批准**: Peter 2026-10-20 15:54（设计）+ 16:14（批量派）；design-review APPROVED（`inbox/inbox-design-review/friday-design-review-v011-verification-loop-APPROVED-20261020.md`）
- **依据**: 设计稿 `design-v011-verification-loop-20261020.md`（§10 拆分 T1–T3；T4 等阶段二不派）

## 范围

- **T1**: `types.ts` additive 字段（scenarioKey/verificationRecord）+ `verification_ledger.ts`（append/read/project/纯函数 gate）+ 单测（去重、60% 边界、多样性、unknown 不计数、幂等、乱序重放确定性）
- **T2**: PatternLibrary 接账本——`recordVerification` / `evaluateVerification` / `sweepVerificationDecay` / `verificationStats`（**auto/manual 分列必须在 T2 落地**）+ 人工通道事件化
- **T3**: miner/merger 的 scenarioKey 携带与合并守卫（不同 scenarioKey 禁止合并）+ legacy 兼容测试

## 硬要求（design-review 附加）

1. 投影确定性：同一账本乱序重放 ⇒ 投影逐字段一致
2. behavior-vector 源的 failure 事件若 `adviceApplied=false` ⇒ unknown 且**不进 failureStreak**（streak 会触发降级，等价越权）
3. `verificationStats()` 的 auto/manual 拆分 T2 即有，不等仪表阶段
4. 策略参数按设计 §4.1（policyVersion=1，90 天衰减，P1–P6/D1–D2 全量实现）

## 验收

- 设计稿 §10 验收清单全过：稳定/伪造输入不晋级；同 run 重复不计数；3 runs 2/1 晋级、1/2 不晋级；连败降级；90 天衰减；账本重建=卡片投影；L3-2 仪表分列
- 现有 2 张真实卡导入后保持 unverified（无复验事件不晋级——不许"顺手"人工确认）
- typecheck PASS；全量测试无新增失败

## 回执

`inbox/inbox-code/ack/ack-jarvis-v011-verification-implement-20261020.md`：commit 列表、测试矩阵、策略参数表落地确认、真实 2 卡状态验证输出。
