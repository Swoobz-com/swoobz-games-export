#!/bin/bash
# r4d: copy the r4c harness files this round re-uses (unchanged copies; edits are made on the r4d copies only)
cd C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114
for f in vrun.mjs vlib.js fakereal.mjs hashcmp.py lib.mjs; do cp r4c/tools/$f r4d/tools/$f; done
ls -la r4d/tools
