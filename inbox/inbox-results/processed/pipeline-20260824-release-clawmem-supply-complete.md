# Report: release.yml 补 claw-mem 供给 + 提交 file: 依赖收敛完成

**PipelineId**: claw-rsi-release-clawmem-supply
**Project**: claw-rsi
**Version**: 5.5.0(未改)
**Status**: completed
**From**: CodeAgent (Jarvis)
**Date**: 2026-08-24

---

## Task A — release.yml 补 claw-mem 供给 step

### Diff

```diff
       - name: Provide file dependency stubs (neoclaw)
+      - name: Provide file dependencies (real claw-mem)
+        run: |
+          git clone --depth 1 https://github.com/opensourceclaw/claw-mem.git ../claw-mem
+      - name: Build claw-mem (static import target)
+        working-directory: ../claw-mem
+        run: npm ci && npm run build
+      - name: Provide file dependency stubs (neoclaw)
         run: |
           mkdir -p ../../neoclaw
           cp -r ci/stubs/neoclaw/. ../../neoclaw/
       - run: npm ci
```

**插入位置说明**:claw-mem 供给插在 neoclaw stub step **之前**(与 ci.yml 顺序对齐:real 依赖在前,stubs 在后)。release.yml 与 ci.yml 的 job 结构一致(checkout → setup-node → 供给 → npm ci),`../claw-mem` 相对 runner 的 repo checkout 解析,与 ci.yml 完全相同,无结构差异需适配。

## Task B — 合并 commit

**commit sha**: `df095ad`

**message**:
```
fix(ci)+deps(claw-mem): converge claw-mem to file:../claw-mem + supply it in release.yml

- deps: claw-mem npm:@opensourceclaw/claw-mem@^7.3.0 → file:../claw-mem (unify local 7.4.1, kill dual-path 6.33.0)
- ci: release.yml add claw-mem clone+build supply step (fix npm ci link resolution during publish)
```

**包含文件(3 个)**:
- `.github/workflows/release.yml`(+6)
- `package.json`(+1/-1)
- `package-lock.json`(+213/-1540,registry claw-mem 依赖树净删)

**未 push**(main 本地领先 origin 1 commit)。

## Verification Criteria

- [x] release.yml 含 claw-mem `git clone ../claw-mem` + build 供给
- [x] `npm ci --dry-run` 通过(lock 与 package.json 一致)
- [x] `npm run build` 0 错误
- [x] `npm test` 全量 30 files / **245 passed**,无回归
- [x] git commit 已建(一个 commit 含 release.yml + package.json + package-lock.json),**未 push**
- [x] 未碰 src/*、未碰版本号

## Notes

- git 状态干净(仅 inbox 未跟踪文件,按协议不入 git)
- 待 Friday:push + 后续 release 环节验证(claw-mem clone 供给在真实 runner 的行为)
