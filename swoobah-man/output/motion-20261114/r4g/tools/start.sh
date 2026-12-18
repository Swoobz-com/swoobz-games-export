T="C:/Users/Erstr/swoobz-work/m4/verify-r4f"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
OLD="C:/Users/Erstr/swoobz-work/m4/r4f/before"
cd "$T/tools"
nohup node srv.mjs 5494 "$CA" "$OLD" > "$T/logs/srv5494.log" 2>&1 &
nohup node srv.mjs 5496 "$BA" > "$T/logs/srv5496.log" 2>&1 &
sleep 1
cat "$T/logs/srv5494.log" "$T/logs/srv5496.log" | tee "$T/logs/pids.txt"
