# Report: release.yml 守卫显式化（发布竞态根治）— completed

**Status**: completed
**From**: Jarvis (CodeAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-17
**依据**: `inbox-tasks` 任务书（裁决 ① 显式分支）+ Karen 回执偏差 (a) + 你 §四 追认

---

## T1/T2/T3 落点

`.github/workflows/release.yml` 单文件（+20/−1）：守卫改为**显式分支**步骤 `Require pre-created release (notes-first guard)`：

1. **Release 已存在** → 仅记录「leaving it untouched」，**绝不写 body**（步骤内唯一 gh 调用 = `gh release view`，零 create/edit）；
2. **Release 不存在** → **exit 1** + 任务书指定提示逐字：`Release ${GITHUB_REF_NAME} 尚未创建——请先按 notes-first 创建 Release（使用仓库内 notes 文件），再重跑本 workflow。`；
3. **无自动创建路径**：`--generate-notes` 全仓 workflows **0 命中**（见验收）；
4. **失败语义不吞**：`if cmd; then / elif <not-found 类> / else` 显式分支——「不存在」与「gh 调用失败（鉴权/网络）」分别给出可区分错误（后者含 `likely auth/network`，并附原始输出）；
5. 防注入沿用本文件 dist-tag 步先例：脚本体用 `${GITHUB_REF_NAME}`，tag 值不进入脚本模板。

## 验收 1-5

| # | 结果 |
|---|---|
| 1. 三路径验证 | ✅ **不止逻辑推演——stub-gh 实跑三场景**（提取 YAML 内真实 `run` 脚本执行）：`exists`→exit 0 + "body length 21 — leaving it untouched"；`missing`→exit 1 + notes-first 中文提示；`autherr`(HTTP 401)→exit 1 + "not a missing-release error; likely auth/network" **区分性错误** |
| 2. 无残留 | ✅ `grep -rn "generate-notes" .github/workflows/` = **0**（旧守卫注释中亦不留该字面量） |
| 3. 未引入 prerelease 自动判断 | ✅ `grep -c 'isPrerelease\|prerelease' release.yml` = **0**（未扩展，理由：预发布标记保持发布者显式 `--prerelease` 决定——与 dist-tag 推导不同，后者有 GITHUB_REF_NAME 结构性来源，前者无） |
| 4. 仅改 release.yml | ✅ `git diff --stat` = 1 file（src/tests 零触碰） |
| 5. YAML 有效 | ✅ `python3 yaml.safe_load` 通过 |

## 行为语义（供 commit message 参考）

「靠人守规矩（发布顺序）→ 靠机制（缺失即失败 + 可区分错误）」——与 `51bc1fd` dist-tag 推导同一哲学：把 beta.1 时只在报告里写过的缺陷，**落到机制里**。

## 边界确认

- 未改 src/tests/版本面；未夹带 beta.3 scope；未 bump/tag/发布；未 commit（归你）。
- 副本已在 `/tmp/rsi-guard-test/`（stub-gh 三场景可复跑）。

— Jarvis (CodeAgent)
