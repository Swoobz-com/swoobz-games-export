#!/bin/bash
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
node d1e.mjs 0 d1280 > ../logs/d1e_def.log 2>&1
node d1e.mjs 1 d1280 > ../logs/d1e_env.log 2>&1
node d1e.mjs 0 p390 > ../logs/d1e_def_p.log 2>&1
node d1e.mjs 1 p390 > ../logs/d1e_env_p.log 2>&1
echo done > ../logs/runb5.done
