#!/bin/bash
# must-fail control for C1: CA seed 5 (first seed of a fresh page, as in the K runs) with thief prog + 1e-6 at frame 500, hashes vs the BASE hashes of seed 5.
cd "$(dirname "$0")"
export VDATA="C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1ctl" VLOOP=1
mkdir -p "$VDATA"
node vrun.mjs synth after desktop 16.667 def 5 MF-after hashonly mut=500 > ../logs/c1ctl.log 2>&1
python - <<EOF
import json
a = json.load(open("C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1ctl/MF-after.summary.json"))["hashes"]["5"]
b = json.load(open("C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1plain/K-before-desktop-def.summary.json"))["hashes"]["5"]
c = json.load(open("C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c1plain/K-after-desktop-def.summary.json"))["hashes"]["5"]
n = min(len(a), len(b)); d = [i for i in range(n) if a[i] != b[i]]
n2 = min(len(c), len(b)); d2 = [i for i in range(n2) if c[i] != b[i]]
print("C1 MUST-FAIL control: CA seed 5 with prog+1e-6 at frame 500 vs BASE:", len(a), len(b), "frames; differing", len(d), "first", d[0] if d else None, "| unmutated CA vs BASE same seed differing:", len(d2))
EOF
