#!/bin/bash
# r4d check 6, final: wall-follow walk, no forced Buster, cap 300 s; def desk, env desk, env phone (def phone settled in runconsole2)
cd "$(dirname "$0")"
for c in "def desk" "env desk" "env phone"; do
  set -- $c
  CAPMS=300000 node probe_console.mjs 5491 $1 $2 > ../data/console_$1_$2.log 2>&1; echo "console $1 $2 exit $?"
  python show.py console_$1_$2.json | cut -c1-600
done
echo CONSOLE4-DONE
