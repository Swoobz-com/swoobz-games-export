#!/bin/bash
O="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114"
for f in vrun.mjs vlib.js vserve.mjs hashcmp.py lib.mjs probe_console.mjs probe_f4.mjs f4cmp.py weight.mjs mkdiff.sh fakereal.mjs; do
  cp "$O/r4d/tools/$f" "$O/r4e/tools/$f"
done
ls "$O/r4e/tools"
head -c 2400 "$O/r4e/tools/vserve.mjs"
