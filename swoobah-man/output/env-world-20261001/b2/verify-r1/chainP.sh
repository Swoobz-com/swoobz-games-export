cd "$(dirname "$0")/tools"
for r in 1 2; do node perf.cjs desktop $r > ../logs/perf-desktop-r$r.log 2>&1; node perf.cjs phone $r > ../logs/perf-phone-r$r.log 2>&1; done
echo CHAIN-P-DONE > ../logs/chainP.done
