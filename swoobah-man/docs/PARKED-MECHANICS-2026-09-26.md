# PARKED by the user 2026-09-26 ("parkeer dit voor later, doe eerst de animaties")
User wishes (verbatim in substance), NOT to be built until the user un-parks them:
1. Dots (pellets) may DISAPPEAR once picked up.
2. Ghosts now really SHOOT toward you; this must become a SMOOTH (fluid) movement.
3. The user asked for an OVERVIEW of how the ghosts move now and how the mechanics (incl. money rules) work, so they can rewrite it. Deliver that overview (plain Dutch, tables) when un-parked.
Constraints already noted: ghost behaviour most likely lives in js/xlplay.js (the S45-measured file) → change only AFTER the S45 round-20 commit. Money rules live in js/xlmath.js / js/xlround.js → money gates re-run (_qa-xl-money, _qa-xl-round 190k, mutations), money/RNG agents on claude-opus-5. If ghost timing changes (tik <= 180 ms, sprint speed), update CAST-PERFORMANCE-BIBLE.md before the violet/pink/white proofs.
