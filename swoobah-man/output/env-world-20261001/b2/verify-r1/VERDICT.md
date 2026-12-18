# VERDICT B2 (zone 2 of the Swoobah Man env world) - verify-r1

Verifier: Verotty (Sonnet 5.5, independent of the Opus makers). Round 1. Date 2026-11-11.
Artifact: worktree `C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/` (branch env-world-20261001, HEAD 08f733dc), uncommitted B2.
Spec: the maker claims in `ENV/b2/BUILD-LOG-B2.md` section "Run 2", the B2 backlog in `ENV/routing/RUN-LOG.md`, and the three user rulings of 2026-11-11.
All evidence is under `ENV/b2/verify-r1/` (ENV = `C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-world-20261001/`).

## Hashes (re-hashed at the start and at the end; all seven equal the brief at the end; git HEAD 08f733dc, no commit, push, stash, checkout or install by me)

| file | start | end | brief |
|---|---|---|---|
| js/envworld.js | 911f7ebefd7b63cda3cc7d25c8380ce9 | 911f7ebefd7b63cda3cc7d25c8380ce9 | 911f7ebe |
| assets/env-world/zone2/manifest.json | 60fa426468abc73916a757977eaee56e | 60fa426468abc73916a757977eaee56e | 60fa4264 |
| assets/env-world/zones.json | f523e1e9833c5d9968d4e03c6b529d2a | f523e1e9833c5d9968d4e03c6b529d2a | f523e1e9 |
| assets/env-world/zone1/manifest.json (protected) | 6af6c764b7756425c3d61658e6613825 | 6af6c764b7756425c3d61658e6613825 | 6af6c764 |
| boardxl.html (protected) | 486401e381ed40fe113b5cbfd25e686e | 486401e381ed40fe113b5cbfd25e686e | 486401e3 |
| js/boardxl.js (protected) | a22e946b82a50fdab16510217fd0b4f9 | a22e946b82a50fdab16510217fd0b4f9 | a22e946b |
| js/xlplay.js (protected) | 546b89d6c02bd12c95f62058bf3257a5 | 546b89d6c02bd12c95f62058bf3257a5 | 546b89d6 |

## Method and tools (all copies live in `ENV/b2/verify-r1/tools/`, nothing was run from or written to the worktree)

- Own server `node serve.mjs 5486` (PID in `server.pid`), killed at the end by PID. A second read-only server `tools/hangserve.mjs` (ports 5487/5488, own PIDs) holds chosen URLs open for the stall tests.
- Own harness lib `tools/vlib.cjs` (copy of the maker lib, repointed: port, output folder, baselines from `git show` - v6 envworld md5 9ddd9ab0 and v6 zone-1 manifest md5 3b9dc673, identical to the maker snapshot).
- Comparator `tools/cmplib.cjs` classifies every differing pixel as inside zone 2 box+2 canvas px, in the reach ring, or outside the reach, and counts levels (max over R,G,B,A).
- Pins: 54 (desktop) / 41 (phone) env-clock pins, the maker list plus 16 of my own (odd times 777 ... 99999).
- Must-fail controls are in COPIES only (interception serves a mutated engine/manifest; the worktree file is never touched): HALO_ALPHA 0.25 -> 0.26 on v6 (M) and on the B2 engine (MB), laneAlpha 1.0, manifest without the poly, inverted fault expectations plus an injected prototype pollution.


## Overall verdict: FAIL (0 BLOCKER, 1 MAJOR, 7 MINOR, 5 INFO)

The single MAJOR is F1 (load watchdog design, A4). Everything the three user rulings cover is within its bound. The default URL is untouched, zone 1 is pixel-identical to the committed v6 when zone 2 answers 404, and zone 2 holds its own contracts. No money or RNG code exists in this diff (grep: 0 Math.random added, 0 wager/balance/payout words in b2-full.diff; no package.json in the project, no new dependency).

| axis | verdict | one line |
|---|---|---|
| 1. Acceptance | FAIL | 9 of 9 backlog items are in the code and 8 are proven by a run; the load watchdog (F1) does not bound what the player sees (zone 1 held back 12.7 min by a hung zone 2, origin starved under held sockets). The v6 bytes-per-frame row was not delivered by the maker (F3). |
| 2. Regression | PASS | A1 0 env requests and 0 px; A2 0 px (desktop 54 of 54 pins, phone fixed camera 41 of 41); A3 residual at most 1 level (26 px desktop, 38 px phone), controls fire on a 1/255 change. No test suite or typecheck exists in this project, so the pixel harness is the regression gate. |
| 3. Security | PASS | No money, RNG, secret, eval or dependency in the diff; 66-case manifest matrix 0 failures with prototype-pollution keys and caps; two MINOR hygiene items (F2 path constraints, F4 census). |
| 4. Performance | PASS | No measurable frame-time change at 1x on desktop or phone emulation; CPU 4x holds 56.8-59.1 fps on phone emulation; on the desktop viewport at CPU 4x zones 1+2 drop to 31-42 fps (default 57-59), a stress case (F8). Memory zones 1+2 on phone 30.9 MiB census against 64 MiB (F7). |

## A1-A8 table

All numbers come from files under ENV/b2/verify-r1/. Timings are from a shared PC that was not quiet and are labelled as such.

| # | maker claim | my measured number | command / file | verdict |
|---|---|---|---|---|
| A1 | Default URL: 0 env requests, canvas identical to the board without the env | desktop and phone default pages D1/D2/DB: 0 env requests (305/304/304 and 363/363/361 requests in total); canvas vs D1 0 px at pins 4200/7000/24382 (desktop pin 0: 21 px at most 1 level between default pages themselves, phone 0); env script blocked (arm EA) stays on the old board, 0 px. Control with ?env=new: 97 env requests, 816,487 px differ (max 194) | node tools/a1.cjs -> a1.json | PASS |
| A2 | Zone 1 unchanged vs committed v6 when zone 2 is 404 | desktop N vs v6: 0 px in all classes at 54 of 54 pins. Phone camera (55,3): 38 of 41 pins zero, 32 px at most 1 level in 3 pins, the same as v6 against v6 (13 px) = noise floor. Phone fixed camera (placeAt 24,2): 41 of 41 pins zero. Zone-1-only manifest arm H: 0 px desktop, 2 px phone | node tools/g1.cjs desktop, phone, phone2 -> g1-*.json, noise-*.json | PASS |
| A3 | Gate 1b: residual at most 1 of 255 outside zone 2 reach (user ruling 1) | desktop B2 vs v6 outside the reach: 26 px over 54 pins (3 pins non-zero), max 1 level, 0 px over 1 level, reach ring 0 px. Phone: 38 px (14 of 41 pins), max 1 level, ring 0. Inside the zone 2 box the change is large (box max 144 levels) as intended. With zone 2 present, two identical phone loads differ by at most 1 level in 12 px per pair (sumnoise) | g1-desktop.json, g1-phone.json, sumall.cjs | PASS (bound holds) |
| A4 | Fault matrix fails closed; caps; watchdog; F-STALL 380000 | 66 manifest/index/asset cases 0 failures (malformed JSON, 13 zones fail closed, 12 ok, owned pools P03/P10 rejected, missing box, poly and ringBox limits, prototype-pollution ids, traversal, 404 and garbage for every zone 2 asset); MAX_TOTAL_EVENTS: 24 kept, 25 drops the last zone whole (syn.json); patched-window watchdog: index hang fails closed at 8.6 s, zone 2 manifest hang drops zone 2 at 8.3 s, slow-but-progressing load stays ready; late bitmaps closed 4 of 4 after a drop; real window: see F1 | a4.json, a4_ctl.json, wd.json, syn.json, a6.json, stall2-h1.json, stall2-h6.json | FAIL (F1 MAJOR) |
| A5 | Zone 2 contracts: P05 halo in the widened box (x1 1847), ST1 lane cut, B07 polygon, S01 lift, S47 motion, finite canvas args, reduced motion | P05 halo: nothing outside box + reach (A3 numbers), box x1 is 1847 in the manifest. ST1 lane ink: desktop 1.788 L* at 50 percent coverage or more, 2.757 L* at any coverage (5 px over 2 L*, 0 over 3 L*); phone 1.895 and 2.423 L* (144 px over 2, 0 over 3) against the 3 L* line (maker 1.87). B07 polygon: 0 flow px inside on desktop and phone (flow max 1 level at the edge), control without polygon 975 px, alpha 223. S01 lift up from rest 2.849 px. S47 rule 5: 0.88 percent of the canvas desktop, 0.30 percent phone (limit 4; maker 0.88 and 0.02). Canvas args: 0 non-finite of 1.96 M live and 2.18 M swept calls desktop, 2.23 M and 3.37 M phone; reduced motion holds. 0 page errors. Steam (ruling 2, numbers only): in the vent region live steam is 17.1k-19.3k summed dL* per pin against 26.3k for the baked plume (ratio 0.65-0.73, 0.686 over 9 pins); px over 2 L*: 1,584-1,797 live against 1,571 baked; peak 25.5-29.2 L* against 49.1 L* | a5lane-*.json, a5b07-*.json, a5motion-*.json, a5nf.json, amount-desktop-vent.json | PASS |
| A6 | Nine M1 backlog items | MAX_ZONES/events: envworld.js:178-179 + syn run. Watchdog: :541-558 + F1. Box required: :373 + man-no-box. Shared reach consts: :195, :1691 + A3 phone. needPaint in abort + old board proof: :538; index throw 0 px, all-zones drop 0 px, late abort GPU residue F5 (also on v6). JSON double callback + index guard: index-throw and host-cb-throw cases, 0 page errors, host throw logged once. Stale census: after a sprite failure both zones ready false and 0 zone 2 surfaces. Late sprite bitmap closed: 4 of 4 (control 0). v6 bytes per frame: NOT delivered by the maker (F3), measured by me. Lantern guard: pending-while-unreduced adds exactly one note, none when reduced, guard ok on a normal board | a6.json, a6b.json, a6c.json, a6e*.json, a6g.json, alloc.json | PASS except F3 (MINOR) |
| A7 | Perf: frame cost, planner cost, memory | Desktop viewport, 2 rounds, rotating order (fps, p95 ms in brackets): 1x default 59.7 / 56.7 (17.1 / 18.1), zone 1 only 60.0 / 60.0, zones 1+2 60.0 / 55.2 (17.1 / 18.2); CPU 4x default 58.6 / 56.6, zone 1 41.1 / 51.0 (33.7 / 33.5), zones 1+2 30.9 / 41.7 (50.1 / 36.0). Phone emulation (390x844 at 3x, camera 24,2): 1x 59.5 / 56.8 default, 59.9 / 56.8 zone 1, 59.6 / 56.7 zones 1+2 (p95 17.1-18.1); 4x 53.4 / 56.6, 59.6 / 56.6, 59.1 / 56.8. Env back pass mean ms (1x then 4x): desktop zone 1 1.05 / 1.02 then 6.86 / 5.34, zones 1+2 1.44 / 1.42 then 12.57 / 8.19; phone zone 1 0.26 / 0.20 then 1.06 / 0.92, zones 1+2 0.95 / 0.79 then 4.38 / 3.86. Planner at 24 events: Node 309.6-365 ms (maker 303-362, reproduced), browser clones 17 ms at 1x and 67-120 ms at 4x; today 0.6-2.3 ms Node, 3.5-4.0 ms at 4x. Memory census: desktop 6.90 (zone 1) and 9.53 MiB (1+2); phone 21.6 and 30.9 MiB = 48 percent of the 64 MiB limit. Process-tree private working set too noisy (M2). Bytes per frame: F3 | perf-desktop-r1/r2.json, perf-phone-r1/r2.json, syn.json, logs/planner-maker-copy.log, alloc.json | PASS (F6, F7, F8 MINOR) |
| A8 | One of three zone-2-off runs failed the flow-motion check | reproduced: zone 2 off 1 of 16 (fixed sleeps) and 0 of 16 (quiet wait); zone 2 on 1 of 16 and 1 of 16; zone 2 off at CPU 4x 1 of 16 and 4 of 16. Every failure is the flow-OFF pair differing by 10 px at 1 level in the same box [787,527,807,542] (the same box shows as the 21 px residual in gate 1b at pin 5555); under software raster (disable-gpu) 0 of 32. Verdict: harness flake (whole-canvas md5 equality on a GPU frame that carries a 1-level, 10 px wobble); not caused by zone 2, no product defect found; GPU raster is the suspected cause, not proven (8 of 96 GPU runs vs 0 of 32 software runs, p about 0.1) | a8.json, a8-swraster.json | PASS (not a defect) |

## Findings (ranked)

### MAJOR

**F1. MAJOR - load coupling and no cancellation make a hung zone cost zone 1 up to 12.7 minutes and can starve the page origin** - `js/envworld.js:182` (LOAD_STALL_MS 380000), `:544-558` (wdSeen starts at -1, so the first tick always re-arms), `:593-597` (settle waits for ALL zones), drop path leaves in-flight requests running (no abort of the img/fetch).
Evidence (real 380000 ms window, no engine patch, one page only, own read-only socket-holding server; `stall2-h1.json`, `stall2-h6.json`, `logs/stall2-h*.log`, tool `tools/stall2.cjs` + `tools/hangserve.mjs`):
- h1, one hung request (zone 2 manifest, rest of the site fine): zone 1 had loaded by t = 9 s, but `env` stayed `pending` and the board painted the old path (mode old) until the watchdog fired at 763 s (= 2 windows, because of the first-tick re-arm), then the env switched to READY with zone 1 only and zone 2 `load timed out (nothing settled for 380000 ms ...)`. The log line says 380000 ms for a 763 s wait. rAF stayed 51-61 per s and a same-origin probe answered in 3-18 ms the whole time. While pending the board is pixel-identical to the default board (`pend.json`, 0 px at 2 pins, with and without pin).
- h6, six same-origin sockets held (zone 2 clean/, masks/, layers/ directories, i.e. HTTP/1.1 pool of 6): `document.readyState` stayed `interactive` for the whole 845 s (the load event never fires), a same-origin fetch probe timed out (more than 8000 ms) in 57 of 57 samples, including after the watchdog fired at 770 s, because the dropped zone loads are not cancelled. The board still ran at 45-61 rAF per s. `js/xlplay.js:5113` fetches ghost clip manifests lazily, so any later same-origin fetch on that page would queue behind the held sockets.
- Net player view: with one stalled zone the player gets the old board for 12.7 minutes (zone 1 was ready after 9 s), then a mid-play pop-in of zone 1; with held sockets additionally nothing new can be fetched from the origin.
Why MAJOR and not lower: the watchdog is the B2 backlog item meant to bound exactly this, and it does not bound the visible effect on zone 1 nor release the sockets. Why not BLOCKER: the board stays playable and default-identical, no money path, and v6 had no watchdog at all (worse). Caveat for the owner: the socket starvation is an HTTP/1.1 effect of the dev server (a CDN on HTTP/2 does not have the 6-connection pool); the 2 x window delay does not depend on that.
Fix: let each zone go ready on its own (zone 1 must not wait for zone 2), abandon in-flight image and fetch requests when a zone is dropped (img.src = "" / AbortController), start `wdSeen` at the current counter so the first window is a window, and put the real worst case (2 x) in the log line and the comment. The owner may also accept this as a documented limit; that is a decision, not a verification result.

### MINOR

**F2. MINOR - manifest and index paths are not constrained** - `js/envworld.js:584` (`dirOf(INDEX_URL) + ze.manifest`) and `:794-805` (`Z.base + file`). Cases `idx-traversal`, `idx-absolute-url`, `man-traversal-layer`, `man-traversal-mask` in `a4.json`: the engine requests `assets/env-world/../../serve.mjs` and `.../js/lavatiles.js` and an absolute `https://example.invalid/m.json`; the zone then drops on the JSON or image parse (ready false), nothing is exfiltrated, and the manifests are first-party files, so this is hygiene not an exploit. Fix: reject any `file` / `manifest` that has `..`, a scheme or a leading slash in `validateManifest` and the index loop.

**F3. MINOR - the "v6 bytes-per-frame count" backlog row was not delivered by the maker** (no mention in `BUILD-LOG-B2.md`). I measured it (`alloc.json`, CDP sampling heap, 2 rounds of about 700 frames): default 347.5 / 347.9 KB per frame, committed v6 engine 381.7 / 375.0, B2 zone 2 off 387.4 / 381.4, B2 full 401.7 / 386.4. B2 is about +4 to +20 KB per frame (1 to 5 percent) over v6; the board itself allocates about 348 KB per frame. Not alarming, but the row stays open until the maker reports it.

**F4. MINOR - the census undercounts the steam lane cut canvas** - `js/envworld.js:1789-1790` (`g.cut = mkCanvas(...)` is built outside `addSurface`). The census total (9.526 MiB desktop, 30.84 MiB phone by the maker) does not include it. Small next to the 64 MiB limit, but the number the owner is given is the census.

**F5. MINOR (INFO-class, reproduces on the control build) - after a late abort the board is not pixel-identical to the default board under GPU raster** - `a6.json` (sprite-bitmap-fail), `a6c.json`, `a6e.json`, `a6g.json`: when the env aborts AFTER its zones were built (injected sprite failure, injected throw in the first global step or in planZones) the board differs from the default board by 793,712 of 1,169,728 px (93,465 px over 2 levels, max 29, all over the board, stone edges, `frames/a6c/diff16x.png`). It is stable across runs, a resize does not repair it, an abort before the zones were built (index throw, all zones dropped) gives 0 px. Under `--disable-gpu` the same cases give 0 px (`a6e-cpu.json`), so it is a GPU-raster path effect and not wrong engine state. The committed v6 engine shows the identical 793,712 px (`a6g.json`), so B2 did not introduce it. The backlog item "a pixel proof of the old board (i-6)" therefore holds for the code path (needPaint at `:538`) and for the software raster, not pixel-exact on a GPU after a late abort.

**F6. MINOR - the planner cost limit allows a long load-time block** - `js/envworld.js:179` (MAX_TOTAL_EVENTS 24). Re-running the maker harness copy (`tools/maker-copy`, Node, `logs/planner-maker-copy.log`): 24 events 309.6-365 ms, 16 events 181-222 ms, 8 events 31-42 ms, today (2 zones, 1 event) 0.6-2.3 ms (maker: 303-362 / 179-197 / 36-42 / 1-3, reproduced). In the browser with synthetic zones cloned from zone 1 the same cap costs 17 ms at 1x and 67-120 ms at CPU 4x (`syn.json`, event content differs, so these are lower bounds, not a like-for-like). A phone is a multiple of the Node number. Today it is harmless (3.5-4 ms at 4x); it matters only when zones 3-9 land.

**F7. MINOR - the 64 MiB phone limit is not enforced by any cap in the engine** - `js/envworld.js:178-179` (MAX_ZONES 12 and MAX_TOTAL_EVENTS 24 are the only caps). Measured (ruling 3): zones 1+2 on phone are 30.90 MiB by the census (zone 1 21.6, so zone 2 adds 9.3 MiB), 48 percent of 64 MiB (`perf-phone-r1.json`, `perf-phone-r2.json`: 30.901 and 30.903). If every further zone costs what zone 2 costs, the limit is reached at about the 5th zone and the planned 9 zones would be near 96 MiB (the maker said the same in BUILD-LOG-B2 section 6). Nothing in the code stops a manifest set from passing it. Fix: a per-zone census budget check in the load path (drop the zone that would pass 64 MiB), once zone 3 exists.

**F8. MINOR - the frame cost grows with the visible zones; the desktop viewport at CPU 4x is the weak case** - `perf-desktop-r1.json`, `perf-desktop-r2.json`. At 1x there is no measurable change on desktop or phone emulation. At CPU 4x on the desktop viewport the frame rate is 58.6 / 56.6 fps default, 41.1 / 51.0 zone 1 only, 30.9 / 41.7 zones 1+2 (p95 33.7 and 50.1 ms in round 1), so zone 2 accounts for about 9-10 fps of the drop; the env back pass is 6.9 / 5.3 ms (zone 1) and 12.6 / 8.2 ms (zones 1+2). Phone emulation holds 59.1 and 56.8 fps at 4x (the board culls the zone that is off screen: zone 1 costs 0.2-0.3 ms on that camera). Shared PC, timings noisy; read it as a direction, not a budget. Zones 3-9 will add to this on any camera that sees them.

### INFO (not chased)

- I1. The first page of every fresh browser logs one console 404: `favicon.ico` (`a9.json`: env-first 1 error, env-second 0, default-third 0). It is not a B2 asset. It is the 1 console error of arm B in `g1-*.json`.
- I2. The planner event count in the build log reads "2 events"; the shipped data is zone 1 = 1 event, zone 2 = 0 events (`syn.json` today-z1-z2: plannerEvents 1).
- I3. The worktree diff against HEAD also shows `js/xlplay.js` (2116 lines, the S45 display cache work). It is not B2; its md5 equals the brief (protected file unchanged).
- I4. Unreferenced `r1.png` files exist under the maker evidence folders; not used by any gate.
- I5. S01 lift: my "up from rest" definition gives 2.849 px; the point-wise peak-to-peak over the sampled phases is 5.124 px (different definition); the maker 2.911 px is the maximum over all phase pairs. All three are consistent with a rotation of 3 degrees; the 3 px line is met on the maker definition and on mine.

## What I could NOT run or could not settle (missing verification, not passes)

- M1. A real phone or a GPU-throttled device: all phone numbers are Chrome desktop emulation (viewport 390x844 at 3x, CPU throttle via CDP). No frame-time claim holds for a real phone. The PC was not quiet (other node servers and builds were running); timings are labelled noisy everywhere, counts are the evidence.
- M2. Process-tree private working set cannot resolve the env on this machine: phone round 1 reads default 305.6, zone 1 only 266.1, zones 1+2 319.5 MiB (run-to-run spread about 40 MiB). The memory number I stand behind is the engine census (see A7); the process figures are context only.
- M3. The maker 169-case matrix, the 1500-step trace and the fuzz were not re-run. I ran my own 66-case matrix, 8 injected-fault pages, 7 stall/watchdog scenarios (W1-W5 on a 4000 ms patched copy, h1 and h6 in the real 380000 ms window) and the controls listed below.
- M4. W3 (hang on a mask with a patched 4000 ms window) failed in my harness with a navigation timeout (page.goto waits for the load event, which a hung mask blocks). The same condition (hung masks, real window) is covered by h6, so the behaviour is observed, but the W3 pixel compare is missing.
- M5. A real GPU-less run of gate 1b (`node tools/g1.cjs desktop cpu`) was not run. Software raster was used only for the abort residue (F5) and the flaky check (A8).
- M6. The 64 MiB phone limit is judged against the engine census only (A7); the measured process memory is too noisy (M2). A real-device memory trace is missing.
- M7. Steam amount (ruling 2, numbers only): measured on the desktop only, in my own vent box (canvas x 545-615, y 0-125; the baked plume is constant at 26,304 summed dL* there, which is why that box isolates it). The phone amount was not re-measured; the maker phone figures (24,468 live vs 23,490 baked px over 2 L*) are not reproduced by me.
- M8. Real-window stall variants not run: a hung `zones.json` (index) and a hung sprite step in the real 380000 ms window (both covered only with the 4000 ms patched copy, W1 and the sprite fault in `a6.json`); h6 recovery after the sockets are released was not observed (the hang server holds them to the end).

## Must-fail controls (every gate I relied on was shown to fail in a COPY; the worktree was never touched)

| gate | control (in a copy / interception) | what the control gave | file |
|---|---|---|---|
| A1 default URL = no env | same page with `?env=new` | 97 env requests, 816,487 px differ (max 194) desktop; 847,884 px phone | `a1.json` |
| A2/A3 pixel compare outside zone 2 reach | v6 and B2 engine with HALO_ALPHA 0.25 -> 0.26 (arms M, MB) | outside px over 1 level: 4,589 (M) / 3,779 (MB) desktop, 79,448 phone; ring max 1 | `g1-desktop.json`, `g1-phone.json` |
| A4 matrix | inverted expectations (4 cases) + injected prototype-pollution key | 4 of 4 flagged | `a4_ctl.json` |
| A4 watchdog | slow-but-progressing load next to the hung loads | W4 all ready, W1/W2 timed out | `wd.json` |
| A5 ST1 lane ink | manifest laneAlpha 1.0 | 27.757 L* desktop, 28.591 phone (11,178 and 148,950 px over 3 L*) | `a5lane-desktop-ctl.json`, `a5lane-phone-ctl.json` |
| A5 B07 polygon | manifest without the flowExclude polygon | 975 px inside the polygon with alpha up to 223, flow level up to 27 desktop and 42 phone | `a5b07-desktop.json`, `a5b07-phone.json` |
| A5 non-finite canvas args | injected NaN through the wrapper | control caught 1 bad call | `a5nf.json` |
| A5 S47 motion share | synthetic 1 Hz layer added | 1.74 percent desktop, 0.82 percent phone (real 0.88 and 0.30): the detector sees 1 Hz, but the control does not reach the 4 percent line, so it proves sensitivity, not the threshold | `a5motion-*.json` |
| A6 late bitmap closing | same page with a 1500 ms delay (no drop) | closes 0 (drop case: 4 of 4) | `a6.json` |
| A6 lantern guard | normal board; reduced-motion board | guard ok and no note; no note under reduced | `a6.json` |
| F5 abort residue | v6 engine control; software raster control | identical 793,712 px on v6; 0 px under `--disable-gpu` | `a6g.json`, `a6e-cpu.json` |
| A8 flake | zone 2 off; software raster | 1 of 16 fixed with zone 2 off; 0 of 32 software raster | `a8.json`, `a8-swraster.json` |

## Evidence index (everything under ENV/b2/verify-r1/)

- Tools: tools/*.cjs, tools/hangserve.mjs, tools/maker-copy/ (maker planner harness, copy, md5 pin changed to the shipped engine; runs read-only against the worktree). Logs: logs/*.log. Frames: frames/ (a6c/diff16x.png shows the F5 residue).
- Results: a1, a4, a4_ctl, a5b07-desktop, a5b07-phone, a5lane-desktop, a5lane-desktop-ctl, a5lane-phone, a5lane-phone-ctl, a5motion-desktop, a5motion-phone, a5nf, a6, a6b, a6c, a6d, a6e, a6e-cpu, a6f, a6g, a8, a8-swraster, a9, alloc, amount-desktop, amount-desktop-vent, ff, g1-desktop, g1-phone, g1-phone2, noise-desktop, noise-phone, pend, perf-desktop-r1, perf-desktop-r2, perf-phone-r1, perf-phone-r2, stall2-h1, stall2-h6, syn, w5b, wd (all .json), planner-maker-copy.log, end-hashes.txt, b2-full.diff.
- Constraints kept: only verify-r1 was written, plus the Genesis run log and the agent memory outside the project; the worktree and the maker evidence were read-only; own server PID 65344 (port 5486) stopped; the hang servers on 5487 and 5488 stopped by their own scripts; no sub-agents; no sleep over 2 s.
