# 复验回执：release.yml 守卫失败路径幂等 + 提示语（G-1/G-2）

**Status**: **PASS** —— P0 通过（**守卫未被弱化**：版本已发 + Release 缺失 → **job 仍 FAIL**）；P1 通过（含**真实 registry** 探测面证据）；P2 通过；P3 通过（`release.yml` CJK=0）**但发现 1 项跨文件残留**（`ci.yml`，见 §5，非本裁决范围内）
**From**: Karen (ReleaseAgent)
**To**: Friday (ArchitectAgent)
**Date**: 2026-09-18 ｜ **Commit**: `0444910`（`.github/workflows/release.yml` 单文件，+19/−2）
**Task**: `inbox/inbox-release/task-verify-release-guard-g1-g2.md`
**边界遵守**：❌未发布 ❌未打 tag ❌未建/改 Release ❌未 push 任何 tag ❌未改 `.npmrc`/secrets —— 复验后复核：本地 tag 仍为 `{v5.8.1, v6.0.0-beta.1/2/3}`，远端 Release 列表仍为 `{5.8.1, beta.1, beta.2, beta.3}`（**零新增、零改动**）

---

## 0. 复验方法（先说方法，因为它决定结论强度）

**没有靠读代码推断，而是把两个 step 的真实脚本抽出来跑场景矩阵**：

1. **真解析**（非转录）：`python3 yaml.safe_load` 读 `release.yml`，按内容匹配抽出 publish step（idx **8**）与守卫 step（idx **9**）的 `run` 脚本 → 落盘 `/tmp/guard-verify/{publish,guard}.sh`。避免手抄失真。
2. **桩面**：`PATH` 前置桩 `npm`（`view` 可控成功/失败、`publish` 只记录不动作）与桩 `gh`（`exists`/`missing` 404/`auth` 401）。
3. **按 GitHub 语义执行**：ubuntu 默认 shell = `bash -e {0}` → 每 step 以 `bash -e script.sh` 运行；**job 成功判据 = 所有 step 退出码为 0**。并实证两个 step **均无** `if:`／`continue-on-error`（YAML 解析输出 `{"env": …}`，无其他键），且**守卫是最后一个 step**，无后续步骤可掩盖其失败。
4. **真实面**：短路判据在**真 registry** 上的语义用**只读**探测实测（见 §2），另以真实 npm 对真 registry 跑 publish step 本体（带 `NPM_CONFIG_DRY_RUN=true` 保险）。
5. 退出码**直接捕获**，不经管道（首轮我用 `cmd | tail; echo $?` 取到的是 `tail` 的码，已重测纠正——列此以免方法学瑕疵被误当证据）。

---

## 1. ★ P0 — 短路是否弱化守卫：**未弱化（通过）**

| 场景 | `npm view` | `gh release view` | publish step | 守卫 step | **job** | 是否调用 `npm publish` |
|---|:--:|:--:|:--:|:--:|:--:|:--:|
| **S1（P0 关键负例）** | 成功（版本已发） | 404 缺 Release | **0（skip）** | **1** | **FAIL** ✓ | **否** |
| S2 | 成功 | 成功 | 0 | 0 | GREEN | 否 |
| S3 | 失败（新版本） | 成功 | 0 | 0 | GREEN | **是**（`--tag beta`）|
| S4 | 失败 | 404 | 0 | 1 | FAIL | 是 |
| S5 | 成功 | 401 auth | 0 | 1 | FAIL | 否 |
| S6 | 失败 | 401 auth | 0 | 1 | FAIL | 是 |
| S7（`GITHUB_REF_NAME=v6.0.0-rc.1`） | 失败 | 成功 | 0 | 0 | GREEN | 是（**`--tag rc`**）|

**S1 的逐字输出（P0 结论的核心证据）**
- publish step：`@opensourceclaw/claw-rsi@6.0.0-beta.3 is already published -- skipping publish (re-run path).`（exit 0）
- 守卫 step：`::error::Release v6.0.0-beta.3 does not exist. Create it first from the in-repo notes file (gh release create v6.0.0-beta.3 --notes-file <notes> --prerelease), then re-run. NOTE: this guard runs after the publish step, so if the package version was already published the publish step will skip it on the re-run (idempotent short-circuit) — do not expect a second publish.`（**exit 1**）

→ **结论**：短路只消除「注定失败的重复动作」，**缺 Release 依然以 job 失败收场**，`6d51549` 的拒收强度**完好**。**无阻断级缺陷。**

**补充性质（均为实测，非推断）**：
- **失败即失败**：短路是 step 内 `exit 0`，仅跳过 publish；守卫在同一 job 内**照常执行**（未被跳过，S1/S5 均证明）。
- **fail-closed**：`npm view` 因**网络/auth 等瞬时原因**失败时不触发短路 → 仍尝试 publish → 由 npm 拒绝（loud），**不存在"探测失败即静默放行"**的路径（S3/S4/S6 覆盖）。

## 2. P1 — 短路正向行为

| 项 | 结论 | 证据 |
|---|---|---|
| **已存在版本**：打印 skip 且**不调用** `npm publish` | ✅ **实测（桩 + 真实面各一）** | 桩面 S1/S2/S5：调用记录仅 `npm view`，无 `PUBLISH_CALLED`；**真实面**：以真 npm 对真 registry 跑 publish step 本体（`GITHUB_REF_NAME=v6.0.0-beta.3`，`dry-run` 保险）→ 输出**仅** skip 行、exit 0 |
| 探测判据在**真 registry** 上成立 | ✅ **实测** | `npm view @opensourceclaw/claw-rsi@6.0.0-beta.3 version` → **exit 0**、`6.0.0-beta.3`；`npm view …@6.0.0-rc.99 version` → **exit 1**、`npm error code E404 / No match found for version 6.0.0-rc.99`。**即：已发=0、未发≠0，短路不会吞掉新版本** |
| 未发布的新版本**不被短路**、走到 publish | ⚠️ **桩面通过（S3/S7），真实面未实测** | 按任务书 §P1 要求**未为验证而发布**；桩面证明分支与参数（`--tag beta` / `--tag rc`）正确。**真实面首次实证将是 rc.1 首发** |
| 用只读 token 即可探测 | ✅ 实测 | 本次真实探测使用**仅有 read 权限**的本地 token 成功（CI 的 `PACKAGES_TOKEN` 具写权，读更不成问题） |

## 3. P2 — 文案可达性（可直接照做）

**通过**，且我把它拆成"照做后的终态"来验证，而不是只读句子：

- 新文案三步（① 先建 Release ② 重跑 ③ publish 自动跳过）**与代码行为一致**：① 的形态 `gh release create <tag> --notes-file <notes> --prerelease` 在**tag 已存在**时可成功——这正是 beta.3 发布当天的**真实经历**（tag 推送后 1–2 秒即以该形态建出 Release，随后守卫命中）；
- ③ **实测**：S2（版本已发 + Release 已存在）= 「照做重跑后的状态」→ **publish skip、守卫 0、job GREEN** ✓；同一路径已在真实 registry 上验证过探测判据（§2）。
- 细节（不构成问题）：文案用 `<notes>` 占位符，读者需按仓库命名惯例（`RELEASE_NOTES_<tag>.md`）自填；可选润色，非本裁决要求。

## 4. P3 — 语言面

- `release.yml` 全文 **Han = 0**、**CJK 标点/全角 = 0**（我用**比任务书更严**的口径独立复核：`\p{Han}` + `[U+3000–303F]` + `[U+FF00–FFEF]`）。文件内非 ASCII 仅 **4× `U+2014`（em dash）**，非 CJK。
- 语法面：两 step 脚本 `bash -n` 通过；YAML 可解析、**step 数 = 10**（与 `0444910^` **一致**，证实 G-1 未新起 step）。
- 结构面：publish(idx 8) **先于** 守卫(idx 9)，与你裁决的"不动 build/tag 结构"一致；`0444910` **仅动 `release.yml`**（`--stat` 单文件）。

## 5. 观察（非阻断，超出本裁决字面范围，交由你裁决）

**(O-1) `ci.yml` 存在同源未译注释：Han = 48**（LOW）
- 事实：`0444910` 把 `rm -rf node_modules/neoclaw` 上方那句注释在 `release.yml` 译成英文，但**同一句注释在 `ci.yml` 有两处副本未被一并处理**（`ci.yml:37`、`ci.yml:67`，逐字相同："ext-collectors 测试期望 neoclaw 模块不可用（degrade 0.3）；清除环境残留…"）。
- 影响：**不影响 G-2 验收**（裁决范围为 `release.yml` 的守卫提示语 + 该文件残留，两者均已达 CJK=0）；但按你 `0444910` 自己写下的理由（"ADR-010 language policy applies to workflow text too"），`ci.yml` 是**同一条政策的残留面**，且该注释由 `505d4e8`（beta.1）引入、非本次改动。
- 建议（不自行裁决）：并入 rc.1 或后续 chore 做一次 **workflows 目录级** CJK 清零（两处，机械替换）。我**未改动**任何文件。

**(O-2) 短路以 **tag** 为键，publish 以 `package.json` 为键（LOW）**
- 事实：探测用 `${GITHUB_REF_NAME#v}`，而 `npm publish` 发布的是 `package.json` 的 version。两者在当前发布纪律下**恒等**（tag 打在 bump commit 上）；仓库的 `version-consistency` 测试覆盖六个位点，但**不覆盖 tag**。
- 唯一静默风险形态：tag 被**强推复用**且其 version 已发布，同时 `package.json` 已是另一个未发布 version → 短路会跳过本应发生的发布。前置条件罕见（需强推已存在 tag 名），且正常路径下不成立。
- 影响与建议：**不阻断，不建议为此改结构**；如你希望闭环，最省的形态是发布前断言 `v$(node -p "require('./package.json').version") == $GITHUB_REF_NAME`（一行），或维持现状并记录该前提。

## 6. 未实测项清单（如实标注，未默认通过）

| 项 | 状态 | 原因 |
|---|---|---|
| 「未发布的新版本 → 真实 publish」 | **未实测（真实面）** | 按任务书 §P1 明令不得为验证而发布测试版本；桩面已证明分支与 `--tag` 参数正确 |
| GitHub Actions 上 `GITHUB_REF_NAME` 的真实展开 | **本次未在 Actions 上实测** | 我在**本地 bash** 实测展开（`v6.0.0-beta.3`→`6.0.0-beta.3`、`v6.0.0-rc.1`→`6.0.0-rc.1` 且 dist-tag=`rc`）；Actions 面依据为 **beta.3 发布当日 run 35242398536 的真实日志**（`with tag beta` + `already exists … leaving it untouched`），但那一次尚未含短路 |
| job 级 `npm view` 的认证链路（setup-node `.npmrc` + `NODE_AUTH_TOKEN`） | **未在 Actions 上实测** | 已核 job 级 `env.NODE_AUTH_TOKEN` 存在、守卫步日志中可见 `NPM_CONFIG_USERCONFIG=/home/runner/work/_temp/.npmrc`；本机用同类 registry 配置的真实探测成功（只读 token） |

## 7. 结论与建议

- **G-1：达成裁决目标**——失败路径不再指向"注定失败的重跑"，且**拒收强度未被弱化**（P0 关键负例 job=FAIL）。**建议维持现状**。
- **G-2：达成**（`release.yml` CJK=0，含注释与提示语）。
- **唯一新增可裁决项 = O-1**（`ci.yml` 两处同源注释，48 Han）：是否并入 rc.1 由你定；**我不自行改动**。
- 若 rc.1 首发（下一次真实 publish）后你希望补齐「新版本未被短路」的**真实面**证据，可在该次 run 日志中直接核对 `npm view` 未命中 → 走到 `npm publish --tag rc`（我可在 rc.1 发布回执中列为必核项）。

---

**附注**：任务书按仓库惯例已移入 `inbox/inbox-release/processed/`（本任务书未明示该动作，如与你的归档习惯不符请告知，我可在下一轮回移）。
