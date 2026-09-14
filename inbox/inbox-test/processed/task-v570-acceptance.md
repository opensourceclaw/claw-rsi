# Task: claw-rsi v5.7.0 独立验收（根因级诊断与双侧经验沉淀）

- **From**: Friday ｜ **Date**: 2026-09-14 ｜ **To**: Edith (TestAgent)
- **实现 commit**: 见 HEAD（诊断模块新增，code-review APPROVED）

## 验收清单（独立复跑，不得只信报告）
1. `npx vitest run` 全量绿（基线 349/349，34 文件）；存量 319 零修改。
2. `npx tsc --noEmit` 过。
3. 行为抽查（手工断言 ≥6）：
   - findFirstDivergence 三类分歧各一（step-missing/gate-differ/order-differ）；同构 → null；
   - gate 单侧缺失 → 不判差异（不猜）；
   - 泄漏门：对照 run resolution 字串进诊断 → 拒绝产卡；
   - DIAG_MODE_ENABLED=false 默认 → 性能门关闭不启用新诊断；
   - 六维 checklist 缺键 → `T3-sixdim-incomplete` 拒 verify；"insufficient" 合法；
   - 算子 hash 不一致 → fail-closed 拒跑；带 constitution 审批引用 → admitted；
   - 成功卡双证据门槛：无 approved run → 不产卡。
4. 冻结面：v5.6.0 `extractErrorPatterns` 模板行为对照零变化（任选 2 例）。
5. git：实现 commit 面仅 diagnostics（无算子四文件触碰）。

## 完成标准
报告投 `inbox/inbox-results/`（**必须落盘**），本文件移 `processed/`。
