#!/bin/bash
# r4d: block until <file> contains <marker> or <maxsec> pass; 2 s polls (a foreground stand-in for a monitor)
f="$1"; m="$2"; max="${3:-600}"; t=0
while [ $t -lt $max ]; do grep -q "$m" "$f" 2>/dev/null && { echo "found $m after ${t}s"; exit 0; }; sleep 2; t=$((t+2)); done
echo "timeout ${max}s without $m"; exit 1
