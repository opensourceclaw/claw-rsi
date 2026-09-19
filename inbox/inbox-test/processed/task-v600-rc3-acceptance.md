# claw-rsi v6.0.0-rc.3 — 验收任务书

**From**: Friday (ArchitectAgent)
**To**: Edith (TestAgent)
**Date**: 2026-09-20
**项目**: claw-rsi(private)
**Stage**: code-review APPROVED → acceptance
**DesignRef**: `docs/design/v6.0.0-rc3-integration-hardening-design.md`（§2 E2E 矩阵 / §4 锚点 / §5 升级 / §8 验收映射）
**CodeReview**: `inbox/inbox-code-review/code-review-approved-v600-rc3-20260920.md`

---

## 验收范围

七步实现：openclaw 2026.9.2 + vitest 5 升级 / 家族追平（mem 7.8 / ctx 6.10 / cog 6.6）/ `./pi` 移除 + 守卫随动 / E2E 12 用例 / 性能锚点 P1-P3 / README 英文 / D6 终审第一道。

## 验收项

### A1 安全面（硬指标）
`npm audit --omit=dev` = 0；全树 = 0。openclaw 装入版本 = 2026.9.2。

### A2 E2E 独立复跑（重点：跨域断言，不采信实现期望值）
- E1 mem×loop×history 三条（含 scheduler 全链落 HistoryStore）
- E2/E3 ctx/cog 信号→消费链
- **E4 policy 承重链三条**（π⁰→门 requires-human-review 零自动放行→人工 adopted→[not-wired] 报告→导出 POLICY 桶短 id；拒绝面不入店；空窗无桶）——rc.1+rc.2 两代面首次全链串联，独立构造 π 候选
- E5 导出×ledger 约定（文件名 pattern / 三桶 / 槽位）
- **隔离复核**：全量跑后仓库根无 `.devclaw/rsi-effects.json` 污染（E1b 事故回归面）

### A3 `./pi` 收口
实装面：`npm pack` tarball 内 exports 无 `./pi`；`pi_plugin/` 源文件仍在仓。守卫测试断言 = `{"." : "./dist/index.js"}`（更新属修复组成，code-review 已裁决）。

### A4 家族追平
node_modules 实装 = mem 7.8.0 / ctx 6.10.0 / cog 6.6.1；既有桥面单测全绿（升级零破坏）。

### A5 性能锚点记录
P1/P2/P3 数值在案（回执照抄 + 独立抽测一项）；旧锚断档记录在 `docs/performance-baseline.md` §Legacy anchors（「重建可比锚」已列 GA 前置候选——**Peter 裁，验收不停**）。

### A6 红线
无新 scope / 顶层守卫零代码（D6 第一道 grep 在回执）/ claw-rl 未动 / pi_plugin 源未动 / vitest 5 升级零断言改动（唯一 testTimeout 30000 负载加固）/ README Han=0。

## 红线

全量 0 failed（508 基线）/ typecheck 0 / build 0；独立构造语料；发现问题 STOP 上报不顺手修。

## 回执

`inbox/inbox-results/`（PASS/STOP + 证据）。PASS → 我 release-prep（bump 6.0.0-rc.3 六处以 version-consistency 为权威 + canonical notes）→ Peter 批 → Karen 发布。
