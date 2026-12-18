#!/bin/bash
cd "$(dirname "$0")"
export PORT=5891
for c in "desktop def" "desktop env" "phone def" "phone env"; do set -- $c; node seam4.mjs $1 $2 16 S4-$1-$2 > ../logs/seam4-$1-$2.log 2>&1; echo done $1 $2 $(date +%T) >> ../logs/seam4-progress.log; done
echo SEAM4-DONE >> ../logs/seam4-progress.log
