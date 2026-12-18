# B2 run 3 build log: verify-r1 F1 (MAJOR), F2, F4

Maker run 3 (Jev decision d-20261111T163934-2496bd, codotty-hi, fresh maker, delta brief). Only `js/envworld.js` was edited.
Evidence root: `ENV/b2/run3/`. Tools are in `run3/tools` (copies of the run 2 and verify-r1 harnesses, repointed so every output lands in run3; changes listed under "Tool-side changes"). Logs are in `run3/logs`.
Server: my own `node serve.mjs 5487` (PID 52692). The hang gates start their own `run3/tools/hangserve.mjs` on port 5488 as a child of the gate script and kill it in `finally`.

## md5s

| file | start (re-hashed, = brief) | end |
|---|---|---|
| js/envworld.js | 911f7ebe | **2ae2f520** (2ae2f52024927deb7a6b1c3a2ccb1f19) |
| assets/env-world/zone2/manifest.json | 60fa4264 | 60fa4264 |
| assets/env-world/zones.json | f523e1e9 | f523e1e9 |
| zone1/manifest.json, boardxl.html, js/boardxl.js, js/xlplay.js | 6af6c764, 486401e3, a22e946b, 546b89d6 | unchanged (`source-snapshot/MD5SUMS.txt`) |

Snapshot: `run3/source-snapshot/envworld.911f7ebe.js` (the start file, copied before the first edit), `envworld.911f7ebe-to-2ae2f520.diff` (13 hunks, +165 / -62 lines), `MD5SUMS.txt`, `README.txt`. git HEAD 08f733dc, nothing committed, pushed, stashed or checked out.

## F1 (MAJOR): each zone goes in on its own, per-zone watchdog, cancel on drop

### Change (file:line in 2ae2f520)

- `:184` `LOAD_STALL_MS = 410000` and `:190` `WD_SUBWINDOWS = 16` (comments give the derivation below).
- `:344-371` `untrack` / `cancelAll` / `loadImage(url, cb, list)` / `loadJSON(url, cb, list, onBytes)`: every env request is registered in a list until it settles. Cancel = image handlers removed and `src` cleared (the browser cancels the request); XHR `abort()`. A cancelled request never calls back. XHR `onprogress` counts as progress (bytes arriving).
- `:558-566` `wdTrack` / `wdBump` / `wdIdle`: a watchdog tracker is a counter (not a clock, so the vm harnesses with a frozen `performance.now` still work). Its first tick only takes the count (this replaces run 2's `wdSeen = -1`, which re-armed the first window for free).
- `:567-716` `load()`:
  - one timer, ticking every `LOAD_STALL_MS / 16` = 25.6 s while anything is unfinished;
  - tracker G for the index stage and the sprite stage (a stall there fails closed, as before);
  - one tracker per zone (a stall drops only that zone through its own `fail()`, which releases it and cancels its requests);
  - the plate's settle counts as progress for every zone still loading (they wait for it).
  - `zoneDone` / `pump` / `startSprites` / `goReady` / `finishIfSettled`: a zone that has loaded joins at once. A join re-runs the global steps (ownPools, deriveTransientWindow, capEvents, planZones) over joined + new zones in INDEX order. So once every zone is in, the state equals the all-at-once state of 911f7ebe, and zone 1 alone (zone 2 at 404) equals v6.
  - The first join builds the sprites; the env goes ready (the host's one callback) when they are in.
  - Before ready, a throw in the global steps fails closed, as before. After ready, it drops the zones that were joining and re-runs the steps over the zones already in.
  - `census().settled` is true when every zone has finished. The plate image is released and the index/plate requests are cancelled at settle.
- `:923` per-zone: `Z.ready` now means "joined" (drawn). The load end sets `Z.loaded` instead, so a zone that has loaded but not joined is never drawn. `:940` the manifest XHR is registered in `Z.inflight` and counts its bytes.
- `:946` `zoneRelease` cancels the zone's requests in flight (watchdog drop, fault drop, ownership drop, abort).
- `:2084-2090` census: `settled`, `settleMs`, `inflight` (env requests in flight), and per zone `joinMs`, `finished`, `inflight`, `wd` (`progress`, `idleTicks`, `maxGapMs`).

### The stall bound and its derivation

- **Rule.** A zone is dropped when it has had no progress of its own for 16 ticks in a row after a free first tick. Progress means: its manifest's bytes or settle, one of its images or bitmaps, its static layer, or the plate it waits for. Detection therefore comes between **410 s and 435.6 s** (`LOAD_STALL_MS` x 17/16) after the zone's last progress.
- **Derivation.** Per zone, the gap is longer than run 2's whole-env 188 s. On the slow phone (CDP CPU 4x + Slow 4G), zone 2 waits **200.3-200.6 s** between its manifest and its first image. Source: the 3 loads in run2 `g6-throttle-nostall.json` + `g6-throttle-final.json`, resource ends per zone. 2 x 200.6 s = 401.2 s, rounded up to 10 s = **410000**.
- **Check on 2ae2f520** (`r3-throttle.json`): the engine's own per-zone longest gap was zone 1 184.4 s and zone 2 196.3 s, so the bound has a margin of 2.09x.

### What the player sees when a late zone arrives mid-play (decided)

A zone that joins after env-ready appears on the next paint, in one frame, the same way the first load appears. No new transition was added.

- Its continuous effects take the page's current motion phase and load amplitude; the load ramp is not replayed. So a zone that joins after the first ~3.5 s shows its motion pose at once.
- In the same frame, its own cells stop breathing the old board's lava pulse (`oldQuads` is rebuilt).
- A late zone with a LOWER index re-plans the higher-index zones already on screen, exactly as the all-at-once plan has them. Their later eruptions may move by up to PLANNER_SHIFT_MAX_MS.
- In the healthy desktop load this now happens within ~0.1 s of env-ready: zone 2 joined at 2098 ms and became the first frame, zone 1 joined at 2198 ms (`r3-census.json`). At that time the quantised load amplitude is still 0.

### Gates (real runs)

| # | gate | result | file |
|---|---|---|---|
| A1 | h1: zone 2's manifest never answers (own hang server, REAL window, desktop) | **PASS**. Zone 1 joined at 1890 ms after the env's load start and the env went ready at 1890 ms. The no-fault baseline on the same server gave 1904 / 1905 ms, so there is **no delay**. Zone 2 was dropped with `no progress for 410000 ms, 435411 ms measured` (bound 410-435.6 s). After the drop: CDP pending env requests **0**, census inflight **0**, the request ended `net::ERR_ABORTED` (canceled), the hang server logged `CLOSED` for the held socket at +436.4 s. Probe fetch 3-45 ms the whole time; 0 page errors (the only console error is the drop message) | `stall3-h1.json`, `stall3-base.json`, `logs/stall3-h1.log`, `logs/hang3-h1.log` |
| A3 | h6: zone 2's clean/, masks/, layers/ never answer (7 requests, 6 sockets of the origin held) | **PASS**. While held, the same-origin probe timed out (more than 8 s) in 31 of 39 samples, as in verify-r1. Drop at 432.8 s measured since zone 2's last progress. All 6 held sockets `CLOSED` at the drop, 6 requests `net::ERR_ABORTED`, pending env 0, census inflight 0. **First same-origin fetch after the drop: 8 ms**, then 4-5 ms. Zone 1 joined at 3124 ms (baseline 1904 ms). The +1.2 s is the shared 6-socket pool, which zone 2's held images fill; it is not the engine waiting (zone 1 went ready while zone 2 was still held) | `stall3-h6.json`, `logs/hang3-h6.log` |
| A2 | slow phone, CPU 4x + Slow 4G, both zones healthy, shipped window | **PASS**. Ready + settled at 228.5 s, both zones in (joinMs 228454 / 228458), no drop, inflight 0, 0 errors. Engine per-zone longest gap 184.4 s / 196.3 s (bound 410 s) | `r3-throttle.json`, `logs/r3-throttle.log` |
| vm | 3 new rows, LOAD_STALL_MS patched 1600 in memory | **PASS 3/3**. (R1) zone 1 in before any stall: cbs [true] right after the load's own flushes. (R2) drop at 2075 / 2044 ms, inside the window [1600, 17/16 x 1600 + 16 ms timer step per tick + the vm's own busy time] = [1600, 2282 / 2260]. (R3) the hung XHR is `abort()`ed / 82 image `src` cleared, census inflight 0. (R4) healthy: both in, settled, inflight 0 | `hang-r3.json`, tool `tools/b2/hang-r3.cjs` |

Must-fail controls for F1 (gate red on the pre-fix file 911f7ebe):
- `hang-r3-ctl-911f7ebe.json`: 2 of 3 rows FAIL. R1 cbs [] (zone 1 waited for zone 2). R2 drop at 3204 / 3238 ms = 2 windows (the free first-tick re-arm). R3 cancelled 0.
- verify-r1 `stall2-h1.json` / `stall2-h6.json` on 911f7ebe, same scenario as A1/A3: zone 1 held on the old board for 763 s, and in h6 the probe still timed out after the drop.

## F2 (MINOR): every request path stays under assets/env-world/

### Change
- `:374-382` `ENV_DIR` (taken from INDEX_URL) and `safeEnvUrl(u)`. A path must be ENV_DIR + plain segments of `[A-Za-z0-9_.-]`, with no `.`, `..` or empty segment. That rules out:
  - a scheme or another origin (`:`);
  - a leading `/`;
  - traversal;
  - `%` (a browser decodes %2e%2e to `..`);
  - `\`, `?`, `#`.
- `:939`: an index entry whose manifest path fails is dropped whole before its manifest is requested.
- `:904-905`: a manifest with one job path outside is dropped whole before any of its images is requested. This covers patch, mask, flowExclude, layer, and the sheet and ring frame paths after `frameUrl`.

### Gate
`tools/a4run.cjs "traversal|absolute" -paths`, cases `idx-traversal`, `idx-absolute-url`, `man-traversal-layer`, `man-traversal-mask` → **PASS 4/4** (`a4-paths.json`).
- Requests naming the target anywhere on the page (`travAny`, inside env-world too): **0** in every case.
- Zone 2 requests: 0 for the two index cases; 1 (its manifest only) for the two manifest cases.
- Zone 2 dropped, zone 1 ready.
- The frame equals the zone-2-404 board at both pins (4200, 24382: 0 px, max 0).

Must-fail control (`a4-paths-ctl-911f7ebe.json`, same cases with ENGINE = the pre-fix file): requests `serve.mjs 200` (idx-traversal), `assets/env-world/https://example.invalid/m.json 404`, `serve.mjs 200` (man-traversal-layer, 7 zone-2 requests), `js/lavatiles.js 200` (man-traversal-mask, 6 zone-2 requests).

## F4 (MINOR): the steam lane cut canvas in the census

### Change
- `:1892`: `addSurface(Z.id + ':steam-cut:' + g.id, 'steam-cut', w, h)` when the cut is built (lazily, at the group's first steam raster).
- `:1818`: `dropGroup` drops it and clears `g.cut`.

### Gate (`r3-census.json`, both zones, 4 s live + a pinned sweep 0-12 s; phone also at cameras (24,2), (13,2), (55,3))

| viewport | before (911f7ebe) | after (2ae2f520) | the cut |
|---|---|---|---|
| desktop | 9.526 MiB | 9.586 MiB | `zone2:steam-cut:steam` 98x160 = 0.060 MiB |
| phone | 30.903 MiB | 31.622 MiB | 355x582 = 0.788 MiB |

The phone's other kinds differ by -0.07 MiB between the two page loads (pool and group canvases are sized by the view at cache build), so the cut accounts for +0.79 of the +0.72 MiB.

Control: the before arm has no steam-cut surface.

## Tool-side changes (harness copies in `run3/tools`, none in the worktree)

Every copy writes to `run3/` and uses port 5487 (hang servers 5488). Changes beyond repointing:
- `vlib.cjs`, `mk/vlib.cjs`, `mk/g3-z2faults.cjs`: after `__envReady`, wait until `census().settled !== false`, only on `?env=new` pages. A zone can now join after ready, so a frame grabbed at ready could miss a late zone. The `!== false` keeps 911f7ebe (no `settled` field) runnable.
- `a4run.cjs`: the FINAL wait also waits for settled; `ENGINE=<file>` runs a pre-fix engine (control); counts `travAny` (requests naming the traversal target) and zone-2 requests (indexOf `env-world/zone2/`). `a4cases*.cjs`: the four path cases expect pix `N` (= the zone-2-404 board).
- `g1.cjs`: adds `N_vs_A2` and `H_vs_N` and saves the A2 frames.
- `hangserve.mjs`: rewritten. It holds the chosen URLs open and logs `HELD` / `CLOSED` per socket, with time.
- New: `stall3.cjs` (base | h1 | h6, REAL window, CDP Network events, same-origin probe), `r3-census.cjs`, `r3-throttle.cjs`, `b2/hang-r3.cjs` (vm, `LOAD_STALL_MS` patched to 1600 in memory).
- `b2/hang-env.cjs` (vm mock): the mock Image counts a cleared `src` (`__imgCancel`); the mock XHR gained `abort()` (`__xab`). The pre-fix engine still gives 28/28 with this mock (`hang-vm-911f7ebe.json`), so the change does not alter old rows.

## Regression (acceptance 6-8)

All on 2ae2f520 unless a row says otherwise. Pixel gates ran alone (no other browser gate at the same time).

| gate | result | file |
|---|---|---|
| default URL (no `?env=new`), desktop + phone | **PASS**. 0 env requests on both viewports. D2 / DB / EA vs D1: 0 px at every pin. The EN control (env on) differs: 816213 / 847239 px. D1's only console error is the favicon 404 | `a1.json` |
| zone 1 vs v6, zone 2 at 404 (verifier pins), desktop | **PASS**. `N_vs_A` 0 px at 54 of 54 pins; `N_vs_A2` 0; `A2_vs_A` (v6 vs v6) 0 | `g1-desktop.json` |
| same, phone | **PASS**. `N_vs_A` 0 px at 41 of 41 pins (`g1-phone.json`, rerun `g1-phone2.json`: also 41/41). In the first phone run `A2_vs_A` (v6 against itself) showed noise up to 5 levels; the rerun had 0 | `g1-phone.json`, `g1-phone2.json` |
| gate 1b (zone 1 outside zone 2's reach, zone 2 present), at most 1 of 255 | **PASS**. Desktop: 5 px outside the reach, max 1 level (pin 4200: 1 px, pin 24382: 4 px); ring 0. Phone: 16 px max 1, ring 0; the rerun: 0 px. `H_vs_A` desktop 21 px max 1 at one pin (the same 1-level noise). The M / MB controls differ, as they should | `g1-desktop.json`, `g1-phone.json`, `g1-phone2.json` |
| vm watchdog suite (run 2, 28 rows) | **PASS 28/28**. The pre-fix engine with the run 3 mock: also 28/28 | `hang-vm.json`, `hang-vm-911f7ebe.json` |
| vm fuzz, zone 1 manifest | 15,558 mutations: 0 newly accepted, 0 newly rejected vs 911f7ebe | `fuzzcmp-zone1.json` |
| browser fault matrix list m (143 cases), vs run 2 | **PASS**. All 143 outcomes match run 2 (`changed` [], `newBad` []): 126 drop/dropped, 10 accept/accepted, 6 accept/dropped, 1 drop/accepted. 0 non-finite args, 0 page errors, 0 crashes, and 0 rows with zone 1 px > 0. The row field `pass` is strict: a drop always logs a console error, so drop rows read false in run 2 too. That is why each case is compared against run 2. The first try hung at case 65 with every process idle. It was killed at its timeout and resumed from 65, and case 65 then passed as in run 2. This was a harness stall and did not come back | `vv-cmp-m-b1.json`, `vv-faults.new_m_b1_all.jsonl` (= `_0` rows 0-64 + `_65` rows 65-142) |
| browser fault matrix list c3 (26 cases), vs run 2 | **PASS**. All 26 match run 2. The 5 `newBad` rows are the same 5 as in run 2 and are expected. Row 21 is the control (the zone 1 ROI must differ, 491 px). Rows 22-25 are index faults that must keep the whole page old | `vv-cmp-c3-b1.json`, `vv-faults.new_c3_b1_0.jsonl` |
| zone-2 file faults (23 cases), real pages | **PASS 23/23** on the third full run, control differs, noise 0. All earlier runs are kept:<br>- Run 1: 22/23. Case `manifest zone id = zone1 (mismatch)` differed by 21 px at pin 1500 only, while its engine state matches run 2 field for field.<br>- That case alone, 4 times on 2ae2f520 at low free memory (`tools/mk/g3-one.cjs`): 1 whole-frame noise run (362k px, max 1 level); 1 run where zone 1 got `net::ERR_INSUFFICIENT_RESOURCES` and failed closed; 2 clean runs.<br>- After memory recovered: 3/3 clean on 911f7ebe, then 4/4 clean on 2ae2f520.<br>- Full run 2 stopped on the HOST board timeout (`BOARD_XL_READY`), which comes before the env starts.<br>Free physical memory on this machine fell to about 0.5 GB during these runs. The memory was used by processes outside this run | `g3-z2faults.json` |
| non-finite canvas args + page errors, desktop + phone, both zones (acceptance 7) | **PASS**. 0 non-finite canvas args on both viewports: desktop 6.67 M live + 7.07 M swept calls; phone 8.13 M + 11.01 M calls over 5 cameras. The injected-NaN control caught 1 on both, so the probe works. 0 page errors. Reduced motion: pinned frames are byte-equal when reduced and differ when not, on both viewports. The arm is `v7` (worktree engine and zones.json, so both zones). This file does not record zone states itself. `r3-census.json` (same arm) shows both zones in on both viewports, with 0 page errors | `a5nf.json` |
| `node --check js/envworld.js` | **PASS** (`CHECK_OK`) | this log |
| protected hashes at the end | **PASS**. envworld.js is 2ae2f520. Not edited: zone2 manifest 60fa4264 and zones.json f523e1e9. Protected, all as in the brief: zone1 manifest 6af6c764, boardxl.html 486401e3, boardxl.js a22e946b, xlplay.js 546b89d6. `git status` lists other modified files; they were modified before run 3 started. Run 3 edited only js/envworld.js | `source-snapshot/MD5SUMS.txt` |

### Not run
- Run 2 gates the brief did not list: loadstart / first-frame timing, the checks suite, g1 under the software rasteriser (cpu), and the run 2 perf gates.
- The vm fuzz on the zone 2 manifest. Only zone 1 was fuzzed; the browser matrix and g3 cover zone 2.
- An independent verifier: the brief forbids dispatching one.

## Verdict

PASS on all 8 acceptance lines. Each line has its result file in the tables above. The g3 history is kept in `g3-z2faults-run1.json`, `g3-one-2ae2f520-a.json` and `logs/g3-z2faults-run2-envtimeout.log`: run 1 at 22/23, and two unstable reruns under low memory.
At the end I stopped my own server, PID 52692, with taskkill by PID.
