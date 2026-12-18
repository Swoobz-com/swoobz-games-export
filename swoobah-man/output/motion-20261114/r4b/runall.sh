# final evidence run, in order: (b)/(c) twice, then (d) 5 x {desktop 1x, phone 4x} x {on, off}, alternating
set -u
node probe_b.mjs 4242 5 > log_probe_b.txt 2>&1
node probe_b.mjs 4242 6 > log_probe_b6.txt 2>&1
: > log_fps.txt
for i in 1 2 3 4 5; do
  node fps.mjs d1_$i on 1600 900 1 0 1 >> log_fps.txt 2>&1
  node fps.mjs d1_$i off 1600 900 1 0 1 >> log_fps.txt 2>&1
  node fps.mjs p4_$i off 390 844 2 1 4 >> log_fps.txt 2>&1
  node fps.mjs p4_$i on 390 844 2 1 4 >> log_fps.txt 2>&1
done
echo ALLDONE >> log_fps.txt
