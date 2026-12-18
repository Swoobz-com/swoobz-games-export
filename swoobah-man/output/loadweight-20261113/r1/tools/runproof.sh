#!/bin/bash
# default-untouched proof: pre build (5492, frozen copy) vs post build (5491, worktree), interleaved, 2 rounds, no ?img
R="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/loadweight-20261113/r1"
cd "$R/tools"
for n in 1 2; do
  node lwcap.mjs --base=http://localhost:5492 --out="$R/cap/proof-pre-$n.json" --tag=proof-pre-$n --hash --shots="$R/cap/proof"
  node lwcap.mjs --base=http://localhost:5491 --out="$R/cap/proof-post-$n.json" --tag=proof-post-$n --hash --shots="$R/cap/proof"
done
