# usage: source env.sh new|prev
V2=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/art/r3/rig/v2
SP=/c/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/eb8f19e2-7c92-4272-9975-b45d6d6e8008/scratchpad/spine/node_modules
export KENO=$(cygpath -w /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno)
if [ "$1" = prev ]; then export RIG_DIR=$(cygpath -w $V2/prev-v2fix); else export RIG_DIR=$(cygpath -w $V2); fi
export OUT=$(cygpath -w $V2/verify/delta/$1)
mkdir -p $V2/verify/delta/$1
export SPINE_CORE=$(cygpath -w $SP/@esotericsoftware/spine-core/dist/index.js)
export CANVAS=$(cygpath -w $SP/@napi-rs/canvas/index.js)
export PYTHONPATH=$(cygpath -w $V2/verify/delta/src)
