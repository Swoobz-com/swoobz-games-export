#!/bin/sh
# gateotty round 3 (new3 + measure-only isolations new3_fbiso / new3_nofb); cwd = swoob-keno/. Arg: A | B | C
cd "$(dirname "$0")/../../.." || exit 1
R() { KEEP=1 node art/s10-muzzle/verify/gv_run.mjs "$@" 2>&1 | tail -1; }
case "$1" in
 A) for c in desk-br-normal desk-bl-normal-flip+0 desk-bl-normal-flip+100 desk-bl-normal-flip+200 desk-bl-normal-flip+300 desk-bl-turbo-flip+50 desk-bl-rm phone-normal-flip+100; do R new3 $c 0; done
    for ph in 0 4.1667 8.3333 12.5 15; do R new3 phone-normal $ph _ph$ph; R new3 phone-turbo $ph _ph$ph; done ;;
 B) for ph in 0 4.1667 8.3333 12.5 15; do R new3 desk-bl-normal $ph _ph$ph; R new3 desk-bl-turbo $ph _ph$ph; R new3_nofb desk-bl-normal $ph _ph$ph; R new3_nofb desk-bl-turbo $ph _ph$ph; done ;;
 C) for ph in 0 4.1667 8.3333 12.5 15; do R new3_fbiso desk-bl-normal $ph _ph$ph; R new3_fbiso desk-bl-turbo $ph _ph$ph; done
    for ph in 0 12.5; do R new3_nofb phone-normal $ph _ph$ph; R new3_nofb phone-turbo $ph _ph$ph; R new3_fbiso phone-normal $ph _ph$ph; done ;;
esac
