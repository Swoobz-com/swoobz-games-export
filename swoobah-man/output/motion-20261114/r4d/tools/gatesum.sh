#!/bin/bash
# r4d: verdict lines of every gate log -> gate-logs/SUMMARY.txt
cd "$(dirname "$0")/../gate-logs"
for f in gt hv-def hv-env lb ws xp-core.1 xp-core.2 xp-core.3; do
  echo "== $f"; grep -E "VERDICT|GREEN|RED|passed|failed|FAIL|1c " $f.log | grep -v "^  PASS" | cut -c1-220 | tail -n 8
done > SUMMARY.txt
cat SUMMARY.txt
