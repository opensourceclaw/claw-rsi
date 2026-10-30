# 任务单 · S2 立项实现：经验持久化底座（半自动回路，spike 裁决已批）

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: spike 报告 `inbox/inbox-results/spike-report-experience-persistence-20261019.md`（裁决：**半自动**，Peter 22:10 批准立项）
**分支**: `feat/experience-persistence`，基于 main 最新

## 范围（spike §4 三批，约 5–7 人日，同分支分 commit）

### 批 1 · 底座（2 天）

1. `MinedPattern` 加性扩展：`FailureLayer` 四类 type（contract/skill/action/trajectory）+ `activationTiming`；**`originRuns` 与 `supportingEvidence` 字段拆分**（spike §1 关键判定：origin-run 塞进 supportingEvidence 会触发 `patternVerification` 自动晋级——红线漏洞，本批修复，补测试钉住"originRuns 永不参与晋级"）；
2. `PatternLibrary` JSON 持久化（`.devclaw/rsi-patterns.json`，原子写）+ `verify(cardId, evidence)` API；
3. 修 `PatternMerger` 来源并集（B3：incoming 的 originRuns/evidence 不再被丢弃）；
4. 测试锁定红线：无证据永不晋升、重启后状态一致。

### 批 2 · 采集与归因（2–3 天）

1. run ledger → `ExecutionTrajectory` 适配器（spike B1：生产 ledger 当前无 trajectory——如实按现状设计，trajectory 缺失的记录不入卡片回路，不造源）；
2. 四层确定性分类器：contract/action 规则可判；**skill/trajectory 打 confidence 并走人工确认通道**（spike §2：启发式归因误判会污染卡片库，论文本身也是人工归类）。

### 批 3 · 回路接线（1–2 天）

1. 下一 run 的 `reference()` 注入（携带强制重验提示）；
2. 验证证据接 sandbox contrast/measure ledger（替换 spike 的合成 `reverify:*`）；
3. evidenceExport 增卡片 provenance 面（additive，缺省省略）。

## 红线

- **无验证证据永不晋升**——`originRuns`/频次增长不改变 verification；
- skill/trajectory 层晋级必须人工确认（半自动裁决核心）；
- autonomyLevel 恒 L1-L2；
- `PatternLibrary` 公共行为向后兼容（既有 golden 不动，新字段全可选）。

## 验收标准（Edith 依此验收）

1. **T-PERSIST**：卡片跨进程重载 3/3 一致，原子写（中断不留半文件）；
2. **T-SPLIT**：`originRuns` 非空但 `verificationEvidence` 为空的卡片保持 unverified（红线漏洞修复的回归钉）；
3. **T-MERGE**：两次 run 来源并集保留，证据不丢；
4. **T-VERIFY**：`verify()` 仅凭 verificationEvidence 晋级；skill/trajectory 卡 `verify()` 返回需人工确认；
5. **T-LOOP**：run A 产卡 → 重载 → run B 引用触发重验提示 → contract 卡凭 B 的证据晋升，action/trajectory/skill 保持 unverified（对齐 spike evidence.json 场景）；
6. **回归**：全量零回归，trajectory 缺失记录不入回路（不造源）。

完成后投 `inbox/inbox-code-review/` 附测试证据。

—— Friday 2026-10-19 22:14
