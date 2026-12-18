#!/bin/sh
# gateotty r2: fireball-isolation variant (smoke alpha keys replaced by a flat 0, bezier handles removed; measure-only); cwd = swoob-keno/
cd "$(dirname "$0")/../../.." || exit 1
for ph in 0 4.1667 8.3333 12.5 15; do
  node art/s10-muzzle/verify/gv_run.mjs new2_fbiso desk-bl-normal $ph _ph$ph 2>&1 | tail -1
  node art/s10-muzzle/verify/gv_run.mjs new2_fbiso desk-bl-turbo $ph _ph$ph 2>&1 | tail -1
done
KEEP=1 node art/s10-muzzle/verify/gv_run.mjs new2_fbiso phone-normal 0 _ph0 2>&1 | tail -1
KEEP=1 node art/s10-muzzle/verify/gv_run.mjs new2_fbiso phone-normal 12.5 _ph12.5 2>&1 | tail -1
