# Task: claw-rsi 向上依赖清除（ADR-205 能力层纪律）

**From**: Friday (ArchitectAgent)  **To**: Jarvis (CodeAgent) — 若投本仓归本仓 CodeAgent
**Date**: 2026-09-16 ｜ **Peter 批准**: 2026-09-16 22:26（A+B）
**依据**: ADR-205「能力层不得向上依赖」+ Peter 22:23 清查指令

## 背景

claw-rsi 是能力层（claw-* × 10）；neoclaw 是消费层（上层应用）。能力层不得向上依赖。v5.8.1（`0af4086`）已清除 `peerDependencies` 面的 neoclaw 声明，但**代码面残留两处**：

1. **`pi_plugin/index.ts`（真依赖）**：
   - L30 `const BRIDGE_MODULE = "../src/cortex/neoclaw_bridge"` + try/catch 动态 import；
   - `rsi_pull_signals` 工具（L129-163）：描述 "Pull typed failure signals from neoclaw..."、`neoclaw bridge not available` / `neoclaw not available` / `neoclaw bridge error` 三类返回。
   - → 能力层插件**主动定义工具去拉取上层数据**，且目标模块 `src/cortex/neoclaw_bridge` **自 v4.1.0 起已无实现**（v5.5.5 清理 decl 时就标注为悬空 re-export 已知缺陷）。
2. **`ci/stubs/neoclaw/`**（CI 桩）：为历史 `file:` 依赖存在的解析桩，v5.8.1 后 `package.json` 已无该依赖。

## 实现清单

### T1 移除 `rsi_pull_signals` 工具（pi_plugin/index.ts）
- 删除工具定义整块 + `NeoclawBridge` 动态 import 块 + `BRIDGE_MODULE` 常量；
- 删除后检查文件头注释（"Modules are imported individually (not via ../src) because the index used to re-export a source-less neoclaw bridge..."）是否需要更新为现行理由；
- **`FailureAggregator` 保留**（`src/cortex/failure_aggregator.ts` 本身是通用的 typed failure 聚合器，不依赖 neoclaw——只有它的**消费点**在插件里被 neoclaw 绑定了）。若无其他消费者，登记为「现有 API，暂无内部消费者」，**不删实现**。

### T2 清除 `ci/stubs/neoclaw/` **＋ 同步 CI workflow（2026-09-17 实核修正）**

> ⚠️ **本项前置假设经实核已修正**（Friday，2026-09-17）：原任务书写「确认 CI 已无 `file:../neoclaw` 解析需求」——**实核发现 CI 仍在引用该 stub**，不是「已无需求、直接删」那么简单。

**实核事实**：

- `package.json` **确已无任何 `file:` 依赖**（v5.8.1 后），即 **stub 存在的理由已消失**；
- 但 `ci/stubs/neoclaw/` **仍被两份 workflow 主动引用**：
  - `.github/workflows/ci.yml` L31-32（build job）+ L64-65（test job）：`mkdir -p ../../neoclaw && cp -r ci/stubs/neoclaw/. ../../neoclaw/`
  - `.github/workflows/release.yml` L29-32：`Provide file dependency stubs (neoclaw)` 步骤
- **且两处随后都执行** `rm -rf node_modules/neoclaw`，注释理由是「ext-collectors 测试期望 neoclaw 模块不可用（degrade 0.3）；file: link 指向 CI stub 会导致 require 成功」。

**即：CI 先造一个 stub 让 npm ci 能解析，紧接着又把解析结果删掉——这套动作在 `file:` 依赖已不存在之后已完全空转。**

**实现要求**：

1. **trash `ci/stubs/neoclaw/`**（AGENTS.md 红线：优先 trash 不 rm）；
2. **同步删除两份 workflow 中的三处 stub 复制步骤**（ci.yml build job / ci.yml test job / release.yml）；
3. **`rm -rf node_modules/neoclaw` 保留**——它不是 stub 的附庸，而是 ext-collectors degrade 断言（期望 neoclaw **不可用**）的必要前提；删掉会让 `checkModuleAvailable` 探测到真实模块（若环境中存在）而改变 degrade 路径。请在实现说明里写明这一保留理由；
4. **验证 CI 仍绿**：删除后 `npm ci` 不得因缺 `file:` 目标而失败（这是本项的核心回归点）；
5. 若发现任何 workflow 仍引用 `ci/stubs/neoclaw`，必须一并清理——以 `grep -rn "neoclaw" .github/workflows/` 结果为准（目标：只剩 `rm -rf node_modules/neoclaw` 与其注释）。

### T3 复核能力层其余 neoclaw 触点
- `src/ext_collectors.ts` 的 `createNeoclawCollectors` / `neoclaw*Collector` + `src/index.ts` 的 re-export：这是**通用 health/coverage/perf 探测型收集器**（`checkModuleAvailable` try-require，缺位即降级），语义上是「监测任意被部署组件的健康」，**不构成向上依赖**（探测失败即降级，不要求 neoclaw 存在）。
- **裁决：保留探测 API，但请复核两点**——① 它是否被默认注册进 `createCrossModuleObserver`（若是，等于默认假设 neoclaw 存在 → 须改为 opt-in）；② 命名是否应泛化（`createNeoclawCollectors` → 保留亦可，作为示例标签）。给出复核结论与处置。

### T4 验证
- 全量测试绿（基线 369 tests）+ typecheck 0；
- `grep neoclaw pi_plugin/ ci/ src/` 结果对照：**只剩探测式收集器 + 词表/测试字面量**，无 BRIDGE_MODULE、无 file: 依赖、无 stub 目录；
- `npm pack --dry-run` 文件数不增（**117 基线**——2026-09-17 实核；原任务书写的 106 为旧值，已订正）。删除 stub 后预期**不增**；若为 117 或更低即为通过。

## 边界

- 不改 `claw-*` 其他仓；不动 `package.json` 的版本面（除非 T2 需要同步 workflow）；
- **不 bump 版本、不 tag、不发布**（发布动作归 Karen；本任务产出「可发布状态」，我 commit）。

— Friday
