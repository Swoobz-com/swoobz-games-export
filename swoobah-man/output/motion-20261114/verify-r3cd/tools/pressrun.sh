#!/bin/bash
cd "$(dirname "$0")"
for dev in phone desktop; do for pg in def env; do
  node press4.mjs $dev 5891 $pg W-$dev-$pg > ../logs/press4-W-$dev-$pg.log 2>&1
  node press4.mjs $dev 5893 $pg P-$dev-$pg > ../logs/press4-P-$dev-$pg.log 2>&1
done; done
echo PRESS-DONE
