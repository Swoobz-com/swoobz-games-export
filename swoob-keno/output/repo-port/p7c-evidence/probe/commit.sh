#!/usr/bin/env bash
# commit.sh <message file>: stage the keno build + sources (whole files), commit through the hooks, show the result
export PATH="/c/Users/Erstr/tools/node-v24.22.1-win-x64:$PATH"
cd /c/Users/Erstr/swoobz-keno
git add app/platform/components/casino/keno/keno-document.ts app/platform/lib/casino/keno app/platform/public/originals/keno ${EXTRA:-}
git -c user.name=Erstr -c user.email=erstrijbis@gmail.com commit -F "$1" > /c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/hook.log 2>&1
echo "commit exit $?"
tail -4 /c/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/hook.log
git log --oneline -1
git show --stat HEAD | tail -12
echo "status:"; git status --short
