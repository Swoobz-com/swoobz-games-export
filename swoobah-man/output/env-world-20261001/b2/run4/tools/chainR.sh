#!/bin/sh
# run4 regression chain on the NEW worktree file, one browser job at a time; free memory logged before each job.
cd "$(dirname "$0")" || exit 1
export VPORT=5493
mem() { powershell -NoProfile -Command "[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,2)"; }
for job in "a1.cjs" "g1.cjs desktop" "g1.cjs phone2" "a5nf.cjs" "hostile.cjs ^(idx-v01|lay-v05|mask-v01)$"; do
  name=$(echo "$job" | cut -d' ' -f1-2 | tr ' ' '_' | tr -d '^$()|')
  echo "== $job  free GB $(mem)  start $(date +%H:%M:%S)" >> ../chainR.log
  # shellcheck disable=SC2086
  timeout 1500 node $job > "../log-$name.txt" 2>&1
  echo "   exit $?  end $(date +%H:%M:%S)" >> ../chainR.log
done
node hostile-post.cjs > ../log-hostile-post.txt 2>&1
echo "== done $(date +%H:%M:%S)" >> ../chainR.log
