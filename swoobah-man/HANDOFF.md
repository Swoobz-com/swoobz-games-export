# HANDOFF — SWOOBAH MAN (the Pac-Man-shaped Original)

For the next Opus 5 session. Read this top to bottom, then `docs/00-framework-audit.md`
(repo root) for the framework picture. User is **Tim** (writes Dutch and English; reply in
whichever he used).

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `swoobah-man/`

---

## SESSION 2 (2026-08-06) — READ THIS BLOCK FIRST

**The build is now in git.** It was entirely untracked — a certified-exact money core with
no version control at all. Baseline `1a66d66` is the verified pre-session state; work lands
on branch `swoobah/mobile-p0-and-mote-discipline`.

**§6.A ("screenshot first", blocking) is DONE, and it re-ranked the backlog as that section
predicted it might.** Desktop was fine. **Mobile was broken**, in two ways no gate could
see, because both gates are headless and neither has a viewport:

| defect | Pixel 7 412×915 | iPhone 393×852 | now |
|---|---|---|---|
| d-pad below the CRT | 1028px | 1019px | **12px** |
| horizontal overflow (BALANCE clipped off-screen) | +122px | +141px | **none** |
| canvas integer scale | 4 | 4 | **5** (373×480 CSS, +56% area) |

The d-pad sat behind five cards on a 915px viewport: you could watch the maze or steer it,
never both. Shipped in `6cf472a` together with the mote fixes. See that commit message for
the full verified numbers.

Then `9ac0ff2` replaced the dead HAUL gauge with a **RUNG LADDER** and made the stage a
**full-bleed bezel** — both Tim's calls, made on the evidence above.

> **Two numbers in this file were wrong for a long time; do not re-inherit them.**
> `validate.mjs` was described as "28 checks" when it actually had **35** — the count is now
> 45, and the honest way to get it is `grep -c '^ok(' validate.mjs`, not the prose.
> And the scale arithmetic: the stage's usable **WIDTH** binds the integer scale, but the
> full-bleed width is only half the lever — **stage padding is the other half**. At 16px
> padding a 393px iPhone floors to 4; at 8px it reaches 5, because
> `(393 − 16) × 3 / 224 = 5.049`. Both phones now run scale 5. Any claim about what a device
> can reach is meaningless without stating the padding it assumes.

### New instruments (gitignored, reproduce any number here)
- `_qa-shots.mjs <port> <outdir>` — device-truth captures. Real headless Chrome, real DPR 3,
  **rAF alive**, a real round driven through the real loop. Emits PNGs + `metrics.json`.
- `_qa-orch-motes.mjs` — airborne-mote census against the real rAF clock.
- `_qa-orch-body.mjs` / `_qa-orch-targets.mjs` — computed mote body + gold identity; touch-target floor.
- Frozen evidence: `shots-baseline-1a66d66/` (pre-session) and `shots-verify/` (post-fix).

### Two tooling traps beyond the rAF one in §0
1. **The Chrome extension's `resize_window` silently no-ops below ~1000px.** It returns
   success and leaves the window at its old size, so the 412×915 check cannot be done that
   way at all — you will screenshot a desktop layout and believe it is a phone.
2. **puppeteer's `emulateMediaFeatures()` rejects `hover` and `pointer`.** The touch d-pad is
   gated on `(hover:none) and (pointer:coarse)`, so without setting those two over **raw CDP**
   (`Emulation.setEmulatedMedia`) the d-pad is `display:none` and your mobile shots look
   exactly like a missing-controls defect that isn't there. `_qa-shots.mjs` does this correctly.

### Gate-vs-md5 trap
Do **not** verify "engine unchanged" by md5-ing the working tree against `git show <ref>:file`.
This repo has CRLF working-tree files stored as LF, so that comparison reports four false
"CHANGED" verdicts. Use `git diff --stat <ref> -- <paths>`, which normalises.

### The current art verdict
`docs/TASTE-REVIEW-2.md` — `taste-guardian`, **MIXED / REVISE_AND_RESUBMIT**, with a
10-item **PROTECT list** (things a well-meaning agent will break: the cash-out plate is
deliberately NOT tappable; the two-value cyan split is what makes the GATE win against its
own maze). Read it before briefing anyone. It contains one arithmetic error, corrected in an
orchestrator note at the top — **width, not height, binds the canvas scale.**

> **Do not brief anyone with "remove the AI slop particles."** The motes fire 1:1 with a
> state change and the settled frame has zero. Tim's ban is on *ambient decoration*. That
> brief would delete a legitimate affordance. What was wrong was the body, the rate and the
> flight path — all fixed in `6cf472a`.

---

## 0. Run it in 10 seconds

```bash
cd swoobah-man
node validate.mjs        # 45 engine/render checks — must be ALL GREEN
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
| `js/game.js` | Fixed-timestep loop @ 60.60606 Hz + the pixel renderer (backbuffer → integer blit). |
| `js/ui.js` | The Swoobz DOM chassis: HAUL gauge, motes, bet console, fairness strip. |
| `validate.mjs` | **45** checks incl. a headless render smoke against a stubbed 2D context, a real Warden death, and three token↔constant coupling asserts. |
| `rtp.mjs` | The RTP proof. Analytic (primary) + Monte Carlo (corroboration only). |

**Working:** the full loop end to end — bet, drive, climb, bust or bank, settle, replay.
Cornering, wave scheduling, Elroy, tunnels, power orbs, stun, the gate, the Warden, the
idle auto-cash-out, the gauge, the motes, provably-fair commitment display.

**Verified:** `node validate.mjs` → 45/45. `node rtp.mjs 2000000` → 1621 rungs all exactly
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

6. **The HAUL gauge is dead across the entire played range.** It is linear to 5000×, so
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
