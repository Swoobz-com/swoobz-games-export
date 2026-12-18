# Zone 1 — acceptance criteria (orchestrator, 2026-10-02). Frozen tree: FROZEN-TREE.md5 (118 files).

Worktree: C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man (branch env-world-20261001).
Key md5: js/envworld.js cd7d62d2, boardxl.html 0a79e94a, assets/env-world/zone1/manifest.json e73188f4;
protected (must equal the S45 build): js/xlplay.js 546b89d6, js/boardxl.js a22e946b, js/boardxl-map.js b1d51d8b.

AC1  Default URL (boardxl.html, no params) is unchanged: same pinned canvas hash as the untouched build, same request list, no env script/asset requested. Protected md5s unchanged.
AC2  ?env=new loads with 0 JS errors; asset loading is all-in/all-out (a missing/malformed asset leaves the old board, never a half state).
AC3  Gameplay unchanged: env code reads no round/wager/balance/win state; walkability, collision, controls, thief/ghost movement identical with env on vs off; no lane pixel visibly animated (lanes stay flat and readable, pellets untouched).
AC4  Depth: lava-world layers behind the cast; steam and sparks in front and never clipped by any luminance/hotspot mask; no env layer drawn over an actor except by design; occlusion only by real objects.
AC5  Effects visible at normal game size (desktop ~x0.49 and phone follow-cam ~x1.77): lava flow P03/P10 (different rhythm/direction, no cell blockiness); bubbles; E1 eruption (bubble grows, pops, 3-6 sparks rise/slow/fade, varied, never two identical in a row) with a local warm reaction + S15 nudge; S15 bob/tilt heavy; SN1 baked sequence; bank cobbles S08/S10/S11/S12/S14 completely still; F-B/F-N1 stems bend from fixed roots, caps rigid and lagging (no stretching); ST2 steam from its vent with at least the original visible amount, no fog on lanes; constant base warmth with no pulse, no screen-wide filter, no bleached figures, no blinking.
AC6  Reduced motion: base warmth kept, strong env motion and events off; switching back does not pop.
AC7  Env memory census separate from the s41 character cache; load time, decoded MiB and per-pass draw ms reported by a reproducible method; frame cost fits a 60 Hz budget with margin on desktop and phone emulation (labelled indicative on a non-quiet PC).
AC8  RG-C5 structural: no Math.random, no wall-clock in animation, timings/amplitudes are module consts, nothing scales with game outcome.
AC9  Old/new toggle (key E / __envSet) switches on the same clock.
AC10 Assets at game size (desktop + phone): no halo, hole, tear, double silhouette or dragged background pixels; ST2 wall and ST3 lane repairs not discernible; bank area equals the plate.
AC11 Liveliness: while following the thief through zone 1 (walking AND standing still), a phone-sized view shows visible life within a few seconds; quiet spots remain; the zone reads as one warm, playful, living place, not a painting with stickers.

Out of scope this round (do NOT fail on these, list them): warm light ON actors (needs an xlplay hook), the rest of the map, W06e drip, crust as a separate slower layer, real-phone test.
