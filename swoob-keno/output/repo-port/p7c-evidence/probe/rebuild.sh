#!/usr/bin/env bash
# rebuild the keno presentation from the frozen source, then the harness bundle (it compiles keno-document.ts with the SRI pins)
set -euo pipefail
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd /c/Users/Erstr/swoobz-keno
SOURCE_DIR=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree \
  node app/platform/lib/casino/keno/build-presentation.mjs | tail -1
cd /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/harness
node build.mjs wt > /dev/null && echo "harness rebuilt"
