#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r2"
for cfg in "desk def new" "desk env new" "phone def new" "phone env new" "desk def pre2" "phone def pre2"; do
  set -- $cfg; node shadows2.mjs $1 $2 $3 > sh2-$1-$2-$3.log 2>&1
done
echo done > shall.status
