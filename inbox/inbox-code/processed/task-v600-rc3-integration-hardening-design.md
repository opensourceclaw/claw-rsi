# claw-rsi v6.0.0-rc.3 — detailed-design 任务书(T1)

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-09-19
**项目**: claw-rsi(private)
**Stage**: 立项 APPROVED（Peter 23:39）→ detailed-design
**PlanRef**: `docs/roadmaps/v6.0.0-rc3-integration-hardening-plan.md`（评估稿含实测盘点表）

---

## 任务

产出 `docs/design/v6.0.0-rc3-integration-hardening-design.md`（家族格式；只写设计，零代码）。主题：**Integration & Hardening**——家族追平 + 集成 E2E + 性能锚点 + 文档英文收口 + 安全审计归零。**无新 scope，只修缺陷与集成**（roadmap §4 纪律）。

## 评估稿实测盘点（勘察已给，设计期复核）

- 家族 pin：mem `^7.6.0`（7.8.0 可达）、ctx `^6.6.1`（6.10.0）、cog `^6.5.0`（6.6.1）——追平模式沿 devclaw v10 rc.3 先例（逐仓独立 commit + 全量测试守卫，lock 显式记录不裸 update）
- audit：`--omit=dev` 11 vulns 全经 `openclaw` 单点（`@hono/node-server`/`@openclaw/fs-safe`/`brace-expansion`/`fast-uri`/`hono`/`ip-address` 等，fixAvailable 全 True）
- README 版本 3.0.0 陈旧 + 149 Han；`docs/performance-baseline.md` 旧基线在位
- `./pi` exports 指向 `./pi_plugin/index.ts`（实装包 ERR_MODULE_NOT_FOUND，rc.1/rc.2 同型）

## 必须裁决（实证）

- **D1 E2E 边界**：三域集成 E2E 的断言面（真实桥 vs mock 桥——CI 无凭据约束同 rc.2）；E2E 命名空间（新目录 or 既有 tests/ 内 describe 分组）；覆盖矩阵（mem/ctx/cog 桥 × loop × policy 生命周期）最小可信集
- **D2 `./pi` 修法**：指向 dist 构建产物 vs 从 exports 移除 vs pi_plugin 构建面补齐。**先 grep 全家族消费方**（谁真在 import `claw-rsi/pi`）再裁——无消费方则移除最干净
- **D3 性能锚点集**：新增面锚点（policy 四件套求值耗时、cycle-evidence 组装/写盘、真包 import smoke 计时）+ 抽样旧锚；基线文档增量格式
- **D4 openclaw 升级面**：目标版本、升级后全量守卫、失败回退预案（如实标注转 GA 前置）；devDependencies 16→11 差异面（tsc/vitest 链）一并升
- **D5 README 重写范围**：v6 现状（6.0.0-rc.2 实况、policy/interop 面简介、快速入门）；ADR-010 合规
- **D6 顶层守卫终态**：评估稿已复核无新消费方——设计里记明「GA 前终审」流程（谁跑最后一次 grep、记录在哪）
- **D7 版本收尾**：六处版本位（rc.2 教训：以 version-consistency 测试为权威清单）+ canonical notes 命名

## family 参考

- devclaw v10 rc.3 家族追平先例（commit 48ce9a84：逐 pin + 全量守卫 + regressionDeclaration 显式空）
- 本仓 rc.1/rc.2 设计（G-3 内部面纪律 / NON-CI smoke / 降级即被测）
- 头 PlanRef；状态「待 Friday design-review」；尾版本正位 + Jarvis 签名

完成后投 inbox-design-review。
