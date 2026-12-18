#!/bin/sh
# round-3 final set (cwd = swoob-keno/): $1 = variant; 5 phases x 4 cases, then phase-0 extras (br, RUSTIG flips)
V=$1
for ph in 0 4.17 8.33 12.5 15; do for c in desktop-normal desktop-turbo phone-normal phone-turbo; do
  PHASE=$ph TAG=_ph$ph node art/s10-muzzle/measure_muzzle2.mjs $V $c 2>&1 | tail -1 | sed 's/ | align.*//' | cut -c1-240
  python art/s10-muzzle/gap3_muzzle.py $V ${c}_ph$ph | cut -c1-120
done; done
if [ "$2" = "extras" ]; then for c in desktop-br-normal desktop-normal-flipRM+100 phone-normal-flipRM+100 desktop-turbo-flipRM+50; do
  PHASE=0 TAG=_ph0 node art/s10-muzzle/measure_muzzle2.mjs $V $c 2>&1 | tail -1 | sed 's/ | align.*//' | cut -c1-240; done; fi
echo R3_DONE_$V
