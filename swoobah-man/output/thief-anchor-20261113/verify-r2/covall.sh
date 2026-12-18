#!/bin/bash
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/thief-anchor-20261113/verify-r2"
for cfg in "def pre1 desk" "def pre2 desk" "def new desk" "env pre1 desk" "env new desk" "def pre1 phone" "def new phone" "env new phone"; do
  set -- $cfg; node cov.mjs $1 $2 $3 > cov-$1-$2-$3.log 2>&1
done
echo done > covall.status
