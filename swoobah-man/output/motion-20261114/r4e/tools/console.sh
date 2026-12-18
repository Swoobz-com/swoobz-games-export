#!/bin/bash
# r4e criterion 7: console through one full round, new CA on 5491. Desktop both pages, then phone def; phone env with a
# forced real Buster after 120 s (r4d: the walk alone never ended a phone env round), reported separately.
cd "$(dirname "$0")"
for c in "def desk" "env desk" "def phone"; do set -- $c; node probe_console.mjs 5491 $1 $2 2>&1 | cut -c1-700; done
FORCEMS=120000 CAPMS=240000 node probe_console.mjs 5491 env phone 2>&1 | cut -c1-700
echo CONSOLE-DONE
