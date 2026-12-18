#!/bin/bash
# serial frame-time matrix: DEV = desktop|phone, N runs, alternating build order
cd "$(dirname "$0")"
L="../logs"
DEV=$1; N=$2; START=${3:-1}
if [ "$DEV" = "desktop" ]; then ARGS="1600 900 1 0 1"; else ARGS="390 844 1 1 4"; fi
for i in $(seq $START $N); do
  for pgn in def env; do
    if [ "$pgn" = "def" ]; then E=0; else E=1; fi
    if [ $((i % 2)) -eq 1 ]; then ORD="after before"; else ORD="before after"; fi
    for b in $ORD; do
      if [ "$b" = "after" ]; then PORT=5891; else PORT=5893; fi
      node ft4.mjs ${b}_${DEV}_${pgn}_${i} $ARGS 2 $PORT $E >> $L/ft4-$DEV.log 2>&1
      echo "done ${b}_${DEV}_${pgn}_${i} $(date +%T)" >> $L/ft4-progress.log
    done
  done
done
echo "FTDONE $DEV $(date +%T)" >> $L/ft4-progress.log
