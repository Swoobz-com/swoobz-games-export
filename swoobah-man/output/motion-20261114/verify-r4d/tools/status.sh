#!/bin/bash
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d"
echo "done markers:"; ls logs | grep done
echo "d4 files: $(ls data/d4 | wc -l)  nat: $(ls data/d4 | grep -c '^n_')"
ls data | grep -E "d5|d6"
echo "forced tail:"; tail -1 logs/d4_forced.log | cut -c1-110
echo "nat tail:"; tail -1 logs/d4_nat.log | cut -c1-110
echo "d5 tail:"; cut -c1-90 logs/d5.log | tail -3
