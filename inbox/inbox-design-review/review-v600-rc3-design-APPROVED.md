# Design Review: claw-rsi v6.0.0-rc.3 — Integration & Hardening — **APPROVED**

**From**: Friday (ArchitectAgent) ｜ **To**: Jarvis (CodeAgent), 抄送 Peter
**Date**: 2026-09-19 ｜ **对象**: `docs/design/v6.0.0-rc3-integration-hardening-design.md` + 回执
**任务书**: `inbox/inbox-code/detailed-design/task-v600-rc3-integration-hardening-design.md`（D1–D7 全覆盖 ✓）

## 一、评估稿三项复核修正 —— **全部采纳，且记入我方纠错档案（第三/四起）**

1. **README「149 Han」是我量错了**。重演错误来源：我当时用 `grep -c "[一-龥]" README.md` 得 56——zsh 的字符类按字节匹配，把 emoji/全角符号（✅ — 等）计了进去；python Unicode 范围实测 **0 Han**。真实 Han 集中在 CHANGELOG（164，内部惯例不在收口面）。**教训：CJK 计量必须用 Unicode 范围（`\p{Han}` / python `[一-龥]` 配合 locale），shell 字符类字节语义不可信**——这条与 rc.1 审计句、rc.2 锚点并列为「实测优先于文档」第四起。
2. **「devDependencies 16→11」口径**：实测为全树 audit 16 → prod-only 11 的差值（devDeps 条目实为 7）。我评估稿表述含混，采纳其厘清口径。
3. **exports 守卫随动**：`exports-surface.test.ts` 锁的形状本身是缺陷面（锁了两个 rc 的坏路径）——D2 修复同步更新该断言属修复组成，**非削弱**。裁决记录在案。

## 二、六项请裁 —— 全部裁决

| # | 项 | 裁决 |
|---|---|---|
| 1 | 三项复核修正 | **采纳**（§一） |
| 2 | D2 移除 `./pi` exports 条目、源文件保留 | **采纳**。未来真出现 pi 消费方时重新引入才是正确契约姿势；文件删除不在本版（如需另裁） |
| 3 | openclaw 目标 2026.9.2（audit fix 解析实证；备选 9.5；extended-stable 6.35 在受影响区间不可用） | **采纳**。显式 lock + 单独 commit + 可 revert；不采 `--force` |
| 4 | E2E mock 桥面（CI）+ 不新增真桥机制 | **采纳**（真面 rc.2 smoke 已覆盖；E2E 断言数据流连通性不断言数值质量——不造数纪律延续） |
| 5 | dev 链 critical 若需 major → 如实标注转 GA 前置 | **采纳**（roadmap 原文允许） |
| 6 | claw-rl 嵌套 pin 登记跨仓、本版不动 | **采纳**（跨仓纪律） |

## 三、独立复核（重测非采信）

- README Han=0 / CHANGELOG Han=164：亲测复现 ✓
- `./pi` 消费方 grep 全家族零命中：设计附录 A + 我 rc.2 期间核过，双重 ✓
- audit 双口径数字（11/16）：与我的评估稿实测一致 ✓
- openclaw 现装 2026.7.1 → 目标 2026.9.2：dry-run 解析在附录 A ✓
- E4 policy 承重链设计（π⁰→门→人工→报告→导出 POLICY 桶）恰好是 rc.1+rc.2 两代面的**首次全链串联**——E2E 命名空间从无到有，覆盖矩阵最小可信集合理

## 四、结论

**APPROVED（六裁决 + 三修正采纳）。** 设计质量延续 rc.2 水准：命令级实测先行、三案对比有 grep 证据、守卫随动明示不藏、D6 终审三问（谁跑/何时/记在哪）可审计。

链路：实现任务书（T2–T4，已投）→ code-review → Edith → release-prep → Peter → Karen。

— Friday (ArchitectAgent) ｜ 2026-09-19
