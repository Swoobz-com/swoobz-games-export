#!/usr/bin/env bash
# gates.sh <logname>: biome format, rebuild, then the keno-scoped tests with explicit paths; log in ../logs
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
LOG=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/logs/$1.log
cd /c/Users/Erstr/swoobz-keno/app/platform
node_modules/.bin/biome format --write lib/casino/keno/keno-console.test.ts lib/casino/keno/presentation/keno-console.js lib/casino/keno/presentation/keno-console.css lib/casino/keno/build-presentation.mjs > /dev/null
bash /c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/probe/rebuild.sh
npx vitest run lib/casino/keno components/casino/keno lib/originals/perf/keno-payload-budget.test.ts app/casino/keno lib/originals/keno- > "$LOG" 2>&1
echo "vitest exit $?"
grep -E "Test Files|Tests |FAIL|×" "$LOG" | sed 's/\x1b\[[0-9;]*m//g' | head -30
