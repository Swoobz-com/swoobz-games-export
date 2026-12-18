#!/bin/sh
# gateotty round 2: new2 (rigotty r2), all cases at phase 0 (A) or the phase sweep (B); cwd = swoob-keno/
cd "$(dirname "$0")/../../.." || exit 1
if [ "$1" = A ]; then
  for c in desk-bl-normal desk-br-normal desk-bl-turbo desk-bl-normal-flip+0 desk-bl-normal-flip+100 desk-bl-normal-flip+200 desk-bl-normal-flip+300 desk-bl-turbo-flip+50 desk-bl-rm; do
    node art/s10-muzzle/verify/gv_run.mjs new2 $c 0 2>&1 | tail -1; done
  for c in phone-normal phone-turbo phone-normal-flip+100; do KEEP=1 node art/s10-muzzle/verify/gv_run.mjs new2 $c 0 2>&1 | tail -1; done
else
  for ph in 4.1667 8.3333 12.5 15; do
    node art/s10-muzzle/verify/gv_run.mjs new2 desk-bl-normal $ph _ph$ph 2>&1 | tail -1
    node art/s10-muzzle/verify/gv_run.mjs new2 desk-bl-turbo $ph _ph$ph 2>&1 | tail -1
    KEEP=1 node art/s10-muzzle/verify/gv_run.mjs new2 phone-normal $ph _ph$ph 2>&1 | tail -1
    KEEP=1 node art/s10-muzzle/verify/gv_run.mjs new2 phone-turbo $ph _ph$ph 2>&1 | tail -1
  done
fi
