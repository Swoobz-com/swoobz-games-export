#!/bin/bash
# line 3 clean rerun, desktop only, 3 rounds, sequential (the first run overlapped with an orphaned copy of itself)
cd "$(dirname "$0")"; mkdir -p ../l3b
for n in 1 2 3; do
  for q in "" "env=new"; do
   t=$(echo "${q:-default}" | tr '=' '-')
   node vcap.mjs --base=http://localhost:5872 --vp=desktop --q="$q" --hash --shot="../l3b/pre-desktop-$t-$n.png" --out="../l3b/pre-desktop-$t-$n.json" 2>&1 | tail -1
   qq="img=png"; [ -n "$q" ] && qq="$q&img=png"
   node vcap.mjs --base=http://localhost:5871 --vp=desktop --q="$qq" --hash --shot="../l3b/png-desktop-$t-$n.png" --out="../l3b/png-desktop-$t-$n.json" 2>&1 | tail -1
  done
done
echo L3BDONE
