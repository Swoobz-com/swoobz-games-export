#!/bin/bash
# line 3: pre-r1 build (5872, no img param) vs worktree build ?img=png (5871), desktop + phone, default + env, 2 rounds each
cd "$(dirname "$0")"
for n in 1 2; do
 for vp in desktop phone; do
  for q in "" "env=new"; do
   t=$(echo "${q:-default}" | tr '=' '-')
   node vcap.mjs --base=http://localhost:5872 --vp=$vp --q="$q" --hash --shot="../l3/pre-$vp-$t-$n.png" --out="../l3/pre-$vp-$t-$n.json" 2>&1 | tail -1
   qq="img=png"; [ -n "$q" ] && qq="$q&img=png"
   node vcap.mjs --base=http://localhost:5871 --vp=$vp --q="$qq" --hash --shot="../l3/png-$vp-$t-$n.png" --out="../l3/png-$vp-$t-$n.json" 2>&1 | tail -1
  done
 done
done
echo L3DONE
