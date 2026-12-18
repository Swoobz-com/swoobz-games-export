# HANDOFF — WACKER MOLE (working title)

**This is WACKER MOLE's own brief and the only one you need for this game.** It is complete on
its own: every rule, number, cost and media id this game depends on is written out here. Do not
go looking in another game's handoff for a wacker-mole fact, and do not carry a constant in from
one — the sibling games' recorded numbers are already stale.

Read this top to bottom before touching anything. User is **Tim** (writes Dutch and English;
reply in whichever he used). He is the decision-maker on design, art and every credit spend.

**How this file is laid out** — START HERE gives you orientation, current state and the ordered
next actions; then what was done and what it taught; then the design and the money core; then the
art; then reference (files, gates, generation facts, credits); then the open questions. If you read
only two sections, read **WHAT TO DO NEXT** and **Learnings**.

**Working agreements that hold across sessions:**
- **Credits are human-gated.** Show Tim the list and the number, get a yes, then spend. Never
  generate silently.
- **Nothing here is committed to git.** The repo has this folder untracked; commit only if asked.
- **One dev server per game.** Kill the old `serve.mjs` on 5320 before starting a new one, and
  kill your own when done.

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `wacker-mole/`   ·   Cast art: `C:\Users\Erstr\OneDrive\Bureaublad\characterpacman`

> **Standalone.** Shares no code, no math and no assets with any other game in this export.
> Sibling folders may be read for *convention* (zero-build layout, gate discipline) — never
> imported, and never treated as a source of truth for anything on this page.

---

# START HERE — orientation for a new session

## In sixty seconds

**Wacker Mole is Mines wearing a whack-a-mole costume.** You drop a stake. Crew members pop out of
holes, each holding a small sign with the multiplier you land on if you whack it clean. Whack one,
skip the whole menu, or collect. A whack either pays, or the thing you hit turns out to be a **fox**
and the stake is gone. The fox reveal is hidden by a **cartoon fight cloud** — no morph is ever
generated, the sprite is simply swapped while the cloud covers it.

**As of 2026-08-17 (session 3) the whole thing exists, plays, and looks like one game.** 16-bit
pixel crew on a 16-bit night rooftop, pixel holes, a pixel fight cloud, and a bonus round.

The whole game is one identity: **the chance of a clean whack is `bank / target`**, derived from
the number printed on the character. That makes the bank a martingale, so every possible way of
playing returns exactly 96.000000%. It cannot be beaten, therefore it cannot be skill-based.
**Everything else in this file exists to protect that sentence.**

```
open index.html directly — it needs NO server (verified: no fetch, all assets are <img>/CSS url)
node serve.mjs 5320     →  http://localhost:5320/     (only needed to reach it from a phone)

node math-check.mjs && node validate.mjs && node rtp.mjs 300000 \
  && node _qa-cloudcover.mjs && node art/_qa-pixelgrid.mjs && node _qa-outcomeleak.mjs
```

> **A long-lived dev server started from inside a Claude session gets killed** — it happened three
> times on 08-17 and it is NOT this project's tooling (every script here kills only its own spawned
> child, never by name). Just open `index.html`; it is fully functional over `file://`.

## Where it stands — 2026-08-18 (end of session 4)

| area | state |
|---|---|
| money core (`js/math.js`, `js/round.js`) | **done**, exact 96%, 25 properties, 16/16 mutations. **BYTE-IDENTICAL since session 3** — every change since has been presentation |
| **THE CLIMB** (bonus round) | engine done; **copy + both exits rewritten in session 4** after two fresh-player runs |
| crew — 6 pixel plates incl. the fox | **done**, one camera, wired |
| rooftop backdrop · holes · fight cloud | **done** |
| art cohesion | **done and gated** — 1.01x spread |
| **motion (style guide §05)** | **done** — staggered deal, sign lag, full squash, tier rim lights |
| **comic impact burst (§07)** | **done** — `window.WackerBurst`, outcome-blind by construction |
| **sound** | **BUILT AND WIRED** — `js/audio.js`, pure WebAudio synthesis, 0 credits. **NOBODY HAS LISTENED TO IT** |
| **six gates** | **all green** (a sixth was added in session 4) |
| mobile | audited Pixel 7 + iPhone 14 Pro; portrait overflow fixed session 4; never on real hardware |
| RGS / real money | **none anywhere in this export** |

## WHAT TO DO NEXT — in order

**1. LISTEN TO THE SOUND.** `js/audio.js` is built, wired, measured and green — and **not one human
has heard a single cue.** Every number in §"THE SOUND" below is a measurement, not a judgement. The
ambient bed in particular is designed so that "you won't notice it until you mute it", which is
unfalsifiable without ears. Open `index.html`, click once to unlock audio, play a round, press `m`.
This is the highest-value job and it costs nothing.

**2. Tim's calls on the session-4 questions** — see "Questions for Tim" at the bottom. Q11–Q15 are
new and three of them change what gets built.

**3. The remaining fresh-player NOs.** Round 2 flipped the verdict to YES-qualified. What is left is
polish, and the ranked list is in §"SESSION 4" below. The two worth doing first, both free:
   - **"stop any time" points at two controls and the word "stop" is on neither** (`COLLECT` and
     `STEP DOWN`). Rename them.
   - **the once-per-round rule is only ever printed after it has already bitten** — nothing at the
     entry says entering *spends* the climb for the round.

**4. Cut the over-explanation.** The same run says the rail's ~90-word THE CLIMB paragraph is now
fully redundant with the button, the meter and the prompt, and that "stop any time" appears three
times on one screen. A fix can overshoot; this one did. Trim before adding.

**5. Mobile on real hardware.** Everything found headless is fixed. Still unsettled without a device:
a Pixel-7-portrait touchstart→click latency of ~101–110ms against ~4–7ms elsewhere (probably
automation overhead), and **iPhone-14-Pro landscape shows 6/9 holes** where Pixel 7 shows 9/9. The
latter is proved pre-existing and needs a design call, not a nit — a 412px-tall viewport cannot hold
board 235 + chrome 145 + a 48–61px entry control, and shrinking the board goes under the usable cell
floor the 08-17 audit established.

### The mobile audit — what it found and what was done

| # | defect | measured | fix | re-verified |
|---|---|---|---|---|
| 1 | **CRITICAL** — in landscape, SKIP/COLLECT were below the fold; the loop could not be completed by touch | COLLECT centre at **165%** of viewport height (Pixel 7 landscape) and **194%** (iPhone 14 Pro landscape); a real tap at its unscrolled coordinates did nothing, scroll-then-tap settled correctly | landscape-phone block at the END of `styles.css`: board capped against viewport HEIGHT, header/idle chrome stripped, SKIP+COLLECT pinned as a single-line fixed bar | COLLECT now at **88.7-89.2%**, and **9/9 holes visible** above the bar without scrolling |
| 2 | **HIGH** — a tap could resolve against a hole the player did not choose, or vanish silently | the `rise` keyframe starts at `translateY(120%)`, so a crew hangs up to **85.6px below its own cell** for the first frames of every deal, on a ~94px mobile cell | `pointer-events: none` on `.crew` and `.plaque` — the handler is on the `.hole` button, so taps hit the cell they are geometrically in | **0 wrong-hole hits** at every probed delay where an overhang exists |
| 3 | stake steppers under every touch floor | 28x28 | 44x44 | 44x44 |
| 4 | NEW ROUND / overlay button under the 44px height floor | 39px tall | `min-height: 44px` on `.btn` | 44px |
| 5 | no `touch-action`, so browsers may hold taps waiting for double-tap-zoom | `auto` everywhere | `touch-action: manipulation` on `.btn`, `.mini`, `.hole` | `manipulation` |
| 6 | idle warning bar effectively invisible | fill #3a4459 on #10131a = **1.9:1** on a 3px bar, under the 3:1 floor | amber #ff8a2b at 5px | **~7.3:1** |

**Do not undo `pointer-events: none` on `.crew`.** The obvious-looking alternative,
`overflow: hidden` on `.hole`, fixes the same bug and **clips the fight cloud**, which is 2.0-2.2x
wider than its cell by design. That would silently break the swap cover — the exact thing this
game cannot afford.

**The landscape block must stay LAST in `styles.css`.** It overrides `.board`, `.boardwrap` and
`.actions` at equal specificity, so placed earlier it loses on source order. That happened on the
first attempt and was invisible in a way worth remembering: the fixed action bar applied (nothing
else sets `position`) while the board cap did not, so it *looked* fixed and measured wrong.

### What was done to the crew, so it is not redone or undone

Six plates regenerated on `nano_banana_2` + `image_background_remover` (the route that never
stalled), anchored on Tim's own uploaded photos. **The dead `seedream_v5_pro` jobs were confirmed
dead** — still `in_progress` ~13 h after submission — but `job_status` returned every prompt
verbatim, so the briefs cost nothing to recover. That is worth remembering: **a dead job still
carries its prompt.**

Species→tier is now: rabbit=SAFE, panda=STEADY, **black fuzzball=BOLD**, gecko=WILD, monster=MAD,
fox=bust. **BOLD changed from the orange tabby on 08-17** — the tabby and the fox were both orange
animals in a white sweater, so tabby→fox was the weakest bust reveal of the five at ~100px. The
black fuzzball gives maximum value *and* silhouette contrast against a bright orange fox. The
tabby plate still exists at `art/crew/raw/bold-tabby.png` and is unused.

**Before any of it, read "Questions for Tim" at the bottom. Q1 and Q3 are ANSWERED; the rest are
still open and Q2 in particular changes what the game is.**

---

# SESSION 4 (2026-08-18) — COMPREHENSION, SOUND, MOTION, AND A LEAK NOBODY HAD SEEN

Presentation only, start to finish. **`js/math.js` and `js/round.js` are byte-identical to session
3** and every gate was re-run independently rather than taken from a maker's own report.

```
js/math.js   2d3f841916cb54b5c2567fef9476734f406776e1fe78493e909dc53550215283
js/round.js  d96f046ddbabb92ee9b8ce6101e11f405e29c192fe0655ae149be6b203e53921
```

## THE BIG ONE — the base game announced every bust ~270ms early, in six places

`syncMeters()` was called from the fight cloud's **swap** callback. It writes `#bank`, `#cash`,
`#collecthint`, `#beat`, `#meterhint` and re-renders `#receipt` — and on a bust the engine has
already set `bank = 0n` and pushed the FOX row, synchronously, before a single frame is drawn. None
of those six elements is under the cloud. So on **every bust the base game has ever played**, the
answer was legible in six places while the puff was still boiling.

Measured, by putting the old line back and re-running: **47–49 leaking frames per bust, +158ms
before the fox is visible.** `bank: "2.07x" -> "0.00x"`, `beat: "2" -> "3"`, and the receipt with
its FOX row in it.

This is the **third** instance of the same defect class — the plaque flipping to "FOX" (learning
13a) and its sub-line were the first two — and the first one that had nothing to do with the climb.
`_qa-cloudcover` was 100% green through all three, because it measures the CREW's rectangle and
every leak was in a different element.

**Enumerating elements by hand has now failed three times, so the new gate does not enumerate.**

### `node _qa-outcomeleak.mjs` — the sixth gate

*While the cover is up and opaque, no visible text anywhere on the page may change.* It diffs a
whole-page text digest frame by frame against the last frame before the cover went up. Any element
added in future is checked for free, on the day it is added.

Three things about it are load-bearing:

- **The window is keyed off the cover's measured OPACITY, not the puff's existence.** The last cloud
  frame is authored at alpha 0 and held 110ms, so for that stretch the puff is in the DOM and
  completely transparent and the fox is legitimately revealed. Keying off existence would demand
  silence during 110ms when the game is right, and the gate would fail correct art.
- **Part 2 injects a leak on the swap frame and REQUIRES the gate to catch it.** A leak detector
  that cannot be made to fire is not looking at anything.
- **Part 3 checks the ACCESSIBLE label against the visible plaque**, because there turned out to be
  a second way to leak the same secret (below).

## The aria-label handed a screen reader the total the climb exists to hide

Inside THE CLIMB the plaque prints `?.??x`, but the cell's `aria-label` was built from
`offer.target` unconditionally — *"whack the CLIMB crew for 2.80x"* — so a non-sighted player could
reconstruct the running total pop by pop. **Not a money defect** (under the martingale every
stopping rule pays the same, so the target buys no edge) but the visual and the accessible
representation must carry the same information or the feature does not exist for part of the
audience. Fixed, and now Part 3 of the leak gate, whose control is the base game: outside the climb
the label MUST still announce a target, or a label that had simply been emptied would score a pass.

## THE CLIMB — two fresh-player runs, cold, and the verdict flipped

Tim's *"i dont understand what the bonus does"* was answered by testing it rather than guessing.

**Run 1 verdict: NO.** The session-3 rewrite had *fixed the middle and left the entry and both exits
untouched* — which is exactly where his confusion lived. The entry rendered `RIDE 2.24x` in the same
mint green as COLLECT and the win modal, with no *risk / lose / stake* anywhere on the control; the
cold expectation was verbatim *"I keep my 2.24× and get nine free extra pops."* The honest sentence
already existed on the pre-unlock button and `syncClimb()` overwrote it the instant the button
became visible, so **the one true sentence in the feature was never rendered.** On a phone the only
surviving risk text was 539px below the fold.

**Run 2 verdict: YES, qualified** — *"they will understand what they are risking, what they can win,
and that they can quit; they will not understand which button quits, and they will only learn the
climb is one-shot after it has already cost them."*

Also fixed on the way: the bank panel promised *"COLLECT reveals it"* and **never revealed** on any
of the three exits (`syncClimb()` guards its `climbing` with `status === 'live'`; `syncMeters()`
did not — two variables of the same name in one file, one guarded and one not). The bust card named
`history[last].target`, the number on the crew's sign, not the bank held. And the seed box showed
the NEXT seed while the receipt showed the one in play.

**SKIP-in-climb was relabelled, NOT changed.** It records `bonus-leave`, calls `endBonus()` and
leaves the bank untouched (`2.32x -> 2.32x`); forfeiting the remaining pops costs exactly zero EV.
It is also load-bearing — `tickIdle()` calls `skip(true)`, and the law is *standing still must never
be a way to lose*. The tap-again confirm added for humans is in `onSkipPressed()`; the programmatic
path never enters it, and the idle law was re-driven in real time for 80s to prove it.

## THE SOUND — built, wired, measured, unheard

`js/audio.js`, 1009 lines, a frozen IIFE on `window.WackerAudio`. **Pure WebAudio synthesis** — no
fetch, no blobs, no assets, zero credits. Higgsfield cannot generate standalone audio (its audio
models are game-pipeline-only), so this was always going to be synthesised.

Every cue lands within 1.8ms of the style guide's §06 spec; the ambient bed measures **−28.01 dBFS**
against a −28 target and does not build over 24s. Two cues came back off-spec on the first run
(`rare` 359ms vs 400, `bust` 405 vs 500) and were **fixed rather than rounded**.

**THE LAW OF THE IMPACT SOUND: `whack()` takes no arguments and is acoustically identical on a clean
whack and a fox.** The hammer lands before the player learns the outcome; a thock that differed
would leak the result to the ear. Proved with two instruments, because PCM alone cannot separate
"the module made a different sound" from "Chrome rendered the same sound differently":

- **graph trace** — every AudioParam automation and source start/stop, in order: byte-identical
  across 8 renders at 23 events, and identical under `whack(true)`, `whack(false)`, `whack("fox")`,
  `whack({survived:false})`, `whack.apply(null,[1,2,3])`.
- **PCM** — 403,200 sample comparisons. Residual **2.98e-8 (−150.5 dBFS)**, bisected to Chromium's
  non-associative float mixing and reproduced with WackerAudio never loaded, 138.6 dB below the
  cue's own peak. Carried a must-fail control that shows the same residual.

The noise is a **seeded** xorshift buffer, not `Math.random()` — with random noise the identity claim
is unprovable *in principle*, not merely unproven.

**Two judgement calls, both defended with numbers:**
- **Klaxon on MAD only**, not WILD. The guide was written for a three-tier board; this engine has
  five. Measured on the real engine over 200k beats: a beat contains WILD **47.6%** of the time, MAD
  **19.6%**, either **62.9%**. On both tiers the alarm fires on two beats in three — wallpaper. On
  MAD it is one in five. `RARE_TIERS` is one word away from widening it.
- **No master compressor.** A `DynamicsCompressor` rides the output down when cues overlap, making a
  cue's loudness depend on how busy the round is — i.e. on the streak. That is the exact coupling
  RG-C5 forbids, wearing a safety jacket.

## MOTION (§05) and THE COMIC BURST (§07)

Measured before and after with a frame-accurate in-page recorder:

| | before | after |
|---|---|---|
| deal stagger | 0.0ms | **120.8ms** (0/60/120), capped at `DEAL_SPREAD_MAX_MS` 240 because the climb deals NINE |
| sign lag | 0.0ms | **58.3ms** |
| impact squash | sy 0.821, **sx pinned 1.000** | **sx 1.150 / sy 0.820** at 74ms |
| hole rim | 1 style state — never reacts | **40 / 38** states — tier rim lights |

The rim light is **three chained zero-blur `drop-shadow`s**, not a glow: `drop-shadow` follows the
sprite's alpha, so hard 3px offsets trace the hole's actual ellipse as a chunky stepped outline. The
guide bans soft blurred shadows and a blur under a pixel sprite is doubly wrong.

**THE BURST IS OUTCOME-BLIND BY CONSTRUCTION.** `window.WackerBurst` is its own top-level IIFE with
no line of sight to `round` or `res`, frozen, arity 2, and fires **nine lines above**
`var res = round.whack(hole)` — the outcome does not exist yet. Same discipline as the audio module.
Measured on the same hole and tier with opposite outcomes: 14 properties compared, 0 differences.
The word is **cycled** (`cursor++`), never random, and never encodes the outcome.

## Learnings — session 4

**25. Enumerating what might leak has now failed three times; assert that NOTHING changes instead.**
Three separate elements announced the bust early and each was invisible to a gate that was watching a
different element. The durable form is a whole-page digest under the cover, not a longer checklist.

**26. An instrument whose sampling error exceeds the effect answers confidently and wrongly.** The
first version of the motion recorder drove the clock from Node — sleep, screenshot, read — and each
screenshot cost 50-150ms of round trip. It reported opacity 1.00 at "t=0" on a 180ms rise and the fox
class at "t=20" on a swap that cannot land before 270ms. Worse, it fails *silently* on the exact
question being asked: a staggered deal and a simultaneous one both read as "all three at opacity 1"
once you are late. Move the clock into the page (rAF + `performance.now()`, 4.1ms resolution).

**27. `element.click()` cannot see a `pointer-events` gate.** It bypasses hit-testing entirely, so a
synthetic-click probe reports every cell live at 0ms with total confidence. Use a real pointer event
at real coordinates whenever the question is "would a finger do anything here".

**28. Pick the reference the PLAYER uses, or a correct build measures as broken.** A probe timed the
new cell-arming gate against the CREW's visibility and reported an 80ms dead zone in which the crew
is 94% visible and a tap does nothing — apparently the exact "tap vanished with no feedback" defect
from 08-17. Wrong reference: you do not commit against the character, you commit against the
multiplier and the published chance on the PLAQUE, which is deliberately 60ms behind. Against that
the cell arms at 220ms and the offer is readable at 220ms — **gap 0ms, correct**. Acting on the first
reading would have "fixed" it into letting people commit to a number they cannot read.

**29. A fix can overshoot, and only a fresh player will tell you.** Round 2's most useful section is
what is now OVER-explained: "stop any time" on screen three times, the rail's ~90-word paragraph
fully redundant with the button and the meter, and the prompt repeating the same sentence on all nine
pops. Ask the comprehension gate for both directions, not just for gaps.

**30. `1fr` is `minmax(auto, 1fr)`, and that auto floor is min-content.** On the one-column phone
layout the receipt — a `<pre>` with `white-space: pre` and ~70-char lines — shares the board's track,
so **the moment the first whack is logged** scrollWidth went 412 → 443 and clipped half of COLLECT.
It needs a *played* round to appear, which is why every fresh-load check missed it. `minmax(0,1fr)`
plus `min-width:0` on the children.

**31. A dead job still carries its prompt; a dead keyframe still carries a claim.** `@keyframes
burst` sat in `styles.css` declared and never referenced, reading like implemented work. Grep for
usages before believing a rule exists.

## Known-benign signal, so nobody chases it

`net::ERR_ABORTED` on ONE cloud frame, roughly one health run in three, and it moves between frames
(`boilA`/`boilB`/`boilC`). The PNGs are intact with valid IENDs. `playCloud` removes the puff `<img>`
at `CLOUD_TOTAL` while that frame's request can still be in flight on a session's first bust, before
the preload has warmed. Invisible to the player.

# SESSION 3 (2026-08-17) — THE ART DIRECTION, AND THE BONUS

Read this section before touching anything: it is the most recent state and it changed a lot.

## What Tim decided, in his words

| decision | what it settled |
|---|---|
| *"i like b or c"* → **"C 16-bit anyway"** | the whole cast is 16-bit pixel art, chosen over the comic option AFTER being shown the measured downside |
| *"go pixel sheet i like that for the vibe"* + a written rooftop prompt | environment = the night rooftop, generated to his own prompt |
| *"they have to fit the 16bit style oke?"* | the backdrop is pixel too. Everything is one medium. |
| *"the fight cloud is only when it's a fox"* | the cloud is the BUST animation; a clean whack gets its own beat |
| *"we should make a meter like a streak meter"* → THE CLIMB | the bonus, redesigned to be unfarmable (below) |
| *"make them smaller like a board that they hold"* | the offer sign shrank to 68% of the cell at hand height |
| RG-C5: *drop both* | no combo counter, no win-size-scaled CASHED! |

## What was built

1. **Palette (style-guide step 1).** Plum stage, cream text, and a five-rung tier ramp. WILD used to
   be `#f0873c` — 39 RGB units from the brand beanie orange, i.e. the same colour — so the rarest
   rungs wore the brand's everyday colour and nothing on the board said "rare". Orange is now
   Swoobz-only. BOLD and WILD were **searched, not eyeballed**: maximise the minimum CIEDE2000
   distance over all ten pairs subject to ≥4.5:1 on the stage and ΔE ≥ 28 from brand orange.
2. **The 16-bit cast**, normalised onto one camera, wired.
3. **The rooftop** behind the board, framed so all nine holes sit on concrete.
4. **Pixel holes** in two halves — `.pit` behind the crew, `.lip` in front.
5. **The pixel fight cloud**, bust-only, with a warm-pixel audit.
6. **THE CLIMB** — the bonus. Engine, meter, blind UI, four new properties, four new mutations.
7. **A grid-cohesion gate** (`art/_qa-pixelgrid.mjs`) plus the conformer that satisfies it.

## THE CLIMB — the design, and why it is shaped like this

**What it is.** Get the bank to **2.00×** and the meter unlocks. You may then put that bank back on
the table for **nine more whacks in a row, with your running total hidden**. Each pop still prints
its own odds. Stop whenever you like and it is revealed; a fox still ends the round.

**Why the trigger is the BANK and not a streak.** Tim's first idea was a 10-win streak. Measured on
the real engine: always-SAFE reaches ten clean whacks **48.24%** of the time, always-BOLD **0.10%**,
always-WILD/MAD never (the cap force-collects first). A 482× spread. Any bonus worth anything would
make always-SAFE strictly optimal and the game would stop being non-skill-based. A bank threshold
cannot be farmed, because the engine already guarantees `P(reach X) = 0.96/X` for **every** policy —
so the unlock fires at exactly 96/200 = 48.00% however anyone plays. `M16` mutates the unlock back
into a streak counter and goes red.

**Why it hands out nothing.** always-SAFE-to-a-10-streak already returns exactly 96% on its own —
that IS the martingale. A free multiplier on top does not fill a gap, it multiplies a complete
number: at an average of just **1.05× it makes always-SAFE a 100.8% strategy**, and at 2× it is
192%. So entering is a CHOICE that risks the bank, and every pop is priced by the same `B/T` rule.
There is no version of "bank the win AND get a free bonus" that survives.

**Why the total may be hidden.** Under a martingale every stopping rule returns identical EV, so a
player who cannot see their bank does exactly as well as one who can. Concealing it is provably
free. **The odds are never concealed** — and because the climb step is a fixed ratio, every pop
reads the same ~92.6% whatever the hidden bank is, so the printed chance leaks nothing either.
Ceiling is published before you commit (`bonusCeilingFrom(bank)` exists for exactly that reason).

**Skip inside the climb means STEP DOWN** — stop climbing, keep the bank. That is what gives the
idle rule something safe to do; standing still must never be a way to lose.

## Learnings — session 3

**14. Review a generated set AS A SET, never one at a time.** Six crew plates each looked fine
alone. Together: the monster wore a BLUE sweater (its prompt was missing the word "white" the other
five had), the gecko sat in a mound of baked-in soil, and — the design one — BOLD was an orange
tabby while the bust is an orange fox, so that tier had the weakest reveal of the five. **Pick a
tier's species against the BUST, not just against the other tiers.**

**15. Heavy style transfer overrides negatives.** "No background, no ground, no dirt" was ignored by
three of four style templates, which invented panels, floors and starbursts. The fix is to give the
model something it CAN satisfy: *"one completely flat uniform solid bright teal background"*. That
also keys locally for free, which is how the whole pixel cast cost zero background-removal credits.
Some things it will never drop — the blackfuzz kept photoreal sneakers through an explicit ban — so
**crop what generation refuses to omit** (`CROP` map in `art/_pixel-pipeline.mjs`).

**16. Normalising a cast: three anchors, and only the third works.**
   - *bounding box* — wrong in principle: it shrinks the rabbit for having ears.
   - *the chest logo*, as a printed mark of fixed size — sounds perfect, measured **2.59× spread**,
     because an "is it orange" test also matches the FOX'S ORANGE FUR. A colour anchor cannot work
     on a cast coloured like the mark.
   - *the torso run through the centre* — walk out from the subject's centre until the ink stops.
     Raised hands are separated by background so the run never reaches them. Median across the band.
     This is what shipped.

**17. A 16-bit look is a GRID, not a palette — and it is measurable.** Every asset looked right
alone; together they had a **15.58× spread** in effective pixel size (crew 0.56px, rooftop 1.34,
cloud 1.50, holes 8.79). Two opposite causes: generated art is not grid-true and got *downscaled*
3.5× until its blocks were sub-pixel, while the hand-drawn hole was grid-true and got *upscaled*
2.2×. Fix: conform everything to `logical width = drawn width ÷ 1.5px` and let CSS scale it back
with `image-rendering: pixelated`. Now 1.01×. Resample with a **box average, not nearest** (nearest
drops whole features at these ratios) and **snap alpha hard** afterwards or the silhouette feathers.

**18. That gate's first metric was wrong, and the numbers exposed it.** It multiplied "median run of
identical pixels" by scale — which measures how FLAT the artwork is, not what grid it is on. The fox
scored 3× chunkier than the monster at identical resolution, purely for having larger areas of one
colour. **A metric that moves when the subject changes and not when the axis you care about changes
cannot answer the question.** Replaced with screen-pixels-per-source-pixel, which is unambiguous.

**19. Sampling cannot measure this game's RTP, and it will lie confidently.** A per-policy RTP
sample reported **112.5% for `always SAFE` — a policy that never touches the bonus.** It was noise:
that policy's value rides on ~23 expected 5000× cap hits per 120k rounds, so 27 instead of 23 reads
as 112.5%. Use exhaustive enumeration for anything money-shaped. Do not add a mean-based bonus check.

**20. The mutation suite found two holes in checks I had just written.** `M13` (climb pays a
sweetener on top of the target) and `M14` (climb resolves kinder than the number shown) both stayed
GREEN through every property. M13 survived even the first fix, because the check read
`history.bankAfter` — a row written BEFORE the assignment, recording the *intended* target. **The
record agreed with itself while the object had drifted.** Assert on the live object, not on the log.

**21. A green gate answers its own question, not the question.** `_qa-cloudcover` was 100% while the
outcome leaked anyway: the offer plaque is a sibling painted above the cloud, and its text flipped to
"FOX" ~270ms before the cloud cleared. The gate measures the CREW's rect; the leak was in a different
element. Only a real mid-beat render showed it. **Enumerate every element that changes on outcome and
ask of each whether the cover is above or below it.**

**22. "Raise its z-index" cannot cross a stacking context.** `.crew` has a z-index and an animated
transform, so it is its own stacking context and the hole's rim — a later sibling — painted over
everything inside it at any inner z-index. The fix was making the plaque a SIBLING, after which
plain sibling ordering (pit 0, crew 1, lip 2, plaque 3) is enough. Related: `display:flex` beats the
UA's `[hidden]{display:none}`, so the ENTER button stayed on screen through the whole climb.

**23. Two browser traps that silently disarm pixel instruments.** `page.setContent` leaves the page
on an `about:blank` origin which cannot load `file://` subresources — every tile comes back a broken
image on a sheet that otherwise builds fine (so the sheet builder now FAILS LOUDLY if any image did
not decode). And a `file://` image **taints the canvas**, killing every `getImageData` with a
SecurityError — feed bitmaps in as **data: URIs**.

**24. Reusing an existing CSS class name silently restyled another part of the page.** The offer
readout's second line was called `.sub`; `.sub` was already the page header's subtitle, so the header
quietly turned monospace and nobody would have filed it. **Grep for a class name before introducing
it.**

# WHAT WAS DONE, AND WHAT IT TAUGHT

## The session in order (2026-08-16)

1. **Built the money frame from nothing** on Tim's instruction *"let's first build the frame then
   we do the art"* — `js/math.js` (pure BigInt engine), `js/round.js` (the dealer), a playable
   greybox, and three gates. Design settled: Mines-shaped, cash-out anytime, the fox is the bust.
2. **Art direction round 1 — I got the reference wrong.** Tim asked for "the cartoon-ish storm
   where you see clouds and stars swirl". I generated three *weather* storms. His correction was
   two words long and changed the asset's job entirely: **"fight cloud this is what i mean."**
3. **Built the fight cloud** — 5 keyed frames in plush felt/wool, matching his toys' material,
   wired into the whack beat with a fourth gate proving it covers the swap.
4. **Made the handoff self-contained** after Tim pointed out it depended on another game's brief.
5. **Submitted the six crew plates. They died in the queue** (paid, never delivered).

## Learnings — read these before you trust any measurement

**1. Two words of user correction beat an hour of my inference.** "Fight cloud" was not a note on
the storm; it replaced a *backdrop* with a *mechanism*. A weather storm sits behind the board and
does nothing. A brawl cloud goes over a hole and lets a sprite be swapped underneath it — which is
what makes the swoob→fox transformation free, morph-free and unbreakable at 60fps. **When Tim
corrects a reference, re-ask what job the asset is doing; do not just restyle it.**

**2. The generated art will spoil its own reveal if you let it.** The flat-cartoon fight cloud came
back with an **orange fox arm and a brown boot** sticking out of the puff. That cloud plays over a
hole *before* the reveal, so it was telling the player the answer. My prompt had banned "no tail";
it had not banned *colour*. **Ban by colour and by identifying feature, not by naming body parts.**

**3. Every instrument in this session lied at least once, and the control always caught it.**
- The cloud-coverage gate reported 19.7% then 3.3% on art that measures 100% — **and its control
  fell from 31.6% to 0.0%.** The art had not changed, so the instrument had. Cause: the crew's rect
  and the cloud's rect were captured at different moments; viewport-relative rects only compare if
  nothing moved in between.
- The same gate earlier produced two *impossible* rows — a bigger cloud covering less — because the
  idle timer re-dealt the board and detached the element being measured.
- The RTP harness **failed a correct game three separate ways**: an interval too wide to resolve
  anything (verdict flipped with N), an interval suspiciously *narrow* because the 1-in-5208 tail
  was missing from the sample, and a float accumulator that made a zero-variance policy report
  "DRIFT at 96.0000% ± 0.0000%".
> **The rule: when a control moves, the instrument moved — not the subject.** Give every gate a
> control that must come back with a known-*different* answer, print it every run, and treat any
> movement in it as an instrument bug before touching the art or the math.

**4. A green gate is worthless until you have shown what turns it red.** `validate.mjs` runs every
property against twelve deliberately broken engines. That mutation suite earned its keep on its
first run by finding three properties nothing was protecting — including **the house edge itself**
(every other check was relative to the start bank, so moving 0.96 → 0.97 stayed green), and a
"streams are separate" check that **passed a shared-stream engine** because it read the live RNG
objects after the constructor had already consumed from one. Any check added here should arrive
with the mutation that kills it.

**5. The account is shared, so balances lie.** Tim runs a second terminal against the same
Higgsfield account. Spend was reported wrong twice from balance deltas before that was known.
Attribute every charge by **model + timestamp** in `transactions`; the other terminal uses
`Seedream 4.5`, which this game has never called. A long queue stall is probably contention — and
if jobs are already paid for, **record the ids and stop polling** rather than resubmit and pay
twice.

**6. Recorded constants go stale — re-derive them.** A sibling game's notes recorded only four
text-to-image models; there are now dozens, at different prices. The `higgsfield-generation` skill
still says the CLI cannot upload local files; it can (`media_upload` → presigned URL → PUT → 
`media_confirm`), and that is the only way to anchor on Tim's own characters.

## Learnings — session 2 (2026-08-17), the crew

**7. Six plates do not share a camera because the prompt asked them to.** Measured on the keyed
set, the subject box spanned 63.7%..86.2% of the canvas — a **1.35x spread** — even though every
prompt carried the same FRAMING sentence and the fox's said "identical camera, identical distance
and identical scale". Prompt language is a request; the pixels are the fact. The fix is a local
normalisation pass (`art/_normalize-plates.mjs`), and the anchor matters: **normalise on the
SWEATER BAND, not the bounding box.** Every member of the cast wears the same knit sweater, so its
width is a direct read of camera distance. Normalising on the bounding box instead would shrink
the rabbit for having ears and the gecko for raising its hands — making the actual bodies different
sizes in order to make the boxes equal. After the pass: width spread **1.12x**, sweater band 58% on
all six. The residual 1.26x height spread is *correct* — a rabbit really is taller than a panda.

**8. Reusing an existing CSS class name silently restyled another part of the page.** The offer
readout's second line was called `.sub`. `.sub` was already the page header's subtitle, and the
new rule won on specificity order — the header quietly turned monospace and nobody would have
filed it as a bug. Renamed `.offerline`. **Grep for a class name before you introduce it.**

**9. "Raise its z-index" cannot cross a stacking context, and this build hit it head-on.** The
offer plaque started as a child of `.crew`. `.crew` carries a z-index *and* an animated transform,
so it is its own stacking context: every z-index inside it collapses into `.crew`'s own, and the
hole's rim — a later sibling at z-index 2 — painted straight over the readout no matter how high
the inner value went. The fix is not a bigger number, it is **making the plaque a SIBLING**, after
which plain sibling z-indices (pit 0, crew 1, lip 2, plaque 3) are enough and honest.

**10. A contact sheet built with `setContent` renders six broken-image icons.** `page.setContent`
leaves the page on an `about:blank` origin, which may not load `file://` subresources. Write the
HTML into the image folder and `page.goto` it so the page and the images share an origin. The
sheet builder now also **fails loudly** if any image did not decode — a sheet of blank tiles
otherwise screenshots perfectly and reads as "the art came back empty".

**11. A `file://` image taints the canvas and kills every `getImageData` instrument.** The plate
measurer died with a SecurityError on its first run. Feed bitmaps in as **data: URIs** — same
origin by definition. (The same trick is why this export's other game renders its coin sheet from
a data URI.)

**12. Measure with the right instrument or do not report the number.** The first framing pass ran
in `bg` mode — "subject = anything differing from the corner pixel" — against plates whose
backdrop is a *graded* studio sweep. It cheerfully reported every plate at 100.0% width and 51-87%
ink: it was measuring the gradient. Those numbers were discarded rather than reported. The real
measurement needed alpha, which meant keying first.

**13a. The readout announced the outcome in words before the cloud cleared — and only a real
render showed it.** The offer plaque is a sibling painted above `.crew`, and the fox swap used to
flip its text to "FOX" inside the under-cover callback. But the plaque is not under the cover, so
for ~270ms the word FOX sat legibly on screen while the fight cloud was still playing. Every gate
was green: `_qa-cloudcover.mjs` asks whether the *crew's rectangle* is under cloud ink, and it
was — the leak was in a different element the gate does not look at. **A gate answers its own
question, not the question.** Two fixes, deliberately belt-and-braces for a correctness property:
the crew layer is lifted above the plaque while the cloud plays (`.hole.bonked .crew`), and the
plaque now turns over in `onDone` — the frame the cloud clears — instead of at the swap. Only what
is genuinely underneath the cover may change under the cover.

**13. When the control moves, ask whether the SUBJECT moved first.** Session 1's rule is "a moving
control means the instrument moved". Session 2 hit the honest exception: the cloud-coverage control
went 31.4% → 36.8% when the crew art landed. That was not drift — the control is a ratio against
the crew's rect, and the crew's rect genuinely changed (102x136 → 124x143) when blobs became
plates. The rule survives with a clause: **a moving control means the instrument moved, UNLESS you
changed the subject's geometry — in which case say so and show the new geometry.**

---

## What the game is

Tim's brief, verbatim in shape: *"you drop your stake and there are multiple holes where a
character can pop up, hitting them gets you a multiplier, but sometimes instead of a multiplier
the character explodes or busts, or you can skip the character and wait for the next one — it's
the same concept as mines basically."*

So: **Mines, but the tile chooses you.** Nine holes. Each beat, three of the crew pop up. Each
one wears the multiplier you land on if you whack it clean, and the odds printed under it. You
whack one, or you skip the whole menu and wait for the next crew, or you collect. A whack either
pays or the sweater comes off and it was never a swoob.

The reason it beats Mines as a product: in Mines you choose your volatility **once**, at the
start, by setting the mine count. Here you choose it **every single beat**, and the choice is
physically in front of you as three different animals wearing three different numbers.

---

## The one load-bearing idea — read this before changing any number

Your bank `B` is an integer in **centi-multipliers** (1 = 0.01×). It starts at **96** (0.96×).
A crew member offers an integer target `T > B`. The chance the whack is clean is **derived** from
that target and from nothing else:

```
P(clean) = B / T          →   EV after the whack = (B/T)·T + (1−B/T)·0 = B
```

The bank is therefore a **martingale**, and every action preserves it — whack, skip, collect.
By optional stopping, **every** policy returns exactly 96.000000%: cautious, greedy, adaptive,
randomised, or a bot that knows the seed's future. There is no +EV line of play, which is what
makes the game non-skill-based *by construction* rather than by tuning.

The single most legible statement of the whole game, and it is exactly true:

> **The chance of the bank ever reaching any multiplier X is 0.96 ÷ X — whatever route you take.**

Reaching the 5000.00× cap is therefore 96/500000 = **1 in 5208**, identically whether you get
there in 3 MAD whacks or 113 SAFE ones. `math-check.mjs` prints that table.

### Why the unit is 1/100 and not basis points

The usual choice for a money ladder is basis points (1e-4) with a 2-decimal display, which means
the displayed number is a rounded view of the real one. That is fine when the number is only shown
after the fact — but here the target is **printed on the character's chest before you commit**, so
a displayed number that is not the number the engine resolved on would be a defect class by
construction. At 1/100, every on-screen multiplier *is* the integer that was priced.
`validate.mjs` round-trips the displayed string back to the BigInt and requires equality.

### Where the rounding is

`offerTarget()` floors when it scales the bank by a tier's nominal step — but that floor happens
**upstream of the probability**, and whatever integer `T` comes out, the chance is then *defined*
as `B/T`. The floor moves the offer, never the edge.

The failure mode this avoids: flooring a ladder whose probabilities were fixed *independently* of
it. That leaves a per-rung deficit that varies by rung, which makes realised RTP weakly
strategy-dependent — survivable in a forced-completion game, fatal in a cash-out-anytime game like
this one. Deriving the chance from whatever integer the floor produced removes it entirely. The
only other rounding in the money path is the single house-favoured truncation at settlement.

---

## The menu, from the start bank

| tier | you land on | clean whack | it is a fox | as a fraction |
|---|---|---|---|---|
| SAFE | 1.03× | 93.20% | 6.80% | 96/103 |
| STEADY | 1.24× | 77.42% | 22.58% | 96/124 |
| BOLD | 1.92× | 50.00% | 50.00% | 96/192 |
| WILD | 4.80× | 20.00% | 80.00% | 96/480 |
| MAD | 24.00× | 4.00% | 96.00% | 96/2400 |

A beat deals **three distinct tiers**, and is guaranteed to contain at least one of SAFE/STEADY
so a cautious player always has a move. **The tier weights, the hole count and the offers per
beat are pure feel — they cannot move RTP**, and `validate.mjs` proves it by flattening every
weight to 1, resizing the board to 4/9/16 holes and re-deriving the odds over 39k whacks.

What "just keep nudging" costs (all-SAFE route):

| whacks | bank | still alive |
|---|---|---|
| 1 | 1.03× | 93.20% |
| 10 | 1.99× | 48.24% |
| 20 | 4.21× | 22.80% |
| 30 | 9.03× | 10.63% |
| 45 | 28.55× | 3.36% |
| 60 | 90.46× | 1.06% |

---

## Rules that fall out of the math

- **The hammer picks the target; it does not compute the outcome.** There is no timing, no aim, no
  reflex — the whack is a choice of WHICH, never a test of HOW WELL. The moment any input quality
  changes a probability, RTP becomes skill-dependent and the game is uncertifiable.
- **Skipping is free and reveals nothing.** It consumes no resolution draw — asserted in the gate,
  because a skip that touched the resolver would leak.
- **Two independent RNG streams**, offers and resolution, seeded apart and both published on the
  round. What you are offered can carry no information about whether it is a fox.
- **Idle must never hold the money.** A beat left alone for 25s ducks by itself (a free skip);
  three of those force a **collect**, not a hold. A player who walks away gets paid what they had;
  the game never sits on a live stake waiting.
- **The cap force-collects at exactly 5000.00×.**
- **RG-C5**: every presentation timing is a module constant. Nothing scales with the bank, the
  streak, the session or the stake — the bonk is the same bonk at 0.96× and at 5000×. The only
  thing allowed to differ by outcome is *which* beat plays (clean vs fox), because that is a
  published property of the whack the player chose.
- **No autoplay.**

---

## The cast, and what a bust is

`characterpacman/` holds **15 distinct animals in one uniform** — orange beanie, orange shades,
white SWOOBZ sweater, orange-and-white sneakers. Blue bird · white rabbit · polar bear cub ·
gecko · blue monster · three fuzzballs (pale blue, black, teal) · four cats (orange tabby, brown
tabby, grey tabby, bengal) · panda · black-and-white bear — **and a fox**.

**SETTLED 2026-08-17 — the fox IS the bust.** You whack a swoob, the sweater splits, and it was a
fox wearing it. That reveal does two things at once: it explains why your own crew "explodes" when
you hit them, and it makes the name a double meaning — a mole is also an infiltrator. The fox was
already in Tim's cast, so it cost no new species.

**Also settled the same day: the bust must not look like any crew member.** BOLD was the orange
tabby, and an orange tabby becoming an orange fox is the weakest of the five reveals at ~100px —
same hue, same white sweater, similar silhouette. BOLD is now the **black fuzzball**, which gives
the largest value and silhouette change against a bright orange fox. Generalised: **when picking a
species for a tier, check it against the BUST, not just against the other tiers.**

**This must never be predictable from the pop-up.** The species/colour may encode the TIER (how
big the jump is) but never whether it is a fox, or the outcome would be known before commit and
the game would collapse.

---

## ART — started 2026-08-16. The FIGHT CLOUD exists and is wired.

Tim's direction, in his words: *"how the character turns into a fox character, maybe add the
cartoon-ish storm where you see clouds and stars swirl"* — then, on seeing weather storms come
back, the correction that settled it: **"fight cloud this is what i mean."** The classic cartoon
brawl puffball, not weather.

That correction is the best thing in the art so far, because the fight cloud is not decoration —
**it is the mechanism.** It is the cover for the swap: the crew member under it is replaced while
the cloud is at full opacity, so a swoob becomes a fox with no morph to generate and nothing to
go wrong at 60fps.

### Two laws this effect must never break

1. **The cloud plays IDENTICALLY on a clean whack and on a fox.** Same frames, same holds, same
   scales. The moment any part of the presentation differs by outcome, an expert reads the result
   before the reveal and the tension is gone. Only what is UNDERNEATH may differ. The general form
   of this rule: *everything the player can see before the reveal must be identical across
   outcomes* — it applies to any future effect on this game, not just the cloud.
2. **No cloud frame may contain a coloured limb.** The flat-cartoon candidate came back with an
   orange fox arm and a brown boot sticking out of the puff — which would tell the player it is a
   fox *before* the reveal. Every limb in the shipped plates is grey or cream, and the prompt now
   bans colour explicitly, not just "no tail".

### The beat (js/game.js, module consts, RG-C5 clean)

| frame | file | hold | scale | |
|---|---|---|---|---|
| 0 | cloud-0-impact | 70ms | 0.55 | the puff, crew still visible |
| 1 | cloud-1-boilA | 80ms | 1.00 | |
| 2 | cloud-2-boilB | 80ms | 1.14 | **the swap happens here, under full cover** |
| 3 | cloud-3-boilC | 80ms | 1.06 | |
| 4 | cloud-4-clear | 110ms | 1.34 | fades out, reveal underneath |

~420ms total. The cloud is a child of `.crew`, **not** the cell — the crew is taller than its cell
and sits at the cell's bottom, so a cell-relative position left the legs outside the cloud.

### Coverage is a correctness property, and it has a gate

`node _qa-cloudcover.mjs` measures INK, not bounding boxes: it freezes the swap frame on a live
crew, reads it back through a canvas, and requires every point of the crew's rectangle to sit under
alpha >= 200. Bounding boxes are not enough — the PNG is ~20% transparent padding, so a box that
contains the crew can still leave it showing through.

Tuning it found a real defect: at the first-guess geometry (240% / top 50%) the swap frame covered
99.4% of the crew and **the worst row was 86.5% — the top row, i.e. the ears**, which is exactly
where a rabbit becoming a fox would show. Measured settings are **265% / top 46%**, every row 100%.

**The control is the point.** The same measurement runs on the small impact frame, which must come
back UNCOVERED (~31%). A coverage test that says 100% for everything is looking at nothing.

**This gate lied twice before it was trustworthy. Both times the control gave it away.**

1. During tuning it produced two impossible rows — a *bigger* cloud covering *less*. That was the
   idle timer re-dealing the board and detaching the crew being measured.
2. Run straight after `rtp.mjs`, it reported 19.7% and 3.3% coverage on art that measures 100%,
   degrading sample by sample — **and its control fell from 31.6% to 0.0%.** The art had not
   changed, so the instrument had. Cause: the crew's rect and the cloud's rect were captured at
   different moments, and viewport-relative rects are only comparable if nothing moved in between.
   Both are now read back to back in the same frame. (`img.decode()` instead of `onload` went in
   at the same time — correct on its own merits, but it was not the bug.)

**The rule this leaves: when a control moves, the instrument moved, not the subject.** If this gate
ever reports non-monotonic coverage or a control outside ~31%, suspect the instrument first.

### What exists

```
assets/cloud-{0-impact,1-boilA,2-boilB,3-boilC,4-clear}.png   512x512 keyed, ~1.3 MB total
art/fightcloud/     the 2048px masters + keyed/ + _sheet.png + _proof.png
art/storm/          the three rejected weather storms + _sheet.png
```

`art/fightcloud/_proof.png` is the matte proof — every frame over dark, light AND magenta. No
halo, no leaked indigo, no fringe. Mattes came from `image_background_remover` at 1 cr each, which
beats hand-keying because every edge here is wool fuzz.

### Generation facts for WACKER MOLE — measured 2026-08-16, trust nothing older

Everything in this section was re-derived this session with `get_cost` preflights against this
account. **Do not carry generation constants in from any other game's notes** — they go stale
fast (models get added, prices move) and a stale constant is worse than no constant.

| what it costs | model | credits |
|---|---|---|
| still, 2k | `nano_banana_2` | **2** |
| still, 2k, with `remove_bg` | `seedream_v5_pro` | **3** (same price with or without the cutout) |
| cut a background off an existing image | `image_background_remover` | **1** |
| clip, 5s 720p fast | `seedance_2_0` | **17.5** |

- `unlim.available` is **false** on this account, so **every MCP generation bills credits.**
  The browser-Unlimited path is still free for stills if a run needs to cost nothing.
- **Credits are human-gated.** Show Tim the list and the number, get a yes, then spend.
- **The CLI CAN upload local files** — `media_upload` returns presigned URLs and you PUT the bytes
  yourself with curl, then `media_confirm`. (The `higgsfield-generation` skill says it cannot;
  that line is stale. This is the only way to anchor on art Tim has on disk.)
- `image_background_remover` **requires a `prompt`** even though it ignores it — the batch call
  fails with "prompt is required" otherwise.

**The cast is uploaded and anchorable.** Six of Tim's photos from `characterpacman/` are in
Higgsfield storage, confirmed, so crew plates can be generated from his ACTUAL characters rather
than lookalikes:

| character | media_id |
|---|---|
| FOX (the bust) | `ea5a46f6-534f-4b49-8396-197ce8295f76` |
| white rabbit | `0db1a27b-80eb-4406-8d1f-fcb9a572c366` |
| gecko | `a77e8c61-0aea-4590-b15e-e4d52b7d6734` |
| blue monster | `d031c51a-79ea-4c11-ab7e-02341c52b065` |
| orange tabby | `48892e18-8cc8-45a4-9067-a71b3513d2b8` |
| panda | `c66cc775-a7ce-4745-8b2e-aabfab42e48f` |

### Credits — 67 spent on this game (43 in session 1, 24 in session 2)

| what | time (UTC) | model | n | cr |
|---|---|---|---|---|
| weather storms (rejected — wrong reference) | 08-16 19:33:53 | nano_banana_2 2k | 3 | 6 |
| fight clouds, first pass | 08-16 19:39:34 | nano_banana_2 2k | 4 | 8 |
| impact re-roll + 2 boil frames | 08-16 19:41:12 | nano_banana_2 2k | 3 | 6 |
| the five keyed mattes | 08-16 19:42:38 | image_background_remover | 5 | 5 |
| crew plates + the fox (STALLED, never delivered) | 08-16 20:44:14 | seedream_v5_pro 2k + remove_bg | 6 | 18 |
| **crew plates, first pass** | 08-16 23:04:52 | nano_banana_2 2k | 6 | 12 |
| **keyed rabbit / panda / fox** | 08-16 23:09:20 | image_background_remover | 3 | 3 |
| **re-rolls: black fuzzball, gecko, monster** | 08-16 23:22:13 | nano_banana_2 2k | 3 | 6 |
| **keyed those three** | 08-16 23:23:12 | image_background_remover | 3 | 3 |

| **style templates (5 looks, one rabbit)** | 08-17 00:49 | nano_banana_2 2k | 4 | 8 |
| **16-bit cast, first pass** | 08-17 00:58 | nano_banana_2 2k | 6 | 12 |
| **rooftop backdrops (comic + pixel)** | 08-17 01:03 | nano_banana_2 2k 16:9 | 2 | 4 |
| **re-rolls: rabbit + blackfuzz** | 08-17 01:10 | nano_banana_2 2k | 2 | 4 |
| **pixel fight cloud, 5 frames** | 08-17 11:27 | nano_banana_2 2k | 5 | 10 |

Session 2 was authorised in two steps (18 cr, then up to 9) and spent 24 of 27. **Session 3 spent 38**
across five approved batches. **Total on this game: 105 cr.**

Every line was verified by ATTRIBUTION (model + timestamp in `transactions`), never by a balance
delta. **Session 3 needed ZERO background-removal credits** — the flat-teal prompt trick means every
plate keys locally for free (learning 15), which saved ~11 cr against the session-2 approach.

> **`nano_banana_2` jobs report back as `nano_banana_flash`.** The submission says `nano_banana_2`,
> `job_status` and `jobs_wait` return `"model":"nano_banana_flash"`, and the billing line says
> `Nano Banana 2` at the quoted 2 cr. That is a serving-side name, not a substitution and not an
> overcharge. Do not "fix" it and do not re-submit thinking the model was ignored.

> ### ⚠ THE ACCOUNT IS SHARED. NEVER DERIVE SPEND FROM THE BALANCE.
>
> **A second terminal runs Higgsfield against this same account concurrently** (Tim, confirmed
> 2026-08-16). Two consequences, both of which bit this session:
>
> 1. **Balance deltas are meaningless as a measure of your own spend.** This file twice recorded a
>    wrong figure derived that way — first 26 (a foreign 1-cr charge landed between two of my
>    batches), then "31 + 6 unaccounted" (I attributed a foreign five-charge batch to my own
>    background removals, which had actually billed an hour earlier under a different model name).
>    The real number is 43, and it only became visible by attribution.
> 2. **A long queue stall is probably contention, not a bug.** The six crew plates sat
>    `in_progress` for ~20 minutes against a documented 10-20s. Nothing was wrong with the request.
>
> **Attribute by MODEL + TIMESTAMP from `transactions`.** As of this session the other terminal is
> using **Seedream 4.5**, which this game has never called once — so any `Seedream 4.5` line is
> not ours. Match each of your own batches to its submission time; they land in the log within a
> second of each other and are unmistakable.

### The six dead crew plates — CLOSED

Confirmed dead on 2026-08-17: all six were still `in_progress` ~13 h after submission. 18 cr paid
for nothing. They were replaced on `nano_banana_2` + `image_background_remover` at 3 cr per plate,
and that route completed all six in under 15 seconds. The dead ids, kept only so nobody re-polls
them: `c484066e` · `c4f3d8fe` · `890095e2` · `12ad02cb` · `2473dd06` · `e2cd19b2`.

### THE CREW — what shipped, and the laws it must keep

Six plates, keyed, all on one camera. NOTE: these are the SUPERSEDED PLUSH plates (379x437),
now living in `art/crew/keyed/`. The shipped 16-bit set is 97x88 — see the session-3 section.

| tier | file | source photo |
|---|---|---|
| SAFE | `crew-safe-rabbit.png` | white rabbit |
| STEADY | `crew-steady-panda.png` | panda |
| BOLD | `crew-bold-blackfuzz.png` | black fuzzball — **uploaded 08-17**, media `b25a40cd-d433-4999-8765-29a5cae8e58a` |
| WILD | `crew-wild-gecko.png` | gecko |
| MAD | `crew-mad-monster.png` | blue monster |
| bust | `crew-bust-fox.png` | the fox |

Three laws, all of which have already been broken once and caught:

1. **One camera.** Enforced by `art/_normalize-plates.mjs`, verified by `art/_measure-plates.mjs`.
   The fox replaces a crew member under the cloud; different framing = a visible pop.
2. **The uniform is WHITE.** The first monster came back in a *blue* sweater because its prompt
   said "the same knit SWOOBZ sweater" while the other five said "the same **white** knit". One
   missing adjective broke the cast's only shared costume. Every prompt now says white and bans
   the coloured alternative explicitly.
3. **Nothing but the character.** The first gecko came back sitting in a mound of soil with roots,
   despite "no ground, no hole, no dirt" — the keyer would have cut that dirt into its silhouette
   and carried it into a CSS hole that has its own. The negative now lists soil, earth, mound,
   roots, clumps, debris, sand, gravel and dust separately.

### ⚠ THE SECTIONS BELOW DESCRIBE THE SUPERSEDED PLUSH BUILD

Everything from here to the folder map was written in sessions 1–2 and describes the **photographic
plush** art direction. It is kept because the LAWS in it still bind (cover in ink, no coloured limb,
one camera, the coverage gate's own failure history) and because the plush cast is recoverable. But
the shipped art is 16-bit — trust the SESSION 3 section at the top of this file over anything here
about what the art looks like.

### Art NOT started

The board (dirt + holes), the backdrop, sound, and every clip. On the backdrop: of the three
weather storms, [2] painted was the only usable full-bleed sky and its vortex sits dead centre
where the board goes — regenerate with the swirl pushed off-centre if it gets used at all.
[3] plush was the right *material* but is an object on a backdrop, not a sky.

---

## What is in this folder

```
wacker-mole/
  HANDOFF.md         this file
  index.html         the greybox — open it, it plays
  styles.css         greybox styling. NOT an art decision; replaced when art lands
  js/math.js         MONEY ENGINE. pure, BigInt, no DOM, load-time self-check
  js/round.js        the dealer + round state machine. pure, no DOM
  js/audio.js        SOUND. pure WebAudio synthesis, frozen window.WackerAudio,
                     no fetch/no assets. whack() is arity 0 BY LAW — see session 4
  js/game.js         DOM shell (also hosts window.WackerBurst, the comic impact
                     burst, as its own outcome-blind IIFE). Owns nothing that
                     decides money
  math-check.mjs     the readable one — prints the design tables       (node math-check.mjs)
  validate.mjs       the gate — 25 properties + 16 mutations           (node validate.mjs)
  rtp.mjs            RTP evidence — exhaustive + analytic + MC         (node rtp.mjs 300000)
  _qa-cloudcover.mjs does the fight cloud hide the swap (ink, + control) (node _qa-cloudcover.mjs)
  _qa-outcomeleak.mjs  NOTHING visible may change while the cover is up,
                     + the aria-label conceals what the plaque conceals,
                     + an injected-leak control that must fire    (node _qa-outcomeleak.mjs)
  art/_qa-pixelgrid.mjs  is every asset on ONE pixel grid       (node art/_qa-pixelgrid.mjs)
  rtp-300k.log       the 300k run this session
  serve.mjs          static server                                     (node serve.mjs 5320)
  assets/            SHIPPING art. Everything here is on ONE 1.5px grid — see _qa-pixelgrid.
    crew-*.png (6, 97x88)   rooftop.png (1232x688)   cloud-*.png (5, 255x255)
    hole-back.png / hole-front.png (105x50)          swoobz-arcade-style-guide_3.html
  art/               masters, sheets, proofs, and the pipelines that make assets/

  art/_sheet.mjs            contact sheet builder   <dir> <out.png> [cols] [bg|checker]
  art/_measure-plates.mjs   subject-box measurer    <dir> [alpha|bg]
  art/_pixel-pipeline.mjs   PIXEL CAST: crop -> flood-key -> one-camera normalise -> assets/
  art/_cloud-pipeline.mjs   CLOUD: key + WARM-PIXEL AUDIT (fox-tell guard) -> assets/
  art/_make-hole.mjs        draws the two hole sprites procedurally on a 105x50 grid
  art/_conform-grid.mjs     puts every asset on one logical grid  [targetBlockPx, default 1.5]
  art/_qa-pixelgrid.mjs     THE COHESION GATE — is the art actually one grid?
  art/_comicify.mjs         comic-ink treatment of keyed plates (unused; the comic option lost)
  art/_normalize-plates.mjs the plush cast's one-camera pass (superseded by _pixel-pipeline)

  art/crew/pixel-raw/   the six 2k pixel renders the pipeline reads
  art/crew/raw/ raw2/ keyed/   the PLUSH cast (superseded, kept — see below)
  art/cloudpx/raw/      the five 2k cloud renders
  art/backdrop/         rooftop-comic.png + rooftop-pixel.png (the pixel one shipped)
  art/styles/           the 5 style templates Tim chose from
  art/pre-grid/         every asset as it was BEFORE _conform-grid — re-run it to retune
  art/fightcloud/ storm/  session-1 plush cloud masters + the rejected weather storms
```

**The plush cast is superseded, not deleted.** `art/crew/keyed/` still holds the six photographic
plush plates from session 2 and they are genuinely good — if the 16-bit direction is ever reversed,
`art/_normalize-plates.mjs` regenerates the shipping set from them in one command. 24 credits of
work; do not throw it away.

`art/_sheet.mjs` with `checker` as the bg is how you tell a real cutout from a white background
baked in — they look identical on white. `_norm-proof.png` is that proof for the shipped crew.

**Regenerating the crew:** run `_normalize-plates.mjs` over `art/crew/keyed/` — never hand-edit a
plate in `assets/`. The plates are only interchangeable under the cloud because one script put them
all on one camera; an edited plate silently leaves that set.

---

## The gates — and what they cannot see

All six pass (a sixth was added in session 4):

```
node math-check.mjs && node validate.mjs && node rtp.mjs 300000 \
  && node _qa-cloudcover.mjs && node art/_qa-pixelgrid.mjs && node _qa-outcomeleak.mjs
```

| gate | what it proves | what it is BLIND to |
|---|---|---|
| `math-check` | the design tables, readably | nothing is asserted — it prints |
| `validate` | 25 properties, **16/16 mutations** | anything not expressed as a property |
| `rtp 300000` | exhaustive + analytic + 11 policies | the MEAN is weak on rare-tail policies (see learning 19) |
| `_qa-cloudcover` | the cloud covers the crew in INK | **anything outside the CREW's rect.** It was 100% green through all THREE early-announcement leaks (learnings 21, 13a, and session 4's six-channel `syncMeters` leak) |
| `art/_qa-pixelgrid` | every asset is on one grid | whether the art is any GOOD; it measures cohesion only |
| `_qa-outcomeleak` | **nothing visible changes while the cover is up**, whole-page digest, + the accessible label conceals what the plaque conceals | anything that leaks WITHOUT changing text — a colour, a position, a sound. It reads text, not pixels |

**The `_qa-cloudcover` control reads 38.2%, not the "~31%" this file used to claim** (the comment in
`styles.css` said "~53%", so the two records already disagreed with each other). 38.2% was measured
on the untouched session-3 build at the very start of session 4, before any edit — it is stale
documentation, not drift. Nothing in the presentation passes can move it: that gate never whacks and
the crew's rect is untouched at 145x131.

**THE TWO NEWEST GATES, added session 3:**

`art/_qa-pixelgrid.mjs` fails if the spread in screen-pixels-per-source-pixel exceeds 1.08×.
Currently 1.01×. Any new asset must be run through `art/_conform-grid.mjs` or it will fail this.

The climb's four properties in `validate.mjs` are worth knowing by name, because each arrived with
the mutation that kills it: *a climb pop is priced exactly like any other whack* (exhaustive, every
draw enumerated) · *entering consumes no resolution draw* · *the climb cannot pay out value that was
not wagered* · *every whack lands on the number it printed, climb included* (this one reads the LIVE
bank, not the history row — see learning 20) · *the unlock is a bank threshold, not a streak*.

**validate.mjs — 25 properties, 16/16 mutations caught.** Part 2 runs every property against
deliberately broken copies of the engine; each of twelve plausible one-line edits must turn the
gate red. **Any check added here should arrive with the mutation that kills it, or it is
decoration** — a gate is worthless until you have shown what makes it go red, and a passing gate
that is blind to its own subject is worse than no gate, because it is trusted.

That self-test earned its keep immediately — it found three properties nothing was protecting:

- the house edge itself. Every other check was *relative* to the start bank, so moving it to 0.97
  (a 97% game) stayed green. There is now a check that asserts 0.96 **in money**, by enumerating
  every draw and summing settled payouts.
- the minimum-rung guard, which today's five tiers never reach (dead until someone adds a gentler
  tier or lowers the start bank). Now exercised with a synthetic +1% tier.
- **the stream-separation check was itself blind.** It compared the two live RNG objects — but the
  constructor deals a beat before anyone can look, so `rngOffers` has already advanced and the
  states differ *even when the two are the same stream*. It passed a shared-stream engine. Fixed
  by publishing both stream seeds on the round and testing those.

**rtp.mjs — and the honest limit.** The realised-RTP mean is a **weak** instrument for a policy
whose payout mass sits in a rare tail. "Only whacks when MAD is up" pays 0.96 with almost all of
it carried by a 1-in-5208 cap hit; at 20k rounds a sample easily contains zero of them, and then
the *sample* standard error is tiny for exactly the reason the mean is wrong. The first version of
this harness reported DRIFT on a correct game. A gate that cries wolf is worse than no gate.

So the sharp evidence is **not** the mean:

| section | what it proves | strength |
|---|---|---|
| A exhaustive | every draw in [0,T) enumerated; survivors == bank | exact, no sampling |
| B analytic | P(reach X) = B0/X on 16,920 routes, integer cross-multiplication | exact |
| C1 calibration | 12.5M pooled whacks: published chance vs realised, all \|z\| ≤ 1.2 | sharp |
| C2 cap rate | never-collect policies have a known distribution → Poisson test | sharp |
| C3 realised RTP | readable, but a row only votes if the sample can support it | weak |
| C4 conservation | every unit paid traces to a terminal bank | exact |

**C3 gates a row only when the sample can support a verdict, and there are TWO ways it cannot** —
this was tuned after the harness failed a correct game twice:

- *too wide*: the coin-flip policy read 76.5% ±24.7 at N=20k (pass), 75.5% ±17.4 at 30k (**fail**),
  89.4% ±14.6 at 300k (pass). Nothing changed but N. An interval that cannot tell 96% from 76%
  must not be allowed to fail the build. Caught by `3·SE > 5pp`.
- *too narrow, for the wrong reason*: "only whacks when MAD is up" reads 0.09% **±0.24** — a tiny
  interval around a badly wrong mean, because ~all of its EV rides on a 1-in-5208 cap hit that did
  not occur in the sample. The SE is small *because* the tail is missing. Caught by `tail-limited`
  (one round carrying >1/5 of the policy's whole payout).

A third failure was pure accumulator: the zero-variance policy ("20 skips then collect", every
round paying identically) reported **DRIFT at 96.0000% ± 0.0000%** at N=150k, because summing
150,000 copies of 0.96 in binary float drifts past the zero-variance tolerance. The money is now
accumulated in integer units. Verified stable at N = 20k / 50k / 150k / 300k.

300k rounds per policy, 11 adversarial policies, all inside their own interval. The tightest
rows: *never plays* = exactly 96.0000% ± 0, *nudge · collect at 2×* = 96.16% ± 0.59.

---

## Questions for Tim — do NOT assume the answer

1. ~~**Is the fox the bust?**~~ **ANSWERED 2026-08-17: YES.** The fox is the bust. Committed —
   the plate is generated, wired, and the swap has been seen working.
2. **Do the crew duck on a clock?** STILL OPEN, and now more interesting. Tim's refinement
   (08-17): crew that duck and **re-pop somewhere else**, so a ×24 never *leaves*, it just moves.
   That kills the "I missed it" feeling entirely and is the version to build if this happens.
   ONE HARD RULE if it does: **a target must never be both moving and clickable** — duck (become
   untappable) → travel underground → rise elsewhere. Otherwise you reintroduce, permanently, the
   wrong-hole mis-tap that was measured and fixed on 08-17 (a rising crew hangs up to 85.6px below
   its own cell). Also: relocation must be pure ambience — keep SKIP as the only way to get a NEW
   menu, or the offers drift away from the bank they were priced against.
3. ~~**Is whacking your own crew the right tone?**~~ **ANSWERED 2026-08-17: yes, you whack the
   crew, as built.** The alternative (crew hands the multiplier over, only the fox gets hit) was
   declined. This is why every crew prompt poses the character bursting up out of a hole.
4. **The tier spread** — SAFE ×1.08 through MAD ×25. Free to change, pure volatility, zero RTP
   risk. Is MAD mad enough? STILL OPEN.
5. **Max win 5000×** to match the rest of the export, or higher? STILL OPEN.
6. **The name.** `wacker-mole` is Tim's word. THE MOLE reads as the infiltrator pun. STILL OPEN.
7. **NEW — the beanie label.** Every generated plate renders the tiny woven label on the beanie as
   garbage text ("SOROBZ", "sween"). Tim's call 08-17 was to ignore the wordmark question at game
   size, and at ~100px this is genuinely invisible. It would matter if a plate is ever shown large
   (a paytable, a splash, a store listing). **NB the chest wordmark is NOT a defect** — the linked
   double-ring "SW⊙⊙BZ" is the real Swoobz mark and the plates reproduce it correctly. An earlier
   note in this file calling it garbled was wrong.

8. **NEW — does THE CLIMB read?** Tim's own words on first play: *"i dont understand what the bonus
   does"*. The copy was rewritten afterwards but never re-tested on anyone. This is question one for
   the next session and it is free to answer.
9. **NEW — is 2.00× the right unlock?** It is one constant (`BONUS_AT_CMUL` in `js/math.js`) and it
   sets how often the bonus fires: `96/threshold`. At 200 that is 48% of rounds, which is often. At
   300 it is 32%, at 400 it is 24%. Purely a feel dial — **changing it cannot move RTP**, which is
   the whole point of keying the trigger to the bank.
10. **NEW — nine pops, and a ~2× ceiling?** `BONUS_POPS` and `BONUS_STEP` are both free to change
   for the same reason. A shorter, wilder climb (fewer pops at a bigger step) is a completely
   different feel at identical EV.

11. **NEW — has anyone HEARD the sound?** No. Not one cue. Everything in §"THE SOUND" is a
   measurement. The klaxon is wired to MAD only on measured grounds (a beat contains WILD 47.6% of
   the time, MAD 19.6%) — widening it to WILD is one word in `RARE_TIERS`. And the ambient bed's
   whole design goal is "you won't notice it until you mute it", which cannot be settled any way but
   by ear. **This is question one for the next session.**

12. **NEW — the comic burst overlaps THE CLIMB meter** on a top-row whack, and covers the pops-left
   counter at the exact moment it changes (`6 POPS LEFT` renders as `…OPS LEFT`). The burst anchor is
   the style guide's own `left:58% / top:-4px` over-the-shoulder offset, and it was deliberately NOT
   clamped: the shipped, gated fight cloud already overhangs the board by 124px against the burst's
   100px, so clamping would be a taste change dressed as a fix. **Clip it to `#board`, re-anchor it,
   or leave it? Tim's call.**

13. **NEW — should the burst word be invariant per tier?** It is currently cycled through the §07
   word bank (`PLONK!` / `BONK!` / …). A fresh player expected the variation to MEAN something and
   went looking for a clean-vs-fox tell in it. There is none and there can never be one — the burst
   fires nine lines before the outcome exists, which is the law. So the options are: leave it, or
   pin one word per tier so nobody reads meaning into the variation. Binding it to the outcome is
   **not** an option.

14. **NEW — the result modal can cover the fox that got you.** Measured at ~97% of the right-middle
   hole; on one run the whacked fox was entirely behind the card. Same family as the death-beat
   problem in the sibling game. Offset the card away from the whacked hole, or hold it ~400ms while
   the fox is on show?

15. **NEW — "stop any time" points at TWO controls and the word "stop" is on neither**
   (`COLLECT — reveal it and cash out` and `STEP DOWN — leave the climb · keep your bank`). Proposed:
   `STOP & CASH OUT` and `STOP CLIMBING`. And nothing at the entry says entering **spends** the climb
   for the round — a player only learns it after it has cost them. Both are free copy changes.

## Not decided — do not assume

- Every art decision. The greybox palette is a neutral risk ramp so five tiers are told apart; it
  is not a colour direction and does not respect the Swoobz cyan economy.
- Wager sizes, currency, and whether there is any RGS. **There is still no RGS anywhere in this
  export** — the money core is local and certifiable, but nothing is wired to real money.
