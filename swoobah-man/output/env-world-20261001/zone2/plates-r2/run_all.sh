#!/bin/bash
# re-runs the whole round: cut -> patched verifier copies -> the four verifier scripts -> sector diagnostic -> comparison sheets
cd "$(dirname "$0")"
python cut_s01_r2.py > cut_s01_r2.out 2>&1
python make_patched.py
for f in v_s01 v_disc v_ringbox v_s01_oval; do python vrun/$f.py > vrun/$f.out 2>&1; done
python diag_disc_sectors.py > diag_disc_sectors.out 2>&1
python make_compare.py
