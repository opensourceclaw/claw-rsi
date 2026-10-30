# 回执：devclaw-pipeline 适配器 — claw-rsi 侧

**From**: CodeAgent (Jarvis)｜**Date**: 2026-10-20｜**Task**: `claw-graph/inbox/inbox-code/pipeline-20261020-devclaw-pipeline-adapter.md`
**图侧完整回执**: `claw-graph/inbox/inbox-code-review/implement-complete-devclaw-pipeline-adapter-20261020.md`

## 结论

- 消费脚本：`claw-rsi/spike/devclaw-adapter/consume.mjs`（未合并）；读取图适配器产出的 `rsi-corpus.json`。
- **真实 devclaw 记录 16/16 不可入卡片回路**：`stdout/files/errors/config` 四字段全缺；产出 **0 卡片**，明确不造源。
- 漂移基线 **insufficient-data**（samples=0，不是零漂移）。
- 合成自测（非 devclaw 数据）：3 张 unverified 经验卡 + 重验提示；漂移正反例 1/0 —— 证明接入路径可用。
- 证据：`claw-rsi/spike/devclaw-adapter/out/rsi-consumption.json`。

## 缺口（需 devclaw 侧补）

结构化执行日志（stdout/errors/files/config）按 run 落盘；目前只有 stage/gate 快照与 notes。补齐后可直接复用本消费脚本入回路。

## 红线

unverified 起步、漂移只读、无源不造；未触碰 devclaw 治理面与 claw-rsi 判定面。
