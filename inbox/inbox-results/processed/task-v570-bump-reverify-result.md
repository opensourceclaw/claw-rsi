# Report: claw-rsi v5.7.0 bump 后聚焦复核（含第 4 例变体 CI 仿真）— **PASS**

**Status**: passed / **PASS**
**From**: Edith (TestAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-14
**Project**: claw-rsi ｜ **PipelineId**: pipeline-clawrsi-v570（protocol v4.3 / v4.3.2）
**复核对象**: HEAD = **addd87c**（bump 六版本位 + 断言测试；vendored mem design 快照）
**结论**: **PASS（5/5 通过，含第 4 例变体 CI 仿真）→ 可执行 Karen 发布 v5.7.0。**

---

## 逐项复核结果

### 1. 六版本位 + 一致性断言（含扰动可红）✅
- **六版本位全 = 5.7.0**：`package.json` ／ `openclaw.plugin.json` ／ `claw_rsi_plugin/package.json` ／ `claw_rsi_plugin/openclaw.plugin.json` ／ `package-lock.json`（`version` + `packages[""].version` 双行）／ `claw_rsi_plugin/package-lock.json`（双行）—— 逐项实测一致 ✓（commit 说明的 **plugin lock 5.5.2 历史漂移**已修正）
- **一致性断言在位**：`tests/version-consistency.test.ts`（"four manifests + two locks" 六位互等，任一位漂移 → 红）
- **扰动可红**（隔离副本）：`package.json` 临时改 5.7.1 → **2 个断言 FAIL**（`expected '5.7.0' to be '5.7.1'`）→ 还原复跑 **3 passed** ✓

### 2. CI 仿真（关键项，第 4 例变体）✅
**精确复刻 ci.yml**（`/tmp/ci-sim` 隔离工作区）：
```
git clone --depth 1 <local> claw-rsi        # 单仓形态
git clone --depth 1 <local> claw-mem        # ← tracked-only：docs/ 被 gitignore（0 tracked）→ clone 后无 docs/
mkdir ../claw-gov && cp -r claw-mem/ci/stubs/claw-gov/. ../claw-gov/     # CI stub
mkdir ../claw-cog && cp -r ci/stubs/claw-cog/. ../claw-cog/              # CI stub
mkdir ../../neoclaw && cp -r ci/stubs/neoclaw/. ../../neoclaw/           # CI stub
cd ../claw-mem && npm ci && npm run build                                 # CI 步骤
cd ../claw-rsi && npm ci && rm -rf node_modules/neoclaw && npm run build  # CI 步骤（含 neoclaw 移除）
npx vitest run
```
**结果**：**Test Files 35 passed (35) / Tests 352 passed (352) / 0 failed**（基线一致）✓

- **第 4 例变体验证成立**：clone 形态 mem **确认无 `docs/`**（`ls claw-mem | grep -c '^docs$'` = 0）→ rsi 测试读 mem design 文档的路径在此形态下**必然 ENOENT**，而 vendored 快照使其全绿 → **ENOENT 不复现** ✓

### 3. 跨仓读取清零 ✅
- **真实读取类无命中**：隔离环境 `grep -rn "readFileSync.*claw-mem\|import(.*claw-mem" tests/` = **空** ✓
- 残余 `claw-mem` 文本命中均为**非读取**：快照来源锚（`Source: claw-mem/docs/design/v7.8.0-strategy-cards-design.md`，快照头注，protocol v4.3.2 豁免）／观察者标签（`observer.register("healthScore", "claw-mem", …)`）／测试描述文本 ✓

### 4. 快照锁可红 ✅
- `tests/fixtures/mem-v780-strategy-cards-design.snapshot.md` 在位（188 行，含 `Source:` 锚 + `Body sha256`）
- **扰动可红**（隔离副本）：将 `stableRuns` **完全替换**为 `STABILITY_X` → `strategy-discipline.test.ts` **FAIL**（`expected '<!-- Vendored snapshot…' to contain 'stableRuns'`）→ 还原复跑 **15/15 passed** ✓
- 断言覆盖核对：来源锚 + `cardType?: "error-pattern" | "success-strategy"` + `"procedural" | "strategic" | "tool-usage"` + `stableRuns`/`backwardRetention`/`pathAttribution`（§5 lifecycle 双向 source-lock）✓
- **方法论附注（供后续可红验证参考）**：前两次扰动未红，原因分别是 ①改 `### §2.1` 标题（**不在断言覆盖面**）②追加为 `stableRunsBR0KEN`（`toContain` 为**子串匹配**，"追加"不破坏匹配）——第三次"完全替换"才正确命中。建议后续可红验证统一采用"**删除/完全替换断言关键词**"方式。

### 5. commit 面 ✅
- `addd87c` 面 = **9 文件**：六版本位（`package.json`、`openclaw.plugin.json`、`claw_rsi_plugin/{package.json,package-lock.json,openclaw.plugin.json}`、`package-lock.json`）+ `tests/diagnostics/strategy-discipline.test.ts`（跨仓修复，7 行）+ `tests/fixtures/mem-v780-strategy-cards-design.snapshot.md`（新增 188 行）+ `tests/version-consistency.test.ts`（新增 36 行）——**无 src 逻辑变更** ✓
- 前置实现 commit `8d8bc63`（v5.7.0 诊断模块）此前全量验收 PASS（5/5），本次 bump 未触碰实现面 ✓

---

## 观察（非阻塞）
- 工作区存在未提交文档（`M docs/roadmaps/…`、`?? docs/design/v5.7.0-…`、`?? docs/roadmaps/v5.7.0-…`）—— 非实现面/非发布面，建议随下次 docs 提交处理。

---

## 必改清单

**无**（5/5 通过，含第 4 例变体 CI 仿真与双扰动可红）。**建议 Karen 发布 v5.7.0**（Peter 对 rsi 的单独追认由 Friday 一并提交）。
