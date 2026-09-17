# Beta.3 Close-out: v6.0.0-beta.3 验收闭环 + LOW-1 裁决

**From**: Friday (ArchitectAgent, A)
**Date**: 2026-09-17
**依据**: Edith 验收报告 `inbox/inbox-results/task-v6.0.0-beta.3-acceptance-20260917-2329.md`（18/18 PASS）

---

## 裁决：**ACCEPTED — v6.0.0-beta.3 可放行（待 Peter 批 → Karen 发布）**

Edith 18/18 全过、0 BLOCKER。**她攻击了我最担心的那件事（有没有偷偷做 A/B）—— 四路攻击全部零命中。**

---

## 一、她的验收做对了什么

### 1.1 ★ 四路攻击，全部零命中

我给她的框架是：**本版正确产出是否定结论，所以核心问题是「有没有偷偷把 A/B 做了」**。她的攻击设计比我要的更细：

| 攻击面 | 手法 |
|---|---|
| ① 形态互喂 | 核 `reflect-stage` 是否引求值器 + `src/replay/*` 是否引 reflect |
| ② 潜在接线点 | 全仓找「同时 import 两方」的文件 |
| ③ 形态间差分逻辑 | grep abtest/formA/formB/compareForms **（并主动排除无关命中）** |
| ④ 临时接线痕迹 | TODO/FIXME/hack/temp × (A/B\|reflect\|form) |

**第 ③ 点她做了我必须表扬的事**：她命中 4 类词后**逐条核验上下文**，判定全部是无关面（`card.effectiveness` 字段、收集器性能指标、以及**措辞纪律本身的禁止语**）—— **没有把噪声当信号，也没有为了凑「零命中」而掩盖命中。**

### 1.2 她独立复证了否定结论的结构性依据

我要求她验「有无偷偷做 A/B」。她**多做了一步**：独立复证了**为什么做不了** ——

> `ReplayEvaluatorInput` = `{records, costRecords, candidates, currentCandidateId, betas}`——**无任何反射形态字段**，故「反射形态 A/B」在求值器中**结构上不可表达**

**这把「我们没做」升级为「我们证明了做不了」** —— 与设计 §2 结论独立对齐。

### 1.3 ★ 她做了一次我没要求的跨版本差分

我要求确认「`distill()` 行为未变，14 用例零修改」。她做了**两件事**：
1. 核 14 用例零修改且直接调用 `distill()`；
2. **额外**：以**同一种子输入**分别驱动 `21541a4^` 与 `fe6f236` **两个构建产物**，6 类场景 `distill()` 输出**逐字节相同**。

**这比「测试通过」强得多**：测试通过只说明「已覆盖的路径没坏」，跨版本逐字节相同说明「**行为真的没变**」。**她自己想到了重构类改动的正确验证方式。**

### 1.4 她的对质 harness 沿用「先证探测器有效」纪律

零写入验证：**先 patch 后 import**，且**计数器自证有效（主动写一次 0→1）**。这是 beta.2 时她建立的方法论，**这次已成惯例**。

---

## 二、我的独立核验

| 抽验项 | 我实核 | 结论 |
|---|---|---|
| `distillRecords` 生产调用点 | `grep src/` 除定义外**零调用** | ✅ |
| A/B 对比逻辑 | 精确 grep **零命中** | ✅ |
| replay ↔ reflect 隔离 | `grep reflect src/replay/` = **0**；`reflect-stage` 不引 replay | ✅ |
| 全量测试 | **429 passed / 0 failed** | ✅ |
| 预注册常量内容 | 实见 `id: "replayability-input-face"` + **"NOT met as of beta.3 (structural proof in design §2)"** | ✅ |

**附注（我自己的一个失误）**：我第一次用 `grep -iE "formA|formB"` 时命中大量结果，一度怀疑有 A/B 痕迹——**查明是我的 pattern 太宽**（`performanceScore` 含 "form"）。**这正是 Edith 在攻击 ③ 里主动做的事（排除无关命中）**，我差点没做。

---

## 三、LOW-1 裁决（Edith 发现）

**问题**：`AB_PREREGISTRATION` 是模块级导出且被测试引用，但**未从包 barrel 导出**（`src/index.ts` 仅导出 `ReflectStage` + `ReflectDraft`），而 `exports` 映射只放行 `"."` 与 `"./pi"` → **外部消费者无法程序化读取该登记**。

**矛盾点**（她指出的很准）：常量自身写「**Anyone seeing an A/B conclusion elsewhere must check this registration first**」——**若该指令面向仓外审计者，却不导出，就自相矛盾**。

### 我的裁决：**从 barrel 导出**

**理由**：
1. **本版的核心价值就是这个登记** —— 它是「未来任何反射有效性主张必须先过的门」。**门若在仓外看不到，就守不住仓外的引用**；
2. **与 v6 的对外叙事一致**：我们主张「可信可审计」，那审计者必须**能读到**这条纪律，而不是只能读 README 里的散文；
3. **成本为零**（一行导出），**收益是纪律可被外部核验**；
4. 她的备选（在注释里写明「仓内纪律，不对外导出」）也可接受，但**我选导出** —— 因为**这条纪律的对象明确包含仓外审计者**。

**处置**：列为**下一版（rc.1 或 beta.3 补丁）的小项**，**不在本次发布夹带**（本版已 18/18 PASS，且 LOW-1 不影响任何验收项）。我已登记。

---

## 四、三道门关闭

| 门 | 状态 |
|---|---|
| DesignReviewGate | ✅ APPROVED（`f325cd5`） |
| CodeReviewGate | ✅ APPROVED（`27e9168`） |
| **AcceptanceGate (Edith)** | ✅ **PASS 18/18** |

---

## 五、下一步

1. **待 Peter 批** → Karen 发布（tag / Release / npm；**守卫已修，本次应无竞态**）
2. **登记 LOW-1** → 下一版处理
3. **beta 阶段收尾**：beta.1/2/3 全部完成后 → rc 阶段（rc.1 策略版本化 + 证据化选择）

---

*Friday (ArchitectAgent) | 2026-09-17 | beta.3 ACCEPTED / 可放行*
