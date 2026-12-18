#!/usr/bin/env bash
# Round 18 continuation: diff/task-only-r18.diff (r17 -> r18, allow-list files) and diff/full-vs-head-r18.diff (LF HEAD -> r18).
set -e
G=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export
S=$G/swoobah-man
R=$S/output/perf-s45-20260913/round18
P=$R/build/preedit
mkdir -p $R/diff
T=$R/diff/task-only-r18.diff
F=$R/diff/full-vs-head-r18.diff
: > $T; : > $F
cd $S
d() { git -c core.autocrlf=false diff --no-index --text "$1" "$2" >> "$3" || true; }
d optimization/_xlplay-r17-backup.js js/xlplay.js $T
d $P/probe-dispagree-r17.mjs tools/s45/_probe-dispagree.mjs $T
d $P/probe-s44-r17.mjs tools/s41/_probe-s44.mjs $T
d $P/qa-xl-play-r17.mjs _qa-xl-play.mjs $T
d $P/REVISIT-BOUND-r17.md optimization/REVISIT-BOUND.md $T
d /dev/null optimization/_xlplay-r18a-partial.js $T
H=$(mktemp -d)
trap 'rm -rf "$H"' EXIT
cd $G
for f in js/xlplay.js tools/s45/_probe-dispagree.mjs tools/s41/_probe-s44.mjs _qa-xl-play.mjs; do
  mkdir -p "$H/$(dirname $f)"
  if git -c core.autocrlf=false -c core.eol=lf cat-file -e HEAD:swoobah-man/$f 2>/dev/null; then git -c core.autocrlf=false -c core.eol=lf show HEAD:swoobah-man/$f > "$H/$f"; else : > "$H/$f"; fi
done
md5sum "$H/js/xlplay.js"
cd $S
for f in js/xlplay.js tools/s45/_probe-dispagree.mjs tools/s41/_probe-s44.mjs _qa-xl-play.mjs; do d "$H/$f" "$f" $F; done
d /dev/null optimization/REVISIT-BOUND.md $F
wc -l $T $F
md5sum $T $F
