#!/bin/sh
# $1 = tree dir, $2 = port, $3 = out subdir
TREE="$1"; PORT="$2"; SUB="$3"
node "$TREE/serve.mjs" "$PORT" >/dev/null 2>&1 &
SRV=$!
sleep 3
cd "$SUB" && PORT_XL="$PORT" node "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization/proof-r13/s4413.mjs"
RC=$?
kill $SRV 2>/dev/null
exit $RC
