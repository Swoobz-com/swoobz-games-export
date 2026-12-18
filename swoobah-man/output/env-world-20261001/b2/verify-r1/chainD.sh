cd "$(dirname "$0")/tools"
node a5lane.cjs desktop > ../logs/a5lane-desktop.log 2>&1
node a5lane.cjs desktop ctl > ../logs/a5lane-desktop-ctl.log 2>&1
node a5b07.cjs desktop > ../logs/a5b07-desktop.log 2>&1
node wd.cjs > ../logs/wd.log 2>&1
node a4run.cjs > ../logs/a4.log 2>&1
echo CHAIN-D-DONE > ../logs/chainD.done
