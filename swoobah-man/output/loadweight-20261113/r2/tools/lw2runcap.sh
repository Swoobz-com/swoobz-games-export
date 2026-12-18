#!/bin/bash
# r2 measurement pass: final ship files vs ?img=png (unthrottled + scene frame for the sheets, then 4g for time),
# then the ?img=png proof: frozen pre-r1 build (5742, no ?img) vs worktree ?img=png (5741), interleaved, 2 rounds.
R="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/loadweight-20261113/r2"
cd "$R/tools"
node lwcap.mjs --base=http://localhost:5741 --tag=ship --out="$R/cap/tier-ship-none.json" --hash --scene --shots="$R/cap/tiers"
node lwcap.mjs --base=http://localhost:5741 --img=png --tag=png --out="$R/cap/tier-png-none.json" --hash --scene --shots="$R/cap/tiers"
node lwcap.mjs --base=http://localhost:5741 --tag=ship --net=4g --out="$R/cap/tier-ship-4g.json"
node lwcap.mjs --base=http://localhost:5741 --img=png --tag=png --net=4g --out="$R/cap/tier-png-4g.json"
mkdir -p "$R/cap/proof"
for n in 1 2; do
  node lwcap.mjs --base=http://localhost:5742 --out="$R/cap/proof/pre-$n.json" --tag=pre-$n --hash --shots="$R/cap/proof"
  node lwcap.mjs --base=http://localhost:5741 --img=png --out="$R/cap/proof/post-$n.json" --tag=post-$n --hash --shots="$R/cap/proof"
done
echo ALLDONE
