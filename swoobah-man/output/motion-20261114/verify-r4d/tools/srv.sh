#!/bin/bash
# start my two servers (CA 5494, BASE 5496) in the background; pids go to ../logs/pids.txt
T="C:/Users/Erstr/swoobz-work/m4/verify-r4d"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
cd "$T/tools"
nohup node serve2.mjs 5494 "$CA" > "$T/logs/srv5494.log" 2>&1 &
nohup node serve2.mjs 5496 "$BA" > "$T/logs/srv5496.log" 2>&1 &
sleep 1
cat "$T/logs/srv5494.log" "$T/logs/srv5496.log" | tee "$T/logs/pids.txt"
