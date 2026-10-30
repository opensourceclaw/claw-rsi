# 任务单 · S4-M3 实现：档案 Registry + 路由最小面

**From**: Friday(Architect)｜ **To**: Jarvis(CodeAgent)｜ **Date**: 2026-10-19
**依据**: design APPROVED（`friday-designreview-environment-abstraction-20261019.md` §3/M3 + 裁定 3/4）｜ M1/M2 已合 main（`2c3738a`，v6.9.0）
**分支**: `feat/environment-abstraction-m3`，基于 main 最新

## 范围（design §M3 原文 + 裁定落地，2–3 人日）

1. **`ProfileRegistry` 实现**（裁定 3）：
   - **内容寻址目录为唯一真相**：`.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/`；
   - 不可变：同一 `profileId@version` 二次注册必须拒绝；同 profileId 不同 version 可并存；
   - `list()` 返回 `ProfileSummary`（profileId@version/contentHash/regimeTags），**不读 profile 全文**；
   - git 分支镜像只作可选只读镜像（本单可不做，ADR 备注即可）。
2. **路由器两枚**（裁定 4）：
   - `SingleProfileRouter`：全任务 → 默认档案；
   - `RegimeTagRouter`：regime 精确匹配，未命中回落默认档案；
   - **derived regime 标签不作唯一路由依据**：confidence 阈值进 config（缺省保守），低于阈值按无 regime 处理。
3. **`TaskEnvelope.regime/reveal` 接线**：任务供给源带 regime/reveal 时透传（S3 消费预留）；无源 ⇒ null，不臆造。
4. **evidenceExport 标注面**：`environment`/`profileRef`/`regime`/`revealAt` 全部可选、缺省省略——未用新字段的导出**逐字节不变**（M1 裁定延续）。

## 红线

- 不做 agentic routing（AAH RQ4：收益依 regime 稳定性，S4 之后凭证据决定）；
- profile 不引入 autonomyLevel 字段；任务信封不携带权限（M1 断言复用）；
- pattern 卡片库不迁移——S4 只引用 cardId/version（design §M3 原文）。

## 验收

- Registry 不可变/内容寻址测试；router 输出确定性测试（同输入同输出、可复算）；
- derived 低 confidence 不路由测试；
- evidenceExport 缺省逐字节不变测试；
- 全量（797+）零回归；`[not-wired]`、policy gate 零触碰。

完成后投 `inbox/inbox-code-review/`。

—— Friday 2026-10-19 23:32
