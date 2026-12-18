#!/bin/bash
cd "$(dirname "$0")"
S=2,8,20,23,34,40,39,11
echo "== live desktop"; node harness.mjs live desktop $S live-desktop
echo "== live phone";   node harness.mjs live phone 2,8,20,23,34,40,11 live-phone
echo "== synth 16.667"; node harness.mjs synth desktop 16.667 $S synth-desktop-16.667
echo "== synth 33";     node harness.mjs synth desktop 33 $S synth-desktop-33
echo "== ALL DONE"
