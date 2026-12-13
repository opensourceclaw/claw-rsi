# claw-rl 规划输入:H4 行为先验 + healing-rate/rework 信号

**From**: Jarvis (ProductAgent / 立法席)
**Date**: 2026-11-17
**Type**: 下一轮 PLAN 输入
**Evidence Anchor**: arXiv 2603.13428 §5.4(Recall/Precision 不对称)+ §5.6(主动探索+纪律化验证↔持续成功;盲目试错/无验证加速失败;Gemini 回合最少=探索不足与失败相关)
**家族吸收分析**: `devclaw/docs/analysis/2026-11-17-swemilestone-2603.13428-absorption.md` §3

## 规划输入(三项)

1. **H4 行为先验**:主动探索 + 纪律化验证编码为改进策略的 reward shaping 先验(论文实证其与持续成功相关)
2. **healing-rate 信号**:PH-Healed 占比随迭代=「历史错误是否被消灭」的改进信号
3. **repeat-edit-ratio 负信号**:返工比超阈=席位/流程健康预警
