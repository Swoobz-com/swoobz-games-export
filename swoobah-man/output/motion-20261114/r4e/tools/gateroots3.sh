#!/bin/bash
# r4e E5 series 1 showed 9f on every BASE run: the BASE gate root had no output/font and no output/rope-preview
# (CA root has them), so geist.woff2 404'd and the cash-out sign fell back to its placeholder on BASE only.
# List both roots' output/, then junction the two missing BASE folders (read-only links into BASE, nothing copied).
SP="C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad"
BW="C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man"
echo "--- CA root output:"; ls "$SP/r4c/gate/output"
echo "--- BASE root output (before):"; ls "$SP/r4e/gate-base/output"
if [ "$1" = fix ]; then
  for d in font rope-preview; do
    if [ ! -e "$SP/r4e/gate-base/output/$d" ]; then
      W=$(cygpath -w "$SP/r4e/gate-base/output/$d"); T=$(cygpath -w "$BW/output/$d")
      powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$W' -Target '$T' | Out-Null"
    fi
  done
  echo "--- BASE root output (after):"; ls "$SP/r4e/gate-base/output"
  md5sum "$SP/r4e/gate-base/output/rope-preview/sign-plate.png" "$BW/output/rope-preview/sign-plate.png" "$SP/r4c/gate/output/rope-preview/sign-plate.png"
fi
echo ROOTS3-DONE
