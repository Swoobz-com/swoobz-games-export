#!/bin/bash
# r4d check 6, env page again with a longer cap (the 120 s random walk did not end a round on env)
cd "$(dirname "$0")"
for vp in desk phone; do
  CAPMS=420000 node probe_console.mjs 5491 env $vp > ../data/console_env_${vp}.log 2>&1; echo "console env $vp exit $?"
  python show.py console_env_${vp}.json | cut -c1-600
done
for f in def_desk def_phone; do echo "== $f"; python show.py console_$f.json | cut -c1-400; done
echo CONSOLE2-DONE
