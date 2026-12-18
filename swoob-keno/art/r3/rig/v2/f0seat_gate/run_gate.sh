#!/bin/sh
# rigotty f0-seat: run gateotty's OWN delta instrument (verify/delta/src, read-only) on a rig dir.
# usage: run_gate.sh <tag> <rig_dir_posix>   -> outputs in scratchpad/f0gate/<tag>/
set -e
V2=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/art/r3/rig/v2
SCR=/c/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/eb8f19e2-7c92-4272-9975-b45d6d6e8008/scratchpad
SP=$SCR/spine/node_modules
export KENO=$(cygpath -w $V2/../../../..)
export RIG_DIR=$(cygpath -w $2)
mkdir -p $SCR/f0gate/$1
export OUT=$(cygpath -w $SCR/f0gate/$1)
export SPINE_CORE=$(cygpath -w $SP/@esotericsoftware/spine-core/dist/index.js)
export CANVAS=$(cygpath -w $SP/@napi-rs/canvas/index.js)
export PYTHONPATH=$(cygpath -w $V2/verify/delta/src)
export PYTHONDONTWRITEBYTECODE=1
SRC=$V2/verify/delta/src
node $SRC/dumpquads.mjs
python $SRC/cannon_seq.py > $SCR/f0gate/$1/cannon_seq.log 2>&1
python $SRC/mouthgap.py
for t in 0.1 0.02; do MTH=$t python $SRC/mouthgap_th.py; done
python $SRC/mouthlook.py > $SCR/f0gate/$1/mouthlook.log 2>&1 || echo mouthlook_failed
