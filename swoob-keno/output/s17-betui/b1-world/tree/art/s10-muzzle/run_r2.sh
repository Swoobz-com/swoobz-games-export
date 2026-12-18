#!/bin/sh
# round-2 self-check set (cwd = swoob-keno/): new2 (AFTER) and new (round 1 = BEFORE) on the same instrument, then the gap phase sweep
ALL="desktop-normal desktop-br-normal desktop-turbo phone-normal phone-turbo desktop-normal-flipRM+100 phone-normal-flipRM+100 desktop-turbo-flipRM+50"
for v in new2 new; do for c in $ALL; do node art/s10-muzzle/measure_muzzle2.mjs $v $c 2>&1 | tail -1; done; done
for ph in 0 4.17 8.33 12.5 15; do for c in desktop-normal phone-normal desktop-turbo; do
  PHASE=$ph SHOTS=2 TAG=_gap$ph node art/s10-muzzle/measure_muzzle2.mjs new2 $c 2>&1 | tail -1 | cut -c1-60
  python art/s10-muzzle/gap_muzzle.py new2 $c _gap$ph
done; done
echo R2_DONE
