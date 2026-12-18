cd C:/Users/Erstr/swoobz-work/m4/verify-r4f/tools
sed "s/lib4d.mjs/lib4f.mjs/" ../../verify-r4d/tools/d4.mjs > d4.mjs
cp ../../verify-r4d/tools/cmp4.mjs cmp4.mjs
for e in 0 1; do
  n=def; [ $e = 1 ] && n=env
  node d4.mjs forced $e d1280 FA none ${n}_FA_none
  node d4.mjs forced $e d1280 RA none ${n}_RA_none
  node d4.mjs forced $e d1280 FA none ${n}_FA2_none
  node d4.mjs forced $e d1280 FA none ${n}_FAm_none title
  node d4.mjs forced $e d1280 FA sfx ${n}_FA_sfx
  node d4.mjs forced $e d1280 RA sfx ${n}_RA_sfx
  echo "== cmp $n"
  node cmp4.mjs ${n}_FA_none ${n}_RA_none
  node cmp4.mjs ${n}_FA_none ${n}_FA2_none
  node cmp4.mjs ${n}_FA_none ${n}_FAm_none
  node cmp4.mjs ${n}_FA_sfx ${n}_RA_sfx
done
echo F7DONE
