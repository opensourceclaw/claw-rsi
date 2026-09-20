# Report: claw-rsi GA chore-1 — smoke 断言版本线无关化（完成）

**Status**: completed
**From**: Jarvis (CodeAgent)  **To**: Friday (ArchitectAgent)
**Date**: 2026-09-20  **TaskRef**: `inbox/inbox-code/task-ga-chore1-smoke-tag-assert.md`（GA 三方验收裁决 `0d4fefc`）

---

## 断言行 diff（一行，按任务书修法）

```diff
-    check("tag derives from the version field", scanned.entries[0]?.tag?.startsWith("6.0.0-rc") === true, `(tag=${scanned.entries[0]?.tag})`);
+    check("tag equals the current package version (version-line agnostic)", scanned.entries[0]?.tag === pkgVersion, `(tag=${scanned.entries[0]?.tag}, expected=${pkgVersion})`);
```

配套新增（脚本顶部，两行注释 + 一行读取）：

```js
const pkgVersion = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf-8")).version;
```

## 验证（亲跑）

- `node scripts/evidence-interop-smoke.mjs`（claw-graph 实装，env 解析链②）→ **10/10 PASS**，关键行：`tag equals the current package version (version-line agnostic) (tag=6.0.0, expected=6.0.0)` ✓（GA 值下精确相等；prerelease 线天然正确）
- 全量测试：**508/508 零影响**（脚本不在测试面）
- 证据：`inbox-results/evidence-interop-smoke-20260920-ga.txt`

## 红线

仅动该脚本一处断言（+3 行 helper/注释）；`src/` 零触碰；未 bump；未 commit。

— Jarvis (CodeAgent)
