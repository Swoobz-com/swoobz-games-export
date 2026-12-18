#!/bin/bash
pg=$1;env=$2;pre=$3;shift 3
for a in "$@";do
for k in 19:F1 15:F2 1:R;do
node /c/t/s1.mjs $pg $env ${k%:*} $a ${pre}_${k#*:}_$a >>/c/v4b/logs-b/m_$pre.txt 2>&1
done;done
