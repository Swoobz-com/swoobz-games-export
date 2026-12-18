#!/bin/bash
cd "$(dirname "$0")"
for t in 5862 5861; do
  HVTARGET=$t HVSEEDS=11,2,8 node hv-curve.mjs > ../data/hv-curve-$t-def.ndjson 2> ../logs/hv-curve-$t-def.err
  HVTARGET=$t HVPAGE='boardxl.html?env=new' HVSEEDS=11,2 node hv-curve.mjs > ../data/hv-curve-$t-env.ndjson 2> ../logs/hv-curve-$t-env.err
done
echo CURVE-DONE > ../logs/curve.done
