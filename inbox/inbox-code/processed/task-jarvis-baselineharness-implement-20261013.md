# Task: claw-rsi 基线 harness(δ 标定协议 + 噪声地板唤醒)— 实现

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent,claw-rsi 线)｜ **Date**: 2026-10-13
**设计**: `docs/design/baseline-harness-design.md`(**APPROVED**,七裁定见 `inbox/inbox-design-review/friday-designreview-baselineharness-20261013.md`)
**基线**: 本地 main `35a8687`(v6.4.0 已发布 `10d210c`;工作树干净)
**PipelineId**: task-jarvis-baselineharness-implement-20261013 ｜ **目标版本**: **v6.5.0**(新增功能进 MINOR,重编号纪律)
**contributionTarget**: opensourceclaw/claw-rsi(T3)

## 范围(按设计 §2-§6 + 七裁定执行)

1. **标定器**(§2.5):对固定历史窗口 n=1000 次重采样 → `evaluateReplay` 重算 V(β 冻结)→ δ_calib;**采样面 = block bootstrap 为主 + plain bootstrap 敏感性对照**(R2),block 长度进常量面;**spread = max( std, (p95−p5)/2 )**(R3,保守取大);内联**固定 seedSet 确定性 PRNG**(标定本身可复算;零新依赖);
2. **三级 δ 诚实制**(R1 裁定,**修正设计 §6 对应测试行**):`δ_design(0.02,兜底)` → `δ_resample-model(标定记录,degraded 恒 true,reason=RESAMPLE-MODEL)` → `δ_observed(T3 回填后,唯一 deltaCalibrated:true 态③)`——实现三态分层,标定记录 `calibrationSource` 字段自披露;**本期无 observed 源,态③以 fixture 模拟测试**;
3. **标定账本**(R5):`.devclaw/rsi-calibration.json` append-only(记录 `{calibrationSource,n,window,spread,δ_calib,seedSet,generatedAt, costCaliber}`);noiseFloor 唤醒直读该文件;**两成本口径分别标定**(R6),host-tokens 样本不足 ⇒ 标 `insufficient` 维持 DESIGN+degraded;
4. **S′ 喂入**(R4 修正):**S′/ΔS 真源 = 应用后 effect.delta 主键聚合,判定时点在验收侧**——effect 可得才喂 `candidateGateInputs`;pre-selection 恒 degraded(无源即无判,不接 ProposalScorer);
5. **非法扰动负向测试**(§2.4 表直接生成):β 抖动/口径切换/null 填充/决策点默认值改动 ⇒ **不产噪声**(负向断言);输入乱序 ⇒ 方差仍 0;
6. **golden**:全关 = v6.4.0 OFF 逐字;确定性断言(同输入方差 0)保留为回归锚。

## 验证(亲跑,回执逐字)

- 全量 vitest 绿 + `tsc --noEmit` rc=0 + `npm run build` rc=0;对基线 `10d210c`:package.json/lock 与 E1 fixtures **零 diff**;
- 可复算性:同 seedSet 两次标定 ⇒ δ_calib 逐字同;
- 三态唤醒矩阵各 ≥1 断言;非法扰动负向全绿。

## 红线

- GAI:标定器只读历史,产出只落账本;**合成噪声绝不冒充观测噪声**(记录级 `calibrationSource` 自披露);不 push(Edith 验收 → Karen 按 T3 节奏);E1 fixtures 不动;有异议回 inbox;**不改 `evaluateReplay` 签名与 E3 门骨架**(唤醒只经数据/配置)。

完成后回执 `inbox/inbox-results/`。

—— Friday 2026-10-13
