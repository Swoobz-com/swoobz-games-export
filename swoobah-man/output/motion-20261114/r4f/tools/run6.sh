#!/bin/bash
# check 6 regression on the NEW CA: part D sound probes (d1abc a/b/c, d1dg rise=play both pages) + console (d5, one round, both pages)
cd "C:/Users/Erstr/swoobz-work/m4/r4f/tools"
L=../logs
export TAG=new
node d1abc.mjs > $L/d1abc.log 2>&1; node sum_d1abc.mjs > $L/d1abc_sum.txt 2>&1
node d1dg.mjs 0 d1280 > $L/d1dg_def.log 2>&1
node d1dg.mjs 1 d1280 > $L/d1dg_env.log 2>&1
node d1dg.mjs 1 p390 > $L/d1dg_env_p.log 2>&1
node an_d1dg.mjs new/d1dg_def_d1280.json > $L/an_d1dg_def.txt 2>&1
node an_d1dg.mjs new/d1dg_env_d1280.json > $L/an_d1dg_env.txt 2>&1
node an_d1dg.mjs new/d1dg_env_p390.json > $L/an_d1dg_env_p.txt 2>&1
for e in 0 1; do node d5.mjs $e d1280 catch >> $L/d5.log 2>&1; done
node d5.mjs 1 p390 cash >> $L/d5.log 2>&1
echo done > $L/run6.done
