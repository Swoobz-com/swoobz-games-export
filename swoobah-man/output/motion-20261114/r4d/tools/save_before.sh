#!/bin/bash
# r4d: copy the CA files this round edits to r4d/before/ (old CA), then print their md5s
CA=C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
O=C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/motion-20261114/r4d
mkdir -p $O/before/js $O/data $O/gate-logs
cp $CA/boardxl.html $O/before/
for f in xlsfx xlplay envworld boardxl; do cp $CA/js/$f.js $O/before/js/; done
cd $O/before && md5sum boardxl.html js/*.js
