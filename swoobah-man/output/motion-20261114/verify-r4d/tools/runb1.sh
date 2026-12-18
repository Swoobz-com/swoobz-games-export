#!/bin/bash
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
node d1dg.mjs 1 d1280 > ../logs/d1dg_env.log 2>&1
node d1dg.mjs 0 p390 > ../logs/d1dg_def_p.log 2>&1
node d1dg.mjs 1 p390 > ../logs/d1dg_env_p.log 2>&1
echo done > ../logs/runb1.done
