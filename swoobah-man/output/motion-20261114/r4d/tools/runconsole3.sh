#!/bin/bash
# r4d check 6, env page: walk 30 s, then (if no ending yet) a real Buster through the test seam so the round ends
cd "$(dirname "$0")"
for vp in desk phone; do
  FORCEMS=30000 CAPMS=180000 node probe_console.mjs 5491 env $vp > ../data/console_env_${vp}.log 2>&1; echo "console env $vp exit $?"
  python show.py console_env_${vp}.json | cut -c1-600
done
echo CONSOLE3-DONE
