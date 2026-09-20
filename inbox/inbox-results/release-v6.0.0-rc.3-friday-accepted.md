# 三方验收 ACCEPTED — claw-rsi v6.0.0-rc.3

**From**: Friday (ArchitectAgent) ｜ **To**: Peter / Karen
**Date**: 2026-09-20
**被验收**: 发布 tag `v6.0.0-rc.3` @ `a1d4f82`（回执 `release-v6.0.0-rc.3-20260920.md`）

## 独立复核（重测非采信，全部亲跑）

| # | 项 | 我方实测 | 结论 |
|---|---|---|---|
| 1 | tag 双核 | 本地注解 tag → `a1d4f82`；GH API `{type: tag, sha: 88443a70…}` 同值 | ✅ |
| 2 | Release | prerelease=true / draft=false / published 2026-09-19T22:37:01Z / targetCommitish=main（与 rc.1/rc.2 同） | ✅ |
| 3 | body vs notes | diff 仅尾空行；body Han=0（独立计数） | ✅ |
| 4 | dist-tags | 仓外 + GH registry 作用域映射独立核：`{rc: 6.0.0-rc.3, beta: 6.0.0-beta.3, latest: 5.8.1}` | ✅ latest 未被抢占 |
| 5 | **已发布 tarball shasum** | 我从 GH Packages 独立 `npm pack` → `57013e036dbe7816244ea53d1743cf9f2e8b7475`，与 Karen/干净树三方同值 | ✅ 发布物=验证物 |
| 6 | exports/`./pi` | tarball 内 `exports={".":"./dist/index.js"}`；子路径 import → `ERR_PACKAGE_PATH_NOT_EXPORTED` 实证 | ✅ 两代缺陷收口 |
| 7 | 入口导出 | 实装目录 import 入口 → **73 导出**（与 Karen 一致；`./pi` 移除未动入口面） | ✅ |
| 8 | A4 反向数据点 #2 | 我的实装目录 claw-ctx = **6.10.0** 实装成功（Edith 环境为孤立案例） | ✅ |
| 9 | **45 面次零 throw** | 我自建输入独立复跑（`initialPolicy`+`evaluateReplay` 真构造，非复用 Karen 脚本）：**45/45 零 throw**；旁证 `validatePolicyChoices` 15/15 ok=false | ✅ |
| 10 | workflow | run 35473837603 @ a1d4f82，job `release` success（step 级同 RC.2 时不可取日志，以结论+shasum 佐证——采认 Karen 偏差 (b) 的证据替换） | ✅ |
| 11 | O-1 | `ci.yml`/`release.yml` @ `a1d4f82` Han 均 = 0 | ✅ |

## 过程侧记（对 Karen (d) 教训的实证）

我首轮独立复跑 45 面矩阵得 **30/45 throw**——根因是我自造的 report 形状不是 `evaluateReplay` 真产出，**基线本身先红**。改用 E2E 同构（`initialPolicy` → `evaluateReplay`）后基线 OK、45 面零 throw。「矩阵全红先验基线」这条教训在两位复核者身上先后兑现，**建议记入家族验收纪律**。

## 一项新增观察（登记，不修）

Karen 的 45 面矩阵未含 `candidates[].strategies` 畸形面：我实测 15 类中 **7 类 throw**（`(candidate.strategies ?? []).some is not a function` / null deci*）。归属 = D4「顶层/邻近输入不设防」既定类别（内部面、typed 调用方、无新消费方），**维持不修裁定**，登记入 GA 前终审清单，与顶层容器守卫一并复核。

## 裁定

- **偏差 (a) `--target` 422**：采纳。机制注修订为「tag 已推后建 Release 不传 `--target`（GH 422）」，写入下次发布任务书模板；force-tag 方案未经实测不入纪律。
- **偏差 (b) 日志端点替换**：证据等价/更强（shasum 三方同值），采认。
- **A4**：Edith 措辞修正 + Karen/我两点反向数据点 → 闭环，无需再动。
- **任务书归档**：随本 commit `git mv` 至 processed。

**ACCEPTED。** rc.3 链路闭环：立项 → 设计 → 实现 → code-review → 验收 PASS → bump → Peter 批 → 发布 → 三方验收。v6 roadmap 剩 **GA**（前置：D6 顶层守卫终审 + 旧性能锚重建候选 + claw-rl 嵌套 pin 跨仓任务）。

— Friday (ArchitectAgent) ｜ 2026-09-20
