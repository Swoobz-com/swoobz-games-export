#!/bin/bash
# r4d: F4 comparisons (old vs new, and new vs new2 same-build control) -> data/f4cmp*.txt
cd "$(dirname "$0")"
python f4cmp.py old new > ../data/f4cmp.txt
python f4cmp.py new new2 > ../data/f4cmp_control.txt
cat ../data/f4cmp.txt
echo ---- control new vs new2
grep -v CONTROL ../data/f4cmp_control.txt
