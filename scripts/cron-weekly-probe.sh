#!/bin/zsh
# C2-1 (CRSI-20261226-C2) — weekly environment fingerprint snapshot for macmini-m6.
setopt nullglob
# Design: lightweight, repeatable, failure-logged (never silent).
# Snapshot dir: .devclaw/execution-logs/  name: probe-cron-<YYYYWW>.json
# Trigger: crontab weekly (see line installed by C2); manual run allowed (idempotent
# per-week file overwrite is intentional: one canonical snapshot per ISO week).
set -u
# launchd PATH is minimal; resolve node explicitly (C2 receipt documents this fix)
NODE_BIN="/usr/local/bin/node"
[ -x "$NODE_BIN" ] || NODE_BIN="$HOME/.nvm/versions/node/$(basename $(ls -d $HOME/.nvm/versions/node/* 2>/dev/null | tail -1))/bin/node"
[ -x "$NODE_BIN" ] || NODE_BIN=$(command -v node 2>/dev/null || echo /opt/homebrew/bin/node)
REPO="/Users/petercheng/workspace/osprojects/claw-rsi"
OUTDIR="$REPO/.devclaw/execution-logs"
FAILLOG="$OUTDIR/cron-probe-errors.log"
WEEK=$(date +%G%V)
OUT="$OUTDIR/probe-cron-${WEEK}.json"
mkdir -p "$OUTDIR"
cd "$REPO" || { echo "$(date -Iseconds) FATAL cd repo failed" >> "$FAILLOG"; exit 1; }
if "$NODE_BIN" scripts/probe-suite.mjs --out "$OUT" --mode macmini-m6 >> "$OUTDIR/cron-probe.log" 2>&1; then
  echo "$(date -Iseconds) OK week=$WEEK out=$OUT" >> "$OUTDIR/cron-probe.log"
else
  rc=$?
  echo "$(date -Iseconds) FAIL rc=$rc week=$WEEK (see cron-probe.log tail)" >> "$FAILLOG"
  exit $rc
fi
