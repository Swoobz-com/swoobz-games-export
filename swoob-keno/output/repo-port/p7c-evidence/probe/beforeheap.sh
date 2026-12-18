#!/usr/bin/env bash
# beforeheap.sh: build the tree WITHOUT the two Instant lines (temporary), run 100 Instant rounds with heap samples,
# then restore the committed files and rebuild. The committed tree is never changed.
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
P=/c/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/p7c-evidence/probe
CSS=/c/Users/Erstr/swoobz-keno/app/platform/lib/casino/keno/presentation/keno-console.css
grep -v -e "--round-floor-ms: 500ms;" -e "--autoplay-gap-ms: 150ms;" "$CSS" > "$CSS.tmp" && mv "$CSS.tmp" "$CSS"
echo "lines left: $(grep -c 'round-floor-ms: 500ms\|autoplay-gap-ms: 150ms' $CSS)"
bash $P/rebuild.sh
grep -o "html.instant{[^}]*}" /c/Users/Erstr/swoobz-keno/app/platform/public/originals/keno/ui-s17/keno-console.css
cd $P && AGAIN=1 HEAP=1 bash inst.sh before200clean 100 390x844 | grep -o "gap ms.*\|samples.*"
cd /c/Users/Erstr/swoobz-keno && git checkout -- app/platform && bash $P/rebuild.sh && git status --short && echo restored
