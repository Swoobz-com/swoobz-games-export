#!/bin/bash
cd "$(dirname "$0")"; V4=..
node v3play2.mjs --port=5871 --q= --secs=25 --out=$V4/logs/play-r4-default.json > $V4/logs/play-r4-default.log 2>&1
node v3play2.mjs --port=5871 --q=env=new --secs=25 --out=$V4/logs/play-r4-env.json > $V4/logs/play-r4-env.log 2>&1
node v3play2.mjs --port=5871 --q=img=sd90 --secs=25 --out=$V4/logs/play-r4-sd90.json > $V4/logs/play-r4-sd90.log 2>&1
node v3play2.mjs --port=5871 --q=env=new\&img=sd90 --secs=25 --out=$V4/logs/play-r4-envsd90.json > $V4/logs/play-r4-envsd90.log 2>&1
echo PLAYDONE
