cd "$(dirname "$0")/.."
N=v2-3-0,v2-5-0,v2-7-0,v2-13-0,v2-17-1,v2-29-10,v2-31-25,v2-37-50
for c in "desktop 0 dd" "desktop 1 de" "phone 0 pd" "phone 1 pe"; do set -- $c
node tools-a/run.mjs 5494 $1 $2 ca$3 $N,v2-3-0-m > logs-a/v2.ca$3.log 2>&1 &
node tools-a/run.mjs 5496 $1 $2 ba$3 $N x,nosfx > logs-a/v2.ba$3.log 2>&1 &
done; wait; echo BATCH-DONE
