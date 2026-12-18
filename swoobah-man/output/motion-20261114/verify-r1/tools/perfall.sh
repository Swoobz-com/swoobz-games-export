#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
L=../logs
for vp in desktop phone; do for cpu in 1 4; do for b in after before; do
  node vperf.mjs $b $vp def $cpu 11 1500 P-$b-$vp-def-cpu$cpu > $L/P-$b-$vp-def-cpu$cpu.log 2>&1
done; done; done
for b in after before; do node vperf.mjs $b desktop env 1 11 1500 P-$b-desktop-env-cpu1 > $L/P-$b-desktop-env-cpu1.log 2>&1; done
echo PERF-DONE > $L/PERF-DONE.txt
