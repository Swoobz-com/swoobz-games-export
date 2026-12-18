#!/bin/sh
# plateotty v4c: front/stub-L underside light rim, end to end. Scratch outside OneDrive, deleted on exit. usage: sh tools/run.sh [g]
# Reads only proof-r3b/export/thief (copied to scratch, md5 asserted). Writes plates-v4c/{thief,data,board,gates.json}.
set -e
H=$(cd "$(dirname "$0")/.." && pwd); T="$H/tools"; G="${1:-1.3}"
SC="${TEMP:-/tmp}/pv4c_run_$$"; mkdir -p "$SC"
trap 'rm -rf "$SC"' EXIT
QUIET="$H/../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt"
[ -f "$QUIET" ] && { echo "PAUSED: QUIET-BOX-CONFIRMED present"; exit 3; }
# 1. before: every front pose of the shipped r3b export (bits + rest/idle visibility), F_stub-L probe, run texels, rest/idle contribution map
python "$T/jobs4c.py" "$SC" old
node "$T/render_r3bv.mjs" "$SC/jobs/old-ex.json"; node "$T/probe_r3b.mjs" "$SC/jobs/old-probe.json"
python "$T/locate4c.py" "$SC" old "$H/data/locate_before.json"
cp "$SC/seen_old.npy" "$H/data/seen_rest_idle_front.npy"
python "$T/rim4c.py" "$SC" old "$H/data/locate_before.json" 4ffd42bb6cd8 7eb59a29cb05 > "$SC/rim_old.json"
# 2. paint the rim (RGB only) -> the shipped plate
mkdir -p "$H/thief/images/front"
python "$T/paint_rim.py" "$SC/src/old/images/front/stub-L.png" "$H/data/seen_rest_idle_front.npy" "$H/data/locate_before.json" "$G" \
  "$H/thief/images/front/stub-L.png" "$H/data/paint_log.json"
# 3. after: same export copy with ONLY front/stub-L swapped, every front pose, probe, runs, rim
python "$T/jobs4c.py" "$SC" new "$H/thief/images/front/stub-L.png"
node "$T/render_r3bv.mjs" "$SC/jobs/new-ex.json"; node "$T/probe_r3b.mjs" "$SC/jobs/new-probe.json"
python "$T/locate4c.py" "$SC" new "$H/data/locate_after.json"
python "$T/rim4c.py" "$SC" new "$H/data/locate_before.json" 4ffd42bb6cd8 7eb59a29cb05 > "$SC/rim_new.json"
cp "$SC/rim_old.json" "$H/data/rim_before.json"; cp "$SC/rim_new.json" "$H/data/rim_after.json"
# 4. gates + board
python "$T/gates4c.py" "$SC" "$G"; python "$T/board4c.py" "$SC"
