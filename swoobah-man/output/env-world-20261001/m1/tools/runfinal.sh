#!/bin/bash
export NODE_PATH="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules"
cd "$(dirname "$0")"
M1=..
WT=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
LOG=$M1/runfinal.log
echo "start $(date +%T) md5 $(md5sum $WT/js/envworld.js)" > $LOG
step() { echo "--- $1 $(date +%T)" >> $LOG; shift; "$@" >> $M1/runfinal.$$.tmp 2>&1; echo "exit $?" >> $LOG; tail -c 600 $M1/runfinal.$$.tmp >> $LOG; rm -f $M1/runfinal.$$.tmp; }
step checks node checks.cjs --port 5475 --out ../CHECKS.json
step f4 node f4-comment-proof.cjs
step framecmp-desktop node framecmp.cjs desktop
step swap-desktop node framecmpswap.cjs desktop
step swap-phone node framecmpswap.cjs phone
for vp in desktop phone; do for e in v7 v6; do step lantern-$e-$vp node lantern-gates.cjs $vp $e; done; done
step multizone node multizone.cjs
step f5-gpu node affine-gpu.cjs gpu
step f5-software node affine-gpu.cjs software
step hash-before-desktop node hashproof.cjs --root $WT --port 5475 --label before --head
step hash-after-desktop node hashproof.cjs --root $WT --port 5475 --label after
step hash-before-phone node hashproof.cjs --root $WT --port 5475 --label before --head --phone
step hash-after-phone node hashproof.cjs --root $WT --port 5475 --label after --phone
step playtrace node playtrace.cjs ../proof5-playtrace 1500
echo "ALL DONE $(date +%T)" >> $LOG
