#!/bin/bash
# line 4 batch A: whole-tree and per-class faults, default URL + env URL, no throttle. Each run = own port, own fault server child.
cd "$(dirname "$0")"; mkdir -p ../l4
ROOT="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad/vf/ship"
P=5900
run() { local scn=$1 q=$2 wait=$3; shift 3; P=$((P+1)); node vfr.mjs --root="$ROOT" --port=$P --q="$q" --scn="$scn" --wait=$wait --hash --shot="../l4/$scn.png" --out="../l4/$scn.json" "$@" 2>&1 | tail -1; }
run base-ship "" 40
run base-png "img=png" 40
for m in 404 corrupt zero trunc:0.5 truncchunk:0.5 junkhead; do run "all-${m/:/}" "" 40 "--rule=/_img/ship/::$m"; done
declare -A CLS=( [plate]='characterpacman/_img/ship/' [pellets]='assets/pellets/_img/ship/' [thief]='assets/player/_img/ship/' [thiefclips]='assets/player-clips/.*/_img/ship/' [warden]='assets/hunter(-loom)?/_img/ship/' [wardenclips]='assets/hunter-clips/.*/_img/ship/' [ghostsmall]='assets/ghosts-small/_img/ship/' [ghostclips]='assets/ghost-clips/.*/_img/ship/' [rope]='assets/rope/_img/ship/' [sign]='output/rope-preview/_img/ship/' )
for c in plate pellets thief thiefclips warden wardenclips ghostsmall ghostclips rope sign; do
  for m in 404 corrupt zero; do run "cls-$c-$m" "" 40 "--rule=${CLS[$c]}::$m"; done
done
echo L4ADONE
