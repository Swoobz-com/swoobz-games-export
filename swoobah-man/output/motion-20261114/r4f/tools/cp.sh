#!/bin/bash
# copy the verify-r4d harness pieces this round reuses (unchanged) into r4f/tools
S="C:/Users/Erstr/swoobz-work/m4/verify-r4d/tools"
D="C:/Users/Erstr/swoobz-work/m4/r4f/tools"
for f in p2.js vc.js seed.js d1abc.mjs d1dg.mjs an_d1dg.mjs d5.mjs sum_d1abc.mjs sum_d5.mjs lib4d.mjs; do cp "$S/$f" "$D/$f"; done
ls "$D"
