cd "$(dirname "$0")"
for p in p1_png p2_field p2b_speed p3_mp4 p3b_codec p4_cast p6_colour; do
  echo "== $p $(date +%T)"; python $p.py 2>&1 | tail -2 | cut -c1-3000
done
echo ALLDONE
