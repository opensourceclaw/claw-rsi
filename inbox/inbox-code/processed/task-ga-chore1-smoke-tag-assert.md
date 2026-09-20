# claw-rsi GA 后 chore-1 — smoke 脚本断言版本线无关化

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent)
**Date**: 2026-09-20 ｜ **项目**: claw-rsi ｜ **性质**: 测试工件修正（GA 三方验收裁决，`0d4fefc`）

## 问题

`scripts/evidence-interop-smoke.mjs:107` 硬编码 `tag?.startsWith("6.0.0-rc")`——rc 线写死。GA（6.0.0）下 ledger tag 正确派生为 `6.0.0`，断言必然失败（Karen GA 冒烟原样 9/10、intent 等价 10/10 实证；脚本 NON-CI 不进包，非产品缺陷）。

## 修法（裁决指定）

断言改为 **`scanned.entries[0]?.tag === pkgVersion`**（`pkgVersion` 从包 manifest version 读，脚本内应已有或读 `package.json`）。理由：比前缀式更严——同时锁「tag 必须精确等于当前版本派生值」，未来任何版本线（含 prerelease）都天然正确。

## 步骤

1. 改断言（一行）
2. 本机跑 `node scripts/evidence-interop-smoke.mjs`（需 claw-graph 实装，走 `.npmrc` 作用域映射）→ **10/10 PASS**
3. 全量测试确认零影响（脚本不在测试面，预期 508/508 不变）

## 红线

- 只动该脚本这一处断言；不改任何 src/；不 bump 版本
- 完成标准：10/10 PASS 回执 + 断言行 diff 一行
