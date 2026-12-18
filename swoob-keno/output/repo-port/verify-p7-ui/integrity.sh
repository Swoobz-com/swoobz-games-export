#!/bin/sh
# HEAD + status + delta-file blob equality. DIFF line = contamination, not a finding.
cd /c/Users/Erstr/swoobz-keno
echo "HEAD $(git rev-parse --short HEAD)"
P=app/platform
for f in $P/public/originals/keno/js/game.js $P/public/originals/keno/js/keno-console.js $P/public/originals/keno/ui-s17/keno-console.css $P/public/originals/keno/ui-s17/look-n.js $P/public/originals/keno/ui-v2/v2.js $P/public/originals/keno/source-manifest.json $P/lib/casino/keno/build-presentation.mjs $P/lib/casino/keno/presentation/keno-console.js $P/lib/casino/keno/presentation/keno-console.css $P/lib/casino/keno/keno-console.test.ts $P/components/casino/keno/keno-document.ts; do
  a=$(git show HEAD:$f | md5sum | cut -c1-8); b=$(md5sum $f | cut -c1-8)
  [ "$a" = "$b" ] && s=same || s=DIFF
  echo "$s $a $b $(basename $f)"
done
echo "status: [$(git status --short | tr '\n' ' ')]"
