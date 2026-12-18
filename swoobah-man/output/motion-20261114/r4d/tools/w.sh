#!/bin/bash
# r4d: wait for a background task marker. bash w.sh <taskid> <marker> [maxsec]
T=C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/tasks
bash "$(dirname "$0")/waitfor.sh" "$T/$1.output" "$2" "${3:-900}"
tail -n 30 "$T/$1.output" | cut -c1-700
