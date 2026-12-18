#!/bin/bash
pg=$1;env=$2;pre=$3;shift 3
for a in "$@";do
for k in 21:F1 21:F2 23:R;do
node /c/t/s1.mjs $pg $env ${k%:*} $a ${pre}_${k#*:}_$a >>/c/v4b/logs-b/m_$pre.txt 2>&1
done;done
