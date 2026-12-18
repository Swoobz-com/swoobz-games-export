#!/bin/bash
# C1 follow-up: seed 2 alone, phone default, CA and BASE in parallel (the K series showed a clock-start artefact on seed idx 6 only)
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1re" VLOOP=1
mkdir -p "$VDATA"
node vrun.mjs synth after phone 16.667 def 2,8 R-after hashonly > ../logs/c1re-a.log 2>&1 &
node vrun.mjs synth before phone 16.667 def 2,8 R-before hashonly > ../logs/c1re-b.log 2>&1 &
wait
python - <<EOF
import json
a = json.load(open("C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1re/R-after.summary.json"))
b = json.load(open("C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1re/R-before.summary.json"))
for s in a["hashes"]:
    x, y = a["hashes"][s], b["hashes"][s]; n = min(len(x), len(y))
    print("C1 re-run phone def seed", s, "frames", len(x), len(y), "differing", sum(1 for i in range(n) if x[i] != y[i]), "first", next((i for i in range(n) if x[i] != y[i]), None))
EOF
