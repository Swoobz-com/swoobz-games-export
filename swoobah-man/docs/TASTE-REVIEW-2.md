# TASTE REVIEW 2 — SWOOBAH MAN

**Reviewer:** `taste-guardian` (read-only) · **Date:** 2026-08-06
**Artifact:** frozen full-page captures at baseline commit `1a66d66`, three viewports ×
idle/live, plus measured layout (`shots-baseline-1a66d66/metrics.json`).
**Verdict:** **MIXED / REVISE_AND_RESUBMIT**

> Captured by the orchestrator. `taste-guardian` has no write tools — HANDOFF §5.4 records
> that a previous session lost its report exactly this way. This is the report.
>
> The reviewer was given ONLY the frozen PNGs and told not to read `styles.css`, `js/ui.js`
> or `js/game.js`, because a maker agent was editing those files concurrently. Every finding
> below is anchored in an image, not in a line number, and none of it went stale.

---

## ORCHESTRATOR NOTE — one load-bearing number in this report is wrong

Finding 2 states that the canvas scale is throttled by *"the stage's 418px height cap:
(418 − 32) × 3 / 288 = 4.02"*. **That is not what `resize()` computes.** The height budget
comes from the VIEWPORT, not from the stage:

```js
maxW = (stage.clientWidth - STAGE_PAD*2) * dpr;
maxH = Math.min(window.innerHeight * 0.76, 820) * dpr;
scale = Math.max(1, Math.floor(Math.min(maxW/224, maxH/288)));
```

The stage is 418px tall *because* the canvas is 384px tall — it is the consequence, not the
cause. Reading stage height as the constraint is precisely the chicken-and-egg the comment
above `resize()` warns about. Re-derived on the real formula:

| case | width headroom | height headroom | scale |
|---|---|---|---|
| Pixel 7 412×915, stage 380 (as measured) | 4.66 | 7.24 | **4** |
| Pixel 7 412×915, stage full-bleed 412 | **5.09** | 7.24 | **5** |
| iPhone 393×852, stage 361 (as measured) | 4.41 | 6.75 | **4** |
| iPhone 393×852, stage full-bleed 393 | 4.83 | 6.75 | **4** |

**WIDTH is the binding constraint, not height.** Height has 7.24 of headroom and is nowhere
near binding.

The reviewer's *conclusion* survives — going full-bleed does buy scale 5 and a 25% larger
maze — but for a different reason, and **only on Pixel-7-class widths (≥406 CSS px)**. On a
393px iPhone, full-bleed still floors to 4. Anyone implementing this must target the stage's
usable WIDTH, and must not expect the iPhone to improve.

Fit check at scale 5 on Pixel 7: header 89 + stage (480 canvas + 32 pad = 512) + d-pad 94 =
**695 of 915px** — maze and controls co-visible with 220px to spare.

---

## Slop taxonomy

| Category | Verdict | Evidence |
|---|---|---|
| 1. Particle slop | **FLAG** (not reject) | Six airborne motes in `pixel7-live`. Mechanic is legitimate value-transfer, not ambient drift. Body and rate are the problem. |
| 2. Generic theme labels | CLEAR | Theme is a specific mechanic, not a stock phrase. |
| 3. Clip-art / placeholder assemblage | **REJECT** | Hunter quintet, all shots. Same construction recoloured. |
| 4. "Add atmosphere" lazy pass | CLEAR | No fog, no mood vignette, no ambient glow anywhere. |
| 5. Rainbow chaos | **FLAG** | Canvas carries 8 hues; two hunter hues are off the locked map. |
| 6. Generic-AI telltales | **REJECT** | The HAUL gauge. |
| 7. Cyan economy | **FLAG** | Chassis is exactly AUTOMAT's 4 jobs. Canvas adds a declared 5th (GATE) + an undeclared 6th (the player). |
| 8. Mobile-failed | **REJECT** | 30% horizontal overflow, balance off-viewport, controls below the fold. |

---

## Findings, ranked by cost to the product

### 1. On a Pixel 7 the page is 30% wider than the phone; the balance is off-screen
**Class: broken, not taste.**

The document is **534 CSS px wide inside a 412px viewport**. Offenders: `#balance` /
`div.balance` / `div.k` over by 122px (111 live), `.rtp-badge` by 26px. `horizOverflow: true`
on all four mobile captures. The header card ends near x=395 and `1000.00` sits at x≈482-534
— **the balance is entirely outside the viewport**, and every card below renders with a
phantom right gutter so the whole page slides sideways under the thumb. Worse on iPhone
(141px over).

*Fix:* `min-width: 0` on the header's flex children; the balance block shrinks or wraps; the
RTP badge truncates or drops to a second line under 430px.

### 2. The game is the minority tenant of the phone
**Class: mobile-first failure (category 8).**

On 915px: header 89 + stage 418 + roughly **1,263px of dashboard**. The game gets 46% of the
screen. The d-pad sits **372-620px below the fold** (`dpadGapFromStage` 780 live / 1028 idle).
You cannot see the maze and touch the d-pad at once. *A control that is rendered and
unreachable is worse than one that is absent, because it advertises an interaction the player
cannot perform.*

*Fix:* the stage owns roughly the top 62% of the viewport at the largest integer scale that
fits; controls dock into the bottom safe area; the dashboard begins deliberately below the
fold as a second screen you consult **between** runs, not during them.
*(See orchestrator note — target stage WIDTH, not height.)*

### 3. The HAUL gauge is dead across the entire played range
**Class: AI slop. The reviewer rates this above the motes.**

The gauge is **linear to 5000×**. Between `0.00x` (idle) and `1.33x` (live) the needle rotates
maybe four or five degrees. A run reaching 5× — already a good run — moves it about ten degrees
out of roughly two hundred. **The second-largest object in the product does not visibly respond
to the only thing the player is doing.** At idle the needle already sits below its own zero.

It is also the "a general-purpose AI made this" element: the stock dashboard answer to "show a
multiplier" — speedometer arc, tick marks, needle, max label. Everything around it is authored;
this was *selected*. The `1.33x` numeral beside it is doing 100% of the real work.

*Fix, in preference order:* (a) put the gauge on a **log scale** so 1×-10× owns the first half
of the arc — the needle then climbs visibly on every single dot, turning the emptiest element
into the best one; or (b) delete it for something native to this game rather than to dashboards
— e.g. a rung ladder showing the multipliers just passed and the few ahead, which is what the
ladder mechanic actually *is*.

### 4. The composition seam: a CRT card in a card stack, not a screen in a cabinet
**Confirmed, with a correction.**

- **The stage is made of the same material as the HAUL card** — same radius, hairline border,
  fill. The CRT is not set into anything; it is simply the first card in a stack. No bezel, no
  inner shadow, no glass, no furniture. The transition from pixel world to web card is 16px of
  padding and nothing else.
- **On desktop the CRT floats.** Stage `[724, 610]` holds a `[448, 576]` canvas —
  `deadStageWidthPx: 276`, ~137px of empty panel each side. Below it the entire left column
  from y≈697 to y≈1090 is empty background (≈724×390 void). Hero centred in a void with
  nothing composed around it — the clip-art-plop signature, even though the hero is good.
- **Two scoreboards in two typographic registers, 200px apart.** The CRT prints
  `SCORE 000150` in the 8px pixel font; the chassis prints `DOTS 15` in Geist Mono. Same
  number ×10, twice. The seam made literal: neither register trusts the other to carry state.

What holds the halves together: the shared near-black ground, and **gold continuity** — the
gold of the maze dots is the gold of `CASH VALUE`, the balance, the needle and the cash-out
plate. That hue continuity is doing more joinery than anything structural.

*Fix:* make the stage a **bezel**, not a card — darker than the page rather than lighter, inset
shadow rather than raised border, square or minimally rounded, canvas edge-to-edge inside it on
mobile. Then kill one of the two scoreboards; the CRT keeps `SCORE`.

### 5. The motes: right mechanic, slop rendering, wrong destination
**Both known items confirmed — with a refinement that changes the brief.**

> **This is NOT the pattern Tim banned.** His line is about *ambient decoration* — drifting
> dust that exists to make a thin scene look busy. These motes are 1:1 with a state change,
> carry a specific meaning (a dot became credit), and the settled frame contains **zero**
> motes. There is no idle emitter. Whoever built this understood the difference. **Brief the
> next agent as "remove the AI slop particles" and you will destroy a legitimate affordance.**

**5a. The body.** Soft-edged round dots with a halo — no pixel grid, no hard edge, no dither,
while the maze dots are hard-edged and grid-aligned. The mote **abandons the game's register
at the exact instant it becomes visible**. It is the default particle sprite that ships with
every tutorial.

**5b. The rate.** Six concurrent motes in one frozen `pixel7-live` frame, at approximately CSS
(227,716), (244,743), (270,789), (295,848), (317,908), (317,981). Desktop shows two and reads
far calmer — so the emission logic is fine and the **concurrency cap is missing**.

**5c. The path and the sink — previously unflagged, and the worst part.** The trail crosses the
`DOTS / NEXT / MAX` row, then the **RUN LIVE risk panel** — the red one reading *"your stake is
lost"* — and terminates just above the cash-out plate. **Decorative gold particles drift across
the risk disclosure and the primary action.** On desktop the same motes fall harmlessly into the
276px dead gutter, which is why this was invisible until the mobile stack squeezed them onto
live content. The trail also arrives at the **gauge's centre pivot — the one part that never
moves**. Value should land on what represents value: the needle tip, the `1.33x` numeral, or
`CASH VALUE`.

*Fix:* hard-edged square body on the pixel grid; cap concurrency at two; route the arc through
the layout gutter rather than over cards; land it on the numeral.

### 6. The hunters are one sprite recoloured five times
Every one is the same construction: convex body, one dark horizontal visor band at the same
relative height, one small highlight — differentiated by **side count and hue only**. No
silhouette storytelling, no distinguishing profile. *Five sides is not a character.* This
matters more than usual here: the reference genre earns its legibility from exactly this —
Blinky, Pinky, Inky and Clyde are told apart at a glance, at 8px, from peripheral vision while
running. These five cannot be told apart at 299px on a phone.

**Correction to the brief:** the **cyan sprite is the PLAYER, not a sixth hunter.** In
`desktop-idle` five sprites sit in the pen and the cyan sits alone below it at the spawn
position; in `iphone14pro-live` (`gamePhase: dying`) the same five are in the pen and the cyan
is the only one absent, replaced by a death burst. The quintet is grey/fog, magenta,
mint-green, lavender, bone-white. *(This answers the orchestrator's open question about the
"solid cyan block adjacent to a hunter" — it is the player. That it was unreadable as such is
itself evidence for this finding.)*

**6b. Two of five hues are off the locked map.** Magenta, grey and bone are on-register.
**Mint-green** and **lavender** are not in the seven-accent list; AUTOMAT is explicit at lines
38-40 that a green was REJECTED as brand-preview-only. The lavender additionally trips the
standing purple/lila ban.

### 7. The death burst is the default explosion
A red radial spike asterisk — the stock explosion shape. In a maze-chase homage this is the one
moment the genre has already solved better, with the collapsing rotational arc everyone can
picture. **The most emotionally loaded frame in the product — where the stake is lost — is
rendered with clip art.** The `THE WARDEN` banner above it, in red pixel type, is good and stays.

---

## Separated, because Tim reacts to these differently

**AI slop (a category failure):** the HAUL gauge (#3, loudest) · mote body and concurrency
(#5a/#5b) · the hunter quintet (#6) · the death starburst (#7).

**Fine but unfinished (a "not done yet" conversation):** mobile overflow (#1) · mobile
proportion and the off-screen d-pad (#2) · stage-as-card and the desktop voids (#4) · the double
scoreboard (#4) · the ~44px of dead black at the bottom of the CRT where the arcade convention
puts lives/fruit/rung state · the `GATE` label, ~5 physical px tall at mobile scale on the most
important object in the game · the mote sink landing on the gauge pivot (#5c).

---

## PROTECT THESE — do not let a later agent "improve" them

1. **Cash-out is a place; the CTA is a status plate, not a button.** Every future agent will
   want to make it tappable because an un-tappable button-shaped thing looks like a bug to a
   frontend instinct. **It is not a bug, it is the mechanic.** Guard it explicitly in every brief.
2. **The two-value cyan split.** The maze lattice is a demoted, duller teal; the GATE frame and
   the player are volt. The gate wins against its own maze purely on that value gap. "Unify the
   cyans" and the gate disappears into the walls and the game loses its goal. Fragile.
3. **The chassis cyan map is exactly AUTOMAT's four jobs**, 1:1: wordmark, selected stake chip,
   selected risk card, primary CTA. Nobody adds a fifth.
4. **Gold means money, no exceptions** — dots, pellets, balance, cash value, needle, cash-out
   plate. One hue, one meaning, no leakage.
5. **`NO CASH VALUE` printed inside the CRT HUD**, plus *"Arcade score has no cash value"* in
   the copy. RG separation of arcade score from money, executed diegetically rather than as a
   bolted-on disclaimer. Genuinely excellent.
6. **No idle loop anywhere.** The settled frame is completely still. This is what distinguishes
   this build from actual slop, and it is the first thing a well-meaning agent breaks by adding
   "a bit of life".
7. **The attract state lives in the canvas** — `PLACE A BET / START RUN →` in the pixel font
   inside the maze, not a DOM overlay.
8. **The copy register.** *"The WARDEN was under dot 1." · "96% back on average, however you
   play." · "Hunters cost you time, not money."* Quiet expert, no exclamation marks. Do not
   let anyone brighten this.
9. **The CRT is real**, not a filter: integer `deviceScale` 2 and 4, scanlines active, 8px
   pixel font, black bezel bands.
10. **The steppers sit in the neutral key register**, matching AUTOMAT lines 54-57 exactly.

---

## The single highest-value change

**Make the phone belong to the game:** turn the stage into a full-bleed bezel owning the top
~62% of the viewport, run the canvas at the largest integer scale that then fits, and dock the
controls into the bottom safe area.

It fixes the category-8 mobile failure; buys a 25% larger maze at the same crispness (which
recovers the `GATE` label and hunter legibility); converts the seam from "retro game pasted
into a fintech dashboard" into "a screen set into a cabinet", because a bezel is joinery and a
card is not; and pushes the dashboard below the fold where it becomes a deliberate second
screen. *The motes and the hunters are a two-hour fix each once the proportion is right. No
amount of sprite work rescues this if the game is still the smaller half of the phone.*

**Re-review trigger:** resubmit with fresh captures at 412×915 and 393×852 once
`horizOverflow` is false and the stage is a bezel. Items 4, 5 and 6 get re-run against the new
mobile scale, since those findings are partly a function of how small the canvas currently is.
