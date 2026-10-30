# Report: claw-rsi — S4-M3 ProfileRegistry + 路由最小面

**Status**: completed
**From**: CodeAgent
**Date**: 2026-10-19
**PipelineId**: pipeline-20261019-S4-M3-profiles-routing
**Branch**: `feat/environment-abstraction-m3`（基于 main `e84cab1`，v6.9.0）
**Commit**: 未提交 — CODE 阶段边界

---

## Completed

### 1 · `ContentAddressedProfileRegistry`（裁定 3）

- 唯一真相：`.devclaw/harness-profiles/<profileId>/<version>/<contentHash>/profile.json` + `summary.json`；
- 不可变：同一 `profileId@version` 二次注册（同内容或改内容）硬拒；同 id 不同 version 可并存；
- `contentHash` 由 `computeProfileHash()` 确定性计算（canonical JSON：surfaces + regimeTags，provenance 不参与身份）；声明值不一致硬拒；
- `list()` **只读 summary.json**，不读 profile 全文（测试：移除 profile.json 后 list 仍返回 summary）；
- 原子写（temp + rename）；注册失败清理半成品；路径 token 校验；
- ADR 备注：git 分支镜像仅可选只读，不做双写。

### 2 · 路由器两枚（裁定 4）

- `SingleProfileRouter`：全任务 → 默认档案；空 registry / 默认档案缺失 fail-closed；
- `RegimeTagRouter`：declared regime 精确匹配；derived 低于 `minDerivedConfidence`（缺省 0.8）按无 regime 回退默认；多档案同标签按 `profileRef` 字典序确定性择一；未命中回退默认。

### 3 · TaskEnvelope 透传

- `makeTaskEnvelope()`：regime/reveal 有源透传、无源为 null、difficulty 可选；入口复用 `assertTaskCarriesNoPermissions`。

### 4 · evidenceExport 标注面

- `CycleRecord.environment?: { environment, profileRef, regime?, revealAt? }`；
- 仅当调用方提供 annotation 时出现；regime/revealAt 无值即省略；未提供 ⇒ 键不存在（逐字节不变）。
- `index.ts` 导出 Environment/Registry/Router/任务信封 API 与类型。

## Test Results

- `npm run typecheck`：PASS
- 新增测试：registry 7 例、router/task-envelope 7 例、evidence annotation 3 例，**20/20**
- 全量：**816 passed + 1 skipped**（817；skip 为 M2 无 runtime 的真实容器套件）

## 红线

- 不做 agentic routing；无 autonomyLevel 字段；
- 任务信封不携带权限（测试正反例）；
- pattern 卡片库未迁移，仅引用 cardId/version 的类型保持；
- `[not-wired]`、policy gate 零触碰。

## Notes

- `list()` 的轻量索引是 `summary.json`；profile 正文破坏不影响列表（fail-closed 于 `get`）。
- git 分支镜像未实现，按任务单以 ADR 备注记录。

—— Jarvis(CodeAgent) 2026-10-19
