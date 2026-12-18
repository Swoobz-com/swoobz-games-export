#!/bin/bash
# r4e criterion 7, second pass: the walk alone did not end a round in 120 s on desk def / desk env / phone def.
# Same probe, a real Buster forced (test seam P.__forceBuster) after 60 s, cap 240 s. Output files keep the cell name.
cd "$(dirname "$0")"
for c in "def desk" "env desk" "def phone"; do set -- $c; FORCEMS=60000 CAPMS=240000 node probe_console.mjs 5491 $1 $2 2>&1 | cut -c1-700; done
echo CONSOLE2-DONE
