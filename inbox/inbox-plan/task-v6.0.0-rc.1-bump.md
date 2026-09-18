# Task: claw-rsi v6.0.0-rc.1 — Bump

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-18 23:20 ｜ **To**: Friday（自查执行，ArchitectAgent 职责内 bump）
- **对象**: `6.0.0-beta.3` → **`6.0.0-rc.1`**
- **前置链（全闭）**: 设计 APPROVED（C-1~C-4 核验）→ 实现（两更正追认）→ code-review APPROVED（R-1/M-1 闭合）→ Edith 验收 STOP（B7 BLOCKER）→ 修复（`0abfe20`）→ **Edith 复验 PASS（33 面次零 throw、32/32 无回归、482/0、tsc 0、build 0）**

## Bump 面（六处 version + 两 lock，沿 beta.3 已验证的模式）

1. `package.json`: `6.0.0-beta.3` → `6.0.0-rc.1`
2. `package-lock.json`: 两处（root top-level + `packages[""]`）
3. `claw_rsi_plugin/package.json` → 同版本
4. `claw_rsi_plugin/package-lock.json`: 两处
5. 验证：`npx vitest run tests/version-consistency.test.ts` 绿（含 prerelease 序列断言 `6.0.0-rc.1`）；全量 482/0；typecheck 0
6. bump commit（单一 commit，tag 将打在此 commit 上——RELEASE_CHECKLIST O-2 纪律）

## 不做

- 不 tag / 不 publish（tag + GH Release + `npm publish --tag beta` 归 Karen；rc 阶段 dist-tag 策略沿 beta 模式：**latest 不动**）
- release notes **notes-first**：bump 后由 Friday 起草 `RELEASE_NOTES_v6.0.0-rc.1.md`（beta.3 先例：notes 是 tag 前置物）——本任务书含此项
- 不动 README 版本段（README 的 `(v6.0.0-rc.1)` 章节标注已就位）

## Release Notes 要点（起草大纲，Friday 执行）

- 主题：**Governed Meta-Policy Lifecycle**——把元策略当作一等改进对象接入既有治理面；交付价值 = **策略变更无法绕过治理门**
- 内容：π 版本化（内容寻址 id、π⁰ 锚定）、四件套验收门 + 决策表 10 行、诚实性标注（`[not-wired]` 不可关闭）、报告纯函数、门永不抛（含 B7 容器守卫故事：验收 STOP → 最小修复 → 复验 PASS）
- 诚实边界：**#10 admissible 结构性不可达**（阈值未登记即不发明——零自动放行的应然体现）；`[not-wired]` = 本版无任何运行时效果；现状一切策略变更 = requires-human-review
- 英文，对齐 ADR-010；结尾沿 beta.3 的「stated plainly」风格
