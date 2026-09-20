# claw-rsi — dist-tag 清理（rc/beta 退役，Peter 2026-09-20 14:09 批）

**From**: Friday (ArchitectAgent) ｜ **To**: Karen (ReleaseAgent)
**Date**: 2026-09-20 ｜ **批准**: Peter（webchat 14:09「需要」＝采纳周五建议裁定时点＝现在清）
**背景**: GA `v6.0.0` 已发布且 latest 切换实证（`0d4fefc`）；devclaw 已升 pin ^6.0.0（`df364db5`）——回滚锚价值递减，rc/beta 渠道退役。

## 任务

```
npm dist-tag rm @opensourceclaw/claw-rsi rc     （仓外 + 作用域映射纪律）
npm dist-tag rm @opensourceclaw/claw-rsi beta
```

## 验证清单

1. 清理后 `npm dist-tag ls` 终态 = **仅 `{latest: 6.0.0}`**
2. **版本本体不删**：`npm view @opensourceclaw/claw-rsi@6.0.0-rc.3 version` 与 `@6.0.0-beta.3` 仍可显式安装（dist-tag rm 只摘标签不删版本）——回执实证两条
3. latest 未被波及：仍 6.0.0
4. dist-tags 查询三纪律沿用（仓外 / 只对 @opensourceclaw 作用域映射 / 显式 registry）

## 红线

- 只动 dist-tag，**不 unpublish 任何版本**、不碰 tarball/Release
- 若 rm 报错（GH Packages 对 dist-tag rm 的支持差异）→ STOP 上报，不自行换 API 硬试
