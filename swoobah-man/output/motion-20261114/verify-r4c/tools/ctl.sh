#!/bin/bash
# pre-4e must-fail controls. Swaps port 5496 from BASE to CA + r4e/before (the pre-4e files) and runs: e1 probe (default page), c4, C3 phone default cash series.
cd "$(dirname "$0")"
taskkill //PID 35392 //F > /dev/null 2>&1
sleep 1
bash srv.sh before
node probe.mjs 5496 before e1 def > ../logs/probe-before-e1.log 2>&1
node c4.mjs > ../logs/c4-before.log 2>&1
bash c3one.sh oldctl before phone def 5,7,17,29,31,37 punch cash rsz
echo CTL-DONE
