#!/bin/bash
# line 7: LB5 (second assertion, floor 0.60, near-third b* swing) against plate variants on the shipped build. One lavabounce run per root.
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/a8f85009-c991-4438-8edf-0965e0db17a2/scratchpad"
M="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man"
V="$M/output/loadweight-20261113/verify-r2"
L="$V/lb7b"; mkdir -p "$L"
cd "$V/tools"
one() { local tag=$1 root=$2 port=$3 rep=$4
  node vfault.mjs "$root" $port > /dev/null 2>&1 & local pid=$!
  sleep 1.5
  cd "$root"; CAM_PORT=$port node "$M/_qa-lavabounce.mjs" > "$L/$tag-$rep.log" 2>&1; local ex=$?; cd "$V/tools"
  curl -s "http://localhost:$port/__log" > "$L/$tag-$rep.srv.json"
  local pl=$(python -c "import json;r=json.load(open('$L/$tag-$rep.srv.json'));print('plate-ship',[x['status'] for x in r if 'board-plate-XL.webp' in x['path']],'plate-png',sum(1 for x in r if 'board-plate-XL.png' in x['path']),'ship',sum(1 for x in r if '/_img/ship/' in x['path']))")
  kill $pid 2>/dev/null
  local line=$(grep -A4 "LB5  *THE FLICKER" "$L/$tag-$rep.log" | grep -m1 "near-third" | sed 's/^ *//' | cut -c1-170)
  echo "$tag#$rep exit=$ex | $(grep -c ' FAIL ' "$L/$tag-$rep.log") FAIL | $pl | $line"; }
P=5900
for tag in q60 q70 q80 q85 q90 q95 q100 lossless q90n1 q90n2 q90n3; do
  R="$SP/vf/plate-$tag"; node vf-plateroot.mjs "$R" "$SP/vf/plates/$tag.webp" > /dev/null
  P=$((P+1)); one $tag "$R" $P 1
done
# repeat the shipped-identical q90 root and the noise-perturbed ones a second time (determinism of the gate itself)
P=$((P+1)); one q90 "$SP/vf/plate-q90" $P 2
P=$((P+1)); one q90n1 "$SP/vf/plate-q90n1" $P 2
P=$((P+1)); one lossless "$SP/vf/plate-lossless" $P 2
# PNG control (pre-r1 loader, PNG plate)
P=$((P+1)); one pre-png "$SP/vf/pre" $P 1
P=$((P+1)); one pre-png "$SP/vf/pre" $P 2
echo L7DONE
