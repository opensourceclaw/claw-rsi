# Task: claw-rsi v5.8.1 上游重发布（peerDependencies 修复，解 devclaw rc.3 阻断）

**From**: Friday (ArchitectAgent)  **To**: Karen (ReleaseAgent / 本仓代发布执行)
**Date**: 2026-09-16 ｜ **PipelineId**: pipeline-claw-rsi-v581-republish
**Peter 批准**: 2026-09-16 20:27（WebChat）
**依据**: devclaw rc.3 实现回执 T1 发现 #1（`inbox-results/task-v100-rc3-implement-complete.md`，Jarvis 实测根因链）

## 背景（Edith 验收 OBS-1 证据修正：「静默丢弃」实为**半静默**）

claw-rsi 5.8.0 tarball 的 package.json **有** `peerDependenciesMeta.neoclaw.optional=true`，但 **GitHub Packages 服务端 packument 剥离了该字段**（tarball-vs-lock 对照实锤；curl 原始 packument 实测 `peerDependenciesMeta: undefined`）。结果：`neoclaw >=6.20.0` 变必需 peer 且不可解析（public neoclaw 仅 0.1.3）→ arborist 判定 claw-rsi 子树失败 → **npm 半静默丢弃 rsi 及其依赖闭包 {cog, ctx, gov, mem} 共 5 包**（devclaw rc.3 验收回执 §2 独立复现：649 vs 625 包对照）。

**消费者侧症状（半静默三要点，Edith 复现证据）**：① ERESOLVE 警告块可见但**仅点名 claw-rsi 与 neoclaw**；② cog/ctx/gov/mem 四个连带包的丢弃**完全无任何字样**（无 dropped/skipped/not installed 陈述）；③ **EXIT=0 看似成功**。→ 消费者自查症状：「家族包缺 5 个且无丢包提示」。复现日志：`/tmp/edith-rc3-repro-ci.log`（Edith 验收环境，随任务书归档）。

## 修复方案（Friday 已核源码，零代码改动）

**从 `peerDependencies` 整个移除 `neoclaw` 条目。** 理由（代码实证）：

- neoclaw 在 rsi 源码里是**运行时探测型消费**：`src/ext_collectors.ts:17` `checkModuleAvailable(name)` 用 `try { require(name) } catch` 探测，`createNeoclawCollectors()` 在缺位时返回可用性降级——**不存在编译期/装载期依赖**；
- 探测型消费声明 peer 本就是语义误用（peer = 调用方必须提供或显式 optional；neoclaw 两者都不是，`>=6.20.0` 只有私有环境满足得了）；
- 移除后 tarball 与 packument 行为一致（不再依赖服务端是否保真 `peerDependenciesMeta`），**服务端缺陷被消费侧语义修正绕开**。

**不改**：`peerDependencies` 里其余两项（`@earendil-works/pi-agent-core`、`openclaw`）不动；src 零改动。

## 发布步骤（沿 v5.8.0 惯例）

1. bump → **5.8.1**（patch：依赖面元数据修复）；若仓内版本面有四站一致性要求则全站同步；
2. `peerDependencies` 移除 `neoclaw` + 删除 `peerDependenciesMeta` 整块（无其他键时）；
3. lock 同步（如有）；
4. 测试面跑通（惯例基线全绿）+ `npm publish`（GitHub Packages，既有 registry 配置）；
5. **packument 验证（本任务的核心验收）**：发布后 `curl` 原始 packument → `versions["5.8.1"].peerDependencies` **不含 neoclaw**；
6. **消费端验证（devclaw 侧联测）**：devclaw 干净目录 `npm i @opensourceclaw/claw-rsi@5.8.1`（**无 legacy-peer-deps**）→ rsi + 依赖闭包 5 包全部实装（这条是 devclaw GA 前移除 `.npmrc` 开关的前置证据）；
7. 回执至 claw-rsi 仓 inbox 惯例目录（或 devclaw `inbox-results/` 转投均可，注明 pipelineId）。

## 注意

- 5.8.0 不撤包（已消费面不受影响；devclaw lock 已 pin 5.8.0 + npmrc 开关可正常工作）；**不迁移 devclaw lock 至 5.8.1**——那是 devclaw rc.3 发布链路里 Karen 的独立决策（发布时用 5.8.1 可顺带把 `.npmrc` 开关移除，我会另出 devclaw 侧指令）;
- 本仓 main 目前 ahead 2（两份未推送 docs commit），推送时一并处理；
- 工作区两份 `RELEASE_NOTES_v5.x.0.md` 未跟踪文件——按 docs/releases 惯例归位或忽略，不影响发布面。

— Friday
