#!/bin/bash
# line 4 batch B: settled hashes (5 s quiet before the fixed frame), truncation, env tree, 4g, hang, slow.
cd "$(dirname "$0")"; mkdir -p ../l4b
ROOT="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/vf/ship"
P=6000
run() { local scn=$1 q=$2 wait=$3; shift 3; P=$((P+1)); node vfr.mjs --root="$ROOT" --port=$P --q="$q" --scn="$scn" --wait=$wait --hash --settle=5 --shot="../l4b/$scn.png" --out="../l4b/$scn.json" "$@" 2>&1 | tail -1; }
run s-base-ship-1 "" 40; run s-base-ship-2 "" 40; run s-base-png-1 "img=png" 40; run s-base-png-2 "img=png" 40
run s-all-404 "" 40 "--rule=/_img/ship/::404"; run s-all-corrupt "" 40 "--rule=/_img/ship/::corrupt"; run s-all-zero "" 40 "--rule=/_img/ship/::zero"
run s-all-404-b "" 40 "--rule=/_img/ship/::404"
run s-plate-404 "" 40 "--rule=characterpacman/_img/ship/::404"; run s-plate-corrupt "" 40 "--rule=characterpacman/_img/ship/::corrupt"
run s-thiefclips-404 "" 40 "--rule=assets/player-clips/.*/_img/ship/::404"; run s-thiefclips-corrupt "" 40 "--rule=assets/player-clips/.*/_img/ship/::corrupt"; run s-thiefclips-zero "" 40 "--rule=assets/player-clips/.*/_img/ship/::zero"
run s-rope-404 "" 40 "--rule=assets/rope/_img/ship/::404"; run s-rope-zero "" 40 "--rule=assets/rope/_img/ship/::zero"
# truncation: ship (half file, clean HTTP framing) vs the same on the PNG path
run t-rope-ship-trunc50 "" 40 "--rule=assets/rope/_img/ship/drop[.]webp::trunc:0.5"
run t-rope-ship-trunc90 "" 40 "--rule=assets/rope/_img/ship/drop[.]webp::trunc:0.9"
run t-rope-png-trunc50 "img=png" 40 "--rule=assets/rope/drop[.]png::trunc:0.5"
run t-plate-ship-trunc50 "" 40 "--rule=characterpacman/_img/ship/::trunc:0.5"
run t-plate-png-trunc50 "img=png" 40 "--rule=characterpacman/board-plate-XL[.]png::trunc:0.5"
# env tree
run e-base-ship "env=new" 60; run e-base-png "env=new&img=png" 60
run e-all-404 "env=new" 60 "--rule=/_img/ship/::404"; run e-all-corrupt "env=new" 60 "--rule=/_img/ship/::corrupt"
run e-env-404 "env=new" 60 "--rule=assets/env-world/.*/_img/ship/::404"; run e-env-corrupt "env=new" 60 "--rule=assets/env-world/.*/_img/ship/::corrupt"; run e-env-zero "env=new" 60 "--rule=assets/env-world/.*/_img/ship/::zero"
echo L4BDONE
