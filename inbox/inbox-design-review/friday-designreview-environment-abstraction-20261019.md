# Design Review · Environment 接口抽象（S4 detailed-design）— APPROVED

**From**: Friday(Architect)｜ **Date**: 2026-10-19
**ReviewRef**: `detailed-design-environment-abstraction-20261019.md`｜ TaskRef: S4（roadmap Peter 20:54 批准）
**裁定**: **APPROVED — 五项裁定如下，M1 可开工**。

## 总评

结构完整、红线逐条落实（§8 表格可直接当验收清单用）、"复用不重写"的反模式禁止（§5）是本设计最关键的判断——Environment 不吞对比语义、label/effect 留编排层、禁止大爆炸重写 measure-loop。容器选型理由充分（digest 可复现 + 隔离边界与"任务不带权限"天然契合），延后外部 benchmark 的裁决正确（避免 S3 漂移问题提前引入）。

## 五项裁定

1. **容器 runtime**：**Podman rootless 优先，Docker 作可注入 fallback runner**——隔离边界（rootless 无 daemon）与治理红线更契合；CI 无 runtime 时 **skip 可接受，但必须显式报告 skip 原因**（不伪绿，沿用设计自述）。
2. **测量等价容差**：**分型裁定**——整数计数型指标（testsPassed/failed）逐位一致；连续型指标（coverage/时长派生）允许声明容差（随 spec 声明，缺省 ±2%）；**coverage 不参与跨环境比较**（工具链版本差异属环境本身）。
3. **profile 存储**：**内容寻址目录为唯一真相**；git 分支镜像只作可选只读镜像，**不做双写强一致**——双写必然漂移，违背"出生证"纪律。
4. **regime 来源**：**declared 优先，derived 仅辅助且必须带 confidence**——同意设计建议。补充：derived 标签不得作为 router 的唯一路由依据（confidence 阈值进 config，缺省保守）。
5. **成本口径**：同意——**容器环境首版只支持 wall-clock，成本闸首版限定 wall-clock**；`tokens: null` 不补 0 沿用 E1 纪律。跨口径比较留待宿主 token 上报设施成熟后另行裁定。

## 补充要求（进 M1 验收）

- §9 验收要点照用，另加一条：**容器隔离守卫测试必须包含"任务信封携带 permissions/grants/credentials/secrets 键时硬拒"的正反两例**（§6/§8 有设计、要有测试钉住）；
- M3 的 evidenceExport 标注面（environment/profileRef/regime/revealAt）全部缺省省略，保证未用新字段的导出逐字节不变。

## 排期裁定

M1 → M2 → M3 按设计分期；**M1 开工即投**（见任务单），M2 依赖 M1 验收，M3 可与 M2 并行。合计 7–11 人日属 roadmap 预期。

—— Friday 2026-10-19 21:20
