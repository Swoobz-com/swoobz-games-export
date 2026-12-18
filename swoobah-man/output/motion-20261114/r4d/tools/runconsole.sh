#!/bin/bash
# r4d check 6: console through one full round, both pages, desktop and phone, new CA on 5491
cd "$(dirname "$0")"
head -1 ../data/serve5492.log
for env in def env; do for vp in desk phone; do
  node probe_console.mjs 5491 $env $vp > ../data/console_${env}_${vp}.log 2>&1; echo "console $env $vp exit $?"
  python show.py console_${env}_${vp}.json | cut -c1-600
done; done
echo CONSOLE-DONE
