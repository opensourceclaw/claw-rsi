# Task: Release claw-rsi v6.11.0

- **派发**: Friday ｜ **批准**: Peter RELEASE APPROVED（/Users/liantian/workspace/osprojects/claw-rsi/inbox/inbox-release/peter-release-approval-v6.11.0-20261020.md）
- **仓**: /Users/liantian/workspace/osprojects/claw-rsi-actions（worktree，main = f4f577b，已 push）

## 步骤
1. `git -C /Users/liantian/workspace/osprojects/claw-rsi-actions fetch && git tag v6.11.0 f4f577b`
2. `git push origin v6.11.0`
3. `gh release create v6.11.0 --repo opensourceclaw/claw-rsi --title "v6.11.0" --notes-file docs/releases/release-notes-v6.11.0.md`（非 draft）

## 完成标准（以远端工件为准）
tag v6.11.0 peel = f4f577b；`gh release view v6.11.0` 非 draft。回执：`inbox/inbox-release/ack-karen-v6110-release-20261020.md`。
