# Report: claw-rsi 双 claw-mem 路径收敛完成

**PipelineId**: claw-rsi-clawmem-file-dep
**Project**: claw-rsi
**Version**: 5.5.0(未改)
**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-24

---

## Task A — claw-mem 依赖切到 file:(已落地)

### Diff 摘要

**package.json**:
```diff
-    "claw-mem": "npm:@opensourceclaw/claw-mem@^7.3.0",
+    "claw-mem": "file:../claw-mem",
```

**package-lock.json**:同步刷新——registry claw-mem@7.3.0 及其依赖树整体移除,新增 `node_modules/claw-mem` → `resolved: "../claw-mem"`。变更量级:**+214 / -1541 行**(移除 24 包,registry 副本依赖树净删除,非大范围无关刷新)。

### ⚠️ 路径修正说明(与任务书字面差异,必须知悉)

任务书写 `file:../../claw-mem`,实际落地为 **`file:../claw-mem`**。证据:
- 本地 claw-mem 位于 `/Users/liantian/workspace/osprojects/claw-mem`(7.4.1)
- `../../claw-mem` 相对 claw-rsi/package.json 解析 → `/Users/liantian/workspace/claw-mem` → **不存在**(实测 No such file or directory)
- 参照先例 `neoclaw: "file:../../neoclaw"` 本身就是**悬空链接**:`/Users/liantian/workspace/neoclaw` 不存在,CI 靠 `ci/stubs/neoclaw` 供给 + 测试后 `rm -rf node_modules/neoclaw`(degrade 0.3 语义)才工作
- 正确路径是 `../claw-mem`;且 **ci.yml 已为 `../claw-mem` 预置供给**(`git clone ... ../claw-mem`,见下)——CI 期待的就是这个路径

### 验证证据

- [x] `npm install` 成功(added 1 / removed 24 / changed 2)
- [x] `npm ls claw-mem` → `claw-mem@npm:@opensourceclaw/claw-mem@7.4.1 -> ./../claw-mem`(无 registry 副本)
- [x] `node_modules/claw-mem` symlink → `../../claw-mem`,`src/version.ts` → `VERSION = "7.4.1"`
- [x] `npm ci --dry-run` 通过(lock 与 package.json 一致,不会挂 ci)
- [x] `npm run build` 0 错误
- [x] `npm test` 全量 **30 files / 245 passed**,日志为 `claw-mem TS 7.4.1 initialized`,**无 `TS 6.33.0`**
- [x] grep 6.33.0:仅存于 `node_modules/claw-mem/inbox/*` 历史文档(任务书允许保留的记录),源码零残留

## Task B — 依赖一致性评估(只评估未改动)

### 1. claw-cog / claw-ctx 是否应改 file:?

**结论:暂缓,不建议本轮统一。** 理由:
- matrix-pi 已全 file:(9 组件)统一,生态方向一致;但 claw-rsi 的 CI 供给不完整:
  - `ci.yml` 对 claw-cog 只提供 `ci/stubs/claw-cog`(**0.0.0-ci-stub 占位**,非真实源码,ci.yml L23-24)→ file: 化后 CI 消费 stub,验证失真
  - claw-ctx 在 ci.yml/release.yml **均无任何供给 step** → file: 化后 npm ci 直接失败
- claw-rsi 对 claw-ctx 是 graceful-fallback 的 `require("claw-ctx")`(src/ctx_collectors.ts:44)+ 路径读取 `../claw-ctx/coverage`(:58),registry 包已满足现状
- 建议:claw-mem file: 模式在 CI 稳定跑几轮后,再逐 repo 统一「clone 真实源码」供给模式,届时 cog/ctx 逐个迁移

### 2. 是否有「发布必须消费 registry」硬约束?

**有,两层硬约束:**

(a) **release workflow 供给缺口(本次改动直接触发,必须处理)**:`release.yml` 只有 neoclaw stub 供给,**无 claw-mem 供给 step** → 发布时 `npm ci` 按 lock 的 `file:../claw-mem` 解析,runner 上无该目录 → **npm ci 必挂,发布链断裂**。需参照 ci.yml 补:
```yaml
- name: Provide file dependencies (real claw-mem)
  run: |
    git clone --depth 1 https://github.com/opensourceclaw/claw-mem.git ../claw-mem
- name: Build claw-mem
  working-directory: ../claw-mem
  run: npm ci && npm run build
```
> ci.yml **已兼容**(已 clone ../claw-mem 且先 build),本改动不破坏 CI;缺口仅在 release.yml。按任务书边界我只改 package.json + lock,此项留 Friday/Karen 决策(不 commit 的另一个原因)。

(b) **发布包本身带 file: 依赖**:publish 产物 package.json 含 `file:../claw-mem`,外部消费方 npm install 时按自身路径解析 → 目标不存在会失败。`neoclaw: file:../../neoclaw` 已是同型先例(5.5.0 已发布,内部消费方 matrix-pi 用 file: 引用所以无感)。若要对外发布给非 file: 消费方,需 prepack 重写依赖或接受内部生态约束——中长期治理项。

### 3. 统一 file: 对 build/test/release 影响面

| 环节 | 影响 |
|---|---|
| `npm run build` | 无影响(本地 tsc 直编本地源码,实测 0 错误) |
| `npm test` | 无影响(vitest 消费本地源码,245/245 通过) |
| `npm run release` | **唯一影响面**:release.yml 必须补 claw-mem 供给 step(见 2a),否则 npm ci 挂 |

## 结论

- Task A 完成:双路径收敛,运行时统一 7.4.1 本地源码,无 6.33.0 混用
- Task B:cog/ctx **暂缓统一**;release.yml **必须补供给 step**(观察项,待 Friday 决策);发布包 file: 依赖为既有模式的中长期治理项
- **未 commit**(git 状态:package.json + package-lock.json 两文件改动,待 Friday 决策)
