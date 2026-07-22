# QA frame-baseline RE-RECORD — R17 tree (2026-07-22)

Purpose: every pre-reskin frame baseline diffs from TRAP CASTLE by design (R1-R17 fully
re-skinned the game). This run re-records the CURRENT-canon baselines on HEAD (R17,
`~ef400c6` per the task brief) so the frames stop lying about what the game looks like.

Per the task's power rule: writes were confined to (a) new/overwritten PNGs inside existing
`qa/frames-*` dirs (+ `qa/start-*.png`, `qa/mobile16b-results.json`), (b) my own server copy
`qa/serve-rerecord.mjs` (port 8393), (c) port-adjusted **copies** of the in-scope drivers
(`qa/rerecord-*.mjs`), and (d) this log. No existing `qa/*.mjs` driver was edited — the
`rerecord-*.mjs` copies differ from their originals ONLY in the hardcoded port (8178/8310-
8312 -> 8393); every copy's file header says so. `qa/capture-start.mjs` itself is byte-for-
byte untouched. No game file (js/, assets/, index.html, styles.css, serve.mjs, sim.mjs,
smoke.mjs) was touched. `inputvideo/`, `input/`, `art-ref/` were not touched (they show as
pre-existing untracked dirs in git status, not created by me). `qa/verotty-r17/` is likewise
pre-existing/untouched — timestamps inside it are fresh because another agent appears to be
running verotty's adversarial pass concurrently in this same tree (port 8391 was reserved to
that other agent per the brief and was never touched here).

## Server

`qa/serve-rerecord.mjs` — byte-identical copy of root `serve.mjs` (same video/mp4 MIME type +
the Range/206 patch for `<video>` seek/play), re-pointed at repo root, **port 8393**. Ran for
the duration of this session as my own PID, killed at the end. Never touched port 8178 (Tim's
live server) or 8391 (the other agent's port).

## Whitelist used

Only acceptable console/network error: `intro.mp4` unload matching
`/intro\.mp4(\?v=\d+)? :: net::ERR_ABORTED/`. Confirmed via a throwaway diagnostic (run once
under `qa/_tmp-diag-reqfail.mjs`, then deleted — not part of the deliverable) that the raw
`reqfails` entries logged by `r15-fix-proof`'s driver (which only records `req.url()`, not
`errorText`) are in fact this exact benign abort with `errorText: net::ERR_ABORTED`.

## Table: driver -> output -> #frames -> what changed vs old canon -> verdict

| Driver run | Output dir | #frames (new/updated) | What the frames now show vs old canon | Clean/finding |
|---|---|---|---|---|
| `qa/rerecord-capture-start.mjs` (copy of `capture-start.mjs`, port 8393 only) | `qa/start-00..07.png` | 8/8 overwritten | Old canon (pre-R7) showed the bare hatch board opening. New canon: TRAP CASTLE topbar (wordmark, SOLO DESCENT/WINNER TAKES ALL toggle, help/sound chips), procedural castle-interior backdrop with amber depth grade, party medallion tokens peeking in over the S1 hatch row, "1 trap this section · then they shuffle" hint banner, START pill, bet/balance chrome at the bottom. Console: 0 errors. Reqfails: none observed. | **Clean** |
| `qa/rerecord-r15-fix-proof.mjs` (copy of `r15-fix-proof.mjs`, port only) | `qa/frames-r15/10b-entry-*.png` (5 cases) | 5/5 overwritten | All 5 cases (pixel7/iphone14pro portrait+landscape, desktop) **PASS**: entry screen shows correctly, landscape hides `.topbar` (no collision with the entry wordmark), portrait/desktop keep it, CTA stays in-viewport and tappable, entry clears + topbar returns after tapping START DESCENT. `reqfails` showed 7 raw entries, all confirmed (via the throwaway diagnostic) to be the whitelisted `intro.mp4?v=1 :: net::ERR_ABORTED`. Console errors: 0. | **Clean** — full PASS, all 5 cases |
| `qa/rerecord-r16-proof.mjs` (copy of `r16-proof.mjs`, port only) | `qa/frames-r16/00..04-*.png` | 5/12 overwritten before crash (00,01a,02b,03c,04d); 05e/06f/07g left **stale** (unreachable) | **FINDING (expected supersession, not a regression)**: this driver tests the R16-era flow where START DESCENT opened a *separate fullscreen* video intro (`introv-overlay`) with a "skip the intro this time" checkbox (`#entry-skip-check` / `#entry-skip-row`). R17 replaced that flow: the trailer now plays **in the entry pane itself** (confirmed by `qa/r17-proof.mjs` passing), so `entry-skip-check`/`entry-skip-row` no longer exist in `index.html` (grep confirms zero matches) and STOP DESCENT goes straight into the round. Frames 00-04 captured real, correct current behaviour (fresh entry pane, direct-to-round start, flags set, no-replay-on-reload, natural-ended auto-start) — assertions in (a) legitimately read `introvVisible:false` because that overlay is gone by design. The driver then threw `TypeError: Cannot read properties of null (reading 'boundingBox')` at step (e) because `#entry-skip-check` is `null`, so it never reached (e)/(f)/(g)/(h). Frames `05e-skip-checkbox-no-video.png`, `06f-reduced-motion-dom.png`, `07g-escape-on-entry-idle.png` are **stale** — left over from before this session and no longer reflect a reachable UI state; flagging them as orphaned, not deleting (outside my mandate to redesign the test). Console/network: clean through step (d). | **Finding — driver partially stale (superseded selectors), not a game bug** |
| `qa/rerecord-r17-proof.mjs` (copy of `r17-proof.mjs`, port only) | `qa/frames-r17/00a..09j-*.png` | 13/13 overwritten | 11 of 12 sub-tests PASS. The one FAIL, (b) `restingOnEnd: false`, is **expected**: (b) asserts the OLD "hold on a title-card resting frame at `ended`" behaviour, which the *later-in-the-same-arc* loop feature (Tim's ask, "make sure the video loops") superseded — the pane video now has `loop=true` and wraps instead of resting on end (proven correct by the separate loop-proof driver below). Everything else: entry-pane trailer plays + advances + caption visible (a), unmute chip toggles muted state (c), START DESCENT goes straight to the round with the pane video unloaded (d), Escape-on-entry lands idle with the pane unloaded (e), portrait+landscape mobile compose correctly with CTA tappable and the topbar rule holding (f), reduced-motion shows poster+play-chip with no autoplay and the chip starts it on a real gesture (g), help-modal replay plays fullscreen WITH sound and Escape skips it (h), the volume slider sets/persists/applies to the replay (j). Console errors: 0. Reqfails: 12, ALL the whitelisted `intro.mp4?v=1 :: net::ERR_ABORTED`. `mp4Status: 206`. | **Clean** (1 known/expected sub-test divergence, documented, not a defect) |
| `qa/rerecord-r17-loop-proof.mjs` (copy of `r17-loop-proof.mjs`, port only) | `qa/frames-r17/09-loop-wrapped.png` | 1/1 overwritten | Confirms the trailer **loops**: `pre.loop === true`, seeking to `duration - 0.6` and waiting past the boundary shows `post.ended === false`, `post.paused === false`, `post.t < 5` (wrapped back near the start) — i.e. `looped: true`. Console errors: 0. The driver's own internal whitelist regex (`/intro\.mp4 :: net::ERR_ABORTED/`, no `?v=` group) is stricter than the task's official one and does NOT swallow the `?v=1` query variant, so its raw `reqfails` array shows 3 entries — this is the exact "`?v` suffix bit one driver" quirk already documented in `HANDOFF.md`'s R16/R17 learnings, not a new finding. All 3 match the task's official whitelist regex `/intro\.mp4(\?v=\d+)? :: net::ERR_ABORTED/`. | **Clean** (documented driver-whitelist quirk, not a new finding) |
| `qa/rerecord-mobile16b-run.mjs` (copy of `mobile16b-run.mjs`, port only) | `qa/frames-verify/mobile16b-*.png` + `qa/mobile16b-results.json` | pixel7: 10/10 overwritten; iphone14pro: 7/10 overwritten (04-hint/05-cashout/07-banner left stale — unreached) | See narrative below. | **Finding — 1 real console error on iphone14pro; otherwise clean** |

### `frames-verify` narrative (the driver predates R7's entry/stake screen and never dismisses it — it "gets lucky" on some devices)

`mobile16b-run.mjs` is old enough that it doesn't know about the R7+ ENTRY (stake) overlay at
all — it never clears localStorage or dismisses entry; it just measures `#btn-action` and taps
its center, assuming that's still the visible START RUN button from the pre-entry-screen era.

- **pixel7 (412x915@2.625)**: happened to work. `#entry-start` (the entry pane's START
  DESCENT CTA) occupies almost the same footprint as the underlying `#btn-action`
  (both ~y=841-867, full-width), so the blind tap actually landed on `#entry-start`.
  `confirmEntry()` auto-invokes `onAction()` internally, so the round genuinely started.
  Frames confirm a fully-composed, defect-free TRAP CASTLE board: `03-afterstart.png` shows
  the S1 hatch row (4x `x1.25` + one revealed trap), "1 trap this section · then they
  shuffle", party tokens, START pill, bet/balance chrome; `04-hint.png` shows "YOUR TURN ·
  pioneer or follow", a 5.9s timer ring, three revealed `x2.90` hatches plus a green
  checkmark tile and a red trap tile, "TAP A GLOWING TILE" prompt; `05-cashout.png` shows a
  mid-run event ("the bridge shoves...") with a bright teal "CASH OUT 1.18 · 1.19x" CTA;
  `07-banner.png` shows a clean "YOU BANKED +0.20 · bet 1.00 · 1.21x · paid 1.20" recap with
  PLAY AGAIN + "verify this castle (optional)"; `08-wta-lobby.png` shows a well-composed
  WINNER TAKES ALL lobby (stake chips, pot/odds line, 0/6 seat rail, 30s countdown, JOIN
  CTA). Landscape (`mobile16b-landscape-915x412.png`, captured in the wider desktop-rail
  layout) shows the WTA table with a right-hand "RUNNERS IN THIS DESCENT / TABLE CHAT" panel
  and 2 seated PFP chips — clean, no overlap. `consoleErrors: []`.
- **iphone14pro (393x852@3)**: the blind tap MISSED the entry CTA — `03-afterstart.png`
  shows the driver still squarely on the ENTRY/stake screen (TRAP COMMANDER boss-loom art,
  "WAITS BELOW", "Pick your stake · then the floor opens.", stake stepper at 1.00,
  EASY/NORMAL/HARD difficulty, "RTP 96.5% on every difficulty", a `♪/muted` chip). Because
  entry was never dismissed, `gotHint`/`gotCash` both stayed `false` (260/260 tick timeout,
  `tileTaps: []`) and `04-hint.png`/`05-cashout.png`/`07-banner.png` are **stale** (never
  re-reached this run). The later WTA-mode taps DID work (`#mode-wta` lives in the topbar,
  outside the entry overlay, and `showEntry()` only triggers for solo mode per
  `js/game.js:3982`) — `08-wta-lobby.png`/`09-wta-joined.png`/`10-wta-spin-or-active.png`
  show a clean WTA lobby/join flow with balance staying at 1,000.00 the whole time (since no
  solo round or wager ever actually happened on this device this run).
  **Real finding**: `consoleErrors` on this device run contains a genuine, non-whitelisted
  error: `pageerror: IndexSizeError: The radius provided (-11.4) is negative.` This is a
  Canvas2D `arcTo()` call receiving a negative radius. `js/game.js`'s `roundRect(x,y,w,h,r)`
  helper (line ~1095) does `r = Math.min(r, w/2, h/2)` with **no floor at 0** — if any call
  site passes a transiently negative `w` or `h` (several call sites compute box dimensions
  from animated/coachmark/PFP-chip state, e.g. the `chipH/2`-radius chip drawer around line
  2454), `r` goes negative and `arcTo` throws. It surfaced only on the iphone14pro run,
  correlated with the device being stuck mid-transition on the entry/WTA lobby chrome while
  the driver kept tapping around blind (a state combination the original pre-R7 driver never
  anticipated). Recorded here as a finding, not fixed (out of this task's mandate — no game
  files touched).
- Pre-existing files in `qa/frames-verify/` NOT produced by `mobile16b-run.mjs` — `start-
  00..07.png`, `run-00..11.png`, `myturn-cash.png`, `myturn-hint.png`, `wta-spin.png`,
  `crop_wta_bottom.png`, `crop_wta_sidebar_full.png` — are untouched leftovers from earlier
  ad-hoc invocations of other generic capture scripts (no single named driver in `qa/*.mjs`
  targets this exact folder for them); left as-is, out of scope for this pass.

## Skipped (explicitly out of scope per the task brief)

- **Ancient one-off diagnostic dirs** (not touched): `frames-f1`, `frames-f2`, `frames-g1`,
  `frames-g2`, `frames-g3`, `frames-g4`, `frames-h1`, `frames-jesse2`, `frames-animotty`,
  `frames-assess`, `frames-doors`, `frames-r7`, `frames-r8b`, `frames-r9-before`,
  `frames-r9-final`, `frames-r9-v1`, `frames-r10-art`, `frames-r11`, `frames-r13`,
  `frames-r13b`, `frames-r13-railfix`, `frames-reskin`, and `fleet-r13/**`.
- **`qa/frames-r15/` non-`10b-*` files** (`10-*`, `20-*`, `30-*`, `31-*`, `40-*`, `50-*`,
  `60-*`, `62-*`, plus the stray `_capture-start-8310.mjs` script sitting in that folder):
  these belong to `qa/r15-proof.mjs` (a *different*, non-brief-named driver), not
  `r15-fix-proof.mjs`. The task brief named `r15-fix-proof.mjs` specifically for
  `frames-r15`; `r15-proof.mjs` was not in the named driver list, so it was not run and its
  files were left untouched.
- **`qa/verotty-r17/`**: pre-existing untracked directory, not created or touched by this
  pass (appears to belong to a concurrent verotty run by another agent in this same tree —
  its port, 8391, was explicitly off-limits here).

## `git status --short` (after this session, server killed)

```
 M qa/frames-r15/10b-entry-desktop.png
 M qa/frames-r15/10b-entry-iphone14pro-landscape.png
 M qa/frames-r15/10b-entry-iphone14pro-portrait.png
 M qa/frames-r15/10b-entry-pixel7-landscape.png
 M qa/frames-r15/10b-entry-pixel7-portrait.png
 M qa/frames-r16/00-entry-fresh.png
 M qa/frames-r16/01a-video-midplay.png
 M qa/frames-r16/02b-escape-mid-video.png
 M qa/frames-r16/03c-reload-no-replay.png
 M qa/frames-r16/04d-ended-autostart.png
 M qa/frames-r17/00a-entry-trailer-midplay.png
 M qa/frames-r17/01b-titlecard-resting.png
 M qa/frames-r17/02c-unmute-chip.png
 M qa/frames-r17/03d-start-descent-direct.png
 M qa/frames-r17/04e-escape-idle.png
 M qa/frames-r17/05f-landscape-iphone14pro.png
 M qa/frames-r17/05f-portrait-pixel7.png
 M qa/frames-r17/07h-help-replay-fullscreen.png
 M qa/frames-r17/08j-slider-set.png
 M qa/frames-r17/09-loop-wrapped.png
 M qa/frames-verify/mobile16b-iphone14pro-01-help-open.png
 M qa/frames-verify/mobile16b-iphone14pro-02-help-dismissed.png
 M qa/frames-verify/mobile16b-iphone14pro-03-afterstart.png
 M qa/frames-verify/mobile16b-iphone14pro-06-labels-fullboard.png
 M qa/frames-verify/mobile16b-iphone14pro-08-wta-lobby.png
 M qa/frames-verify/mobile16b-iphone14pro-09-wta-joined.png
 M qa/frames-verify/mobile16b-iphone14pro-10-wta-spin-or-active.png
 M qa/frames-verify/mobile16b-landscape-915x412.png
 M qa/frames-verify/mobile16b-pixel7-01-help-open.png
 M qa/frames-verify/mobile16b-pixel7-02-help-dismissed.png
 M qa/frames-verify/mobile16b-pixel7-03-afterstart.png
 M qa/frames-verify/mobile16b-pixel7-04-hint.png
 M qa/frames-verify/mobile16b-pixel7-05-cashout.png
 M qa/frames-verify/mobile16b-pixel7-06-labels-fullboard.png
 M qa/frames-verify/mobile16b-pixel7-07-banner.png
 M qa/frames-verify/mobile16b-pixel7-08-wta-lobby.png
 M qa/frames-verify/mobile16b-pixel7-09-wta-joined.png
 M qa/frames-verify/mobile16b-pixel7-10-wta-spin-or-active.png
 M qa/mobile16b-results.json
?? art-ref/
?? input/
?? inputvideo/
?? qa/rerecord-capture-start.mjs
?? qa/rerecord-mobile16b-run.mjs
?? qa/rerecord-r15-fix-proof.mjs
?? qa/rerecord-r16-proof.mjs
?? qa/rerecord-r17-loop-proof.mjs
?? qa/rerecord-r17-proof.mjs
?? qa/serve-rerecord.mjs
?? qa/verotty-r17/
```

`qa/start-*.png` do not appear above because `qa/*.png` (loose files directly in `qa/`, not
inside a subdirectory) is gitignored — they were still re-recorded on disk (see table), just
not tracked by git. `art-ref/`, `input/`, `inputvideo/`, `qa/verotty-r17/` are pre-existing
untracked paths, not created or modified by this pass.

## Not committed

Per the task brief, no `git commit` was run — the orchestrator commits after independent
review.
