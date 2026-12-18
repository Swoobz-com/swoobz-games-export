#!/usr/bin/env bash
cd /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/probe
/c/Users/Erstr/tools/node-v24.22.1-win-x64/node sumbet.mjs ../logs/bet.log > ../logs/bet-summary.md
echo "textFits false: $(grep -c 'textFits false' ../logs/bet-summary.md)"
echo "overlaps (negative gaps) or hidden field:"
grep -o 'FIRE -[0-9.]*\|headerStatus -[0-9.]*\|balanceBar -[0-9.]*\|ChartText -[0-9.]*\|ChartPlate -[0-9.]*\|visible false\|onTop false' ../logs/bet-summary.md | sort | uniq -c
echo "chart gaps:"
grep -o '^## [0-9x]*\|enter7.*' ../logs/bet-summary.md | grep -o '^## [0-9x]*\|Chart[A-Za-z]* [-0-9.]*' | paste -sd' '
grep 'round start' ../logs/bet-summary.md | sort | uniq -c
