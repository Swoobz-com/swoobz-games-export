## Line 8. New code the claims do not cover

Added lines of the 461-line delta (v7c -> v7d) were grepped for catch / console / Math.random / Date.now / timers / eval / storage: no timer, no randomness, no storage, no eval. Findings:
- Silent catches added: envworld.js:488 and :678 (`zoneRelease` errors swallowed while failing a zone), the plate-waiter double failure (logs once), and the host callback throwing on the failure path (`cb(false)`, envworld.js:488, not caught). All are on already-failed paths, they free what they can. INFO m-6: diagnosability only.
- Per-frame logging guard: the lantern guard logs only once (`lanternGuardDone` is set on every outcome except `pending`); the per-frame retry is one boolean test (envworld.js:1258). The page run counts console errors over 3 s (vv-lantern.json).
- Changed defaults: none. The only constant touched outside the new caps is BUBBLE_REACH_PAD_PX (11, moved, unchanged). Draw order of the three passes is the v7c order, each step still runs over all zones before the next (diff hunks @@ -1690 .. -1756; envworld.js:1770-1840). Phase sources (fr.t, fr.mt, fr.tw, fr.lt) are unchanged.
- Aliasing: `active`, `Z.evs` and `c.run` are reused; Z.evs is filled once per frame in drawBack (envworld.js:1771) and read by drawMid/drawFront; poses() uses fresh wrappers (envworld.js:1910).
