# ADR-001: measure-run 账本路径参数化(默认值去上层化)

- **状态**: Proposed(2026-11-09,Jarvis 起草,待 Peter 终审)
- **关联**: ADR-FAM-001(依赖方向铁律);claw-eva `docs/plan/adr-002`(同模式姊妹篇,覆盖隔离前缀默认值)
- **标签**: decoupling, config-defaults, sandbox

## 背景

`src/sandbox/run-ledger.ts:18`:

```ts
export const MEASURE_RUNS_RELPATH = path.join(".devclaw", "rsi-measure-runs.json");
```

measure-run 审计账本的默认落点编码了 devclaw 的目录约定(`.devclaw/`)。账本是 append-only、失败留痕五要素(`who/when/which/command/provenance`)的核心证据面——它的**格式**是家族契约,它的**落点**却属于 host 环境,应由 host 决定。

## 决策

1. **常量保留、语义改名**:`MEASURE_RUNS_RELPATH` 更名并拆分为「通用默认」与「devclaw 约定」两层:
   - `DEFAULT_MEASURE_RUNS_RELPATH = path.join(".claw-rsi", "measure-runs.json")`(中立默认,与 claw-obs 的 `.claw-obs/` 命名家族对齐);
   - `DEVCLAW_MEASURE_RUNS_RELPATH = path.join(".devclaw", "rsi-measure-runs.json")`(devclaw 环境显式常量,compat 使用)。
2. **调用侧显式选择**:`measure-loop.ts` / `run-ledger.ts` 的落盘入口接受 host 传入路径;未传入时,当前行为保持 `.devclaw/`(迁移期兼容,由配置键 `measureLedger.relPath` 显式控制)。
3. **字节锁不动**:append-only、失败条目五要素、v2.5.0 起的空批不建文件语义——全部保持。

## 理由

- rsi 是家族中 devclaw 耦合最深的仓(27 文件),但量 deepest 的 interop adapter 是正确隔离;此 ADR 只处理最容易摘除的路径常量,先立标杆。
- `.claw-rsi/` 中立默认让第二 host 无需理解 `.devclaw` 是什么。

## 后果

- 正面:路径选择权归还 host;devclaw 约定显式化、可检索。
- 负面:存在迁移期双常量;已有 `.devclaw/rsi-measure-runs.json` 的环境需配置 `measureLedger.relPath` 指回旧路径(提供 compat 常量即为过渡)。

## 备选(否决)

- **直接改默认为 `.claw-rsi/`(硬切)**:破坏 devclaw 现网账本连续性,否决。
- **维持单一 devclaw 常量**:违反铁律,否决。

## 迁移步骤

1. 拆常量(上式);
2. `measure-loop.ts` 落盘处接 `RSIConfig.measureLedger.relPath`(缺省 = devclaw 路径,迁移期);
3. configSchema 增补 `measureLedger.relPath`;
4. 跑 ADR-FAM-001 门禁 + 全量测试(95 文件)+ `tsc --noEmit`。
