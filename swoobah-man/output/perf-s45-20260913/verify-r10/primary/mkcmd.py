import json, datetime
c = {
 "when": datetime.datetime.utcnow().isoformat()+"Z",
 "machine": {"displayHzInChrome":182,"displayHzWMI":60,"chromeExeAtEveryHistogramLaunch":0,
   "note":"headed Chrome at C:/Program Files/Google/Chrome/Application/chrome.exe; a ms-playwright chromium of another tool appeared late in the session, is not mine, was not killed"},
 "trees": {
   "NEW":"the working tree, js/xlplay.js 08b20f4b3d329d407c2ad43c670c8510",
   "HEAD":"%TEMP%/vr10head = git archive 35e7a62a, CRLF stripped, assets+output+characterpacman junctioned; xlplay 18650781923c1e7ad875167239c99625; boardxl.js and boardxl.html byte-equal to the working tree",
   "NEWCOPY":"%TEMP%/vr10new, identical-pair control"},
 "commands": []}
A = c["commands"].append
A(["md5sum js/xlplay.js","08b20f4b3d329d407c2ad43c670c8510 - start gate matched"])
A(["sha256sum both diffs","adc1cea5... / b463f79d... - both match BRIEF-R10"])
A(["CR-byte count on 8 files","0 everywhere"])
A(["node --check xlplay + both new tools","all parse"])
A(["patch -R -p1 task-only-r10.diff","7a121a8ef1437e04c408b7e9e49d510a exact; reversed copy parses"])
A(["git archive 35e7a62a to %TEMP%/vr10apply; git apply --check -p1; git apply","OK then APPLIED; xlplay reconstructs to 08b20f4b..., the two tools to 06c3431a.../08d7fbdf... after CR strip"])
A(["primary/kernelall.mjs . new 5251","29 sheets, 88 records, 1719 cells. scratch vs a clean fresh-canvas reference: max |d| 0 on EVERY cell. record vs the same reference: max |d| 85, 281 cells at >= 2 LSB, 43 of 88 records affected"])
A(["primary/kerneldetail.mjs 5252","cyan idle back 34x32 frame 19: record vs reference 37 px at max 51, on two interior columns x=8 and x=25; a locally redrawn STRIP reproduces the record at 0 px / max 0"])
A(["primary/boardsweep.mjs 5253 s41 s41-step250 250","186 keys, 0 violations, 0 px - but only 12 distinct (fig,clip,skin,frame,cellW) tuples were painted"])
A(["primary/boardtarget.mjs 5254 then 5255","800 scan points, 38 distinct tuples, 79 captured: 46 VIOLATIONS of the <=1 LSB law, max |d| 10 over 42-45 px inside the sprite bbox; 79/79 identical between the two independent reps"])
A(["primary/dispagree10v.mjs --port 5256 (copy of tools/s45/_probe-dispagree.mjs, GAME and OUT repointed)","GREEN: s41 12/12 and s38 12/12 at 0 px; 10 of 12 s41 keys served from a record; census demandSync 4, demandFailed 0, demandMsMax 0.3, syncBuilds 0, scratchBlits 41"])
A(["same with --control=rounding / shotsync / demandstick, port 5257","all three RED: rounding 4135-4413 px at max 165-183; syncBuilds 8; inDemandBuild true between paints"])
A(["primary/agree3.mjs . new 5259 s41,s38","3 fresh loads plus 2 decode-delay loads per cast; inside every load cached == direct on 12/12 keys; across the 10 arms 4 s41 keys carry 2 rasters"])
A(["primary/agree3.mjs . new-ctl 5260 s41, adds a 45 s wall-time control with NO decode delay","the wall-time control reproduces the decode-delay raster exactly: 346 and 329 px at max |d| 1, bbox [860,388]-[898,431]. The cross-arm delta is the pre-existing +-1 class, not the decode schedule"])
A(["primary/headdegrade.mjs %TEMP%/vr10head head 5261","HEAD levers bucketRatio 1.07, keysCap 24; HEAD's record-then-resample chain against ONE clean resample: 840 record/width pairs, median worst |d| 96, max 255"])
A(["CAM_PORT=5264 node _qa-lavabounce.mjs [--cast=s41] [--control=fill]","s38 5/0 GREEN; s41 5/0 GREEN; s41 --control=fill RED on LB6 only, verdict CORRECT"])
A(["primary/vis10v.mjs x 17 reps, HEAD vs NEW, ports 5270-5305","408 comparisons; s38 12/12 at 0 px in all 17; s41 12/12 differ with identical px/max/bbox in all 17; s38 cam0 pin 3162599807729f39773c3412faac84f4 on both trees 17/17"])
A(["primary/vis10conf.mjs, ports 5310/5311","all 12 differing s41 frames: every differing pixel inside the drawn sprite destination rects at margin 0; 0 px outside"])
A(["primary/vis10v.mjs identical pair, ports 5312/5313","0 of 24 frames differ"])
A(["GP_CAST=s41 primary/ghostpath10v.mjs . 24 r10-s41 5320","4 of 12 keys show 2 rasters, all four at max |d| 1 over 326-357 px, bbox about [1000,307]-[1038,345], disp signature unchanged - the pre-existing +-1 class. cam0-f89 shows 2 disp signatures with no recorded raster difference"])
A(["GP_CAST=s38 primary/ghostpath10v.mjs . 24 r10-s38 5322","PASS 1/1 on all 12 keys, 0 diffs, 0 page errors"])
A(["node tools/s45/_probe-ticks.mjs s38 5340 / s41 5341","1.00 callback per display frame for all 12 s on both casts"])
A(["node tools/s45/_evict-cancel-r10.mjs","GREEN, must-fail control caught"])
A(["node tools/s45/_evict-cancel-test.mjs (committed, boundary 6)","CRASHES - ReferenceError: s41DispRimLanded is not defined at js/xlplay.js:187, exit code 1"])
A(["primary/run-s4410v.mjs, repointed copy of proof-r10 run-s449 + s449, port 5342","RED with exactly 3 failures: cyan idle and violet idle 'drawn from the display cache with its rim', and 'size keys per figure unchanged'. H purity 24/24 identical"])
A(["primary/cache10v.mjs, a COPY of tools/s45/cache-breakdown.mjs with the one-line rim wait removed, port 5344","desktop 8.44 -> 13.77 MB, budgeted peak 13.768, six-figure projection 41.303 MB <= 60, Table D PASS (80/80 sampled blits used a record, 57 squares drawn 1:1, scale error 0 %). violet per-size max 1.062 MB vs Tim's 1 MB target. phone 0 MB, Table D NOT_APPLICABLE"])
A(["primary/histogram10v and -head, desktop-4x-s38 and -s41 x 2 reps plus phone-4x-s41, ports 5350-5361","chromeExeBeforeLaunch 0 on all ten runs, display 182 Hz so the applied limit is 5.78 ms and EVERY cell FAILs on both trees. VSYNC P95: s38 NEW 28.4/29.2 vs HEAD 32.7/33.1 on byte-identical output; s41 NEW 30.1/52.0 vs HEAD 32.6/22.6; phone-4x-s41 NEW 18.7 vs HEAD 17.6"])
A(["primary/callclass.mjs . new 5330 and %TEMP%/vr10head head 5331","per paint on the SCREEN context: NEW 24-28 drawImage calls, 22-26 shrinks, rim-class 15-25, exactly 2 at 1:1; HEAD 15-19 calls, 11-15 shrinks, rim-class 6-12, 0-1 at 1:1. Fractional-destination calls unchanged at 8-12 on both. scratchBlits 0-2 per paint on NEW"])
A(["node _qa-xl-play.mjs on NEW","71 of 72 in 598.6 s; the only failure is 9c at 175 calls/s against a 30-140 band; all 18 must-fail controls RED as required"])
A(["primary/rafrate.mjs on HEAD 5372 and NEW 5373","169 calls/s on BOTH trees at 182 Hz - 9c is the display cadence, not the patch"])
A(["primary/decodereject10.mjs 5370 cyan","clean arm: decodeRejected 0, oneShotQueued 0, 157 scratch blits in 60 s = 0.013/paint. reject arm: decodeRejected 31, oneShotQueued climbs 2,5,7,9,12,15,18,22,24,28,29,30,31 and never drains, building STUCK at 31, 1039 scratch blits = 0.093/paint, 7.2x"])
A(["GP_PLAYMS=250 primary/budgetstall10v.mjs . r10 5376","0/12 keys differ lazy-vs-warm and 0/12 stall-vs-lazy while the direct-path draw count moves 5/24 -> 2/24 and the disp signature differs warm-vs-stall"])
A(["primary/blink10v.mjs port 5374","5 ok, 0 failed"])
A(["containment: find <dir> -newer primary/.session-start","verify-r7 0, verify-r8 0, verify-r9 0, optimization/ 0, optimization/proof-r10 0, tools/s45 0, js/ 0, game root 0, output/live-s41 0, output/perf-s45 0, output/blink-s38 0, output/lanterns-s38 0, output/motion-qc 0"])
A(["git status after the play gate","the five tracked output/xlplay/XLPLAY-*.png the gate re-rendered were restored with git checkout; 0 tracked files modified under output/xlplay"])
A(["final hygiene","nothing listening on 52xx/53xx, no node.exe command line mentioning swoobah-man or vr10, js/xlplay.js still 08b20f4b3d329d407c2ad43c670c8510"])
open('commands.json','w',encoding='utf-8',newline='\n').write(json.dumps(c,indent=1))
print('wrote commands.json with',len(c["commands"]),'entries')
