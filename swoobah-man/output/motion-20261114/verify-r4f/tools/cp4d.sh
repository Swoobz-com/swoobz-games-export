cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/tools
for f in d1abc d1dg an_d1dg d1e d2 d5 sum_d1abc sum_d5 sum_d1e sum_d2 ctl_d1d; do
  sed "s/lib4d.mjs/lib4f.mjs/" ../../verify-r4d/tools/$f.mjs > $f.mjs
done
grep -l lib4d *.mjs
ls
