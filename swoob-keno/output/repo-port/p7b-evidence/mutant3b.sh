#!/bin/bash
# M3b: the ORIGINAL choose() logic (value compared after the option removal), nothing else changed.
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
export SOURCE_DIR="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree"
cd /c/Users/Erstr/swoobz-keno || exit 1
KC=app/platform/lib/casino/keno/presentation/keno-console.js
cp $KC /tmp/mut-bak/keno-console.js
python3 - <<'PY'
p="app/platform/lib/casino/keno/presentation/keno-console.js"
s=open(p,encoding="utf8").read()
a="""			roundsSel.value = value;
			// Dropping the selected custom option moves the select by itself, with no event. Compare with the
			// value from before any of that, so the card (Start label, hint, chips) hears about every net change.
			if (roundsSel.value !== before)
				roundsSel.dispatchEvent(new win.Event("change", { bubbles: true }));
"""
b="""			if (roundsSel.value !== value) {
				roundsSel.value = value;
				roundsSel.dispatchEvent(new win.Event("change", { bubbles: true }));
			}
"""
assert s.count(a)==1
s=s.replace(a,b).replace("			const before = roundsSel.value;\n","")
open(p,"w",encoding="utf8").write(s)
PY
node app/platform/lib/casino/keno/build-presentation.mjs > /dev/null 2>&1 || echo BUILD FAILED
(cd app/platform && npx vitest run lib/casino/keno/keno-console.test.ts 2>&1 | grep -a "FAIL \|Tests \|expected" | sed 's/\x1b\[[0-9;]*m//g' | cut -c1-220)
cp /tmp/mut-bak/keno-console.js $KC
node app/platform/lib/casino/keno/build-presentation.mjs > /dev/null 2>&1
(cd app/platform && npx vitest run lib/casino/keno/keno-console.test.ts 2>&1 | grep -a "Tests " | sed 's/\x1b\[[0-9;]*m//g')
