#!/usr/bin/env bash
# run the named mutants (plus the green baseline) against the committed worktree; logs in ../logs/mut
set -uo pipefail
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
HERE=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/probe
OUT=${OUT:-$HERE/../logs/mut}
mkdir -p "$OUT"
cd /c/Users/Erstr/swoobz-keno
{ git rev-parse HEAD; echo "dirty files: $(git status --short | wc -l)"; } > "$OUT/tree.txt"
cd "$HERE"
ONLY="${ONLY:-C0-control-buildscript,M14-guard-result-ignored,M15-trunc-unary-plus,M16-float-stake-floor,M16b-float-stake-floor-brief}" \
  node mut.mjs /c/Users/Erstr/swoobz-keno/app/platform \
  /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree \
  "$OUT" > "$OUT/mutate.log" 2>&1
echo "exit $?" >> "$OUT/mutate.log"
cut -c1-300 "$OUT/mutate.log"
