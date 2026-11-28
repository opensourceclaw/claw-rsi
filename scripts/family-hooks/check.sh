#!/bin/sh
# family-hooks check (D2, A-tier lite): executables + hooksPath + syntax +
# a dry invocation (proves is_zero_sha exists at runtime — `sh -n` cannot).
set -u

ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
cd "$ROOT" || exit 1

ok=0
if [ ! -x scripts/family-hooks/pre-push ]; then
  echo "[family-hooks] FAIL: scripts/family-hooks/pre-push missing or not executable" >&2
  ok=1
fi
if [ ! -f scripts/family-hooks/merge-guard-lite.mjs ]; then
  echo "[family-hooks] FAIL: scripts/family-hooks/merge-guard-lite.mjs missing" >&2
  ok=1
fi
bound=$(git config --get core.hooksPath 2>/dev/null || true)
if [ "$bound" != "scripts/family-hooks" ]; then
  echo "[family-hooks] FAIL: core.hooksPath is '${bound:-<unset>}', expected 'scripts/family-hooks'" >&2
  ok=1
fi
if ! sh -n scripts/family-hooks/pre-push 2>/dev/null; then
  echo "[family-hooks] FAIL: pre-push has a shell syntax error" >&2
  ok=1
fi
if ! node --check scripts/family-hooks/merge-guard-lite.mjs 2>/dev/null; then
  echo "[family-hooks] FAIL: merge-guard-lite.mjs has a syntax error" >&2
  ok=1
fi
Z=0000000000000000000000000000000000000000
# stdin format is: <local-ref> <local-sha> <remote-ref> <remote-sha>
if ! printf 'refs/heads/main %s refs/heads/main %s\n' "$Z" "$Z" | sh scripts/family-hooks/pre-push 2>/dev/null; then
  echo "[family-hooks] FAIL: pre-push dry invocation failed" >&2
  ok=1
fi

if [ "$ok" -eq 0 ]; then
  echo "[family-hooks] OK: $ROOT (core.hooksPath=scripts/family-hooks)"
fi
exit $ok
