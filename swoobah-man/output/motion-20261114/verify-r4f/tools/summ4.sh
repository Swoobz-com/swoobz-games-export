cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/tools
sed "s#data/d1abc.json#data/d1abc_m4.json#" sum_d1abc.mjs > sum_d1abc_m4.mjs
grep -n "d1abc" sum_d1abc_m4.mjs | head -n 3
node sum_d1abc_m4.mjs > ../logs/d1abc_m4_sum.txt 2>&1
cut -c1-330 ../logs/d1abc_m4_sum.txt
