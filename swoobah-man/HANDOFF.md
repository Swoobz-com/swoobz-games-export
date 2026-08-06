# HANDOFF — SWOOBAH MAN (the Pac-Man-shaped Original)

For the next Opus 5 session. Read this top to bottom, then `docs/00-framework-audit.md`
(repo root) for the framework picture. User is **Tim** (writes Dutch and English; reply in
whichever he used).

Working dir: `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export`
This game: `swoobah-man/`

---

## 0. Run it in 10 seconds

```bash
cd swoobah-man
node validate.mjs        # 28 engine/render checks — must be ALL GREEN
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
| `validate.mjs` | 28 checks incl. a headless render smoke against a stubbed 2D context. |
| `rtp.mjs` | The RTP proof. Analytic (primary) + Monte Carlo (corroboration only). |

**Working:** the full loop end to end — bet, drive, climb, bust or bank, settle, replay.
Cornering, wave scheduling, Elroy, tunnels, power orbs, stun, the gate, the Warden, the
idle auto-cash-out, the gauge, the motes, provably-fair commitment display.

**Verified:** `node validate.mjs` → 28/28. `node rtp.mjs 2000000` → 1621 rungs all exactly
96.000000%, all 11 strategies contain 0.96 in their own 95% CI.

**NOT verified:** I never saw the final render. The browser tool went down mid-session and
everything after the AUTOMAT conformance pass is proven only by the gates. **Screenshot
before you trust the layout.**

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

### A. Screenshot first (blocking, 5 minutes)
Nothing after the AUTOMAT pass has been seen. Open it at 1440×900 **and** 412×915. If the
layout is wrong, the backlog below re-ranks.

### B. Close the art backlog (taste-guardian's outstanding items)
1. **The mote body.** Currently a 7px border-radius circle with a feathered glow — the most
   generic particle body there is, and it abandons the pixel register the instant it leaves
   the CRT. Fly a **hard 2px gold square** instead: the CRT ejects a pixel into the
   instrument, and the object crosses the composition seam *as itself*.
2. **Mote rate-coalescing.** At ~6 dots/sec with 520 ms flights, 3-5 motes are airborne
   *continuously* and the gauge kicks ~6×/sec. Event-juice becomes a particle fountain
   purely as a function of event rate. Cap at one mote per ~300 ms window; one kick per
   landing. (Tim's standing line: *"stop with the particle effects — that is AI slop for
   iGaming."*)
3. **The Warden prologue.** Highest storytelling value in the build. On the fatal eat, the
   dot itself flickers gold→blood for ~6 frames *on its tile*, THEN the eruption. It makes
   "it looked like every other dot, and it was decided before you moved" **shown** instead
   of stated.
4. **Sprite authorship.** Five regular polygons with an identical visor rect is programmer
   placeholder. Give each a 2-frame cycle, spend the unused 4-colour allowance on a shade
   ramp, and author silhouettes that express behaviour and heading (the stalker hunts your
   trail — make it read low and long). Make the eaten state that hunter's own visor
   hurrying home.
5. **Mobile:** d-pad currently sits below four cards. Move it directly under the stage via
   CSS `order` (no markup change). Re-check topbar reflow at 412px.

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
| `swoobah-man/docs/TASTE-REVIEW.md` | taste-guardian: **MIXED**, REVISE_AND_RESUBMIT |
| `swoobah-man/docs/PALETTE.md` | 60 measured contrast ratios; violet maze vetoed at 2.79:1 |
| `swoobah-man/docs/BRAND-AUDIT.md` | **FAIL**-mechanical → applied |
| `swoobah-man/docs/UI-SPEC.md` | 27 ranked layout rows + a C1-C9 companion table |

Re-review trigger on taste-guardian: resubmit with screenshots at **412×915 first**, then
1440×900. On PASS, route to `end-to-end-cohesion-reviewer`.

Project memory: `~/.claude/projects/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/memory/swoobah-man-status.md`.
