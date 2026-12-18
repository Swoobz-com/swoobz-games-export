#!/bin/bash
# srv.sh ca|base|before  -> starts the server for that build on its port, records the PID in logs/pid-<name>
T=C:/Users/Erstr/swoobz-work/m4/verify-r4c
CA=C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
BASE=C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man
BEF=C:/Users/Erstr/swoobz-work/m4/r4e/before
case "$1" in
  ca) P=5494; R=$CA; O="" ;;
  base) P=5496; R=$BASE; O="" ;;
  before) P=5496; R=$CA; O=$BEF ;;
esac
node $T/tools/vserve5.mjs $P $R $O > $T/logs/srv-$1.log 2>&1 &
echo $! > $T/logs/pid-$1
sleep 1
cat $T/logs/srv-$1.log
