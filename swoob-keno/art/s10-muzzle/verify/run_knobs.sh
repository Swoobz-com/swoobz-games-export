#!/bin/sh
# gateotty knob sweep (measure-only variants), cwd = swoob-keno/
cd "$(dirname "$0")/../../.." || exit 1
for v in k_end300 k_linear k_fbonly k_fbfade k_grey; do
  node art/s10-muzzle/verify/gv_run.mjs $v desk-bl-normal 0 2>&1 | tail -1
  node art/s10-muzzle/verify/gv_run.mjs $v desk-bl-normal 8.3333 _ph8.3333 2>&1 | tail -1
done
node art/s10-muzzle/verify/gv_run.mjs k_grey desk-bl-turbo 0 2>&1 | tail -1
node art/s10-muzzle/verify/gv_run.mjs k_grey phone-normal 0 2>&1 | tail -1
node art/s10-muzzle/verify/gv_run.mjs k_grey desk-br-normal 0 2>&1 | tail -1
