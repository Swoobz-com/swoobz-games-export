#!/bin/sh
# plates-v4b: full re-run, scratch outside OneDrive, deleted at the end. usage: sh tools/run.sh
# Sources are only READ (proof-r3/export, copied to scratch with md5 asserted). Writes: plates-v4b/{thief,cyan,board,data,gates.json}.
set -e
H=$(cd "$(dirname "$0")/.." && pwd); T="$H/tools"
SC="${TEMP:-/tmp}/pv4b_run_$$"; mkdir -p "$SC"
trap 'rm -rf "$SC"' EXIT
QUIET="$H/../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt"
[ -f "$QUIET" ] && { echo "PAUSED: QUIET-BOX-CONFIRMED present"; exit 3; }
# 1. before: every export pose + rest visibility + the rest/idle set, on the shipped proof-r3 export
python "$T/jobs4b.py" "$SC" old old
node "$T/rv.mjs" "$SC/jobs/old-ex.json"; node "$T/rv.mjs" "$SC/jobs/old-idle.json"
python "$T/thief_metrics.py" "$SC/r/old-ex" "$SC/old_metrics.json" "$SC/src/old/thief-proof.json"
# 2. clean-only plates (L1), then the rest+idle visibility ON the cleaned plates (the erosion guard)
python "$T/fix_plates.py" "$SC/r/none" "$T/seeds_locate.json" "$SC/v_cl" clean "$T/erode_params.json"; rm "$SC/v_cl/_fixlog.json"
python "$T/jobs4b.py" "$SC" "$SC/v_cl" v_cl; node "$T/rv.mjs" "$SC/jobs/v_cl-visidle.json"; node "$T/rv.mjs" "$SC/jobs/v_cl-idle.json"
# 3. the shipped plates (clean + erosion from the recorded seeds, tools/seeds_locate.json = passes 1-3 of this round)
rm -rf "$H/thief"; python "$T/fix_plates.py" "$SC/r/v_cl-visidle" "$T/seeds_locate.json" "$H/thief/images" all "$T/erode_params.json"
mv "$H/thief/images/_fixlog.json" "$T/_fixlog.json"
python "$T/jobs4b.py" "$SC" "$H/thief/images" new; node "$T/rv.mjs" "$SC/jobs/new-ex.json"; node "$T/rv.mjs" "$SC/jobs/new-idle.json"
python "$T/thief_metrics.py" "$SC/r/new-ex" "$SC/new_metrics.json" "$SC/src/new/thief-proof.json"
python "$T/restdiff.py" "$SC/r/v_cl-idle" "$SC/r/new-idle" > "$SC/v_er.idle_rd.json"
python "$T/restdiff.py" "$SC/r/old-idle" "$SC/r/v_cl-idle" > "$SC/v_cl.idle_rd.json"
python "$T/restdiff.py" "$SC/r/old-idle" "$SC/r/new-idle" > "$SC/new.idle_rd.json"
# 4. cyan grin
rm -rf "$H/cyan"; python "$T/grin_v4b.py" "$H/cyan/images"
P="b91ad752cff4:front:F_smile 68181de90da4:front:F_grin 962b92b7096f:side:S_smile 63a3f7f69d4f:side:S_grin 1656a1291ebb:front:F_rest d9f774cd57ef:side:S_rest 8318c2682b39:front:F_o"
PN="b91ad752cff4:front:F_smile_nm:^mouth\$ 68181de90da4:front:F_grin_nm:^mouth\$ 962b92b7096f:side:S_smile_nm:^mouth\$ 63a3f7f69d4f:side:S_grin_nm:^mouth\$ 8318c2682b39:front:F_o_nm:^mouth\$"
python "$T/cyanjobs.py" "$SC" old cyold $P $PN; python "$T/cyanjobs.py" "$SC" "$H/cyan/images" cynew $P $PN
node "$T/rv.mjs" "$SC/jobs/cyold.json"; node "$T/rv.mjs" "$SC/jobs/cynew.json"
python "$T/restdiff.py" "$SC/r/cyold" "$SC/r/cynew" > "$SC/cy_rd.json"
python "$T/grin_metric.py" "$SC/r/cyold" F_smile F_grin S_smile S_grin F_o; python "$T/grin_metric.py" "$SC/r/cynew" F_smile F_grin S_smile S_grin F_o
# 5. gates + boards
python "$T/gates.py" "$SC"; python "$T/board.py" "$SC"
