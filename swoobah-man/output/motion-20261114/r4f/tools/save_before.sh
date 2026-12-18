#!/bin/bash
set -e
CA=/c/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
OUT=/c/Users/Erstr/swoobz-work/m4/r4f
mkdir -p "$OUT/before/js"
cp "$CA/boardxl.html" "$OUT/before/"
cp "$CA/js/xlsfx.js" "$CA/js/xlplay.js" "$OUT/before/js/"
md5sum "$OUT/before/boardxl.html" "$OUT/before/js/"*
