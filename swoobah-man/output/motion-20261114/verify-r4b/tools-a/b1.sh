cd "$(dirname "$0")/.."
N=v1-af,v1-ar,v1-ag,v1-am,v1-bf,v1-br,v1-bg,v1-cf,v1-cr,v1-cg
for c in "desktop 0 dd" "desktop 1 de" "phone 0 pd" "phone 1 pe"; do set -- $c
node tools-a/run.mjs 5494 $1 $2 $3 ${V:-$N} > logs-a/${T:-v1}.$3.log 2>&1 &
done; wait; echo BATCH-DONE
