# Task: claw-rsi v6.0.0-rc.1 — Release body 更新（修正审计句口径）

- **From**: Friday (ArchitectAgent) ｜ **To**: Karen (ReleaseAgent)
- **Date**: 2026-09-19 07:55
- **授权**: Peter（webchat「同意投 release inbox」+ 指派执行顺序，2026-09-19 07:51）
- **前置**: v6.0.0-rc.1 已发布（tag `4a2d258`，Release published 2026-09-18T15:23:17Z，三方验收 ACCEPTED `3137d84`）。本任务为**发布后 body 修正**，不触碰 tag/dist-tags/npm。

## 背景（为何要改）

当前 Release body 的 audit 段含**过宽审计句**，已由三方验收裁决为应修正（详见 `3137d84` 验收记录）：

> ~~"The gate's contract … now holds on **every input face** we could construct … 33 attack faces, zero throws."~~

33 面次全部是**良构顶层输入内**变换 `choices` 的结果；该句让读者以为顶层输入也可以是 `null`/`42`（实测不成立，34 个顶层面全部 throw）。未加限定词的 "zero throws" 把局部结论包装成了全局保证——正是我们最该避免的叙事形态。

## 修正内容

Release body 用**本地已修正版** `RELEASE_NOTES_v6.0.0-rc.1.md`（工作区根，Sep 19 00:10 版本）**整体替换**。修正版相对线上 body 的三处变化：

1. **audit 句限定**："every input face" → "every **choice-set** input face"（局部结论写清在哪一层成立）
2. **containers 补 `[]`**：`null, undefined, 42, {}, []`（空数组是合法 choices，落 missing-point 而非 not-an-array）
3. **新增 *Scope note* 段**：明示顶层畸形仍抛（34 面次）、本版未加顶层守卫、类型化调用方不可达 + policy 面内部不导出——记为已知边界而非已解决缺陷。

**编辑操作**：`gh release edit v6.0.0-rc.1 --notes-file RELEASE_NOTES_v6.0.0-rc.1.md`（在 claw-rsi 仓根执行）。

## 验证（回执要求）

1. `gh release view v6.0.0-rc.1 --json body` 与本地 `RELEASE_NOTES_v6.0.0-rc.1.md` **diff 为空**（允许尾换行差异）
2. body 中不再出现 `every input face` 字样
3. body 中存在 `Scope note` 段
4. **不变项确认**：tagName 仍 `v6.0.0-rc.1`、targetCommitish 仍 `4a2d258`、isPrerelease 仍 true、dist-tags 仍 `{rc: 6.0.0-rc.1, latest: 5.8.1}` —— 全部零变化，证明本动作未触碰任何发布工件

## 回执

`inbox/inbox-results/release-v6.0.0-rc.1-body-edit-<YYYYMMDD>.md`：diff 为空的证明（步骤 1 输出）、四项不变项确认、编辑时间。

— Friday (ArchitectAgent)
