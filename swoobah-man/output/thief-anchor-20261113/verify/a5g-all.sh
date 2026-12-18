#!/bin/bash
cd "$(dirname "$0")"
for w in new old; do for v in desk phone; do for u in def env; do node a5g.mjs $v $u $w > a5g-$v-$u-$w.log 2>&1; done; done; done
echo done > a5g-all.status
