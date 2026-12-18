#!/bin/bash
# verotty queue 1 (run after V61 finishes). One heavy process at a time.
cd "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/qa-verify-b1"
T="C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree"
cd probes && BASE=http://127.0.0.1:5460/ node p1-sync.mjs iphone > ../probe-p1-b1.log 2>&1; echo "EXIT $?" >> ../probe-p1-b1.log; BASE=http://127.0.0.1:5460/ node p2-geo.mjs iphone iphone-375x664 pixel7 d1440 > ../probe-p2-b1.log 2>&1; echo "EXIT $?" >> ../probe-p2-b1.log; cd ..
node "$T/audio-b1/_build/run-module-test-b1.mjs" 5460 "?bedfmt=opus|?bedfmt=aac|?|?music=b" modtest-b1.json > modtest-b1.log 2>&1; echo "EXIT $?" >> modtest-b1.log
node looks.mjs 5460 looks-b1 > looks-b1.log 2>&1; echo "EXIT $?" >> looks-b1.log
node pay.mjs 5460 "$T" iphone pay-b1-iphone-aac.json "?look=n&bedfmt=aac" > pay-b1-iphone-aac.log 2>&1; echo "EXIT $?" >> pay-b1-iphone-aac.log
node walk.mjs 5460 iphone > walk-b1-iphone.log 2>&1; echo "EXIT $?" >> walk-b1-iphone.log
node walk.mjs 5460 d1440 > walk-b1-d1440.log 2>&1; echo "EXIT $?" >> walk-b1-d1440.log
echo QUEUE1-DONE > queue1.done
