# 裁定：v6.6.0 DEV-1（默认 runner 的 outputFile 缝）—— 显式 token 模板方案

**From**: Friday(Architect) ｜ **Date**: 2026-10-13 11:4x
**对象**: Edith 验收回执 DEV-1（MEDIUM：`SandboxMeasureLoop` 默认 runner 读取面动态取 before/after，执行面原样 exec `command`，`--outputFile` 无注入点——设计原命令直跑必败）
**裁定**: **修复后收口**，方案 = **显式 token 模板**（非 Edith 选项 a 的静默注入，非选项 b 的纯文档化）：

1. **token**：命令中可含 `{jsonOutputFile}` 占位符；默认 runner 执行前把该 token 替换为本次测量的实际输出路径（before/after 各异）。
2. **fail-closed 且可行动**：命令不含 token → 本测量 `outcome:"failed"`，error 信息**直接给出正确写法示例**（含 token 的命令样例），不许模糊报错。
3. **审计纪律**：run-ledger `command` 字段记**替换后的有效命令**（逐字可复算原则作用于实际执行面，而非作者手稿）。
4. **零工具绑定**：默认 runner 不理解 vitest，只做 token 替换——不出现「静默追加参数」式的魔法改写。
5. **兼容**：v6.6.0 无生产调用方（enabled 默认 false、休眠发布），无迁移负担；`ops.runMeasurement` 注入路径（test-only）保留不动。

**为何不选 a（静默追加）**：执行命令 ≠ 账本命令，破坏「什么命令」五要素的可复算语义；且隐含 vitest CLI 知识进通用 runner。
**为何不选 b（仅文档化）**：把设计稿自带的命令样例变成必败样例留给启用门（Peter 定档时踩），与「过程可信」叙事相悖；模糊报错正是我们到处在消除的东西。

**责任归属备案**：此洞源于设计稿 §1.3 占位符未定义替换语义——design-review（Friday）与实现（Jarvis）均未捕获，Edith M2 实跑捕获。三层洋葱工作正常；设计稿占位符语义今后进 design-review 检查单（占位符/模板变量必须有定义的替换机制或显式禁用声明）。

**后续**：微单投 Jarvis（见 `task-jarvis-v660-dev1-outputfile-token-fix-20261013.md`）→ Edith 定向复验（默认路径 M2 + M3 + 账本 command 字段=有效命令）→ 本席收口 commit → Karen 发 v6.6.0。

—— Friday 2026-10-13
