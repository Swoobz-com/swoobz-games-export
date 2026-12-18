#!/bin/bash
cd "$(dirname "$0")"
until grep -q SEAM4-DONE ../logs/seam4-progress.log 2>/dev/null; do sleep 2; done
bash ftrun.sh phone 10 6
