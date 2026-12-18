#!/bin/bash
# r4d batch 1: 5491 = new CA, 5492 = old CA (oldca mode). F4 series both builds, F2 control on old, F5 on both.
cd "$(dirname "$0")"
D=../data
for u in boardxl.html js/xlsfx.js js/xlplay.js js/envworld.js js/boardxl.js; do
  echo "served $u new $(curl -s http://127.0.0.1:5491/$u | md5sum | cut -c1-8) old $(curl -s http://127.0.0.1:5492/$u | md5sum | cut -c1-8)"
done
node probe_f4.mjs 5492 old_desktop desktop > $D/f4_old_desktop.log 2>&1; echo "f4 old desktop exit $?"
node probe_f4.mjs 5491 new_desktop desktop > $D/f4_new_desktop.log 2>&1; echo "f4 new desktop exit $?"
node probe_f4.mjs 5492 old_phone phone > $D/f4_old_phone.log 2>&1; echo "f4 old phone exit $?"
node probe_f4.mjs 5491 new_phone phone > $D/f4_new_phone.log 2>&1; echo "f4 new phone exit $?"
node probe_sfx.mjs 5492 f2 > $D/probe_f2_5492.log 2>&1; echo "f2 old exit $?"
node probe_sfx.mjs 5491 f5 > $D/probe_f5_5491.log 2>&1; echo "f5 new exit $?"
node probe_sfx.mjs 5492 f5 > $D/probe_f5_5492.log 2>&1; echo "f5 old exit $?"
echo BATCH1-DONE
