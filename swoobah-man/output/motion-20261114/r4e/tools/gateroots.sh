#!/bin/bash
# r4e gate roots. CA root = the r4c scratch root (junctions into CA), page copy refreshed from CA.
# BASE root = a new scratch root with junctions into BASE (read-only use), page copied from BASE. Nothing in CA/BASE is written.
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
CA="C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man"
BA="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
cp "$CA/boardxl.html" "$SP/r4c/gate/boardxl.html"
R="$SP/r4e/gate-base"
if [ ! -d "$R" ]; then
  mkdir -p "$R/characterpacman" "$R/output/xlplay"
  W=$(cygpath -w "$R"); WB=$(cygpath -w "$BA")
  for d in assets docs js tools; do cmd //c mklink /J "$W\\$d" "$WB\\$d"; done
  cmd //c mklink /J "$W\\characterpacman\\_img" "$WB\\characterpacman\\_img"
  for f in board-plate-XL-ungraded.png board-plate-XL.png route-xl-tim-57x29.json; do cp "$BA/characterpacman/$f" "$R/characterpacman/$f"; done
  cp "$SP/r4c/gate/serve.mjs" "$R/serve.mjs"
fi
cp "$BA/boardxl.html" "$R/boardxl.html"
echo "CA root page $(md5sum "$SP/r4c/gate/boardxl.html" | cut -c1-32)  CA page $(md5sum "$CA/boardxl.html" | cut -c1-32)"
echo "BASE root page $(md5sum "$R/boardxl.html" | cut -c1-32)  served xlplay via junction $(md5sum "$R/js/xlplay.js" | cut -c1-32)"
ls -la "$R" "$R/characterpacman"
