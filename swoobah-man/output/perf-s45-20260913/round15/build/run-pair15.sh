#!/usr/bin/env bash
set -u
ROOT='/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man'
BUILD="$ROOT/output/perf-s45-20260913/round15/build"
PAIR="${1:?pair}"; PHONE="${2:-0}"; ORDER="${3:-head-first}"
VIEW=$([ "$PHONE" = 1 ] && echo phone || echo desktop)
OUT="$BUILD/layer-a/$VIEW/pair-$PAIR"; mkdir -p "$OUT"
HEADTREE=$(mktemp -d "/c/Users/Erstr/AppData/Local/Temp/swoobah-r15-${VIEW}-p${PAIR}-XXXXXX")
cleanup(){ rm -rf "$HEADTREE"; }
trap cleanup EXIT
cd "$ROOT"
git -c core.autocrlf=false -c core.eol=lf archive HEAD | tar -x -C "$HEADTREE"
HMD5=$(md5sum "$HEADTREE/js/xlplay.js"|awk '{print $1}'); RMD5=$(md5sum js/xlplay.js|awk '{print $1}')
[ "$HMD5" = 18650781923c1e7ad875167239c99625 ] || { echo BAD_HEAD_MD5; exit 2; }
printf 'pair=%s\nview=%s\norder=%s\nhead_tree=%s\nhead_md5=%s\nr15_md5=%s\n' "$PAIR" "$VIEW" "$ORDER" "$HEADTREE" "$HMD5" "$RMD5" > "$OUT/meta.txt"
run(){ local tree=$1 md=$2 tag=$3 port=$4; mkdir -p "$OUT/$tag"; VGAME="$tree" VMD5="$md" VPORT="$port" VOUT="$OUT/$tag" VTAG="$tag" VPHONE="$PHONE" VSEED="$((20260910 + PAIR))" VSECS=50 VSETTLE_MS=0 node "$BUILD/churn15.mjs" > "$OUT/$tag.log" 2>&1; cat "$OUT/$tag.log"; }
BASE=$((5470 + PAIR*4 + PHONE*40))
if [ "$ORDER" = head-first ]; then run "$HEADTREE" "$HMD5" head "$BASE"; run "$ROOT" "$RMD5" r15 "$((BASE+1))"; else run "$ROOT" "$RMD5" r15 "$BASE"; run "$HEADTREE" "$HMD5" head "$((BASE+1))"; fi
echo "head_tree_deleted_by_trap=$HEADTREE" >> "$OUT/meta.txt"
