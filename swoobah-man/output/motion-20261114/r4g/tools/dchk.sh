B=C:/Users/Erstr/swoobz-work/m4/r4f/before
C=C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man
cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/logs
( diff -u $B/boardxl.html $C/boardxl.html; diff -u $B/js/xlsfx.js $C/js/xlsfx.js; diff -u $B/js/xlplay.js $C/js/xlplay.js ) | grep -vE "^(---|\+\+\+) " > my_delta_body.txt
grep -vE "^(---|\+\+\+) " ../../r4f/delta.diff > maker_delta_body.txt
wc -l my_delta_body.txt maker_delta_body.txt
cmp my_delta_body.txt maker_delta_body.txt && echo "delta.diff body IDENTICAL to my own diff of before vs CA"
echo "changed lines (+/-):"; grep -cE "^\+[^+]|^\+$" my_delta_body.txt; grep -cE "^-[^-]|^-$" my_delta_body.txt
