#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/verify-r1/tools"
L=../logs
for b in after before; do VTAIL=60 node vrun.mjs live $b phone 0 def 11,40 LV-$b-phone-def > $L/LV-$b-phone-def.log 2>&1; done
echo DONE > $L/LIVE-DONE.txt
