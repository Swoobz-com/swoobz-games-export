#!/bin/bash
cd "C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
node d4.mjs forced 0 d1280 RA none t_RA | tail -1
node d4.mjs forced 0 d1280 FA none t_FA2 | tail -1
node d4.mjs forced 0 d1280 FA none t_FAm title | tail -1
node cmp4.mjs t_FA t_RA
node cmp4.mjs t_FA t_FA2 all
node cmp4.mjs t_FA t_FAm all
