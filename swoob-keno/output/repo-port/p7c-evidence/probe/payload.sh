#!/usr/bin/env bash
# payload.sh <rev...>: raw and gzip bytes of the console files and keno-document.ts per commit
cd /c/Users/Erstr/swoobz-keno
for rev in "$@"; do
  for f in app/platform/public/originals/keno/js/keno-console.js app/platform/public/originals/keno/ui-s17/keno-console.css app/platform/components/casino/keno/keno-document.ts; do
    raw=$(git cat-file -s "$rev:$f")
    gz=$(git show "$rev:$f" | gzip -9 | wc -c)
    echo "$rev $(basename $f) raw $raw gzip $gz"
  done
done
