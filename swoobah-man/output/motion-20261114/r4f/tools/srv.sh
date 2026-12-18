#!/bin/bash
# 5491 = CA (new), /old/ = CA with the saved pre-r4f files; 5492 = BASE (read-only serving). pids -> ../logs/pids.txt
T="C:/Users/Erstr/swoobz-work/m4/r4f"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
mkdir -p "$T/logs" "$T/data"
cd "$T/tools"
nohup node srv.mjs 5491 "$CA" "$T/before" > "$T/logs/srv5491.log" 2>&1 &
nohup node srv.mjs 5492 "$BA" > "$T/logs/srv5492.log" 2>&1 &
sleep 1
cat "$T/logs/srv5491.log" "$T/logs/srv5492.log" | tee "$T/logs/pids.txt"
