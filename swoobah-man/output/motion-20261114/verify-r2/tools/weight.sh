#!/bin/bash
cd "$(dirname "$0")"
for a in "after def desktop" "after env desktop" "before def desktop" "before env desktop" "after def phone" "after env phone"; do node vweight.mjs $a >> ../data/page-weight.jsonl 2>> ../logs/weight.err; done
echo WEIGHT-DONE >> ../logs/weight.done
