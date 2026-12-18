#!/bin/bash
cd "$(dirname "$0")"
for B in after before; do for G in def env; do for V in desktop phone; do node vweight.mjs $B $G $V >> ../logs/weight.log 2>&1; done; done; done
echo WEIGHT-DONE >> ../logs/weight.log
