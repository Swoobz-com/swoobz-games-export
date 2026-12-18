#!/bin/bash
cd "$(dirname "$0")"
export PORT=5891
for c in "desktop def" "desktop env" "phone def" "phone env"; do set -- $c; node seam.mjs $1 $2 8 S-$1-$2 > ../logs/seam-$1-$2.log 2>&1; echo done $1 $2 $(date +%T); done
echo SEAM-DONE
