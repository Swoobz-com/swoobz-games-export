cd "$(dirname "$0")"
while [ ! -f logs/chainE.done ]; do sleep 5; done
cd tools
node a5lane.cjs phone > ../logs/a5lane-phone.log 2>&1
node a5lane.cjs phone ctl > ../logs/a5lane-phone-ctl.log 2>&1
node a5b07.cjs phone > ../logs/a5b07-phone.log 2>&1
for r in 1 2; do node perf.cjs desktop $r > ../logs/perf-desktop-r$r.log 2>&1; node perf.cjs phone $r > ../logs/perf-phone-r$r.log 2>&1; done
echo CHAIN-F-DONE > ../logs/chainF.done
