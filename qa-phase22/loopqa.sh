#!/bin/bash
# Loop-seam QA: extract first/last/mid frames, measure first-vs-last diff, build a review sheet.
# usage: bash loopqa.sh <name>   (expects raw/<name>-raw.mp4)
set -e
n="$1"
mkdir -p frames
# first frame + last frame + three mids
ffmpeg -y -v error -i "raw/$n-raw.mp4" -vf "select=eq(n\,0)" -vframes 1 "frames/$n-f0.png"
ffmpeg -y -v error -sseof -0.3 -i "raw/$n-raw.mp4" -update 1 "frames/$n-flast.png"
ffmpeg -y -v error -i "raw/$n-raw.mp4" -vf "select='eq(n,30)+eq(n,60)+eq(n,90)'" -vsync vfr "frames/$n-mid%d.png"
# seam diff metric (mean abs diff per channel over all pixels, 0-255)
node -e "
const {readFileSync}=require('fs');const {PNG}=require('pngjs');
const a=PNG.sync.read(readFileSync('frames/$n-f0.png'));
const b=PNG.sync.read(readFileSync('frames/$n-flast.png'));
let sum=0,n=0;
for(let i=0;i<a.data.length;i+=4){sum+=Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2]);n+=3;}
console.log('$n seamMeanAbsDiff='+(sum/n).toFixed(2));
"
# side-by-side seam sheet: first | last
ffmpeg -y -v error -i "frames/$n-f0.png" -i "frames/$n-flast.png" -filter_complex "[0][1]hstack" "frames/$n-seam.png"
