#!/bin/bash
# phone E2 with resize-after-load: new CA (5491), BASE (5492) twice (control), then compare
cd "$(dirname "$0")"
bash e2.sh after newr phone > ../logs/e2p-newr.txt 2>&1 &
bash e2.sh before baser phone > ../logs/e2p-baser.txt 2>&1 &
wait
bash e2.sh before baser2 phone > ../logs/e2p-baser2.txt 2>&1
cat ../logs/e2p-newr.txt ../logs/e2p-baser.txt ../logs/e2p-baser2.txt
python e2cmp.py newr baser
python e2cmp.py baser2 baser
