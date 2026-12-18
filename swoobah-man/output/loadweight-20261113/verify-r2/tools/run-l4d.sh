#!/bin/bash
# line 4 batch D: aborted transfers (full Content-Length declared, half body, socket destroyed) -> must raise img error -> PNG fallback
cd "$(dirname "$0")"; mkdir -p ../l4d
ROOT="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/vf/ship"
P=6400
run() { local scn=$1 q=$2 wait=$3 net=$4; shift 4; P=$((P+1)); node vfr2.mjs --root="$ROOT" --port=$P --q="$q" --scn="$scn" --wait=$wait --net=$net --hash --settle=5 --shot2="../l4d/$scn.png" --shot="../l4d/$scn-hash.png" --out="../l4d/$scn.json" "$@" 2>&1 | tail -1; }
run a-plate "" 40 none "--rule=characterpacman/_img/ship/::abort:0.5"
run a-rope "" 40 none "--rule=assets/rope/_img/ship/::abort:0.5"
run a-all "" 60 none "--rule=/_img/ship/::abort:0.5"
run a-env-zones "env=new" 60 none "--rule=assets/env-world/.*/_img/ship/::abort:0.5"
echo L4DDONE
