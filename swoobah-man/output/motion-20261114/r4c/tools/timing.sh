#!/bin/bash
# r4c T6 timing queue (serial, quiet machine): after = final CA (5491) vs before = worktree build (5492, no sound module),
# interleaved per run. Cells: p4on / p4off = phone 390x844 CPU x4 ?env=new with the stored sound choice on / off
# (the before build has no sound either way); d1env / d1def = desktop 1600x900 1x, ?env=new / default page (sound on).
# 5 runs per cell per build. LITE probe (frame dt per tag); 3 rounds phone, 2 rounds desktop, as in r4a.
cd "$(dirname "$0")"; mkdir -p ../data/logs
export LITE=1
for n in 1 2 3 4 5; do
  for B in after:5491 before:5492; do NM=${B%%:*}; PT=${B##*:}; W=0; [ $NM = after ] && W=1
    SFX=on SFXWAIT=$W SEEDS=8,23,11 node hitch3.mjs ${NM}_p4on_$n 390 844 1 1 4 3 $PT 1 > ../data/logs/hitch_${NM}_p4on_$n.log 2>&1
    SFX=off SFXWAIT=$W SEEDS=8,23,11 node hitch3.mjs ${NM}_p4off_$n 390 844 1 1 4 3 $PT 1 > ../data/logs/hitch_${NM}_p4off_$n.log 2>&1
    SFX=on SFXWAIT=$W node hitch3.mjs ${NM}_d1env_$n 1600 900 1 0 1 2 $PT 1 > ../data/logs/hitch_${NM}_d1env_$n.log 2>&1
    SFX=on SFXWAIT=$W node hitch3.mjs ${NM}_d1def_$n 1600 900 1 0 1 2 $PT 0 > ../data/logs/hitch_${NM}_d1def_$n.log 2>&1
  done
  echo "run $n done"
done
echo TIMING-DONE
