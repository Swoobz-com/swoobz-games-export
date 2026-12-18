# B2 run 2: the ONE batch of WT edits, each tied to the gate that exposed it. python apply_run2.py
#  F-BOX  (gate 4.1 first frame): zone2 box x1 1790 -> 1847 (the P05 halo's east edge, 1512 + 281 + HALO_PAD 54): zone 2's own first frame changed 1,762 px outside the old box.
#  F-ST1  (gate 4 ST1 lane gate): dilated steam lane cut (fix_st1cut.py); manifest laneAlpha note: PROVISIONAL removed, measurement quoted.
#  F-STALL (gate 6 throttled load): LOAD_STALL_MS 30000 -> 380000; the 30000 watchdog failed both zones closed on a healthy CPU 4x + Slow 4G phone load (longest gap 188 s).
#  F-DOC  (gate 6 planner cost): MAX_TOTAL_EVENTS open note replaced by the measured planner cost.
import sys, subprocess
W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/'
P = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/b2/run2/patch/'
def edit(path, pairs):
    s = open(path, encoding='utf8', newline='').read()
    for a, b in pairs:
        assert s.count(a) == 1, (path, a[:80]); s = s.replace(a, b)
    open(path, 'w', encoding='utf8', newline='').write(s)
# F-ST1 engine part
subprocess.check_call([sys.executable, P + 'fix_st1cut.py', W + 'js/envworld.js', W + 'js/envworld.js'])
# F-DOC
edit(W + 'js/envworld.js', [
  ("  var LOAD_STALL_MS = 30000; ", "  var LOAD_STALL_MS = 380000;"),
  ("PROVISIONAL: the derivation from the longest progress gap of a throttled phone load is an open B2 item (BUILD-LOG-B2) */",
   "MEASURED (B2 run 2, F-STALL): a phone load at CDP CPU 4x + Slow 4G (562.5 ms, 180,000 B/s) waits 188 s\n                                        * between two settles: the env's 6 KB pngs queue behind the board's own ~230 resources and its 6.2 MB plate (g6-throttle-nostall.json);\n                                        * the old 30000 failed BOTH zones closed on that healthy load (g6-throttle.json). 380000 = 2 x the longest gap, rounded up; a load slower\n                                        * than that fails closed and the old board stays */"),
  ("24 = 2 per planned zone with headroom; the planner + audit cost at 24 is still to be measured (open B2 item) */",
   "24 = 2 per planned zone with headroom; MEASURED (B2 run 2, vv-planner-cost.json, Node, one-off at load, best-worst of 5): 24 events in 12 zones 303-362 ms,\n                                        * 16 in 8 zones 179-197 ms, 8 in 8 zones 36-42 ms, zone 1 + zone 2 today (2 events) 1-3 ms; the cost grows faster than linear in the events */"),
])
# F-BOX + F-ST1 manifest note
edit(W + 'assets/env-world/zone2/manifest.json', [
  (' "box": [860, 0, 1790, 420],', ' "box": [860, 0, 1847, 420],'),
  ("grown to y 0 and y 420 so the first env frame (steam top, P04/P05 halo) lies inside it (BUILD-LOG-B2 A1 / gate 1).",
   "grown to y 0 and y 420 so the first env frame (steam top, P04/P05 halo) lies inside it (BUILD-LOG-B2 A1 / gate 1), and to x 1847 = the P05 halo's east edge (1512 + 281 + 54; B2 run 2 gate 4.1: the first frame reached x 1845)."),
  ("laneAlpha 0.06 is PROVISIONAL until the ST1 lane gate (<= 3 L* on lane ink at the heaviest puff) has run (BUILD-LOG-B2 A6)",
   "laneAlpha 0.06 MEASURED (B2 run 2 ST1 lane gate, dilated lane cut): lane ink max 1.87 L* desktop / 2.05 L* phone (whole puff loop + the 4 heaviest puffs); 0.08 gives 2.12 / 2.45, 0.10 gives 2.99 / 3.13 (fails), so 0.06 keeps ~1 L* margin"),
])
print('applied')
