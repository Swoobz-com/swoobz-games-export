#!/bin/sh
# gateotty batch: every case x {orig,new}, then the phase sweep on new (cwd = swoob-keno/)
cd "$(dirname "$0")/../../.." || exit 1
for v in new orig; do
  for c in desk-bl-normal desk-br-normal desk-bl-turbo phone-normal phone-turbo desk-bl-normal-flip+0 desk-bl-normal-flip+100 desk-bl-normal-flip+200 desk-bl-normal-flip+300 desk-bl-turbo-flip+50 desk-bl-normal-flip+200-clear12 desk-bl-rm phone-normal-flip+100; do
    node art/s10-muzzle/verify/gv_run.mjs $v $c 0 2>&1 | tail -1
  done
done
for ph in 4.1667 8.3333 12.5; do
  node art/s10-muzzle/verify/gv_run.mjs new desk-bl-normal $ph _ph$ph 2>&1 | tail -1
  node art/s10-muzzle/verify/gv_run.mjs new phone-normal $ph _ph$ph 2>&1 | tail -1
done
