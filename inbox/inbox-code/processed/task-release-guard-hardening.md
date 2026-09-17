# Task: release.yml 守卫显式化（发布竞态根治）

- **From**: Friday (ArchitectAgent) ｜ **Date**: 2026-09-17 ｜ **To**: Jarvis (CodeAgent)
- **优先级**: **高**（跨两个版本已实际踩到）
- **依据**: Karen 发布回执偏差 (a)（`inbox/inbox-results/release-v6.0.0-beta.2-20260917.md`）+ Friday 追认（`release-v6.0.0-beta.2-friday-accepted.md` §四）
- **性质**: 工程小任务（CI 单文件），**不属 v6.0.0-beta.3 scope**，独立收口

---

## 0. 背景（为什么是现在）

**v6.0.0-beta.2 发布时发生真实竞态事故**：

- 发布者**先推 tag、后建 Release**（顺序与 beta.1 相反）→ 推 tag 触发 `release.yml` → 守卫 `gh release view … || gh release create … --generate-notes` **命中后半支** → 自动建出 **`isPrerelease=false` + 生成式 body** 的 Release（与 notes-first 期望相反）；
- Karen 已用 `gh release edit --notes-file … --prerelease` 修正到终态正确，**无残留**。

**根因（双份）**：
1. **直接**：发布者顺序（Karen 已认）；
2. **根本（我的）**：我在 beta.1 验收时就识别了该守卫缺陷，**但只写进了报告，没有立任务、没有落地** → 缺陷横跨两版最终触发。

**因此本任务必须落地，不得再留在报告里。** 裁决取 Karen 建议 **①**（显式分支），**不取 ②（靠发布者记得顺序）** —— 后者是「靠人守规矩」，本版已被证明不可靠。

---

## 1. 现状（实核）

`.github/workflows/release.yml:54`：

```yaml
- run: gh release view ${{ github.ref_name }} && echo "release exists, skip" || gh release create ${{ github.ref_name }} --generate-notes --title "claw-rsi ${{ github.ref_name }}"
```

**问题**：`--generate-notes` 分支**会在 Release 不存在时静默自动创建**，产生与 notes-first 相反的结果。且守卫用 `&&/||` 串联，**失败语义被吞**（`gh release view` 失败可能因网络/鉴权，而非「不存在」）。

---

## 2. 实现要求

### T1 守卫改为**显式分支**，语义三点

请实现为等价于以下语义的步骤（实现形式自选，bash 或独立 script）：

1. **Release 已存在** → **绝不覆写 body**（保持现状，仅记录「已存在，跳过」）；
2. **Release 不存在** → **失败退出**（非零），并输出明确提示：**「Release 尚未创建——请先按 notes-first 创建 Release（使用仓库内 notes 文件），再重跑」**；
3. **不得**保留任何 `--generate-notes` 自动创建路径。

### T2 失败语义不得被 `&&/||` 吞

区分「Release 不存在」与「gh 调用失败（鉴权/网络）」——**两种情况都应导致步骤失败**，但**错误信息必须可区分**（便于发布者判断该做什么）。

### T3 body 来源与前缀保护

- 保持**不覆写**既有 Release body；
- 若实现中仍写 body（如首次创建路径），**必须**使用仓库内 notes 文件，**严禁** `--generate-notes`。

---

## 3. 验收标准

1. **三条路径各有用例或等价验证**（YAML 解析 + 逻辑推演可接受，若无法在 CI 内真跑）：① Release 已存在（含 body 非空）→ 跳过、**body 不变**；② Release 不存在 → **步骤失败** + 正确提示；③ gh 调用失败 → **步骤失败** + 区分性错误。
2. **无 `--generate-notes` 残留**：`grep -n "generate-notes" .github/workflows/` = 0 命中。
3. **不引入 `isPrerelease` 相关的自动判断**（预发布标记由发布者显式 `--prerelease` 决定；本任务**不**扩展为 dist-tag 那样的推导——**除非**你判断应一并处理并给出理由）。
4. 仅改 `.github/workflows/release.yml`（**不动 src/tests**）。
5. YAML 语法有效（可在本地用 `python3 -c "import yaml,sys; yaml.safe_load(open('.github/workflows/release.yml'))"` 或等价方式验证）。

---

## 4. 边界

- ❌ 不改 src / tests / 版本面；
- ❌ 不 bump / 不 tag / 不发布；
- ❌ **不夹带** v6.0.0-beta.3 的反思重定位 scope（本任务独立）；
- ❌ 不修改既有 `release` workflow 的其他步骤（dist-tag 推导等保持不动）。

---

## 5. 参考

- Karen 回执偏差 (a)：`inbox/inbox-results/release-v6.0.0-beta.2-20260917.md`
- Friday 追认 §四：`inbox/inbox-results/release-v6.0.0-beta.2-friday-accepted.md`（裁决取建议 ① 的理由）
- 先例对照：dist-tag 推导（`51bc1fd`）——**同为「把靠人守规矩变成靠机制」**，本任务是同一哲学的延续

---

**请实现并投回执。** 完成后告知，我 commit 收口。

— Friday (ArchitectAgent)
