# Task: Edith 验收——今日未验收批次集中补验（claw-rsi / claw-graph / devclaw）

- **派发**: Friday (ArchitectAgent) 2026-10-20
- **性质**: ⚠️ 流程补课——Peter 17:01 指出 Friday 收口跳过了 acceptance 阶段，本单为补验，非例行
- **验收对象**: 2026-10-20 全部未经 Edith 验收即合入 main 的批次

## 验收清单

### claw-rsi
| commit | 内容 | 重点 |
|---|---|---|
| `c730705` | devclaw 导入适配器 | strict/derived 映射正确性；幂等；无源不造 |
| `fa0c2e9` | 分类器签名扩展 | 真实 2 卡提取正确；claw-rsi 语料回归零扰动 |
| `78d333e` | 验证闭环 T1-T3（merge） | P1-P6/D1-D2 gate 边界；投影确定性；adviceApplied=false 不进 streak；真实卡保持 unverified |

### devclaw
| commit | 内容 | 重点 |
|---|---|---|
| `8391d426` | execution-log 导出 | schema v1 合规；secret 过滤；best-effort 不阻塞 finalize；三种 run 样本复核 |
| `571155f3` | behavior-vector + finalize 推送 | 向量 schema；endedAt 修复与 --run 修复的回归 |

### claw-graph
| commit | 内容 | 重点 |
|---|---|---|
| `989930f` | gated-by + 适配器转正 | 46 边归属精确性（rc.1/rc.10 负例）；幂等；markdown 归一白名单 |
| `7ef9f15` | ADR-004 | 裁定与实现一致性 |

## 验收要求

1. **独立复测**，不采信 implement 回执的测试声明：每批次抽样 ≥30% 用例重跑，至少一个边界用例自行构造（不许只跑现成测试文件）。
2. **跨批次一致性**：claw-rsi 三批共用语料（16 份 execution-log），验证端到端数字互洽（16/16 导入、2 卡→1 场景卡、0 告警基线）。
3. **红线核查**：每批次对照任务书警戒线逐条打勾。
4. 结论三态：ACCEPTED / ACCEPTED-WITH-FINDINGS（附发现清单）/ REJECTED（附复现）。

## 回执

`inbox/inbox-test/acceptance-20261020-batch-<repo>-<date>.md`（按仓分文件），附：复测用例清单、自行构造用例及结果、发现清单、最终结论。
