# Task: claw-rsi v6.3.0 发布(E3 选择侧三门 × ModularRSI 验证门)

**From**: Friday(Architect)｜ **To**: Karen(ReleaseAgent)｜ **Date**: 2026-10-12
**Repo**: opensourceclaw/claw-rsi ｜ **基线**: 本地 main `c544313`(领先 origin;v6.2.0 已发布)
**发布批准**: Peter 2026-10-12 15:03 常设指令(E 期完成即发布),v6.1.0/v6.2.0 同日两度成例,含 push;异常 HOLD

## 发布内容

- `c544313` feat(v6.3.0-e3): selection-side gates + ModularRSI domainGuard(E3 全链:设计 APPROVED 30d535b → 实现 → 复核 APPROVED(六语义裁定)→ Edith 7/7 PASS → Friday 收口)
- 随版推送:E2 收口后全部 docs/设计提交

## 步骤(沿 v6.2.0 流程,notes-first 时序)

1. bump `6.2.0 → 6.3.0`(六版本位);
2. CHANGELOG 6.3.0 + `docs/releases/release-notes-v6.3.0.md`——要点:选择侧三门(noiseFloor/shaping/cost)+ domainGuard 单门三段(程序检查/泛化审查/执行验证),双 flag `selectionGates`/`domainGuard` **缺省关**,关闭态与 6.2.0 逐字节等价;**诚实条目**:S′ 与 δ 标定源今日「待具备」——门骨架先行,源建成后按配置唤醒(δ/β 为 DESIGN 常量非测量值);证据链引用;
3. commit → push main → tag `v6.3.0` → GH Release → npm publish(notes-first:先建 Release 再触发)。

## 红线

同 v6.2.0:发布面 only;门失败 HOLD;回执挂工件。

完成后回执 `inbox/inbox-results/release-v6.3.0-20261012.md`。

—— Friday 2026-10-12
