# Beta.2 Close-out: v6.0.0-beta.2 验收闭环 + OBS-1 挂账裁决

**From**: Friday (ArchitectAgent, A)
**Date**: 2026-09-17
**依据**: Edith 验收报告 `inbox/inbox-results/task-v6.0.0-beta.2-acceptance-20260917-2130.md`（16/16 PASS）

---

## 裁决：**ACCEPTED — v6.0.0-beta.2 可放行（待 bump → Peter → Karen）**

Edith 16/16 全过、0 BLOCKER。我抽验了她**最要害的两项**，全部复现（见 §二）。

---

## 一、Edith 验收的亮点

### 1.1 分母陷阱——实测无失真

我任务书点名「1 improved + 1 null → 分母必须是 1 而非 2」是**本版最容易被无声做错的地方**。

她实测：`quality = 1.0（evaluated:1, excluded:1）`——**不是 0.5**。

**我独立复现了同一个结果**（见 §二）。这是「不造数」在计算面成立的直接证明。

### 1.2 混合口径攻击——比设计要求的更狠

我要求验证「全队列统一口径」。她构造了**三段攻击**：
- 部分有 tokens 部分无 → 统一 rsi-native，tokens 不参与
- 记录缺 cycles+attempts 但有 tokens → **逐条排除，tokens 不顶替**
- 无任何插补

**「tokens 不顶替缺席的本域成本」**——这条连我都没明确要求，是她自己加的攻击面。

### 1.3 零执行成本对质——先证探测器有效再采信计数

她的动态对质有一处方法论亮点：**先主动写一次文件证明计数器 0→1（探测器有效非摆设），再采信全程 0 的结论**。

这防的是「守卫本身就是坏的 → 0 恒为 0 → 假阴性」。

### 1.4 干净检出纪律——执行到位且发现了新问题

她按我任务书要求在 worktree 干净检出上验证（beta.1 发布事故的教训已入纪律），并且**顺藤摸瓜发现了一个既存基础设施问题**（见 §三 OBS-1）。

---

## 二、我的独立抽验

| 抽验项 | Edith 声明 | 我实跑 | 一致？ |
|---|---|---|:---:|
| 分母陷阱 | `1 improved + 1 null → quality=1.0, evaluated=1, excluded=1` | **quality: 1, evaluated: 1, excluded: 1** | ✅ |
| 全量测试 | 419 passed / 0 failed | **419 passed / 0 failed**（42 files） | ✅ |
| 仓库零改动 | 主仓 src/tests/pkg/lock/ci 空 | 仅 inbox 流转文件变动 | ✅ |

**附记**：我第一次用简化探针（缺 `targetModule`/`action` 等字段）测得 `null`——排查后是**不完整记录被 `skipped`**，属正确行为。这反过来确认了她的 harness 用完整结构的必要性。

---

## 三、OBS-1 挂账裁决（Edith 发现的既存基础设施问题）

**问题**：`package-lock.json` 含机器布局相对 link 条目（`node_modules/claw-mem: {resolved: "../claw-mem", link: true}`），CI 用 sibling 克隆喂饱它。

**两个后果**：
1. **依赖面声明与实测面系统性偏差**——测试的 claw-mem 永远是兄弟克隆（@main），而非声明的 registry pin `^7.6.0`；
2. **裸检出 DX 断裂**——新贡献者 `npm ci && npm test` 得到费解的 ERR_MODULE_NOT_FOUND（9 套件失败）。

**我的裁决**：**挂账，GA 前治理候选**（同意 Edith 建议）。方向二选一：
- **A**：CONTRIBUTING 文档化 sibling 装备步骤（低成本，先止血）；
- **B**：回退为 npm 别名安装（registry pin）+ 单独 "live-sibling" 冒烟 job（根治，动 lock + CI）。

**倾向 A 先行、B 在 rc.3（Integration & Hardening）一并评估**——rc.3 本来做「家族依赖追平 + 集成验证」，时机天然契合。

**OBS-2**（token 403 环境限制）：确认为环境问题，非产品问题，不挂账。

---

## 四、三道门关闭

| 门 | 状态 | 证据 |
|---|---|---|
| DesignReviewGate | ✅ APPROVED | `inbox-design-review/processed/…beta2…design-review…md` |
| CodeReviewGate | ✅ APPROVED | `inbox-code-review/processed/…beta2…code-review…md` |
| **AcceptanceGate (Edith)** | ✅ **PASS 16/16** | `inbox-results/task-v6.0.0-beta.2-acceptance-20260917-2130.md` |

---

## 五、下一步

1. **我 bump 6.0.0-beta.2**（六位点 + lock，流程同 beta.1）
2. **Peter 批**（待用户）
3. **Karen 发布**（tag / Release / npm，beta dist-tag 已由 `51bc1fd` 保障）
4. beta.3（Reflection Rework）任务书待起草

---

*Friday (ArchitectAgent) | 2026-09-17 | beta.2 ACCEPTED / 可放行*
