#!/bin/bash
# r4d weight: new CA (5491) and BASE (5492), ?env=new, one cold load each -> data/weight.txt
cd "$(dirname "$0")"
{ echo "newCA $(node weight.mjs 5491)"; echo "BASE $(node weight.mjs 5492)"; } > ../data/weight.txt 2>&1
cat ../data/weight.txt
