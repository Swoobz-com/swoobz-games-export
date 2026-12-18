#!/bin/bash
# kill MY vserve on a port (5491/5492 only), after checking its command line names vserve.mjs
P=$1
case "$P" in 5491|5492) ;; *) echo "refuse port $P"; exit 1 ;; esac
for pid in $(netstat -ano | grep -E ":$P " | grep LISTENING | awk '{print $5}' | sort -u); do
  cl=$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter 'ProcessId=$pid').CommandLine")
  echo "pid $pid: $cl"
  if echo "$cl" | grep -q "r4e/tools/vserve.mjs"; then taskkill //PID $pid //F; else echo "not mine, left alone"; fi
done
