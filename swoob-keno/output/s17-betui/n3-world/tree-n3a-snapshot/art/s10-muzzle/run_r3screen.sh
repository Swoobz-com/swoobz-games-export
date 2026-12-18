#!/bin/sh
# round-3 screening (cwd = swoob-keno/): calibration runs for new/new2, then candidates at phases 0 and 15
for v in new new2; do PHASE=0 SHOTS=2 TAG=_ph0s2 node art/s10-muzzle/measure_muzzle2.mjs $v desktop-normal 2>&1 | tail -1 | cut -c1-80; python art/s10-muzzle/gap3_muzzle.py $v desktop-normal_ph0s2; done
for v in r3a r3b r3c r3d; do for ph in 0 15; do for c in desktop-normal desktop-turbo phone-normal; do
  PHASE=$ph TAG=_ph$ph node art/s10-muzzle/measure_muzzle2.mjs $v $c 2>&1 | tail -1 | sed 's/ | align.*//'
  python art/s10-muzzle/gap3_muzzle.py $v ${c}_ph$ph | cut -c1-200
done; done; done
echo R3S_DONE
