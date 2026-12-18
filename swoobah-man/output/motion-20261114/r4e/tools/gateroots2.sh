#!/bin/bash
# finish the BASE gate root: junctions via PowerShell, route json from the r4c root (BASE has none in characterpacman/)
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
R="$SP/r4e/gate-base"
for d in assets docs js tools; do powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$R/$d' -Target '$BA/$d' | Out-Null"; done
powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$R/characterpacman/_img' -Target '$BA/characterpacman/_img' | Out-Null"
cp "$SP/r4c/gate/characterpacman/route-xl-tim-57x29.json" "$R/characterpacman/"
echo "route json: r4c root $(md5sum "$SP/r4c/gate/characterpacman/route-xl-tim-57x29.json" | cut -c1-32) CA $(md5sum "$CA/characterpacman/route-xl-tim-57x29.json" 2>/dev/null | cut -c1-32)"
echo "BASE root xlplay via junction $(md5sum "$R/js/xlplay.js" | cut -c1-32) boardxl.js $(md5sum "$R/js/boardxl.js" | cut -c1-32)"
ls -la "$R" "$R/characterpacman"
