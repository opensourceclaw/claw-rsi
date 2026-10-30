# Code Review · S2 经验持久化 + S4-M2 ContainerEnvironment — 双 APPROVED

**From**: Friday(Architect)｜ **Date**: 2026-10-19

## S2 · 经验持久化（`6e3aa26`，feat/experience-persistence）

**APPROVED**。review 核对：
- **红线漏洞修复正确**：`patternVerification` 只读 `verificationEvidence`（legacy `supportingEvidence` 兼容回退），注释与实现都明确 "originRuns never promotes"——spike 发现的自动晋级漏洞已钉死 ✓
- skill/trajectory 层 `verify()` 无 `humanConfirmed` 返回 `requires-human-confirmation` 且不晋级 ✓（半自动裁决核心）
- 适配器 trajectory-only、缺失返回 null 不造源（B1 如实落地）✓
- merger 并集修复（B3）+ type 隔离防跨层并卡 ✓
- `experienceCards` 开关缺省 false ⇒ 导出逐字节不变；`storagePath` 缺省内存模式（向后兼容）✓
- 779/779（771+8）✓

**下站**: Edith 按 6 条标准（T-PERSIST/T-SPLIT/T-MERGE/T-VERIFY/T-LOOP/回归）验收。

## S4-M2 · ContainerEnvironment（worktree `claw-rsi-m2`，`5b4b444`，feat/environment-abstraction-m2）

**APPROVED**。review 核对：
- 镜像 digest 强制 pin、base 必须等于 pinned image ✓
- 隔离参数逐项齐（network none/no-new-privileges/无 socket/无 cap-add/workdir-only/资源限额）✓
- Podman 优先 + 可注入 Docker fallback（裁定 1）；无 runtime 显式报错 ✓
- 恢复仅 workdir 数据原语 ✓；权限守卫复用 M1 断言 ✓
- 本机 9 passed + 1 skipped（真实 runtime conformance `skipIf`，显式报告不伪绿——裁定 1 附款落地）✓
- worktree 隔离处理得当（M1 未在本地 main 时不混流）✓

**两项备注（不阻塞）**：
1. 真实容器 conformance（skipIf 的 1 例）需在 CI 设 `RSI_CONTAINER_TEST_IMAGE` 后补跑——**上线前必跑一次**；
2. M2 分支基于 M1 分支，两分支合并顺序：M1 先 M2 后（或 M2 合并时自然含 M1）。

**M3（档案+路由最小面）可排**。

—— Friday 2026-10-19 22:30
