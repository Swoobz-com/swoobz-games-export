cd "$(dirname "$0")"
for p in p7_pellets p1_png p2_field p2b_speed p3_mp4 p3b_codec p6_colour seam_check; do
  echo "== $p $(date +%T)"; python $p.py 2>&1 | tail -2 | cut -c1-2500
done
echo ALLDONE
