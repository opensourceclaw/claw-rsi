# T40: 修复 claw-mem + claw-rsi CI 红（NODE_AUTH_TOKEN 缺失）

**Author**: Friday (ArchitectAgent)
**Date**: 2026-08-21 07:47
**Type**: CI 配置修复（安全止血）
**Priority**: P0

## 根因

两个项目 `npm ci` 时拉 GitHub Packages 的 `@opensourceclaw/claw-*` 包 401：
```
npm error 401 Unauthorized - GET https://npm.pkg.github.com/download/@opensourceclaw/claw-gov/7.5.0/...
```

`.npmrc` 已配置 `//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}`，但 CI workflow 未注入 `NODE_AUTH_TOKEN`。

## 修复

### claw-mem（`.github/workflows/ci.yml`）

三个 job（lint/test/build）的 `actions/setup-node@v4` 步骤各需要加 `registry-url` + `NODE_AUTH_TOKEN` env，或在每个 `npm ci` 步骤前加 `env: NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`。

**推荐方案**：在每个 job 的 `setup-node` 步骤加 `registry-url`（GitHub Actions 原生方式），这样 `npm ci` 自动继承 token：

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: "22"
    cache: 'npm'
    registry-url: 'https://npm.pkg.github.com'
  env:
    NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

三个 job 各自加。

### claw-rsi（`.github/workflows/ci.yml`）

同样模式，两个 job（build/test）的 `setup-node` 步骤加 `registry-url` + `NODE_AUTH_TOKEN`。

另外 rsi 的 build job 里 `Build claw-mem` 步骤（`working-directory: ../claw-mem` 的 `npm ci`）也需要 token——claw-mem 依赖 `@opensourceclaw/claw-ctx`。需要在 `Build claw-mem` 步骤前也设置 `NODE_AUTH_TOKEN` env：

```yaml
- name: Build claw-mem (static import target)
  working-directory: ../claw-mem
  env:
    NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
  run: npm ci && npm run build
```

## 验收标准

- [ ] claw-mem CI 全绿（`gh run list --workflow CI --limit 1` success）
- [ ] claw-rsi CI 全绿
- [ ] 不改 src 代码

## 约束

- 只改 `.github/workflows/ci.yml`
- 遵循三权分立：Jarvis 实现，Friday 验收
- 两个项目各一笔 commit，commit message 格式：`fix: inject NODE_AUTH_TOKEN in CI workflow for GitHub Packages auth`

## 参考

- devclaw GA sprint 中 T34-T39 的 CI 修复经验（同款 token 问题）
- 根 CI 日志：claw-mem run 32391197625 / claw-rsi run 32393041584