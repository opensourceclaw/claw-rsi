# RELEASE APPROVED · claw-rsi v6.9.0（S2 经验持久化 + S4 Environment 抽象）

**批准人**: Peter(ProductOwner)｜ **记录人**: Friday(Architect)｜ **时间**: 2026-10-19 23:07（webchat 批示"同意"）

**发布范围**: main `2c3738a`（S2 `6e3aa26` + M1/M2 merge）+ admission followup `298eb05`
**质量链**: S2（spike 裁决半自动→Peter 立项批准→实现→Friday review APPROVED→Edith PASS 6/6 含跨进程探针）；S4（detailed-design Friday APPROVED 五裁定→M1/M2 review APPROVED→main 合并亲验 796+1skip）
**授权**: push main（本地领先 origin 4 commit）、版本 bump 六处至 6.9.0、tag、GH Release。

**Release notes 必含**:
1. S2 为**半自动**经验回路：自动挖掘/落库/引用提示；skill/trajectory 层晋级必须人工确认（`requires-human-confirmation`）；originRuns 永不参与晋级（红线修复）；
2. `experienceCards` 开关缺省 false——关闭时 evidenceExport 逐字节不变；
3. Environment 抽象为 additive：SandboxMeasureLoop 零改动；容器环境需 Podman/Docker，无 runtime 时测试显式 skip；
4. **真实容器 conformance 待 CI 设 `RSI_CONTAINER_TEST_IMAGE`（digest-pinned）后补跑**——本机仅参数级验证。

执行归 Karen(ReleaseAgent)。
