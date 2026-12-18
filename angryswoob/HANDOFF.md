# HANDOFF — ANGRY SWOOB (working title SWOOBBIRD)

Read this top to bottom before touching anything. User is **Tim** (writes Dutch and English;
reply in whichever he used).

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `angryswoob/`

---

## STATE — 2026-08-12

**Design settled, art direction shortlisted, NOTHING BUILT.** No engine, no math module, no
gates, no `index.html`. This folder currently holds the decisions, the reference art and the
reviewable mockups. The next session's job is the money core, if Tim gives the go.

> This is a **standalone game**. It shares **no code, no math and no assets** with Swoobah Man.
> Tim was explicit: *"swoobah man is lose from this all"*. Do not import from `../swoobah-man/`.
> You may read it for *convention* (zero-build layout, two-gate discipline) — nothing more.

---

## What the game is

A slingshot game in the Angry Birds shape, built as a **Swoobz Original** — i.e. a
certified-RTP money game, not an arcade game.

You fire SWOOBBIRD at a fox fortress. Every fox you kill ticks your multiplier up a rung.
Between shots the loot wagon is sitting there: load the next bird, or send the wagon home and
take the money. Five stages, a boss at stage 5, and a giant dormant swoob behind the castle who
is what a bust looks like.

### The five decisions Tim has made

| # | Decision | Why it stands |
|---|---|---|
| 1 | **Aim picks the target; it does not compute the outcome.** | RTP is an integer identity here. The moment drag angle changes hit probability, RTP becomes skill-dependent and the game is uncertifiable. Precedent: Swoobah Man declined a position-reactive pursuer **on arithmetic** — +0.1pp of edge compounds to ~149% RTP. |
| 2 | **Enemies are FOXES**, a purpose-built rival species — not pigs, not recoloured Swoobz. | The Swoobah Man cast bake-off found the real defect was *"which one is me"*, not "enemies look alike". Foxes give a different body plan: wide, low, pointed ears. |
| 3 | **Cash-out is the LOOT WAGON** — a place, not a button. Idle forces a cash-out (not a collect). | Carried over from Swoobah Man's settled rule, which Tim confirmed. |
| 4 | **Stages 1–5, boss at 5. Three shots per stage, forever.** Only the fox count climbs. | Tim's idea, and it is the best thing in the design — see "the squeeze" below. |
| 5 | **Character is the CANNONBALL TUCK** — the mascot balled up for launch, knees hugged in. | Tim picked it off the character board. It reads as ammunition and it survived all 20 art styles without losing identity. |

---

## The money core (designed + arithmetically checked, NOT yet implemented)

Same load-bearing idea the export already trusts: **survival is DERIVED from the paytable, not
tuned.** `P(rung n) = M[0] / M[n]`, so `P_n · M[n] = 9600 bps = 96.000000%` at every rung by
construction, for any increasing integer sequence M. There is no +EV stopping rule.

`M[0] = 9600`. Stage ends are pinned; the foxes inside a stage interpolate geometrically.

| stage | target | clear pays | clear odds | from start | chance × payout |
|---|---|---|---|---|---|
| — | bail before firing | 0.96× | — | 100% | 0.9600 |
| 1 | THE OUTPOST · 3 foxes | **1.40×** | 68.57% | 68.57% | 0.9600 |
| 2 | THE WALL · 4 foxes | 2.40× | 58.33% | 40.00% | 0.9600 |
| 3 | THE KEEP · 5 foxes | 4.50× | 53.33% | 21.33% | 0.9600 |
| 4 | THE SPIRE · 6 foxes | 9.00× | 50.00% | 10.67% | 0.9600 |
| 5 | **THE BIG SWOOB** · 3 phases | **50.00×** | 18.00% | 1.92% | 0.9600 |

21 rungs total — the whole paytable fits on one screen, which is a real Glass Box property.
Boss beaten ~1 run in 52. First fox already pays 1.0886×, so the player is never underwater
after a successful first shot.

Run `node math-check.mjs` to re-derive all of it. **Caveat, stated honestly:** two of that
script's seven assertions are tautologies (`M0*M[n] === 9600*M[n]` cannot fail). The real
evidence is the printed table, where chance-to-reach and payout are computed independently from
the ladder and multiply to 0.9600 on all five rows. **When this becomes a real gate, replace
the tautologies.** See LEARNINGS #1.

### The squeeze — why TNT stops being a bonus

The shot budget never moves. It is three, every stage, forever. Only the fox count climbs.

```
stage 1   3 foxes / 3 shots   one per shot, playable clean
stage 2   4 / 3               one shot must take two
stage 3   5 / 3               two doubles
stage 4   6 / 3               ARITHMETICALLY IMPOSSIBLE without a chain
boss      3 phases / 3        one phase per shot, no slack
```

TNT becomes mandatory without a single line of tutorial text. Do not "fix" this by granting a
fourth shot.

### Rules that fall out of the math

- **A stage's clear/fail is ONE draw** at the published probability. The three shots are how
  that draw is *revealed*, over three beats.
- **Physics is driven BY the resolved outcome**, never the reverse. Emergent rubble must never
  decide a payout. Deterministic and seeded.
- **Every shot flies the same parabola until ~72% of the way there**, then branches. If the
  launch differs by outcome, an expert reads the result at fire time and the tension dies.
  This is a testable property — make it a gate assertion.
- **The TNT crate sits on the flight path of every shot.** It must: if only TNT shots arced
  toward it, the arc would leak the outcome. Whether the bird grabs it is the reveal.
- **The BIG SWOOB is dormant on screen from frame one** — a known threat with unknown timing,
  revealed *after* commit. Same pattern that made Swoobah Man's death land. He is not a
  separate rule; he is what a bust looks like.
- **RG-C5**: an explosion may scale with the *rung jump the player chose* (a published property
  of the shot). It must NOT scale with streak, session value or balance.
- **No autoplay.**

---

## What is in this folder

```
angryswoob/
  HANDOFF.md                        this file
  math-check.mjs                    re-derives the paytable (node math-check.mjs)
  art/styles/01..20.png             20 generated art directions, 1344x768
  art/styles/_sheet-1.jpg, -2.jpg   contact sheets of the same
  docs/mockup-playfield.html        PLAYABLE mockup — four shot outcomes, open in a browser
  docs/mockup-character-styles.html 10 character directions, each size-tested at 72/44/28px
  js/                               empty. The engine goes here.
```

Both mockups are self-contained: open them directly, no build, no server.

---

## Art direction

**Character: CANNONBALL TUCK — decided.** The other nine directions are in
`docs/mockup-character-styles.html` with a 28px size test on each.

**World style: 20 candidates generated, NOT yet chosen.** `art/styles/`, and the numbering
matches:

| | | | |
|---|---|---|---|
| 01 vector | 02 claymation | 03 cut paper | 04 felt |
| 05 pixel | 06 anime | 07 painterly | 08 3D CGI |
| 09 low poly | 10 storybook | 11 comic | 12 synthwave |
| 13 tilt-shift | 14 vinyl toy | 15 chalk | 16 stained glass |
| 17 linocut | 18 rubber hose | 19 mid-century | 20 voxel |

My shortlist: **04 FELT** (the only style that explains why the character is a fuzzy plush
ball — it makes the cast's material into the world's material), **14 VINYL TOY** (the merch
read), **01 VECTOR** (safest, cheapest to animate).

**Five did not obey the style brief** — do not treat these as usable: 09 low poly came back as
smooth vector, 16 stained glass has no glass at all, 15 chalk and 17 linocut only partly
landed, 05 pixel is half-pixelated. 08's style is fine but its composition is broken (fortress
cropped off the right edge).

One flaw affects nearly all 20: **the BIG SWOOB rendered enormous and fused into the castle.**
In game he must be dormant and subordinate until he swats. Prompt fix, not a style problem.

---

## Generation facts (for the next credit spend)

- Higgsfield, account is **Ultra**. Balance after this run: **1014.68**.
- `unlim.available` is **false** — the free unlimited allowance is NOT spendable through the
  MCP on this account right now, so MCP generation bills credits. The browser-Unlimited path
  is still free for images if you want zero spend.
- Only **four** text-to-image models exist on this account: `recraft_v4_1`, `z_image`,
  `soul_location`, `soul_cast`.
- Costs, measured by `get_cost` preflight, not guessed:
  | config | per image |
  |---|---|
  | `recraft_v4_1` 2k | 8.00 cr |
  | `recraft_v4_1` 1k | 1.25 cr |
  | `z_image` | 0.15 cr |
- **Method that worked: explore wide at 1k, finish only the winner at 2k.** The 20-image sweep
  cost exactly 25.00 credits. At 2k it would have been 160 for no benefit at the selection
  stage.
- All 20 used one shared scene paragraph + one swapped ART STYLE sentence. Keep that structure;
  it is why the character stayed identical across wildly different styles.

---

## LEARNINGS from this session — read before you trust an instrument

**1. My first probe reported the same number for ten different drawings.** I measured "non-empty
pixels" with an alpha test over an opaque sky, so it counted the background and returned
77792 for all ten. Identical output across genuinely different inputs is the signal the
instrument is blind — not that the inputs match. The rebuilt probe measures distance from the
sky gradient and reports 10 distinct signatures. *This is the same trap Swoobah Man documented:
a comparison that reports a difference is worthless until you have shown the identical case
reports none.*

**2. Numbers ranked; looking decided.** I wrote a verdict predicting 01 PLUSH and 07 SOFT PLUSH
would dissolve at 28px, reasoning from Swoobah Man's photoreal cast collapsing into an orange
blob. Then I magnified every 28px cell 7× and **both read cleanly**. That failure was *raster
being downscaled*; these are *vector redraws* and the failure mode does not transfer. I had to
rewrite the verdict. Do not carry a prior game's failure across without testing whether the
mechanism still applies.

**3. One geometry bug wearing ten costumes.** All ten character styles looked wrong and it was
a single shared cause: the beanie and shades consumed the whole head, leaving no face. Fixing
the shared head spec fixed all ten at once. When every variant is bad, suspect the shared
parent before the variants.

**4. The design hook found 8 real defects in a page I had already published** — accent rails
and an overused font. Both legitimate. Fixing rather than suppressing also surfaced two bugs it
did not flag: a theme token missing from the light-theme override, and a mis-aligned dot.

---

## NEXT — in order

1. **Two open questions for Tim, both blocking their own areas:**
   - Is the **BIG SWOOB also the stage-5 boss**, or is the boss a different, bigger beast and he
     stays purely the executioner? (Affects boss art + the bust reveal.)
   - **Which world art style** (or a hybrid, e.g. "04's materials with 01's readability").
2. **Go/no-go on the money core.** If go: `js/math.js` first — pure, BigInt, no DOM, load-time
   self-check that throws on drift — then a real `validate.mjs` and an `rtp.mjs` Monte-Carlo
   harness. Mirror Swoobah Man's *discipline*, write the *code* fresh.
3. When the gate is written, **mutation-test the properties the change protects**, not just the
   assertions it adds. Swoobah Man shipped a 450-line cast change that left its gate at an
   identical 48 PASS while 8 property-destroying mutations all stayed green. Ask: *"what would I
   have to break for this to go red?"*
4. Naming: folder is `angryswoob`, game has been called SWOOBBIRD in the mockups. **Not settled.**

---

## Not decided yet — do not assume

- The world art style, and whether the plush-faithful look is a launch-screen-only asset.
- Whether the boss is the BIG SWOOB.
- The final name.
- Wager sizes, currency, and whether there is any RGS. **There is still no RGS anywhere in this
  export** — the money core is local and certifiable, but nothing is wired to real money.
- Sound. Nothing has been designed.
