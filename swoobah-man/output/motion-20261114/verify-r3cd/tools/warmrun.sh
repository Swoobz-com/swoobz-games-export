#!/bin/bash
cd "$(dirname "$0")"
for c in "desktop def" "desktop env" "phone def" "phone env"; do set -- $c; node warm4.mjs 5891 $1 $2 R-$1-$2 > ../logs/warm4-R-$1-$2.log 2>&1; done
echo WARM-DONE
