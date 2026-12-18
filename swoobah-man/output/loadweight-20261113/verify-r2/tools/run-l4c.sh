#!/bin/bash
# line 4 batch C: 4g throttle fallback, hang, slow, trickle. No hash; screenshot of whatever state the board is in at the end of the window.
cd "$(dirname "$0")"; mkdir -p ../l4c
ROOT="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/vf/ship"
P=6300
run() { local scn=$1 q=$2 wait=$3 net=$4; shift 4; P=$((P+1)); node vfr2.mjs --root="$ROOT" --port=$P --q="$q" --scn="$scn" --wait=$wait --net=$net --shot2="../l4c/$scn.png" --out="../l4c/$scn.json" "$@" 2>&1 | tail -1; }
for i in 1 2; do
run c4g-base-ship-$i "" 90 4g; run c4g-base-png-$i "img=png" 90 4g
done
run c4g-all-404 "" 90 4g "--rule=/_img/ship/::404"
run c4g-gclip-corrupt "" 90 4g "--rule=assets/ghost-clips/.*/_img/ship/::corrupt"
run c4g-plate-404 "" 90 4g "--rule=characterpacman/_img/ship/::404"
run c4g-rope-404 "" 90 4g "--rule=assets/rope/_img/ship/::404"
run h-plate-ship "" 45 none "--rule=characterpacman/_img/ship/::hang"
run h-plate-png "img=png" 45 none "--rule=characterpacman/board-plate-XL[.]png::hang"
run h-thiefclips-ship "" 45 none "--rule=assets/player-clips/.*/_img/ship/::hang"
run h-gclip1-ship "" 45 none "--rule=assets/ghost-clips/cyan/strike/_img/ship/::hang"
run h-gclip1-png "img=png" 45 none "--rule=assets/ghost-clips/cyan/strike/.*[.]png::hang"
run h-rope-ship "" 45 none "--rule=assets/rope/_img/ship/::hang"
run h-thiefwalk-ship "" 45 none "--rule=assets/player/_img/ship/::hang"
run hh-plate-ship "" 45 none "--rule=characterpacman/_img/ship/::halfhang"
run sl-plate-3s "" 45 none "--rule=characterpacman/_img/ship/::slow:3000"
run sl-all-800 "" 60 none "--rule=/_img/ship/::slow:800"
run tr-plate "" 60 none "--rule=characterpacman/_img/ship/::trickle"
echo L4CDONE
