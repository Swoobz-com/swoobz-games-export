cd "$(dirname "$0")/tools"
node g1.cjs phone > ../logs/g1-phone.log 2>&1
node a5lane.cjs desktop > ../logs/a5lane-desktop.log 2>&1
node a5lane.cjs desktop ctl > ../logs/a5lane-desktop-ctl.log 2>&1
node a5lane.cjs phone > ../logs/a5lane-phone.log 2>&1
node a5lane.cjs phone ctl > ../logs/a5lane-phone-ctl.log 2>&1
node a5b07.cjs desktop > ../logs/a5b07-desktop.log 2>&1
node a5b07.cjs phone > ../logs/a5b07-phone.log 2>&1
node a5nf.cjs > ../logs/a5nf.log 2>&1
node a6.cjs > ../logs/a6.log 2>&1
node syn.cjs > ../logs/syn.log 2>&1
node a8.cjs 16 > ../logs/a8.log 2>&1
node a5motion.cjs desktop > ../logs/a5motion-desktop.log 2>&1
node a5motion.cjs phone > ../logs/a5motion-phone.log 2>&1
node g1.cjs phone2 > ../logs/g1-phone2.log 2>&1
echo CHAIN-E-DONE > ../logs/chainE.done
