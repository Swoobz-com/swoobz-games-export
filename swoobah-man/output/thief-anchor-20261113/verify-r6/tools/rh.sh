#!/bin/bash
# rh.sh <logname> <root-name under v6> [gate args]  -- verotty r6: run _qa-hit-visible.mjs from a scratch root, log to verify-r6/logs, one summary line
SCR="/c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/v6"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
L="$M/output/thief-anchor-20261113/verify-r6/logs"
name=$1; root=$2; shift 2
cd "$SCR/$root" || exit 9
node "$M/_qa-hit-visible.mjs" "$@" > "$L/$name.log" 2>&1
ex=$?
e=$(grep -o 'energy [0-9]* of [0-9]* undisturbed at [0-9]* ms after the blow = [0-9.]*' "$L/$name.log" | awk '{print $NF}')
c=$(grep -o 'INFO count [0-9]* of [0-9]* own px = [0-9.]*' "$L/$name.log" | awk '{print $NF}')
h2b=$(grep -E '^  (PASS|FAIL)  H2b' "$L/$name.log" | awk '{print $1}')
v=$(grep -o 'VERDICT.*passed · [^·]*' "$L/$name.log" | sed 's/  *$//')
md=$(grep -o 'md5 [0-9a-f]*' "$L/$name.log" | head -1 | cut -c5-12)
echo "$name exit=$ex md5=$md H2b=$h2b energy=$e count=$c | $v"
