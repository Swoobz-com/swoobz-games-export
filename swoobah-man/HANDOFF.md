# HANDOFF — SWOOBAH MAN (the Pac-Man-shaped Original)

For the next Opus 5 session. Read this top to bottom, then `docs/00-framework-audit.md`
(repo root) for the framework picture. User is **Tim** (writes Dutch and English; reply in
whichever he used).

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `swoobah-man/`

---

## SESSION 5 (2026-08-12) — READ THIS BLOCK FIRST. THE RUIN REBUILD IS GO AND UNDER WAY.

Branch `swoobah/mobile-p0-and-mote-discipline`, four new commits on `2fc2269`.
`node validate.mjs` → **60/60 ALL GREEN** (was 59).

### START HERE — your first ten minutes

```bash
cd swoobah-man
node validate.mjs                             # 60/60, must be ALL GREEN before you touch anything
node _qa-layout.mjs output/ruin/layout-D.mjs   # the ruin board: ALL STRUCTURAL CHECKS PASS, 18-dot route
node _qa-pockets.mjs output/ruin/layout-D.mjs  # 27 rooms behind a single 2-wide door — the open defect
```

Then **LOOK at these three images, in this order**, before forming any opinion. Every wrong turn
this session came from judging a board by its numbers instead of its render:

| image | what it is |
|---|---|
| `output/ruin/RUIN-PREVIEW-D.jpg` | **the board as it stands** — the thing to improve |
| `output/ruin/RECT.jpg` | Tim's `map.jpg` un-projected to a true top-down. The target. |
| `output/ruin/PAL-PROOF-PALE.jpg` | the palette, with the reference crop beside it and every law measured |

**NOTHING IS WIRED INTO `js/` YET.** The ruin lives entirely in `output/ruin/` and the instruments.
`js/maze.js` still holds the shipped 28×31 teal lattice. That is deliberate — the topology is not
frozen until the masonry and the oasis are right, because both may still move it.

### The instruments — what each one answers

All five are committed (force-added past `.gitignore`'s `**/_qa-*.mjs`, on purpose: that rule is
right for screenshot probes, but these are the acceptance gates for the whole rebuild and a gate
that is not in the repo is not a gate).

| file | the question it answers |
|---|---|
| `_qa-rectify.mjs` | un-projects `map.jpg` onto its ground plane. `grid` mode draws a labelled % grid to read corners off; `warp [cols]` produces the rectified plate with an optional tile grid. **Self-checking: if the quad is right, the interior walls come out AXIS-ALIGNED.** |
| `_qa-layout.mjs` | the bench. Passage-thickness histogram, connectivity, region dead ends, and the number that matters — the shortest spawn→GATE route **counted in DOTS**, with what each profile pays for it. Renders a flat preview. |
| `_qa-pockets.mjs` | the trap the other two cannot see: a room entered through a **2-tile** gap. Offline only — every adjacent pair is affordable when authoring once, not on page load. |
| `_qa-ruinpal.mjs` | the colour laws. Both candidates (dark stone / pale stone) stay selectable. |
| `_qa-ruinshot.mjs` | renders a real layout in the real palette under the real pitched camera. **This is the instrument that found the defect three passing boards were hiding.** |

Layout candidates on disk: `layout-D.mjs` (**the one**), plus `layout-{A,B,C}.mjs` from the bake-off
and `layout-draft.mjs`. Keep A/B/C — they are the evidence for why D is shaped the way it is.

### HOW TO WORK ON THIS — what actually paid off, and what wasted a round

**RENDER IT BEFORE YOU JUDGE IT.** This is the single biggest lesson of the session and it cost the
most. Three bake-off boards passed nearly every structural number and looked nothing like the
reference; the palette that scored 17/17 produced chocolate-brown walls nobody would pair with the
photo. In both cases the defect was obvious within *seconds* of one real render, and invisible in
every table before it. `_qa-ruinshot.mjs` exists for exactly this — use it early and often.

**THE FLEET, AND WHERE IT EARNED ITS KEEP.** Five agents ran this session.
- *Worth it:* the **blast-radius sweep** (read-only inventory of what a topology change breaks — it
  found the banner anchor and the wide-dead-end blindness, both real, both since fixed); the
  **palette derivation** (it accepted my argument, corrected my reasoning, found a hole in its own
  pale candidate, and reported what it could NOT make hold — that honesty was the deliverable); the
  **3-way layout bake-off** under mandated-different strategies (the boards were all wrong, and
  *comparing three wrong boards is what diagnosed the real problem*).
- *Wasted:* the **wall segmentation** of `map.jpg`. It came back confidently classifying shadow as
  stone (55.8% wall where the reference is ~30%), contradicting a measurement already on disk. I
  discarded it — correctly — but then **guessed the number it would have produced** and wrote that
  guess into three briefs as a hard target. See learning 21. That was the round-costing mistake.

**VERIFY THE AGENT, NOT ITS REPORT.** The segmentation agent was scrupulously honest about its own
uncertainty and its result was still unusable; I only knew because I opened the overlay and checked
it against a prior measurement. Every agent claim here that mattered was re-derived independently
before being acted on.

**MUTATION-TEST ANYTHING YOU ADD TO A GATE, AND ISOLATE IT.** Both new checks this session were
mutation-tested. The maze one taught the subtler half: the first mutation went red *via the old
check*, because the same mutation also creates 1-wide dead ends. Watching a check fail for the wrong
reason is not evidence it works — disable its neighbour and make it fail alone.

### Tim's decisions this session — all five, do not re-open

1. **GO on the ruin rebuild.**
2. **The MAP first, characters later** — *"ik voeg later characters toe eerst de map"*. So plan
   step **R5 (cast re-tune) is deferred**, not skipped. See the cast warning below.
3. **PITCH only, no yaw.** Controls stay intact.
4. **"Je mag veel grotere map geven als je wilt."** Taken. Width is nonetheless **pinned at 28**,
   because width binds the render scale and 28 keeps the on-screen tile at 14.6px on a 412px
   phone — identical to the shipped board, which is what cast C was measured at. Height is free;
   the board is 28×34.
5. **THE GATE COMES OFF VOLT.** This REVERSES §8's "the GATE frame is volt, a documented 5th cyan
   job". Reason: his photo's pool is turquoise, turquoise sits on top of volt in hue, and volt was
   doing two jobs at once (a moving player AND a fixed place). Taking the gate off volt frees the
   oasis to be the colour it is in his map. The new gate colour is **provisional and unmeasured** —
   it must go through the same law table as everything else.

### What landed

| commit | what |
|---|---|
| `1d41816` | the status banner stops encoding a 31-row board; the gate learns to watch it |
| `2f05204` | `maze.js` learns to see a dead end wider than one tile |
| `885e8c5` | the ruin board (`output/ruin/layout-D.mjs`) + the four instruments that judge it |

`js/math.js` is **still uncommitted** — Tim parked it (*"praten we later over eerst de map"*).

### LEARNINGS — continuing the numbering

**18. THE HANDOFF'S GATE-RUSH JOB DOES NOT EXIST.** §"THE MATH" and `js/math.js`'s own comment say
that making the rush pay 1.40× *and* kill ~50% needs more dots on the route, "a maze.js topology
change". It does not. Survival is **`P = 0.96 / M` exactly** — verified on the real engine at 16 of
16 sample points across all four profiles. 1.40× **is** 69.1% survival, at every dot count, in
every profile. 50% death **is** 1.92×. The dot count only decides WHICH PROFILE reaches a given
payout. Delete that job; do not let anyone re-plan it.

**19. A DOT PATTERN THAT CAN BE WALKED AROUND IS DECORATION, NOT STRUCTURE.** Gold along the wall
feet — sparse, exactly like the reference — measured **5 dots** spawn→GATE. You cross the entire
board without eating and bank at 1.05×, which is the "instant cash at 1.01×" the GATE exists to
make impossible. In a 2-wide corridor a single dotted lane leaves an undotted lane beside it. The
rule that works is a CUT: **every passage 3 tiles or narrower is full**; courts of 4+ stay bare
sand. That is also the reference's read — gold in the gaps between stones, open sand between.

**20. A BARE GAP IN A BARRIER COSTS EXACTLY ONE DOT.** Six barrier latitudes → a 7-dot route,
because you cross each one in a single tile. Standing a short **JAMB** either side turns the doorway
into a passage several tiles long, every tile of it narrow and therefore golden: **4 → 18 dots**.
It is also what the openings in the reference actually look like.

**21. MY OWN SPEC WAS THE DEFECT, AND ONLY A RENDER CAUGHT IT.** I ran a 3-way blind bake-off for
the layout and gave every designer the target *">=60% of open tiles in 2-3 wide passages"*. That
number was an **eyeball**: the wall segmentation of `map.jpg` had failed, I judged it "not on the
critical path", and then I guessed the number it would have given. The target rewards density and
punishes courts — so it drove all three away from the photo, and the designer whose board looked
MOST like the reference (C, 30% of its tiles in 4-7-wide courts) scored WORST against it. Three
boards passed most of the numbers and looked wrong: B a dense dungeon, C a barcode.
> The transferable part: when every candidate satisfies the metric and none satisfies the brief,
> **suspect the metric, not the candidates** — and get the thing RENDERED early, because the flat
> placeholder previews and the ratio tables both showed green while the board looked nothing like
> the target. A dropped measurement that gets replaced by a guess is worse than no measurement,
> because the guess arrives wearing a number's authority.

**22. THE OTHER TWO WIDTHS OF DEAD END.** There are three, and each needs its own check:
1-wide mouth (maze.js check (b), the degree-1 walk, complete only on a 1-wide lattice);
**1-tile choke** of any width (new check (b2), committed in `2f05204`, mutation-proven — and note it
only fired once check (b) was *disabled*, because the same mutation makes 1-wide dead ends too:
watching a check fail for the wrong reason is not evidence it works);
and **2-tile mouth** (`_qa-pockets.mjs`) — a room entered through a 2-wide gap has no degree-1 tile
and no single-tile cut, so both maze.js checks are structurally blind to it. That check stays
offline: every adjacent pair is affordable when a layout is authored once, not on every page load.

**23. Bright sand and the shipped cast are incompatible, and this is a consequence of the BOARD.**
`PLAYER_BODY_ART` measures **1.43:1** against lit sand and the worst hunter **1.46:1**, against a
3:1 floor. The cast was authored over a near-black floor. The fix measured is a 1px coal silhouette
outline + ground contact → 9.49:1. It is sprite work and it lands in Tim's deferred "characters
later" — **but the board change causes it**, so it must not arrive as a surprise.

**24. Two laws cannot hold on a bright-sand board, and one of them was never real.**
`volt >= 2× the brightest surface` is arithmetically impossible once sand is above L 0.348 — so
"volt wins globally" died the moment bright sand was accepted, *before* any stone value was chosen.
The dark-stone candidate that scored 17/17 fails it too. Its sibling law (volt vs the lit wall top)
was the only thing capping the stone, and capping the stone is what produced a chocolate-brown board
that nobody would pair with the photo. The gate is carried locally instead, as a **reveal** — a hole
through the wall whose jamb is occluded by the wall's own thickness, which is a geometry term and
therefore albedo-independent. **A palette that scores 17/17 against laws derived from a photograph
while inverting that photograph's most identifying property has falsified its law set.**

### THE STATE OF THE BOARD

`output/ruin/layout-D.mjs` — 28×34, `ALL STRUCTURAL CHECKS PASS`.
641 open tiles · 311 wall (32.7%) · 277 dots · **18-dot** spawn→GATE route.

| profile | the gate rush pays | survives |
|---|---|---|
| STEADY | 1.196× | 80.3% |
| **STANDARD** | **1.414×** | 67.9% |
| **STEEP** | **1.968×** | 48.8% |
| SHEER | 3.737× | 25.7% |

One board gives either of the two numbers Tim has ever asked for (his 1.40×, or the shipped board's
1.90×/50%) by the profile dial alone. **Do not re-shape the board to chase a rush number** — read
learning 18 first.

How D is built, so you can change it safely: six **LATITUDES** of stone with two gaps each, gaps
offset from the latitude above, segments jogged onto different rows so the eye reads separate stones
rather than one wall. Each gap has a **JAMB** either side, which is what turns a doorway into a
passage and is the entire reason the route costs 18 dots instead of 7. Everything else is
free-standing L and T stones in open sand. The latitudes are declared at the top of the file — move
a gap, re-run the bench, done. Do not hand-place stone into the generated set.

### NEXT — ranked, with the gate each step has to pass

**1. MASONRY.** The biggest remaining gap to the photo — block joints, courses, weathering. The
render is smooth flat planes; the reference is stone. **BLOCKED ON RESOLUTION:** `map.jpg` is only
**1280×720**, so one block is ~45px and its joints are a few pixels — not enough to measure what to
draw. Tim has been asked for a higher-res version, masonry close-ups, and more maps in the same
style. *Gate: draw it at the REAL on-screen tile size (14.6px on a 412px phone) before believing it
— detail that reads at 22px preview scale may be mud at ship scale.*

**2. THE OASIS.** A flat turquoise rectangle today; the reference has palms, a rim and planting, and
it is the most striking thing in his map. *Gate: `_qa-ruinpal.mjs` — the pool is now the reference's
own turquoise because Tim took the GATE off volt, so re-measure the hue gap once its real colours
exist.*

**3. THE NEW GATE COLOUR.** Provisional and **unmeasured**. Currently drawn as a dark opening with a
pale cool daylight beyond it (`gateJamb` / `gateGlow` in `_qa-ruinshot.mjs`). It must read as "the
way out", never as something collectable, and be measurably separable from volt (the player),
turquoise (the pool) and gold (the money). *Gate: a full law row in `_qa-ruinpal.mjs`, same as
everything else.*

**4. THE 27 SEALED ROOMS.** `_qa-pockets.mjs` reports 27 regions of 5–30 tiles reachable through a
single 2-wide door. The shipped board has **zero** dead ends of any kind, by explicit design
(`maze.js` header). Hunters cost time and not money so this is not an EV problem — it is a feel
problem, and it only shows up when a player is actually cornered. *Gate: get it near zero before the
topology is frozen; the jambs are the likely cause, so try shortening `JAMB` or widening the gaps to
4 and re-check the rush.*

**5. ONLY THEN R2 — encode into `js/maze.js`.** Everything above can still move the topology, which
is why nothing is wired yet. When you do wire it, the blast-radius sweep already named what breaks:

- `tables.js:25-48` — `elroy1At`/`elroy2At` are **absolute dots-remaining** thresholds tuned for a
  244-dot board. On 277 they fire at a different fraction of the run. **Silent.**
- `validate.mjs:608-609` — `roundRect >= 1500` / `arc >= 600` track wall and dot counts. **Loud**,
  and they must be re-measured, not deleted.
- `game.js:714-715` — `PURSUER_REACH` (185 logical px) was fitted to *this* board's worst-case
  corner ray of 187.02px. A different board can fail it outright (loud, correct) or pass while no
  longer meaning what it meant.
- `entities.js:65` — ERRATIC's `dist2 >= 64` is an absolute 8-tile flip threshold, scale-relative.
- `maze.js` — re-place `PLAYER_SPAWN`, `GATE`, the five `den`/`patrol` pairs, `NO_UP_TILES`,
  `TUNNEL_ROWS`, and `isTunnel()`'s `col <= 4 || col >= W - 5` mouth width.
- `game.js` banner/mark anchors are already derived (`1d41816`) and need nothing.
- The new `~` water tile must be a **wall for collision** and a separate array for the renderer, so
  no AI or collision code changes at all.

*Gate: `node validate.mjs` ALL GREEN, `node rtp.mjs 2000000` exactly 96.000000% at every rung. RTP
cannot move — `rtp.mjs` loads only `js/math.js` and the bust dot is pre-resolved at bet time — but
run it anyway and record the new median run and gate-rush numbers in this file.*

**6. WIDE CORRIDORS CHANGE THE HUNTER AI, SILENTLY.** `legalExits`/`chooseExit` are mechanically
correct at any width, but "hunters only decide at junctions" degrades to "hunters recompute every
tile" once corridors are 2–3 wide and courts are open — they will beeline. Every existing unit test
stays green because they are synthetic single-step checks. **No gate in the repo can see this.**
Budget a real play session for it, and see learning 13: a self-driving bot structurally cannot
produce the input that exposes a movement defect.

**7. R5, THE CAST — deferred by Tim, not skipped.** Read learning 23: the shipped cast measures
1.43:1 against lit sand and needs a coal outline. Cast D (his plush animals) is designed, measured
and unwired, and was valued against a **mid-teal** wall — on sandstone the panda and the volt rabbit
lose their edge, so it must be re-scored against the new board colours in the same round it is wired.

### OPEN QUESTIONS FOR TIM — ask, do not assume

1. **The higher-res `map.jpg` + masonry close-ups + more ruin maps.** Asked, not yet delivered. This
   is the one thing blocking the biggest remaining gap.
2. **`js/math.js`** is still uncommitted and still parked (*"praten we later over eerst de map"*).
   The three options remain: apply the tested family-wise correction (z 1.96 → 2.84), revert STEADY,
   or ship with the red documented. **Do not let it dangle a fourth session.**
3. **Which profile ships** on the new board — the 18-dot route makes STANDARD and STEEP both
   defensible and they feel very different (see the table above).
4. **The name.** Still unanswered from session 1, still a ship gate: "Swoobah **Man**" pairs the
   `-MAN` suffix with the protagonist.
5. `docs/01-ip-clearance.md` unwritten; audio does not exist; no RGS anywhere in the export.

---

## SESSION 4 (2026-08-11 → 08-12) — the ruin PLAN, and the state it left

Branch **`swoobah/mobile-p0-and-mote-discipline`**, 19 commits on baseline `1a66d66`.
**Not merged to `main`.**

### THE HEADLINE: the art direction changed. Read the plan before touching the board.

Tim wants the game rebuilt to look like `C:\Users\Erstr\OneDrive\Bureaublad\characterpacman\map.jpg`
— a sunlit desert sandstone ruin, tilted camera, thick walls, wide sand courts, an oasis,
gold-and-jade scarab coins. **The full plan is `docs/PLAN-RUIN-REBUILD.md`. It is a PLAN ONLY;
Tim has not said GO.** Do not start building the ruin until he answers the five questions at the
end of that doc.

**The one finding that governs everything:** the look he wants is a property of the **MAZE LAYOUT**,
not the paint. Our board is a dense 868-tile lattice with one-tile walls and one-tile corridors;
the reference is a sparse ruin with 2-tile walls and 3–5-tile courts. I proved this by generating
the material (16 credits, on disk) and compositing it onto the real maze — it comes out looking like
light tiles with dark grout. Same stone, same light, same coins. **No texture rescues the wrong
floor plan.**

### State of the tree

```
node validate.mjs        59/59 ALL GREEN
node rtp.mjs 2000000     96.000000% exact at every rung, BUT 1 red — see UNCOMMITTED below
```

**Committed and safe:**
| commit | what |
|---|---|
| `a25f363` | the cast: authored pixel sprites replace the placeholder polygons (48 → 57 checks) |
| `98f199f` | HANDOFF for session 3 |
| `932a0df` | **the cornering stick — Tim's "gets stuck" report, real and severe** (57 → 59 checks) |

**UNCOMMITTED, deliberately, in the working tree:**
- **`js/math.js`** — `DEFAULT_PROFILE` switched `medium` → `low` (STEADY). Tim approved it. It gives
  him the two things he asked for: the 33-dot walk to the gate now pays **1.39×** (he asked for
  ~1.40×) and the median run doubles **34 → 66 dots**. `validate.mjs` 59/59 green on it.
  **Held because `rtp.mjs` shows one red** — which is NOT a math fault, see LEARNINGS #14.
- `output/sprites/cast-D-swoobz.mjs` — Tim's plush animals as pixel sprites. Designed, measured,
  **UNWIRED**. See NEXT.
- `output/ruin/*.png` — 4 generated 4K plates (16cr). Reusable, do not re-spend.
- `docs/PLAN-RUIN-REBUILD.md` — the plan.

---

### What shipped, in order

| commit | what |
|---|---|
| `1a66d66` | baseline: the certified build brought under version control |
| `6cf472a` | **mobile P0s** — d-pad co-visible with the maze, BALANCE no longer clipped; mote fountain coalesced |
| `060776f` | HANDOFF updated for session 2 |
| `e57121b` | **the death moment authored** — the dot takes the body |
| `94787ae` | **rung ladder replaces the HAUL gauge; stage becomes a full-bleed bezel** |
| `af15bc0` | fix a fabricated commit hash I had written into HANDOFF |
| `c06a17e`…`0bcecfb` | board-depth proposal + concept art into `docs/` and `output/` |
| `e795af4`, `ee509a2` | PLAYSET concept art; a grid-aligned board composited from it |
| `22f4ecd` | **the decisive 2D-vs-3D test** — settled the direction |
| `ef29071` | **the premium 2D board** — vector slabs, desktop void closed |
| `b8f0716`, `7f37ca6` | plush sprites fail at game size; purpose-built drafts succeed |
| `6ff012b` | **board reads as elevated** + a real device-pixel shadow bug |
| `f4d90ed` | **the pursuer death sequence** — the board dies when it spawns |
| `71bfca7` | HANDOFF rewritten as a zero-context brief |
| `a25f363` | **the cast stops being placeholder, and the gate learns to watch it** — authored pixel sprites, chosen by a 3-way bake-off; +9 gate assertions |

### The four decisions Tim made, and why they stand

1. **Rung ladder, not a log-scaled gauge.** The gauge was linear to 5000×, so a 1.33× run moved
   the needle ~4°. It is gone; the ladder shows the rungs just passed, where you are, and —
   the number that IS the decision — what the next dot is worth.
2. **Full-bleed bezel, not a card.** Desktop board went 448 → 667px (+47.6%), dead panel each
   side 276 → 57px. Mobile barely moved (it was already at 94%/99% of usable width) but each
   phone now takes its own width instead of both quantising to 373.
3. **Premium 2D, not photoreal 3D.** Settled by test, not taste — see the learnings below.
4. **A visible 5× pursuer replaces the invisible Warden.** Same economics ("96 or 0"), visible
   cause.

---

### LEARNINGS — the ones that will cost you time if you don't read them

**1. My instruments lied to me three times. Build the control first.**
- An RG-C5 probe reported 161/210 frames differing between a rung-1 and a rung-400 death. The
  **same-rung control** differed just as much: it was my harness drifting between sequential
  runs, not the game. *A comparison that reports a difference is worthless until you have
  shown the identical case reports none.* `_qa-orch-diff.mjs` now carries that control inline.
- A depth audit sampled hand-placed columns and produced confident wrong numbers about the
  reference image. `_qa-depth-audit.mjs` was rebuilt to align **every** block edge (2318 in the
  reference, ~1650 in ours) and derive tile pitch from coin-blob centroids.
- A stillness test compared **fixed frame counters**, which proves determinism and structurally
  cannot see time-varying motion. Run the real rAF clock.

**2. `git show <ref>:file | md5sum` is the wrong way to prove "engine unchanged."**
CRLF working tree vs LF blob ⇒ four false "CHANGED" verdicts. Use
`git diff --stat <ref> -- <paths>`, which normalises. This nearly got a correct round rejected.

**3. `ctx.shadowBlur/OffsetX/OffsetY` are DEVICE pixels and ignore the CTM.**
Proved with `_qa-shadowprobe.mjs`. Board depth was therefore a function of display size — the
shadow was smaller on a phone than on desktop. Anything using canvas shadows must scale by
`dscale`.

**4. AI cannot produce a grid-aligned maze — not even image-to-image.**
Fed the real aligned board back in as a reference with an explicit "preserve the maze wall for
wall" instruction. It came back beautiful and **wrong** — a tidier invented layout. So:
**geometry stays procedural, generation supplies materials and characters only.** That is why
the credits went where they did.

**5. Photoreal characters do not survive downscale; the largest colour mass is all that's left.**
The plush sheets look superb at 5504px and become an orange blob at 28px — and **the orange
beanie reads as a gold coin**, exactly the failure `PAL` documented at 8px. Larger tiles did
not rescue it. Purpose-built small characters with a **volt-cyan** beanie work, because the one
feature that survives is then the feature that says "this is you". Full write-up:
`output/sprites/README.md`.

**6. A pixel sheet MUST be downscaled with `imageSmoothingEnabled = false`.**
Smooth-scaling turns it to mush and the comparison slanders it.

**7. Chroma screen beats a grey seamless for keying.** A grey backdrop cannot be separated from
a near-white hoodie by luminance — tolerance 115 left grey boxes, 150 ate the garment. There is
no threshold that works. Regenerate on chroma green (or **magenta** when the subject carries a
cyan rim light, which sits too close to green in the keyer).

**8. Tooling traps that are still live** (beyond the rAF one in §0):
- The Chrome extension's `resize_window` **silently no-ops below ~1000px** — it returns success
  and leaves the window alone, so you will screenshot a desktop layout and call it a phone.
- puppeteer's `emulateMediaFeatures()` **rejects `hover` and `pointer`**; the touch d-pad is
  gated on `(hover:none) and (pointer:coarse)`, so without setting those over **raw CDP** the
  d-pad is `display:none` and your mobile shots look like a missing-controls defect that isn't
  there. `_qa-shots.mjs` does it correctly — copy from there.
- Do **not** inline 4K sources as base64 into a page; 25MB through `setContent` or an
  `evaluate()` argument hangs the CDP channel. Serve over HTTP and let the page fetch.
  `setContent` also leaves a null origin, so `getImageData` taints — serve the HTML from the
  same origin.
- **Never run `rtp.mjs` at a reduced N as a cheap smoke.** It is 11 unseeded Monte-Carlo CI
  checks tuned for 2M; a smaller N throws plausible false failures that get blamed on the diff.
  It has burned two rounds.

**9. A maker editing the gate it is judged by needs the diff read line by line.**
Twice `validate.mjs` legitimately had to change (the render checks asserted against a renderer
that no longer existed). Both times it came out **stricter** — but that has to be verified, not
assumed. Check `grep -c '^ok('` before and after, and read every altered assertion.

**10. The dev-server law got broken once.** A round killed another project's server
(stormforge yurei-lines, port 8399) by matching a PowerShell filter on process **name** rather
than **path**. It was restored. Match on the command line, always.

**11. AN IDENTICAL PASS COUNT ACROSS A BIG DIFF IS THE SYMPTOM, NOT THE EVIDENCE.** (`a25f363`)
Round 1 of the cast wired 450 lines of render code and `validate.mjs` returned **48 PASS / 0 FAIL
— exactly the baseline count.** I read the gate diff line by line and mutation-tested the new
assertion (dropped 1 of the player's 132 cells, watched it go red) and called it verified. An
adversarial pass then mutated **eight properties the change was supposed to protect** — blanked
all five hunter sprites (533 → 133 draw calls), reversed every heading, killed the eaten state,
made the fragile state opaque, **made the player chew at rest (a real idle loop, violating
PROTECT #6)**, flattened the palette, zeroed the seam guard, rotated the light ramp. **All eight
left the gate ALL GREEN.** The count could not move because nothing in the gate looked there.
> The lesson is the **unit** of mutation testing. Mutating the assertion the change **added**
> proves that assertion works. Mutating the properties the change **protects** proves the gate
> covers the change. Only the second is verification. Ask *"what would I have to break for this
> to go red?"* — if that is a short list beside a long diff, the gate is decorative for that diff.
Fixed in round 2: +9 assertions, 8/8 mutations now red, and a legitimate art tweak
(`PX_BLEED` 0.06 → 0.09) still passes, so it is not brittle.

**12. Don't gate on a count band when you can gate on the art itself.** I suggested asserting the
frame's `fillRect` count in "a tight band around 532". That was wrong and the builder said so: a
count band passes for exactly one sprite set, so the first legitimate art edit either fails it or
teaches the next agent to widen it. The shape that works is **paired**: a *derived exact* check
(the render must reproduce `G.CAST` cell-for-cell — never brittle, but blind to deletion, since
blanking the art blanks the expectation with it) **plus** an *absolute floor on the art itself*
with measured headroom stated (`MIN_HUNTER_CELLS` 40/196 vs measured 68–100 = 1.7× headroom).
Neither works alone.

**13. A PERFECTLY-TIMED BOT CANNOT EXERCISE MISTIMED INPUT.** (`932a0df`) Tim reported "the
character gets stuck sometimes". It was not sometimes: **584 of 1168 legal turns out of a wall stop
were dead, 50.0%**, deterministically, and only when heading LEFT or UP. The cornering window was
chosen from the *sign* of the offset instead of the *direction of travel*; `offCentre()` returns
−4…+3, so "short of the centre" was only true for a +x/+y mover, and the single uncovered pixel
(`offCentre === −4`) is exactly where a left/up mover parks against a wall.
> **Why every gate missed it for months is the transferable part, and it is not the seed.** The
> stall harness drives a BFS autopilot that re-issues its direction EVERY FRAME, so it always turns
> while still short of the tile centre — inside the half that was never broken — and never rests
> against a wall. Its maze-clear time is **3143 frames before the fix and 3143 after, bit-identical.**
> An optimal bot cannot produce the input that breaks the game. When a gate drives itself, ask what
> input shape it structurally cannot generate. Here the answer was "a human pressing a key late".
Second lesson from the same fix: the old limit (`longest motionless 119f of 130f`) was **seed luck** —
across 60 other seeds it breached on 43. And random input MASKS this class, because 1 key in 4 is the
reversal, which always escapes. A bot that presses only directions that *look open* — what a human
does — had a median stall of **3135 frames (52 seconds)**.

**14. `rtp.mjs`'s Monte-Carlo half is a FLAKY GATE, and it is pre-existing.** Eleven strategies each
judged against its **own** 95% CI fails at least once with probability `1 − 0.95¹¹ ≈ 43%` **by
construction, on mathematically exact input.** Measured: 4 of 14 seeds go red on STEADY — and **5 of
14 on the OLD STANDARD default**, so this predates any change made here. It only surfaced because the
shipped seed `0x9e3779b9` happens to be lucky for STANDARD and unlucky for STEADY.
- **`rtp.mjs` is SEEDED and deterministic** (`let seed = 0x9e3779b9`), despite this HANDOFF previously
  calling it "unseeded". Re-running it does NOT give an independent sample — I wasted a round learning
  that. To test noise you must vary the seed.
- The analytic half is untouched and exact; it is labelled "the primary evidence" and it is.
- **Tested fix (not applied, needs Tim):** family-wise correction, z 1.96 → 2.84. Passes 11/11 on both
  profiles at full 2M, and still fails on 10 of 11 strategies against an injected +1% RTP bias — so it
  removes false positives without losing power. **Do not just widen the bar; this is the principled
  correction and it must be mutation-tested like any other gate.**

**15. PITCH IS FREE; YAW IS WHAT COSTS THE CONTROLS.** I told Tim twice that tilting the board would
break the d-pad, citing `docs/BOARD-DEPTH.md`'s rejection of "DEEP TILT". That doc is right but I
conflated two things and gave bad advice:
- **YAW** (rotating the grid ~45°, which the reference also has) breaks the control mapping and hides
  corridors behind walls. Genuinely expensive.
- **PITCH** (tilting the camera down) costs nothing — horizontal corridors stay horizontal, ← is still
  left, ↑ is still up — **and pitch alone is what produces the visible wall top + front face, which is
  the entire 3D read.**
Proposed and measured: ground squash **0.68**, wall height **1.35 × tile**. Do not repeat my error of
treating "3D" as one indivisible decision.

**16. FIGURE/GROUND: the sand is the walkable space.** My first ruin composite darkened the floor hard
to protect the gold, and inverted the board — corridors read as trenches and the light stone read as
walkable. The money is saved by the **coin design** instead: the generated scarab is a bright gold ring
around a dark centre, so it carries its own internal contrast and does not need a dark floor. That is
what lets the corridors stay sand-coloured.

**17. GEOMETRY STAYS PROCEDURAL — now proven a second way.** Learning #4 said AI cannot produce a
grid-aligned maze. This session confirmed the corollary: generation supplies MATERIAL and it works
beautifully (`output/ruin/pov-A.png` is exactly the target look), but painting that material onto the
wrong floor plan does not buy the look. Slice → composite is the right pipeline; it just cannot fix
topology.

---

### THE MATH — what every design idea collides with

This came up repeatedly and will again. Keep these numbers to hand:

- **Per-dot EV is exactly 1.** `p × 1.02 = (1/1.02) × 1.02`. Cash-out value is a martingale, so
  by optional stopping *every* stopping rule returns exactly 0.96 — including a bot.
- **Skill that changes survival is catastrophic, not marginal.** +0.1pp of positional edge
  compounds to **149% RTP** over 431 rungs; +1pp → ~7,600%. This is why hunters cost time and
  never money, why the Warden is never dodgeable, and why the pursuer must always land.
- **The GATE is not a mathematical safeguard.** An oracle bot that reads the sealed outcome
  returns **844%** even when forced to walk to the gate — the gate removes only 6.7% of its
  edge. It is good for feel; it is not protection.
- **The real vulnerability is visibility, not randomness.** `round.js:79` writes the exact bust
  dot into client state and `:85` puts the un-revealed server seed beside it. A bot reads the
  answer; it does not predict it. The fix is server-side commit-reveal, not more entropy.
- **Rush-to-the-gate is already priced.** The cheapest route eats **33 dots** (1.90×), survived
  by 50.44% — RTP exactly 96.0000%.
- **Distribution:** median run **33 dots / 1.90×**, mean 48.5. 65% reach 20 dots, 13% reach
  100, 0.02% reach the cap. ~5% die on dot one (the pinned seed rung).
- **Difficulty ≠ RTP.** Four volatility profiles ship, all exactly 96%: STEADY +1% (median 65
  dots) → **SHEER +8% (median 9 dots)**. That is the hardness dial. Lowering RTP does not make
  a game harder, it makes it worse value invisibly — and a skill-dependent return has no single
  number to certify at all.

**The line that was held:** Tim proposed hunters taking money (a ~45% effective RTP) and
spawning the pursuer *because* a player is close to banking. Both were declined, with reasons:
the first has no certifiable single RTP and contradicts the published "96% back on average,
however you play"; the second is the house reacting to the player, which is the one thing here
that would not survive review. The legitimate version — **rising hunter pressure as the ladder
climbs, costing time only** — is specced but not built.

---

### NEXT — ranked (SESSION 4 SET THIS; start here)

> **Start every session by asking Tim which of the three open decisions below he wants to close.
> Do not start the ruin rebuild without an explicit GO.**

**0-A. THE RUIN REBUILD — blocked on Tim's GO.** `docs/PLAN-RUIN-REBUILD.md` is written, costed and
gated (R1 layouts → R2 topology → R3 money re-measure → R4 pitched renderer → R5 cast re-tune →
R6 device QA). Five questions sit at the end of that doc and he has answered none of them. The
biggest is #2: **how far the layout goes** — a ruin that still reads as Pac-Man, or a genuinely
sparse ruin with courts. Everything else follows from that. **Ask, don't assume.**

**0-B. `js/math.js` IS UNCOMMITTED AND `rtp.mjs` IS RED.** Do not just commit it and do not just
"fix" the gate. The state is: STEADY approved by Tim and working (59/59, gate rush 1.39×, median 66
dots), one Monte-Carlo strategy outside its CI, and that red is the pre-existing flakiness in
LEARNINGS #14. Three options, all legitimate, all Tim's: apply the tested family-wise correction /
revert STEADY / ship with the red documented. **Whatever happens, do not leave this dangling a
third session.**

**0-C. CAST D IS DESIGNED, MEASURED AND UNWIRED.** `output/sprites/cast-D-swoobz.mjs` — Tim's own
plush roster (white rabbit as the volt player, fox / grey tabby / panda / blue monster / lizard as
the hunters), uniform reduced to a 2–3px cap + a 1px visor band, no logo. Beats the shipped cast C on
5 of 6 measures (worst pair 0.45 vs 0.52, value spread 0.588 vs 0.472, player separation 0.104 vs
0.064); loses slightly on mean IoU (0.346 vs 0.328) because six real animals are all "a body with
things attached".
**Two couplings must be solved to wire it, and both are in gates I wrote:**
1. `validate.mjs` asserts the death seize paints **≥130 of 144 cells**. That encoded cast C's 92%-fill
   solid block. **No animal with two separated ears can reach it** — the rabbit lights 84. Re-derive
   the bound (it still has to catch a blanked player: `seize - rest === body` alone is self-satisfying
   because both sides derive from the art) and mutation-test the new number.
2. `PLAYER_SLOT`'s "only the aperture turns" trick works because cast C's body is exactly 4-fold
   symmetric. **A rabbit is not** — on the `up` heading the slot lands in the ear gap.
**If the ruin rebuild goes ahead, cast D must be re-tuned against sandstone in the SAME round** (it
was valued against a mid-teal wall; on light stone the panda and the volt rabbit lose their edge).

---

### The older backlog, still valid

**A. ~~The characters.~~ DONE (`a25f363`).** Tim chose **pixel grammar authored in code** — the
same technique `drawAvatarPixels` already used for the death. The cast was picked by a three-way
bake-off (three designers, blind to each other, under *mandated different* strategies so they
diverge by construction); **cast C, behaviour-led, won on every measured axis.** Design sources
for all three are committed at `output/sprites/cast-{A,B,C}-*.mjs`; the evidence is
`output/sprites/CAST-PARADE.png` (true size on top of each row, 4× nearest-neighbour below —
judge only the true-size strip) and `CAST-COMPARE.png` (all four on the real board).

The instruments are `_qa-cast-metric.mjs` (silhouette IoU), `_qa-cast-value.mjs` (value ladder)
and `_qa-cast-render.mjs` / `_qa-cast-parade.mjs` (visual). **All of them render the CURRENT
shipped cast as a control** — that is the point of them; a candidate score is meaningless
without it.

> **The control found a defect nobody had named.** The complaint on record was "the five hunters
> look alike". The measurement said the worse problem was the **player**: 0.86 IoU with the
> stalker, 0.85 with the flanker. Three of six characters were the same fat rounded blob at phone
> size. *Losing track of which one is you* outranks hunters blurring together. Now 0.29.

**What is left of the character job, ranked:**
1. **`erratic` needs an animated idle.** It is the weakest of the five and two designers reached
   that independently, with the same diagnosis: the other four encode a *spatial* fact a
   silhouette can draw (target on-axis / ahead / lateral / behind), but erratic's rule is
   *temporal* — a state flip at 8 tiles. **A still pose cannot draw a change of mind.** The
   honest fix is an idle that visibly rocks between two headings, not more pixels.
   NB this collides with PROTECT #6 (no idle loop) — it must be gated on `phase === 'live'`, and
   the new `PROTECT #6` assertion in `validate.mjs` will catch it if it leaks into the settled board.
2. **A second authored pose per hunter for up/down.** They currently face right when walking
   vertically (stateless mirror). This matches the pre-`a25f363` build, which had no heading at
   all, so it is not a regression. **Never solve it by rotation** — several hunters have a ground
   line (the stalker never uses the top half of its box) and would deform.
3. **The stalker is 1.81:1 against the LIT teal rim** (`PAL.wallLit`) and depends entirely on its
   `#c9d0d9` top edge to stay closed when it crosses a wall. That rim is load-bearing, not
   decoration. Its body over the lit rim is 1.05:1.
4. **The squash-swallow was dropped, not faked.** On a 12×12 grid every way to express it either
   destroys the authored corners, breaks the fixed footprint the death reads against, or
   anti-aliases every cell. Restoring it needs a **second authored 12×12 pose**, not a transform.
5. **Eaten chaser and ambusher** reduce to similar 2×2 blocks, 1.19:1 apart. Strictly better than
   the old five identical grey bars, so it was left alone deliberately — not an oversight.
6. Tim's **sit-down stun pose with ducks circling** — still unbuilt. Pure presentation, fixed
   duration tied to `STUN_FRAMES`; it teaches "time lost, not money" at the moment a player asks.

**B. Tim's six flagged items from the pursuer round** (in `f4d90ed`'s message). The two worth
looking at first: the bolt crosses **diagonally through walls** on an orthogonal board and may
read as a rendering bug; and the player **does not flinch** for 0.61s while it closes.

**C. Money counting up from zero.** Display only. Show profit (`stake × M[n] − stake`) so it
starts at 0 and climbs with the coins. Keep the label **HOLDING**, never "WON" — it is at risk.
Fixed tick rate, never faster for bigger amounts.

**D. Rising hunter pressure** — more hunters as the ladder climbs. EV-neutral because they cost
time. Needs an RG sign-off on whether rising *journey* danger alongside flat *bust* odds reads
as honest.

**E. Still open from session 1:** `docs/01-ip-clearance.md` is unwritten and is a ship gate;
audio does not exist; the Power Orb decision is unanswered; **the name** — "Swoobah **Man**"
pairs the `-MAN` suffix with the protagonist and is the most quotable line in a cease-and-desist.

**F. The thing that blocks real money.** There is no RGS anywhere in the export. See the math
block: the client holds the answer. Nothing here is real-money-safe until commit-reveal exists
server-side.

---

### Instruments and evidence

Everything matching `_qa-*.mjs` and `shots*/` is **gitignored** — reproducible, not precious.
The ones worth knowing:

| file | what it answers |
|---|---|
| `_qa-shots.mjs <port> <dir>` | device-truth captures at 1440×900 / 412×915 / 393×852, real DPR, rAF alive, a real round driven through the real loop |
| `_qa-cast-metric.mjs [casts…]` | pairwise silhouette IoU + footprint at the true Pixel-7 size. **Always renders the shipped cast as the control** |
| `_qa-cast-value.mjs [casts…]` | area-weighted value ladder, closest pair, contrast vs both backgrounds — the axis IoU is blind to |
| `_qa-cast-parade.mjs [casts…]` | the six side by side at TRUE size, and at 4× nearest-neighbour for diagnosis only |
| `_qa-cast-render.mjs [casts…]` | every cast on the real board at both shipped tile sizes |
| `_qa-cast-live.mjs` | reads the RUNNING game's canvas back and reconstructs each sprite — proves the *engine* draws the cast, which the renderers above do not |
| `_qa-mapref.mjs` | measures Tim's `map.jpg` against the board's three colour laws — this is what proved gold dies at 1.10:1 on bright sand |
| `_qa-sandstone.mjs` | DERIVES a sandstone palette against those three laws instead of picking one by eye; prints pass/fail per law |
| `_qa-povmeasure.mjs` | crops the ruin reference for geometric measurement (wall courses, corridor width in coin diameters) |
| `_qa-stick*.mjs` | the cornering investigation — exhaustive fixed-point scan, press-timing sweep, reachability BFS, live-browser capture |
| `_qa-rtp-seed.mjs` | `rtp.mjs` with a `SEED` env override. **The only way to tell a real RTP bias from an unlucky seed** — the shipped harness is deterministic |
| `concept-board-sandstone.mjs` / `concept-board-ruin.mjs` / `concept-board-composite.mjs` | the three ruin concept renders, tracked, regenerable, zero credits |
| `_qa-depth-audit.mjs` | band structure of our board vs the reference image |
| `_qa-orch-diff.mjs` | rung-1 vs rung-400 pixel diff **with a same-rung control** |
| `_qa-pursuer.mjs` | the 13 lock signals, per-frame, across four real deaths |
| `_qa-rgc5.mjs` | full-sequence rung invariance + stillness |
| `_qa-shadowprobe.mjs` | the device-pixel shadow proof |
| `concept-board-2d.mjs` / `concept-board-playset.mjs` | regenerate the board concepts from the live maze |

**Tracked** (these survive): `docs/BOARD-DEPTH.md`, `docs/TASTE-REVIEW-2.md`,
`output/BOARD-2D.jpg`, `output/BOARD-PLAYSET.jpg`, `output/concept-art/`, `output/sprites/`.

> `docs/TASTE-REVIEW-2.md` carries a 10-item **PROTECT list** — read it before briefing anyone.
> **One item is now false by Tim's instruction:** PROTECT #9 ("the CRT is real — integer scale,
> scanlines active"). The integer blit, the scanlines and the 224×288 backbuffer were all
> retired for the board in `ef29071`. Do not let an agent restore them.

**Higgsfield spend this session: 56 credits** (balance ~1051). Full-res CloudFront URLs for
every generation are recorded in `output/concept-art/README.md` and `output/sprites/README.md`.

---

## 0. Run it in 10 seconds

```bash
cd swoobah-man
node validate.mjs        # 48 engine/render checks — must be ALL GREEN
node rtp.mjs 2000000     # the RTP proof — analytic + 11 adversarial strategies
```

To look at it: **just open `index.html`.** Zero build, zero npm, zero server — the Maze
Runner pattern Tim likes. `node serve.mjs 5188` exists ONLY because the Chrome extension
refuses `file://` URLs.

> **CRITICAL TOOLING TRAP.** Chrome pauses `requestAnimationFrame` in a hidden/unfocused
> tab. The extension's tab is never focused, so **the canvas looks frozen and every
> screenshot of motion lies.** I burned half an hour "debugging" a loop that was fine
> (`visibilityState: "hidden"`, `rafFired: 0`). Judge motion with `node validate.mjs`'s
> headless render smoke, or have Tim open it himself. Static layout in screenshots is
> trustworthy; anything animated is not.

---

## 1. What this is

An arcade maze-chase on the surface, a **96.00% RTP cash-out ladder** underneath. Both
halves must be true at once: it must *feel* like a 1980 cabinet and *certify* like a crash
game.

The loop: bet once → drive a character around a maze eating dots → **every dot is +2% on
your multiplier and carries a ~1.96% chance of being your last** → one dot hides **the
Warden**, which ends the run instantly with nothing → to bank, **physically walk onto the
GATE** at the top of the maze → 5000× auto-cashes.

Five hunters chase you but **cost time, never money** (0.7 s stun + knockback).

---

## 2. State — what exists and works

| File | What it is |
|---|---|
| `js/math.js` | The money engine. Integer paytable, derived probabilities, 4 volatility profiles. **This is the file to be careful with.** |
| `js/round.js` | Round state machine (the `<game>Provider.ts` analogue). Pre-resolves the whole round at bet acceptance. |
| `js/maze.js` | Original 28×31 topology + a self-validating gate (connectivity, dead ends, spawns). Throws at load on drift. |
| `js/tables.js` | The §7 arcade tables — speeds, waves, timings, cornering. Verbatim, do not "improve". |
| `js/entities.js` | Player + the 5-hunter greedy AI. No pathfinding by design. |
| `js/game.js` | Fixed-timestep loop @ 60.60606 Hz + the VECTOR board renderer. The 224×288 backbuffer, the integer blit and the scanlines were retired in `ef29071`; geometry is still tile-based (`col*TILE`, TILE 8) so collision never moved. |
| `js/ui.js` | The Swoobz DOM chassis: the RUNG LADDER (replaced the gauge in `94787ae`), motes, bet console, arcade score, fairness strip, and the HELD/LOCKED/LIVE run stages. |
| `validate.mjs` | **45** checks incl. a headless render smoke against a stubbed 2D context, a real Warden death, and three token↔constant coupling asserts. |
| `rtp.mjs` | The RTP proof. Analytic (primary) + Monte Carlo (corroboration only). |

**Working:** the full loop end to end — bet, drive, climb, bust or bank, settle, replay.
Cornering, wave scheduling, Elroy, tunnels, power orbs, stun, the gate, the Warden, the
idle auto-cash-out, the rung ladder, the motes, the 5x pursuer death, provably-fair commitment display.

**Verified:** `node validate.mjs` → 48/48. `node rtp.mjs 2000000` → 1621 rungs all exactly
96.000000%, all 11 strategies contain 0.96 in their own 95% CI.

**~~NOT verified: I never saw the final render.~~** — resolved in session 2. The render has
now been seen at 1440×900, 412×915 and 393×852, idle *and* mid-run, with rAF alive. Frozen
evidence in `shots-baseline-1a66d66/` (before) and `shots-verify/` (after). Desktop was
sound; mobile was broken and is fixed — see the session-2 block at the top.

**Re-review trigger on taste-guardian:** resubmit with fresh 412×915 + 393×852 captures once
the stage is a bezel. Findings 4, 5 and 6 get re-run against the new mobile scale, since they
are partly a function of how small the canvas currently is. On PASS, route to
`end-to-end-cohesion-reviewer`.

---

## 3. The math — the one thing not to break

**Do NOT replace this with assay's floored ladder.** That is the single most likely
well-intentioned regression.

The paytable is a table of INTEGER multipliers in bps, `M[0..N]`, with `M[0] = 9600`.
Survival is *derived from it*:

```
P_n = M[0] / M[n]              p_n = M[n-1] / M[n]
RTP(n) = P_n · M[n] = 9600     ← an integer identity, exact at every rung
```

True for **any** increasing integer sequence M. No division, no rounding, nothing to floor.
Hence: worst-case RTP = best-case RTP = 96.000000%, and cash-out value is a martingale, so
by optional stopping *every* stopping rule — including a bot — returns exactly 0.96.

Assay uses `T(L) = floor(R · Sden/Snum)`, which is correct for its **forced-completion**
game. This one is **cash-out-anytime**, where a per-rung floor deficit varies by rung and
makes realized RTP weakly strategy-dependent. The only rounding left in the whole money
path is the single house-favoured truncation at settlement (fractional lamports).

`M[1]` is a pinned **seed rung** at 1.01× (p = 0.9505): the first dot already profits, and
~5% of runs die on dot one — the "some runs were never winnable" bite Tim asked for.

---

## 4. Settled decisions — Tim's calls, do not re-open

- **+2% per dot** (STANDARD profile), 431 rungs to the 5000× cap. Four profiles ship
  (STEADY/STANDARD/STEEP/SHEER), all exactly 96%.
- **The Warden** is a sixth entity: erupts adjacent, instant, once per run, **never
  dodgeable**. If escape were ever possible, escape becomes skill that moves EV. Instant is
  also the RTS 7C-compliant choice — a chase that always catches you is a manufactured
  near-miss.
- **Cash-out is a PLACE, not a button.** The GATE sits at maze row 1 col 13; spawn is row
  25. This is the structural anti-bot property: "instant cash at 1.01×" cannot exist when
  banking is a journey. Still exactly 96% (constraining *which* rungs you may stop at does
  not change the value of stopping at any of them).
- **Idle → forced cash-out, never forced collect.** Forced collect would let a bot stand
  still and ride the ladder up.
- **No autoplay, no auto-pilot.** The original spec's §5.5 "auto-collect pilot mode" is
  literally shipping the bot; it is cut. Precedent: Vault refused auto-repeat rounds.
- **Hunter contact = stun.** Costs time and position, never money.
- **Split composition:** pixel CRT canvas = the game; DOM Swoobz chassis = the cabinet.
  Same split Abyss and Vault use. The gate charges in-canvas as the pixel echo of the DOM
  gauge.

---

## 5. Learnings — the ones that cost me time

1. **rAF is dead in a hidden tab.** See §0. This is the biggest time-waster available to you.
2. **AUTOMAT (`originals/vending/`) is the named reference and its
   `AUTOMAT-DOODLE-SKIN-SPEC.md` is a LOCKED token map.** Read it before touching any
   Swoobz chassis. It caught two hues I had invented near-misses of — cyan must be
   `#00F0FF` (registry volt), gold must be `#f0b542`. Its keys are physical caps
   (`VendingExperience.tsx:319-331`: lit top edge, shadowed base, coal border, 44×44). It
   pins cyan to exactly **4 named jobs**. Its CTA sits **outside** any card.
3. **Agents review against moving files.** Two of five explicitly flagged that the build
   changed mid-review and their line numbers went stale. **Freeze the files, then dispatch.**
   Or accept that half the findings will already be fixed.
4. **`taste-guardian` is read-only** — it cannot write its own report. Capture its output
   into `docs/` yourself or it is lost.
5. **Don't lower a threshold to make a test pass.** My first RTP harness "failed" the
   ride-to-cap strategy at 0.995. The ladder was exact; my tolerance was statistically
   illiterate (that strategy has σ ≈ 4.9pp at 2M rounds — it wins 1 round in 5,208 and is
   paid 5000×). The fix was per-strategy measured CIs, not a looser bar. Same pattern hit
   the "player stalls" check: average speed was the wrong metric; longest-motionless-run is
   the right one.
6. **Invisible coupling bites.** `STAGE_PAD` in `game.js` **must** track `#stage { padding }`
   in `styles.css` or the canvas overflows its own card. There is now a constant and a
   comment; keep them honest.
7. **Claimed constraints are not constraints.** The build claimed "1980 hardware, 4 colours
   per sprite, 8px grid" while `ctx.scale()` + path drawing anti-aliased everything at
   device resolution. It is now a real 224×288 backbuffer blitted at integer scale. This is
   also legally load-bearing — the IP defence is "we reproduce the hardware limits."
8. **Fonts named ≠ fonts loaded.** Geist/Geist Mono were in every stack and never linked.
   Every typographic decision was theoretical until that was fixed.
9. **The gates must cover the render path.** A typo in a draw function sailed through every
   check and would only have appeared as a frozen canvas in a browser. There is now a
   headless render smoke using a stubbed 2D context.

---

## 6. What to do next — ranked

### A. ~~Screenshot first~~ — **DONE (session 2).** See the session-2 block at the top.

### B. Close the art backlog
1. ~~**The mote body.**~~ **DONE** (`6cf472a`) — hard 2px gold square, integer coordinates,
   pure translate, `#f0b542` byte-identical to canvas `PAL.orb`.
2. ~~**Mote rate-coalescing.**~~ **DONE** (`6cf472a`) — one per 300ms, coalesced not queued;
   measured max 2 airborne over 360 samples of real rAF, was 4-6. Also fixed a real bug found
   in passing: `cancelMotes()` removed the elements but left their timers running, so dead
   motes kicked the gauge for up to 520ms after the Warden landed.
3. **The Warden prologue.** Highest storytelling value in the build. On the fatal eat, the
   dot itself flickers gold→blood for ~6 frames *on its tile*, THEN the eruption. It makes
   "it looked like every other dot, and it was decided before you moved" **shown** instead
   of stated. *(In progress at end of session 2 — check `git log` before restarting it.)*
4. **Sprite authorship.** Five regular polygons with an identical visor rect is programmer
   placeholder. Give each a 2-frame cycle, spend the unused 4-colour allowance on a shade
   ramp, and author silhouettes that express behaviour and heading (the stalker hunts your
   trail — make it read low and long). Make the eaten state that hunter's own visor
   hurrying home.
   - `taste-guardian` confirms, and adds: **the cyan sprite is the PLAYER, not a sixth
     hunter** (proved on the dying frame, where cyan is the only sprite absent). The quintet
     is grey/fog, magenta, mint-green, lavender, bone-white. **Mint-green and lavender are
     off AUTOMAT's locked map** and the lavender trips the standing purple ban.
   - It also rates this *after* the mobile proportion work: sprite work cannot rescue a game
     that is still the smaller half of the phone.
5. ~~**Mobile d-pad + topbar reflow.**~~ **DONE** (`6cf472a`). Both were far worse than
   "polish" — see the session-2 block.

### B′. New, from `docs/TASTE-REVIEW-2.md` — needs a Tim decision before building

6. ~~**The HAUL gauge is dead across the entire played range.**~~ **DONE** (`94787ae`) — replaced by the RUNG LADDER, which was Tim's call between the two options below.
   *Original finding, kept for the reasoning:* It is linear to 5000×, so
   `0.00x → 1.33x` moves the needle four or five degrees, and a 5× run — already a good run —
   moves it ten degrees out of ~200. The second-largest object in the product does not
   visibly respond to the only thing the player is doing. `taste-guardian` rates this its
   loudest AI-slop finding, above the motes, and names the speedometer-arc-with-tick-marks as
   the "a general-purpose AI made this" tell. **Two materially different fixes — Tim's call:**
   - (a) **log scale**, so 1×-10× owns the first half of the arc and the needle climbs on
     every single dot; or
   - (b) **delete the gauge** for something native to this game rather than to dashboards —
     e.g. a rung ladder showing the multipliers just passed and the few ahead, which is what
     the ladder mechanic actually *is*.
7. **Stage-as-bezel instead of stage-as-card**, and give the phone to the game. The stage is
   currently the same material as the HAUL card — same radius, border, fill — so the CRT is
   not set into anything, it is just the first card in a stack. Making it a full-bleed bezel
   (darker than the page, inset rather than raised) is joinery; a card is not. On mobile this
   also buys a bigger maze — **but only on Pixel-7-class widths**: WIDTH binds the integer
   scale, and full-bleed takes 412px from scale 4 → **5** (a 25% larger maze at the same
   crispness) while the 393px iPhone still floors to 4. Re-derived arithmetic is in the
   orchestrator note at the top of `docs/TASTE-REVIEW-2.md`.
8. **The double scoreboard.** The CRT prints `SCORE 000150` in the 8px pixel font; the chassis
   prints `DOTS 15` in Geist Mono, 200px away. Same state, two registers, neither trusting the
   other. Kill one — the CRT keeps `SCORE`, arcade score belongs in the arcade register.
9. **The dead black band** at the bottom of the CRT (~44px), where the arcade convention puts
   lives / fruit / rung state. Currently dead bezel.
10. **`user-scalable=no`** in the viewport meta (`index.html:5`) blocks pinch-zoom — WCAG 1.4.4.
11. **Two chassis rules sit on the canvas side of the danger split:** `.hist span.l` and `.risk`
    use `rgba(255,93,93,…)` — that is the canvas `#ff5d5d`, not the chassis `#e5484d`.
    HANDOFF §8 blesses the split; these two just leak the wrong way.
12. **Touch devices ≥901px** (iPad landscape, touch laptops) still get the d-pad below
    everything: the `display:contents` reorder is gated at ≤900 to preserve the two-column
    shell. Pre-existing, not a regression. Needs a decision — stack the tablet, or a sticky
    bottom-anchored pad.

### C. Then the game itself
- The **Power Orb** decision Tim hasn't answered: volatility band (hot: +4%/dot, bust
  3.85%/dot, still exactly 96%) vs the simpler "skip two rungs at once". My recommendation
  is the band — it makes power orbs a real choice.
- **Audio.** Nothing exists. Spec wants an original WSG-style wavetable synth (32-point
  4-bit `PeriodicWave`, 16.5 ms stepped automation). Zero-param `play*()`, module-const
  timings (RG-C5).
- **`docs/01-ip-clearance.md`** is unwritten and is a ship gate. The asset-by-asset
  checklist against the protected-elements table.

### D. The thing that blocks real money
**There is no RGS anywhere in the Swoobz export.** Wager, balance and RNG are mock state in
every game (`AGENTS.md` §6.1). The seed is minted client-side, nothing persists, no round
recovery. Recommended path (unanswered): build against a `SwoobahSink` DI seam modelled on
`originals/oo_fisher/onChainOoFisherProvider.ts` — the one first-class injection boundary in
the repo.

---

## 7. Open questions for Tim (asked, not answered)

1. Power Orb: volatility band or skip-two-rungs?
2. Does swoobz.com have an existing RGS / wallet / auth not present in this export?
3. **The name.** "Swoobah **Man**" pairs the `-MAN` suffix with the protagonist — the
   single most quotable line in a cease-and-desist. Defensible with an original silhouette,
   but worth a decision before art is finalised.
4. Port into `originals/swoobah/` as React (the framework convention), or keep the
   zero-build page? The engine ports mechanically; the chassis CSS carries over 1:1.

---

## 8. Two deliberate overrides — don't "fix" them back

- **Danger colour is split.** Chassis runs AUTOMAT's `#e5484d`; canvas `PAL.danger` keeps
  `#ff5d5d`. An 8px pixel-font banner needs the brighter rung (6.98:1 vs 6.06:1 on the
  void). **Only the GOLD family is required to be byte-identical across canvas and
  chassis** — that one must not be split.
- **The GATE frame is volt**, a documented 5th cyan job. It is the one thing on the board
  that must never read as a collectible, and Abyss's own cyan semantic is
  "route/selection/toggles" — which is exactly what the gate is.

---

## 9. Reports on disk

| Doc | Verdict |
|---|---|
| `docs/00-framework-audit.md` *(repo root `docs/`)* | Framework audit — why Swoobz Originals, and the no-RGS finding |
| `swoobah-man/docs/FRESH-PLAYER.md` | jesse: **FAIL** → 5 reds applied |
| `swoobah-man/docs/TASTE-REVIEW.md` | taste-guardian: **MIXED**, REVISE_AND_RESUBMIT (session 1) |
| `swoobah-man/docs/TASTE-REVIEW-2.md` | taste-guardian: **MIXED**, REVISE_AND_RESUBMIT (session 2, on real screenshots) — **+ the 10-item PROTECT list** |
| `swoobah-man/docs/PALETTE.md` | 60 measured contrast ratios; violet maze vetoed at 2.79:1 |
| `swoobah-man/docs/BRAND-AUDIT.md` | **FAIL**-mechanical → applied |
| `swoobah-man/docs/UI-SPEC.md` | 27 ranked layout rows + a C1-C9 companion table |

Re-review trigger on taste-guardian: resubmit with screenshots at **412×915 first**, then
1440×900. On PASS, route to `end-to-end-cohesion-reviewer`.

Project memory: `~/.claude/projects/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/memory/swoobah-man-status.md`.
