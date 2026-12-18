#!/bin/bash
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
for p in first block focus hit legend overlap shift; do
  node d3.mjs $p > ../logs/d3_$p.log 2>&1
done
echo done > ../logs/runb2.done
