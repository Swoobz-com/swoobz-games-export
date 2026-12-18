# VERDICT-B r4 part B (Jev d-20261120T082746-1e1c07), CA md5 = brief, ports 5494 CA 5496 BASE
S3 PASS data-b/s3.json (OfflineAudioContext + __ctx seam; samples only, nobody can hear it):
 dots 8/s + step+strike+caught same instant -8.88 dBFS; all 11 cues + dots -8.96; caught then step/strike -11.07
 control: 4x all cues at once -6.20 dBFS limited, -0.21 dBFS with the WaveShaper swapped for a gain (can fail)
OVERALL: FAIL (S1 tell, already in BASE) + NOT PROVEN on S1 (most cells), S2 d-g, S5, S6, S7, S8. Budget stop, tools slow to author.
S1 live round, CA default 1280x720 script A: real PLAY click, seeded bot, virtual clock. Fake s19 dot37, fake2 s15, real s1 dot36.
 PASS part: reveal row 38 in all cells; cue counters + AudioContext/oscillator counts first differ AT row 38 (none arrow up down play space).
 play log before reveal equal (29 Step, 37 Step); HUD go/bet-up/bet-down/banner/help/sfx/rope text+attrs equal fake vs real (none, arrow).
 FAIL part: thief position changes on every frame 1..23+ in the fake, never in the real (frozen from the first approach frame): a tell.
 Same on BASE (bx_F1_none vs bx_R_none: th changes 1..23 fake, none real): ALREADY IN BASE, so MAJOR not blocker. Cause js/xlplay.js:4839.
S4 PASS by source only: 12 play fns have empty parameter lists (xlsfx.js:49-64), grep for stake/win/balance/streak/session/hud = comment only.
 caught (xlsfx.js:60) = one low thump: sine 68>40 Hz, lowpassed noise 2200>300, triangle 140>70, hard cut at 260 ms. Falling glide, no notes.
 No particles: 0 hits in xlplay.js, 1 each in boardxl.js CA and BASE. Function.length at runtime not run.
S8 PARTIAL: live rounds CA default desktop: console = favicon 404 only, but TWICE (BASE once). Catch+cash both pages and phone NOT PROVEN.
NOT PROVEN (not run): S1 script B, env=new, phone, help/sfx/d cells, HUD digits; S2 a-g; S5; S6; S7 (code: impPunch returns 1 under RM, flare not gated).
