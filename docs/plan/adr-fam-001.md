# ADR-FAM-001: 依赖方向铁律 —— claw-* 核心域禁止命名上层应用

- **状态**: Proposed(2026-11-09,Jarvis 起草,待 Peter 终审)
- **适用范围**: claw-* 全家族(claw-mem / ctx / graph / gov / cog / eva / obs / rsi)
- **关联**: claw-eva ADR-002(隔离前缀默认值去上层化) · claw-rsi ADR-001(measure-run 账本路径参数化) · claw-gov ADR-001(AgentRole 分类法倒置)
- **标签**: dependency-direction, decoupling, ci-gate

## 背景

2026-11-09 的家族耦合审计(逐仓 grep 实测)发现 claw-* 源码存在对上层应用 devclaw 的直接关联,分三档:

| 档位 | 仓库 | 证据 |
|---|---|---|
| 结构正确 | claw-rsi | `src/interop/devclaw_adapter.ts` —— 防腐适配器,opt-in,核心循环不依赖(冒烟实测 runCycle 无 devclaw 出 3 proposals) |
| 约定默认值(灰区) | claw-eva | `src/eva/validation/asymmetric_evaluation.ts:62-65` 隔离前缀默认值含 devclaw 信箱约定(`回执-edith-`、`acceptance-`) |
| 约定默认值(灰区) | claw-rsi | `src/sandbox/run-ledger.ts:18` `MEASURE_RUNS_RELPATH = ".devclaw/rsi-measure-runs.json"` |
| 语义对齐(违规) | claw-gov | `src/tools/substage-enforcer/types.ts:2-3` AgentRole 分类法 "aligned with DevClaw v9.0.0-rc.8 taxonomy" |
| 无耦合 | mem/ctx/graph/obs | 0 源码文件提及 |

问题的本质:**中间件层的源码命名了某个具体的上层应用**。devclaw 未部署时全家功能冒烟仍 8/8 通过(优雅降级有效),但第二个 host 接入时,默认值与语义词汇表都带着 devclaw 的味道,中间件无法无手术地服务新 host。

## 决策

**铁律:`core/**` 源码禁止出现任何上层应用名(当前名单:`devclaw`;后续新增 host 同规)。**

三条优雅度判据(审计与评审均按此):

1. **依赖方向**:上层 → 中间层合法;中间层源码命名上层 = 违规。
2. **约定可配置**:文件路径、前缀、角色名、分类法必须是 host 可注入的配置;devclaw 专属约定只能出现在 `config/defaults`(且文件名/键名注明 `devclaw`)。
3. **耦合可隔离**:上层专属逻辑只能住在 `interop/`、`adapters/`、`plugins/`;核心域零污染。

**允许出现上层应用名的位置(白名单)**:`src/interop/**`、`src/adapters/**`、`config/defaults-*.ts`、测试 fixture、文档。

**执行门禁(CI)**:

```bash
# 违规即 fail(白名单目录除外)
grep -rn 'devclaw' --include='*.ts' \
  src --exclude-dir=interop --exclude-dir=adapters --exclude-dir=config \
| grep -v 'config/defaults-' && exit 1 || true
```

## 理由

- 家族已证明自己会正确模式:EvaluationResult 契约(vendored + drift locks + "绝不跨仓依赖"明文裁定)、ClawMemBridge 接缝、obs host 数据契约、rsi S4 Environment 抽象——铁律只是把已有洁癖制度化。
- 完全无关既不可能也不必要(为想象中的第二 host 预先抽象 = 过度设计);优雅 = 方向正确 + 约定可配置 + 耦合可隔离,本规则恰好约束这三条。
- grep 门禁成本≈0,防回退。

## 后果

- 正面:第二 host 接入零手术;核心域语义中立;审计可机器化。
- 负面:存量三处需迁移(见关联 ADR);默认值迁到 config 后,裸调用者需显式传参或接受 devclaw 默认(迁移期兼容)。
- 防护:CI 门禁 + 白名单制度,防止"顺手写一个"回潮。

## 备选(否决)

- **完全抽象(禁止出现一切 host 概念)**:过度设计,当前只有 devclaw 一个真实 host,YAGNI,否决。
- **维持现状(接受耦合)**:第二 host 接入时需全仓手术,且 gov 语义模型已被上层词汇污染,否决。
