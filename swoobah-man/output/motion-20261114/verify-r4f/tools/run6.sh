cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/tools
L=../logs
node d1abc.mjs > $L/d1abc.log 2>&1; echo d1abc done
node sum_d1abc.mjs > $L/d1abc_sum.txt 2>&1
node d2.mjs > $L/d2.log 2>&1; echo d2 done
node sum_d2.mjs > $L/d2_sum.txt 2>&1
node d1dg.mjs 0 d1280 > $L/d1dg_def.log 2>&1; echo d1dg def done
node d1dg.mjs 1 d1280 > $L/d1dg_env.log 2>&1; echo d1dg env done
node d1dg.mjs 0 p390 > $L/d1dg_def_p.log 2>&1; echo d1dg defp done
node d1dg.mjs 1 p390 > $L/d1dg_env_p.log 2>&1; echo d1dg envp done
for f in d1dg_def_d1280 d1dg_env_d1280 d1dg_def_p390 d1dg_env_p390; do
  node an_d1dg.mjs $f.json > $L/an_$f.txt 2>&1
  echo "== $f"; grep -E "^TOTAL|^COVER" $L/an_$f.txt | cut -c1-300
done
node ctl_d1d.mjs > $L/ctl_d1d.log 2>&1
node an_d1dg.mjs d1dg_mutated.json > $L/an_mutated.txt 2>&1
grep -E "^TOTAL" $L/an_mutated.txt | cut -c1-300
for e in 0 1; do for v in d1280 p390; do
  node d1e.mjs $e $v > $L/d1e_${e}_$v.log 2>&1; echo d1e $e $v done
done; done
for e in 0 1; do for v in d1280 p390; do for k in catch cash; do
  node d5.mjs $e $v $k > $L/d5_${e}_${v}_$k.log 2>&1; echo d5 $e $v $k done
done; done; done
node sum_d5.mjs > $L/d5_sum.txt 2>&1
node sum_d1e.mjs d1e_def_d1280.json d1e_env_d1280.json d1e_def_p390.json d1e_env_p390.json > $L/d1e_sum.txt 2>&1
echo RUN6DONE
