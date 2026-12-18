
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
