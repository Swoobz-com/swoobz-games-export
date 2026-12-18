#!/bin/bash
cd "$(dirname "$0")"
until grep -q "ALL DONE" run-all.log; do sleep 2; done
echo "== extra: live desktop script-B real busts, long tail"; DIAG_TAIL=400 node harness.mjs live desktop 8,20 live-desktop-b
echo "== extra: live phone script-B real busts, long tail";   DIAG_TAIL=400 node harness.mjs live phone 8,20 live-phone-b
echo "== EXTRA DONE"
