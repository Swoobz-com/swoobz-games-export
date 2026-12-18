#!/bin/bash
cd "$(dirname "$0")"
for w in new old; do for u in def env; do node a5i.mjs phone $u $w > a5i-phone-$u-$w.log 2>&1; done; done
echo done > a5i-all.status
