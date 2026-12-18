#!/bin/sh
# prints worktree-vs-HEAD blob equality for the delta files + git status
cd /c/Users/Erstr/swoobz-keno
for f in app/platform/public/originals/keno/ui-s17/look-n.js app/platform/lib/casino/originals-tile-rtp.ts app/platform/lib/casino/originals-tile-rtp.test.ts app/platform/lib/casino/keno/build-presentation.mjs app/platform/components/casino/keno/keno-document.ts app/platform/public/originals/keno/source-manifest.json; do
  a=$(git show HEAD:$f | md5sum | cut -c1-8); b=$(md5sum $f | cut -c1-8); [ "$a" = "$b" ] && s=same || s=DIFF; echo "$s $a $b $(basename $f)"
done
echo "status: $(git status --short | tr '\n' ' ')"
