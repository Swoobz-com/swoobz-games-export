#!/bin/bash
cd "$(dirname "$0")"
export LITE=1
echo GATES-START $(date +%T)
bash vgates3.sh 5884 gt xp1 xp2 xp3 xp4 xp5 xp6 hv-def hv-env lb ws-def ws-env > ../logs/gates-run.log 2>&1
echo GATES-DONE $(date +%T)
for B in 5881 5883; do node latency.mjs $B desktop def 6 > ../logs/lat-$B-d.log 2>&1; node latency.mjs $B phone def 4 > ../logs/lat-$B-p.log 2>&1; done
echo LAT-DONE $(date +%T)
for n in 1 2 3; do
  for b in after:5881 before:5883; do
    B=${b%%:*}; P=${b##*:}
    node hitch3.mjs L_${B}_d1env_$n 1600 900 1 0 1 2 $P 1 > ../logs/hitch_${B}_d1env_$n.log 2>&1
    node hitch3.mjs L_${B}_d1def_$n 1600 900 1 0 1 2 $P 0 > ../logs/hitch_${B}_d1def_$n.log 2>&1
    node hitch3.mjs L_${B}_p4env_$n 390 844 1 1 4 2 $P 1 > ../logs/hitch_${B}_p4env_$n.log 2>&1
    node hitch3.mjs L_${B}_p4def_$n 390 844 1 1 4 2 $P 0 > ../logs/hitch_${B}_p4def_$n.log 2>&1
  done
done
echo HITCH-DONE $(date +%T)
for B in after before; do for G in def env; do for V in desktop phone; do node vweight.mjs $B $G $V > ../logs/weight-$B-$G-$V.log 2>&1; done; done; done
echo ALL-SERIAL-DONE $(date +%T)
