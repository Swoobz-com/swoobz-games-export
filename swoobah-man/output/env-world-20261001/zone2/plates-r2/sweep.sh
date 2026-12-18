#!/bin/bash
cd "$(dirname "$0")"
for cfg in "3.5 6.5" "3.5 5.5" "3.5 5.0" "3.0 5.0" "3.0 5.5" "4.0 6.0" "3.5 4.5"; do set -- $cfg
 R_SOLID=$1 FE_END=$2 NCV=1 FILL=biharmonic python cut_s01_r2.py >/dev/null 2>&1; python make_patched.py; python vrun/v_disc.py >/dev/null 2>&1; python vrun/v_ringbox.py >/dev/null 2>&1
 python - <<PY
import json
d=json.load(open('vrun/v_disc_numbers.json'))['S01']; r=json.load(open('vrun/v_ringbox_numbers.json'))['S01']
print("$cfg", 'rest',d['dy0_r0']['disc_edge_step_dL_mean'],'-4',d['dy-4_r6']['disc_edge_step_dL_mean'],d['dy-4_r-6']['disc_edge_step_dL_mean'],'-7.44',d['dy-7.44_r6']['disc_edge_step_dL_mean'],'+5.67',d['dy5.67_r6']['disc_edge_step_dL_mean'],'+4',d['dy4_r6']['disc_edge_step_dL_mean'],'ratio',d['carried_lava_px_ratio'],'ringx',r['ring_width_over_body_width'], flush=True)
PY
done
echo SWEEPDONE
