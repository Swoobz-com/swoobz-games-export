#!/bin/sh
# $1 = tree root, $2 = port, $3 = out dir, $4 = label
set -e
TREE="$1"; PORT="$2"; VOUT="$3"; LABEL="$4"
P="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r13/primary"
mkdir -p "$VOUT"
node "$TREE/serve.mjs" "$PORT" > "$VOUT/serve.log" 2>&1 &
SRV=$!
sleep 2
CHROME_BEFORE=$(powershell -NoProfile -Command "(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count")
echo "chrome.exe before launch: $CHROME_BEFORE" | tee "$VOUT/machine.txt"
set +e
( cd "$P" && VOUT="$VOUT" PORT_XL="$PORT" node "$P/s4413v.mjs" ) > "$VOUT/probe.log" 2>&1
RC=$?
set -e
kill $SRV 2>/dev/null || true
echo "EXIT $RC ($LABEL)"
