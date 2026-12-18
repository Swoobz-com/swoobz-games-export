W=../verify-r4/tools/weight4.mjs
for a in "1" "1 phone" "0";do node $W 5494 $a 2>&1|cut -c1-300;done
