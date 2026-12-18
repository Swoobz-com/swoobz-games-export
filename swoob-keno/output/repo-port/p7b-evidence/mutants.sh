#!/bin/bash
# Mutation proof: each mutant edits ONE source guard, rebuilds, runs keno-console.test.ts, must FAIL; the source is restored after each.
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
export SOURCE_DIR="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree"
cd /c/Users/Erstr/swoobz-keno || exit 1
KC=app/platform/lib/casino/keno/presentation/keno-console.js
RH=app/platform/lib/casino/keno/presentation/round-host.js
BAK=/tmp/mut-bak
mkdir -p $BAK
cp $KC $BAK/keno-console.js
cp $RH $BAK/round-host.js
run() {
  node app/platform/lib/casino/keno/build-presentation.mjs > /dev/null 2>&1 || { echo "BUILD FAILED"; return; }
  (cd app/platform && npx vitest run lib/casino/keno/keno-console.test.ts 2>&1 | grep -a "FAIL \|Tests \|Test Files" | sed 's/\x1b\[[0-9;]*m//g' | cut -c1-210)
}
restore() { cp $BAK/keno-console.js $KC; cp $BAK/round-host.js $RH; }

echo "=== M0 control: unmodified ==="; run

echo "=== M1 (9b): delete the WAGER_LADDER.includes check in round-host setWager ==="
python3 - <<'PY'
p="app/platform/lib/casino/keno/presentation/round-host.js"
s=open(p,encoding="utf8").read()
a="if (typeof micro !== \"bigint\" || !WAGER_LADDER.includes(micro))"
assert s.count(a)==1
s=s.replace(a,"if (typeof micro !== \"bigint\")")
open(p,"w",encoding="utf8").write(s)
PY
run; restore

echo "=== M2 (9c): delete the autoplay-gap guard (autoplayActive) from wagerRequestOpen ==="
python3 - <<'PY'
p="app/platform/lib/casino/keno/presentation/keno-console.js"
s=open(p,encoding="utf8").read()
a="typeof micro === \"bigint\" && !busy && !autoplayActive && phase === \"pick\""
assert s.count(a)==1
s=s.replace(a,"typeof micro === \"bigint\" && !busy && phase === \"pick\"")
open(p,"w",encoding="utf8").write(s)
PY
run; restore

echo "=== M3 (item 3): the old choose(): dispatch only when the value differs from the one after the option removal ==="
python3 - <<'PY'
p="app/platform/lib/casino/keno/presentation/keno-console.js"
s=open(p,encoding="utf8").read()
a="if (roundsSel.value !== before)"
assert s.count(a)==1
s=s.replace(a,"if (roundsSel.value !== value)")
s=s.replace("\t\t\troundsSel.value = value;\n\t\t\t// Dropping","\t\t\t// Dropping")
open(p,"w",encoding="utf8").write(s)
PY
run; restore

echo "=== M4 (item 2): maxLength back to 3 ==="
sed -i 's/input.maxLength = AUTO_ROUNDS_DIGITS;/input.maxLength = 3;/' $KC
run; restore

echo "=== M5 (9a): a Number( in the console source ==="
sed -i 's/^export const MICRO_PER_UNIT = 1_000_000n;/export const MICRO_PER_UNIT = 1_000_000n;\nexport const sneaky = (t) => Number(t);/' $KC
run; restore

echo "=== M6 (9a): Math.round outside the pixel helper ==="
sed -i 's/^export const AUTO_ROUNDS_MIN = 1;/export const AUTO_ROUNDS_MIN = Math.round(1);/' $KC
run; restore

node app/platform/lib/casino/keno/build-presentation.mjs > /dev/null 2>&1
echo "=== restored: control again ==="; (cd app/platform && npx vitest run lib/casino/keno/keno-console.test.ts 2>&1 | grep -a "Tests " | sed 's/\x1b\[[0-9;]*m//g')
git status --short | head
