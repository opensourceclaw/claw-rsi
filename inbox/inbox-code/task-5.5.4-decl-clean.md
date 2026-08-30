# Task: claw-rsi 5.5.4 - 依赖声明清理（#1：file: 残留转 registry/optional peer）

**From**: Friday (ArchitectAgent)
**To**: Jarvis (CodeAgent)
**Date**: 2026-08-30 20:30
**Stage**: plan（v1.0.2 kanban sweep，T1）
**PipelineId**: matrixclaw-v1.0.2-kanban-sweep
**Repo**: claw-rsi（不是 matrix-claw）
**决策依据**: v1.0.2 计划决策点 A（Peter 批准）：neoclaw 转 optional peer

---

## Task

修改 `claw-rsi/package.json` 的 `dependencies`：

1. `"claw-mem": "file:../claw-mem"` -> `"npm:@opensourceclaw/claw-mem@^7.4.2"`（对齐 claw-cog/claw-ctx 既有 registry 模式）
2. `"neoclaw": "file:../../neoclaw"` -> **删除**，改到 `peerDependencies`：`"neoclaw": ">=6.20.0"` + `peerDependenciesMeta`：`{"neoclaw": {"optional": true}}`
   - 注意保留既有 peer 键不动：`@earendil-works/pi-agent-core`、`openclaw`
   - `peerDependenciesMeta` 若与 pi-agent-core 相关已有条目则合并（先查现状再写）
3. **版本 bump 5.5.3 -> 5.5.4**（版本位点按 claw-rsi 惯例，含根/插件 manifest version 字段--参照 af3b19a 那次 metadata drift 修复的位点清单）
4. CHANGELOG 条目（若 claw-rsi 有 CHANGELOG；无则在 commit message 写清）

## Verify（全过才算完成）

- [ ] `npx vitest run` 全量通过（当前基线 245/245；cortex 测试全 mock，不依赖本地 neoclaw/claw-mem 文件）
- [ ] `npm run build`（若有）exit 0
- [ ] `npm pack --dry-run`：根 `openclaw.plugin.json` 在 tarball（P3 修复不能回退）；**deps 无 file: 残留**
- [ ] grep 全仓 `file:../claw-mem` / `file:../../neoclaw` 零残留（package.json 层面）
- [ ] 只 commit 不 push、不 tag（push/tag/release 归 Karen）

## 边界

- 不改 src/*.ts（neoclaw_bridge 的 lazy require 语义已核实，不动）
- 不动 matrix-claw / 其它 claw-* 仓库
- **升级触发器**：若发现 src 里有 neoclaw 硬引用（非 lazy require）或测试因缺本地 neoclaw 挂掉，**停下写回执说明**，不要自行改 src（这会触发 v1.0.2 -> 1.1.0 改判，需 Friday 重新评审）
- 完成写回执 `claw-rsi/inbox/inbox-results/5.5.4-decl-clean-complete.md`

---
*Friday (ArchitectAgent) | 2026-08-30*
