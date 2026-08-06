# Taste Guardian Review · SWOOBAH MAN · 2026-08-05

Reviewed: `index.html`, `styles.css`, `js/ui.js`, `js/game.js` against the shipped bar
(AUTOMAT `originals/vending/`, Abyss `originals/assay/`, Vault, Pulse).
Recorded here by the parent session — taste-guardian runs read-only and cannot write files.

> **Note the agent flagged:** the build changed mid-review. `styles.css` + `game.js` were
> re-tokenised to the registry between its first and second reads while `index.html` +
> `ui.js` were not. That drift was itself a finding — and it is exactly how palette rot
> ships. Both trailing files have since been migrated.

## Verdict

**MIXED — a directed skeleton wearing placeholder skin.** The systems thinking, the RG
discipline, the fiction (Warden / Gate / HAUL) and the conformed chassis are genuinely
art-directed. The canvas render, the gauge face and the sprites were still the debug view
of that design.

## Slop taxonomy

| Category | Verdict |
|---|---|
| Particle slop | **FLAG** — motes are structurally clean (event-keyed, fixed duration, bust-cancelled) but at ~6 dots/sec the 1:1 rule holds 3-5 glow-orbs airborne *continuously*. Event-juice becomes an ambient fountain purely as a function of event RATE. |
| Generic theme labels | CLEAR — the one-sentence theme is specific and buildable. |
| Clip-art assembly | CLEAR — zero assets. The inverse risk applies: unauthored procedural drawing. |
| "Add atmosphere" | **FLAG** — double bloom on `#screen` (violet phosphor + cyan halo). One is motivated; two is haze. |
| Rainbow chaos | **REJECT** — the cyan→amber→rose arc gradient. |
| Generic-AI telltales | **REJECT ×2** — (a) the temperature-gauge gradient is the stock dashboard default; (b) **Geist / Geist Mono were named in every stack and never loaded.** No `@font-face`, no `<link>`. The brand register did not exist at runtime. |
| 5th cyan moment | CLEAR with note — the 4-job map is documented inline; the weakest claim is the 110px `#screen` halo wearing job 2's name. |
| Mobile-failed | **REJECT** — see #6. |

## The six worst things

1. **The maze was a wireframe of the collision grid** (`drawMaze`). Wall interiors were
   void, so a 10×3 slab rendered as a hollow outlined rectangle — a CAD view of the
   collision data. `PAL.wallDim` was *defined and never used*: the palette specified a
   quantised ramp and the renderer ignored it. "Neon" was claimed, not earned — one
   mid-value stroke is a line, not a tube. Every junction was a hard 90° meet.
   **Concept survives** (a single-hue luminous lattice is the vector-monitor lineage —
   period-authentic and structurally alien to the protected original's rounded double-line
   glyphs). **Execution rejected.** Fix: fill the mass, two-tone the edge, chamfer convex
   corners by 1px. Do NOT reach for double-line tube outlines — that is the protected
   grammar.
2. **It was not a pixel game — it was a vector game cosplaying one.** `ctx.scale()` + path
   drawing anti-aliases every curve and diagonal at device resolution. Grey fringes on
   every hunter; float-radius orb pulse; sub-pixel Warden rotation; smooth vector type
   inside the "CRT". Fix: render to a 224×288 backbuffer at 1×, blit at integer scale with
   smoothing off. ~15 lines, highest leverage in the build, and legally load-bearing — the
   defence is "we reproduce the hardware limits", so reproduce them.
3. **The HAUL gauge was a chart, not an instrument.** The 3-hue arc painted value-progress
   as *becoming danger*, but per-dot bust is flat — the meter contradicted the game's own
   honesty. Six 7px pip labels made it a speedometer diagram. `font-family="var(--mono)"`
   as an SVG presentation attribute does not resolve `var()`, so labels silently rendered
   in the prose font. Fix: one-hue gold ramp, ticks only, machined ring + two-tone hub.
   **The geometry underneath — one `meterFrac()` driving fill, needle, pips AND the
   in-canvas gate — is excellent. Do not touch it.**
4. **Motes: right skeleton, wrong body, wrong rate.** Abyss flies its own *struck doubloon*;
   ours was a 7px border-radius circle with a feathered glow — the most generic particle
   body there is, abandoning the pixel register the instant it leaves the CRT. Fly a hard
   2px gold *square* instead: the CRT ejects a pixel into the instrument, and the object
   crosses the composition seam as itself. Also coalesce — one mote per ~300ms window, one
   kick per landing.
5. **The sprites are a geometry demo.** Five regular polygons with an identical visor rect.
   Flat fills; the 4-colour allowance is unspent. No 2-frame cycle — they glide as static
   stamps. Regular polygons have no front, but these are *pursuers* with genuinely distinct
   authored AI. Author each silhouette to express its behaviour and heading; make the eaten
   state that hunter's own visor hurrying home; gate the player's intake oscillation on
   movement. The Warden should get a prologue: the fatal dot flickers gold→blood for ~6
   frames before the eruption, so "it looked like every other dot" is *shown*.
6. **Mobile was the afterthought.** Scale computed in CSS px pinned a 412px phone to
   scale 1 (~55% of screen). d-pad below four cards. Topbar overflow. Debug chrome on the
   product face.

## Protect these

The one-projection law (`meterFrac` → gauge + needle + pips + in-canvas gate; the gate as
the pixel echo of the DOM instrument is the best single idea in the build). Cash-out as a
journey. The plaque/key material. RG-C5 structure and the comments explaining *why*. The
honest register. Maze topology and hunter AI — both authored, both with written rationale;
the render failed them, they did not fail.

## Delete, do not improve

1. The 3-hue arc gradient. 2. The six pip `<text>` labels. 3. The cyan halo on `#screen`.
4. The lives row (`lives: 3` is drawn every frame and consumed by nothing — a false
affordance on a real-money surface). 5. fps pill + ENGINE button from the topbar.
6. Mote `border-radius` + feathered `box-shadow`. 7. Dead code: the reduced-motion mote
transition overridden by the universal `!important`; the `Enter`-to-restart branch for a
`'over'` phase that no longer exists; stale hexes in `ui.js` / `index.html`.

## Status against this review

Applied: 1 (mass + 3-step ramp + chamfer), 2 (backbuffer), 3 (one-hue gold, ticks only,
ring + hub, var() bug), 6a (device-pixel integer scale), 6d (debug chrome removed), and
delete items 1-5, plus the fonts.
Outstanding: 4 (mote body + coalescing), 5 (sprite authorship, Warden prologue),
6b (d-pad order on mobile), 6c (topbar reflow), delete item 7 (dead code).

**Re-review trigger:** REVISE_AND_RESUBMIT with screenshots at 412×915 first, then
1440×900. On PASS, route to `end-to-end-cohesion-reviewer`.
