#!/bin/bash
# warden-shadow A/B: unmodified gate vs BEFORE build (5852) and AFTER build (5851); maker's probe (tick h.t>=170) vs both
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
L="$M/output/motion-20261114/verify-r1/gate-logs"
cd "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/vroot"
for env in "" "--env=new"; do
  tag=def; [ -n "$env" ] && tag=env
  CAM_PORT=5852 node "$M/_qa-warden-shadow.mjs" $env > "$L/wsab-gate-BEFORE-$tag.log" 2>&1; echo "exit=$?" >> "$L/wsab-gate-BEFORE-$tag.log"
  CAM_PORT=5852 node "$M/output/motion-20261114/r1/measure/ws-probe.mjs" $env > "$L/wsab-probe-BEFORE-$tag.log" 2>&1; echo "exit=$?" >> "$L/wsab-probe-BEFORE-$tag.log"
  CAM_PORT=5851 node "$M/output/motion-20261114/r1/measure/ws-probe.mjs" $env > "$L/wsab-probe-AFTER-$tag.log" 2>&1; echo "exit=$?" >> "$L/wsab-probe-AFTER-$tag.log"
done
echo WSAB-DONE
