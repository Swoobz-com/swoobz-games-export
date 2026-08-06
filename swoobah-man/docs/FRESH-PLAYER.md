# JESSE — first-time-player comprehension — SWOOBAH MAN — round 1

**VERDICT: FAIL** — a stranger understands "bet, eat dots, the x grows, cash follows" inside ~20
seconds (the flying motes teach it beautifully), but does NOT find the cash-out inside 60 seconds:
the GATE — the single most unusual mechanic in the game — is an unlabeled, near-invisible tile that,
when live, is disguised as a power orb. Three further core elements are opaque: the downside of a
dot is never stated above the fold, the volatility chips show only upside, and the Warden shares its
colour with the hunter that was chasing me when I died.

Method note (loud, per my own gate rules): this round is a **screen-transcript + static-render
read** — every draw call, string and colour was taken from the rendered surface's code
(`index.html`, `styles.css`, `js/ui.js`, `js/game.js`, plus ONLY the displayed-label constants).
No headed capture was possible this run (rAF stalls in unfocused tabs make canvas screenshots lie).
The look/feel axis below carries that caveat; round 2 should confirm on a real headed render.
I did not read the math, the RTP harness, or any design doc.

---

## FIRST 60 SECONDS — the new player's inner monologue

- **0s.** "It's Pac-Man. Dark, neat, expensive-looking. Violet maze, amber dots, five coloured
  shapes, a cyan blob — that's me. Big cyan button on the right: **START RUN**. The maze itself says
  PLACE A BET / START RUN →. Okay, I know what to press." *(primary action: instant)*
- **5s.** "Top right: BALANCE 1000.00 — my money, I guess. No dollar sign anywhere though. What's
  'RTP 96.00% · every strategy'? What's the ENGINE button? What's '— fps'? A speedometer labelled
  HAUL with 2x 5x 10x 50x 500x 5000x. A big grey 0.00x. CASH VALUE 0.00. DOTS 0 · NEXT 1.01x ·
  MAX 5000.00x. Four buttons: STEADY +1%/dot, STANDARD +2%/dot (lit), STEEP +4%/dot, SAVAGE
  +8%/dot, under the word VOLATILITY — ALL EXACTLY 96%. **Why would anyone not pick +8%?**"
- **10s.** "Under the button: 'Cash out by walking into the GATE'. What gate? I look at the maze…
  I cannot see anything called a gate." *(There is one — an 8px outlined square, top-centre, drawn
  in #3a2f14 on #000. At idle it is effectively invisible.)*
- **15s.** Press START RUN. Balance 1000.00 → 990.00. READY flashes. Things move. I try the arrow
  keys — they work (Pac-Man reflex; nothing on screen told me; the 10px footer did, but I never
  read footers). I eat dots: **little amber sparks fly out of the maze into the gauge**, the needle
  creeps, 1.02x, 1.04x… CASH VALUE 10.20, 10.40… DOTS 5, NEXT 1.12x. "Every dot pumps the x, and
  CASH VALUE is my 10 times the x. The sparks TOLD me the dots feed the gauge. Got it." *(best
  affordance in the build)*
- **25s.** A hunter touches me. My guy flashes and freezes. "Wait — did that cost me—? …1.18x still
  says 1.18x. Cash still 11.80. I think he just stunned me?" Nothing on screen says so; I learned it
  by checking the numbers with my heart racing.
- **35s.** The gold button now reads CASH OUT AT THE GATE (dimmed, unclickable — I clicked it twice
  anyway), and the hint says 'Drive to the GATE to bank 11.80'. "WHERE IS THE GATE?" Top-centre
  there is now a small pulsing pale-amber square — **exactly the colour and pulse of the four big
  power orbs**. I do not know that's it. I wander.
- **50s.** I eat a dot and a rose spiked star erupts ON me. THE WARDEN, says the maze. My guy
  dissolves. BUST / DOT 38. The x turns rose 0.00x. 'The WARDEN was under dot 38.' — "…so a dot was
  a trap? But the red diamond guy was RIGHT behind me. The explosion was the same red as him. I'm
  pretty sure he got me." *(He did not. The screen let me believe it.)*
- **60s.** "I get the loop: bet, eat, x grows, don't die, and apparently one of the dots is poison.
  I still haven't banked once, I couldn't tell you which tile pays me, I picked SAVAGE because it's
  obviously better, and I have 3 lives — wait, do I? I died once and the run just ended."

---

## COMPREHENSION LEDGER (every element; INSTANT / LEARNED(n dots-or-events) / OPAQUE)

| Element | Rating | Why |
|---|---|---|
| Primary action (START RUN) | INSTANT | One dominant CTA + in-maze banner pointing at it. Model discipline. |
| Driving controls (desktop) | LEARNED(1) | Arrows work on the first guess for anyone with arcade reflexes; taught nowhere on the play surface (footer only). |
| Driving controls (touch) | INSTANT | Visible d-pad. |
| Balance = my money | LEARNED(1) | Plain word + amber + it drops by the wager at START. But no currency mark anywhere in the game. |
| Wager / how to change bet | INSTANT | − 10.00 + row, preset chips, SET YOUR RUN. |
| Run costs the wager | LEARNED(1) | Balance visibly drops 1000.00 → 990.00 on START. |
| CASH VALUE = what I'd bank | LEARNED(2-3) | Labelled in plain words; tracks bet × mult after two dots; amber-means-money holds everywhere. |
| Arcade SCORE ≠ money | LEARNED(3) | The right copy exists ('ARCADE SCORE — NO CASH VALUE') but it is 7px and drawn at the canvas BOTTOM next to the fake lives, ~250 logical px from the SCORE it disclaims. |
| Multiplier (the big x) | LEARNED(2) | Biggest number on the sidebar; grows per dot; NEXT + DOTS + the lit '+2% / dot' chip close the loop. |
| Why the x went up (dots) | LEARNED(2) | The flying motes dot → gauge are the single best teaching device in the build. |
| NEXT readout | LEARNED(2), one lie | At idle it is hardcoded '1.01x' while the lit default chip says +2%/dot; first dot actually lands 1.02x. Small, but it contradicts the one player who is paying attention. |
| HAUL gauge meaning | LEARNED(2) | Pips labelled 2x…5000x + needle + the x right underneath = 'my multiplier ladder to the cap'. 'HAUL' as a title is a mild nit (the haul is really the cash). |
| MAX 5000.00x cap | INSTANT | Stated in the sub-row; gauge ends at 5000x. |
| **Cash-out = WALK to the GATE (concept)** | LEARNED(1) | Said three times in words: hint, gold CTA, live 'Drive to the GATE to bank 11.80'. The words do their job. |
| **The GATE's location** | **OPAQUE** | Never labelled. Idle: #3a2f14 on black — invisible. Live: pulsing pale-amber fill in PAL.power — the exact colour AND behaviour (pulse) of the power orbs. A stranger cannot point at the tile that pays them. |
| Dot downside / the Warden (before death) | **OPAQUE** | Above the fold, dots are pure upside ('+2% / dot'). That any dot can end the run, and that a bust loses the bet, exists only in the 10px footer. I bet real balance without knowing I could lose it on dot 1. |
| What killed me (at death) | OPAQUE→LEARNED(2) | Copy is excellent ('THE WARDEN' / 'BUST DOT 38' / 'The WARDEN was under dot 38' — 'under dot' genuinely says it was hidden in a dot). The PICTURE contradicts it: the Warden burst is #FF5470 — the chaser hunter's exact colour — and it erupts while that hunter is usually adjacent. First death gets misattributed to the hunter. |
| Hunters cost time, not money | LEARNED(2) | Learned only by noticing the numbers did NOT change after a stun. Nothing in the moment says 'no loss'. |
| Fragile window (power orb) | LEARNED(2) | Hunters go translucent + shrink + warning ring; eating them scores. Reads fine as 'now I can eat them' to anyone; score-only nature covered by the score disclaimer. |
| Lives (3 cyan squares) | **OPAQUE — actively false** | Drawn every frame, never decremented, nothing in the game consumes a life. Teaches 'I can die 3 times'; the truth is one Warden = run over, hunters never kill. Worse than missing information: it is wrong information. |
| Volatility chips (STEADY/STANDARD/STEEP/SAVAGE) | **OPAQUE** | 'VOLATILITY' is jargon; 'ALL EXACTLY 96%' means nothing to a newcomer; each chip shows ONLY upside (+N%/dot). SAVAGE reads strictly better than STEADY. The tradeoff (a hotter ladder busts sooner/harder) appears nowhere on the surface. |
| Skill does not change expected return | **OPAQUE** on the main surface | 'RTP 96.00% · every strategy' is code. The plain sentence exists only in the footer's smallest type. A 10-year-old will believe being good at the maze pays more. (Uniquely: this misunderstanding costs the player nothing — but the build clearly wants it understood, and it does not land.) |
| Idle auto-cash-out (30s without a dot) | **OPAQUE** | Not stated anywhere, not even the footer. No countdown, no warning; the settled banner is identical to a gate bank. Hide from the chaser for 30s and the run silently ends. |
| Layer / maze clear | LEARNED(1) | Maze flashes, LAYER 01 → 02, refills. Arcade convention carries it. |
| LAST RUNS history | LEARNED(1 death) | '3.20x' amber vs 'BUST 38' rose reads once you have seen one of each. |
| PROVABLY FAIR strip | INSTANT (as furniture) | Recognised as 'fairness receipts'; not needed for play; fine. |
| ENGINE button / fps pill | OPAQUE (dev leakage) | A curious player WILL press ENGINE and get cryptic debug text over the maze. Neither belongs on the player chrome. |
| Gold disabled CTA while live | LEARNED(1), with friction | A dimmed button whose label is an instruction gets clicked anyway; harmless, mildly confusing. |
| Auto-cash at 5000x | LEARNED | 'MAX 5000.00x' + '— CAP' suffix at settle. Rare, adequate. |

---

## The nine required questions, answered from the player's chair

1. **Primary action?** YES — START RUN is unmistakable; the maze banner even points at it.
2. **Which number is my money?** QUALIFIED YES — BALANCE and CASH VALUE are plain-worded, amber,
   and behave right; locked in by dot 3. Three NOs weaken it: no currency mark anywhere, the score
   disclaimer is tiny and far from the SCORE, and the fake lives add noise. The cyan 34px x being
   the biggest sidebar number pulls the eye to the wrong figure for the first seconds.
3. **Why did my multiplier go up?** YES — motes fly from the eaten dot into the gauge, NEXT/DOTS
   tick, the lit chip says '+2% / dot'. One NO: the idle NEXT placeholder (1.01x) contradicts the
   default chip.
4. **Do I understand cashing out means WALKING somewhere?** The concept YES (three word-placements
   do it); the destination **NO — OPAQUE**. The gate tile is unlabeled, invisible at idle, and a
   power-orb mimic when live. This is the build's worst failure, exactly where failure was expected.
5. **When I died, do I know what killed me?** WORDS yes, PICTURE no. 'The WARDEN was under dot 38'
   is excellent copy — but the burst is the chaser's colour, at the moment the chaser is usually
   on my heels. First death: misattributed. NO.
6. **Do I understand the hunters are not taking my money?** EVENTUALLY (by checking that the
   numbers didn't move). In the moment: NO — nothing says 'stun, no loss'.
7. **The gauge on the right?** YES — pips labelled 2x…5000x + needle + the x beneath it. Minor nit
   on the word HAUL.
8. **The volatility buttons?** NO — jargon title, upside-only chips, no visible reason not to pick
   SAVAGE. Price-to-risk is not legible.
9. **Is it clear skill doesn't change expected return?** NO on the main surface — it lives in the
   10px footer and a cryptic badge suffix ('· every strategy').

---

## RANKED FINDINGS — every NO as a routed fix

Vanilla-DOM/canvas implementable; none touch math, odds, prices or RNG. Where a fix needs a number
the screen does not currently state (per-profile bust odds), the number must come from the design
owner — I flag WHERE it must appear, not what it is.

1. **[RED] The GATE is unfindable — DISPLAY.** Sees: an unlabeled 8px outlined tile at top-centre,
   `#3a2f14` at idle, pulsing `PAL.power` pale-amber when live. Fails to grasp: which tile banks the
   run — the one thing the copy keeps telling them to walk to. FIX (all three): (a) draw the word
   `GATE` in the canvas pixel font on a black backing plate directly above the tile (same treatment
   as the banners), visible in idle AND live; (b) give the gate a treatment no orb has — e.g. a
   double-wide goalpost (span cols 12-14, row 1) or animated chevrons pointing into it, and move it
   off the power orbs' colour (the amber family can stay, but not PAL.power's exact pulse); (c) at
   idle, raise the stroke to a readable dim amber so the destination exists before the run starts.
   Also change the hint copy to 'walking into the GATE **at the top of the maze**' — COPY, one word
   cluster, until (a) lands.
2. **[RED] The downside of a dot is never stated where the bet is placed — COPY.** Sees: '+2% /
   dot' upside on the chips, 'Cash out by walking into the GATE' under the CTA; the trap and the
   loss live only in the 10px footer. Fails to grasp: that any dot can end the run and the wager is
   lost — they bet without knowing they can lose. FIX: one line in the bet console, under the CTA
   hint or as a second hint row: 'Any dot can hide the WARDEN — bust loses your bet.' Plain words,
   above the fold, always visible in bet-entry.
3. **[RED] Volatility chips show only upside — COPY + DISPLAY.** Sees: STEADY +1%/dot … SAVAGE
   +8%/dot under 'VOLATILITY — ALL EXACTLY 96%'. Fails to grasp: why not always SAVAGE; what 96%
   means. FIX (copy): retitle the eyebrow 'RISK PER DOT — ALL PAY 96% ON AVERAGE'; give each chip a
   second small line stating the downside in plain words (e.g. 'climbs fast · busts far sooner' /
   'slow · survives longest' — exact risk figures from the design owner if they may be shown).
   FIX (display): order the chips visually as a scale (safe → savage) with a subtle cool→hot accent
   so the tradeoff reads even unread.
4. **[RED] The Warden wears the chaser's colour — DISPLAY (palette).** Sees: a rose `#FF5470` burst
   at their own tile while a rose `#FF5470` hunter is adjacent. Fails to grasp: that the dot — not
   the hunter — killed them. FIX: make rose EXCLUSIVE to the Warden/danger (it already is the
   `--danger` token in the chassis): recolour the chaser hunter away from `#FF5470` (any hue not in
   the danger slot; the five hunters are silhouette-coded anyway, per the draw code). Plus one COPY
   beat on the death banner: add a third line 'IT WAS HIDING IN A DOT — NOT THE HUNTERS'.
5. **[RED] Three lives that do not exist — DISPLAY.** Sees: 3 cyan squares, bottom-left of the
   canvas, forever. Fails to grasp: that there are no lives — one Warden ends the run, hunters
   never kill. Actively false UI. FIX: delete the lives loop in `drawHud` (and the vestigial
   `lives` field's display); reclaim the row for fix #7's disclaimer.
6. **[AMBER] A stun says nothing while it happens — DISPLAY.** Sees: their character flash and
   freeze ~0.7s after hunter contact. Fails to grasp (in the moment): whether money was lost. FIX:
   draw 'STUNNED' in the canvas pixel font above the player tile for the stun duration
   (module-const timing, identical every time — RG-C5-safe), optionally '+0.0' beside it. The
   numbers already prove it; the label removes the 2 seconds of dread.
7. **[AMBER] The score disclaimer is in the wrong place — DISPLAY.** Sees: 'ARCADE SCORE — NO CASH
   VALUE' at 7px at the canvas BOTTOM, next to the fake lives, while SCORE sits top-left. FIX: move
   the line directly under the SCORE readout (rows 0-2 are HUD; row 2 is blank and available), keep
   the size, drop the bottom copy.
8. **[AMBER] Idle auto-bank is a silent trapdoor — DISPLAY + COPY.** Sees: nothing; after 30s
   without eating a dot (even while actively dodging) the run settles with the standard BANKED
   banner. Fails to grasp: why the run ended. FIX: (a) from ~20s without a dot, draw a countdown
   over the maze ('IDLE — AUTO-BANK IN 10…9…8'); (b) when it fires, settle with a distinct banner
   line 'AUTO-BANKED — IDLE' so it cannot be mistaken for a gate cash-out. (No timing/mechanic
   change — presentation of an existing rule only.)
9. **[AMBER] Skill-neutrality lives only in the footer — COPY.** Sees: 'RTP 96.00% · every
   strategy' (jargon) and a 10px footer sentence. FIX: reword the badge in plain words — '96% BACK
   ON AVERAGE — HOWEVER YOU PLAY' — and/or reuse that line as the volatility eyebrow's subtitle.
   The plain sentence already written in the footer is the right sentence; it is just buried.
10. **[AMBER] NEXT contradicts the lit chip at idle — DISPLAY (bug-level).** Sees: 'NEXT 1.01x'
    while the default STANDARD chip says +2%/dot; first dot lands 1.02x. FIX: compute the idle
    placeholder from the SELECTED profile (the ladder function the live branch already uses) instead
    of the hardcoded string in `ui.js`.
11. **[AMBER] No currency mark on any money number — DISPLAY/COPY.** Sees: 1000.00, 10.00, 0.00,
    'BANKED 32.00' — bare numbers everywhere (formatUsd emits no symbol). FIX: prefix the money
    surfaces (balance, wager, chips, cash value, BANKED banner) with one consistent currency mark
    or unit label. One formatting call site; it is what most cleanly severs SCORE from money.
12. **[AMBER] Dev chrome on the player surface — DISPLAY.** Sees: an ENGINE button (dumps debug
    text over the maze when pressed) and a '— fps' pill in the top bar. FIX: gate both behind
    `?debug=1` (the backtick/F1 toggle already exists for the HUD); remove from default chrome.
13. **[AMBER] Desktop drive controls taught only in the footer — COPY.** Sees: READY, then motion,
    then nothing about keys. FIX: make the READY banner two lines — 'READY' / 'ARROWS / WASD TO
    DRIVE' (the banner helper already supports multi-line).
14. **[NIT] 'START RUN →' arrow — DISPLAY.** On stacked/mobile layout the console is BELOW the
    canvas, so the arrow points at nothing. FIX: drop the arrow glyph; 'START RUN' alone is enough
    (the canvas cannot know the breakpoint).
15. **[NIT] 'HAUL' titles a multiplier gauge — COPY.** The gauge shows the x-ladder; the haul is
    the cash. 'CLIMB' or 'MULTIPLIER' would label what it measures. Low priority — the pip labels
    carry it.

## What already works (do not touch in the fix pass)

- The **flying motes** (dot → gauge, staggered, fixed timing) are the teaching device — the reason
  'why did my x go up' is LEARNED(2) instead of OPAQUE.
- **One dominant CTA** with three state faces (START RUN / CASH OUT AT THE GATE / NEW RUN).
- **'The WARDEN was under dot 38'** — the best sentence in the game; says hidden-in-a-dot in five words.
- **Gauge pip labels** (2x…5000x) + the in-maze gate charging off the same projection.
- **Amber = money** held everywhere (once the currency mark lands, this system pays off fully).
- The chassis register reads premium and coherent (transcript-level read; headed confirm pending).

## First-impression AAA read (secondary axis, code-derived, headed confirm pending)

Coherent single world: lab-black chassis, one violet maze hue, disciplined rule-of-three, recessed
instrument well, restrained fixed-duration motion, CRT scanlines with reduced-motion respect. The
two things that read 'unfinished prototype' on the player surface are the dev chrome (ENGINE/fps)
and the false lives row — both already routed above. No look/motion finding rises to a blocker from
the transcript; a headed render should confirm scale/legibility of the 7px canvas HUD at real
display size (LQ rule: judge sharpness at on-screen size — flagged for round 2).

**NEXT (single highest-impact fix):** label and differentiate the GATE in-canvas (finding 1). Every
other confusion is survivable; an unfindable cash-out is the loop's exit door painted the same
colour as the wallpaper.
