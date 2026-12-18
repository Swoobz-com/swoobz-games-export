# Research — Hit Satisfaction for SWOOB KENO

**Date:** 2026-09-22  
**Scope:** boat selection → cannon shot → shell flight → hit/miss → boat→chest transformation → settlement → press PLAY again.  
**Evidence labels:** **KNOWN / MEASURED** = directly measured in the supplied SWOOB KENO specs or stated by a source; **CITED** = source reports the finding but not a SWOOB KENO measurement; **INFERRED** = design translation from cited/measured evidence; **UNVERIFIED** = not publicly documented.

## Sources

1. [Jonasson & Purho, “Juice it or lose it” talk reference](https://www.youtube.com/watch?v=Fy0aCDmgnxg) — juice is accumulated responsive detail, surprise, squash/stretch, particles and sound; no public millisecond specification located.
2. [Roblog summary of “Juice it or lose it”](https://roblog.co.uk/2024/03/juicy-games/) — describes “little details” and “moments of surprise and delight”; no timing numbers.
3. [Nijman / Vlambeer, “The Art of Screenshake” reference](https://theengineeringofconsciousexperience.com/jan-willem-nijman-vlambeer-the-art-of-screenshake/) — screenshake, kickback, muzzle flash, sound and impact exaggeration; exact production timings not published on the page.
4. [Vlambeer screenshake source-code discussion](https://gamedesignerkid.blogspot.com/2016/01/the-art-of-screenshake-source-code.html) — points to the source code and talk; this page itself does not expose numeric timing.
5. [Pichlmair & Johansen, “Designing Game Feel: A Survey”](https://arxiv.org/abs/2011.09201) — game-feel vocabulary; impact freeze/hit-stop communicates impact severity and is normally brief.
6. [“What Features Influence Impact Feel?”](https://arxiv.org/abs/2208.06155v3) — hit-stop, sound coherence and camera control affect perceived impact; cites Guilty Gear Xrd light attacks at 7 frames and heavy attacks at about 10 frames.
7. [Nielsen Norman Group, response-time limits](https://www.nngroup.com/articles/response-times-3-important-limits/) — 100 ms feels instantaneous, 1 s preserves flow, 10 s is the attention limit without stronger progress feedback.
8. [web.dev, Interaction to Next Paint](https://web.dev/articles/inp) — good end-to-end interaction latency is ≤200 ms at the 75th percentile; >500 ms is poor. It does not specify a pointerdown-only target.
9. [Kaaresoja, “Latency Guidelines for Touchscreen Virtual Button Feedback”](https://theses.gla.ac.uk/7075/1/2016kaaresojaphd.pdf) — reported quality declines beyond roughly 100 ms tactile/audio latency and 150 ms visual latency; exact experimental device/context must be checked before treating as a game standard.
10. [Dixon et al., “Using Sound to Unmask Losses Disguised as Wins”](https://link.springer.com/article/10.1007/s10899-013-9411-8) — positive audiovisual feedback makes losses below wager feel like wins; negative sound can reveal the loss.
11. [Dixon et al. full paper PDF](https://lumsa.it/sites/default/files/pdf/DIXON_2015.pdf) — physiological and subjective responses to LDWs; sound changes categorisation of the outcome.
12. [Dixon et al., “Negative sounds reveal LDWs”](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8144080/) — negative sound feedback can reduce erroneous win interpretation.
13. [Dixon et al., LDW/near-miss systematic review](https://pubmed.ncbi.nlm.nih.gov/28421402/) — audiovisual LDW and near-miss effects across the literature.
14. [Near-miss review and experimental analysis](https://pmc.ncbi.nlm.nih.gov/articles/PMC7214505/) — near-miss outcomes can increase motivation/engagement despite being losses; effects are heterogeneous and not a safe justification for manufacturing near misses.
15. [“Altering the Near-Miss Effect”](https://pmc.ncbi.nlm.nih.gov/articles/PMC2790935/) — relational training altered near-miss ratings in 10/16 participants; six showed no change, indicating the effect is not universal.
16. [“Near-Misses and Stop Buttons in Slot Machine Play”](https://pmc.ncbi.nlm.nih.gov/articles/PMC5846825/) — examines near-misses and player control/stop-button framing; relevant refusal evidence for false agency.
17. [Murch, Ferrari & Clark, post-reinforcement pauses](https://pmc.ncbi.nlm.nih.gov/articles/PMC11607842/) — wins are followed by longer response pauses; trial pacing and reinforcement interval affect play behaviour.
18. [Murch et al., PubMed record](https://pubmed.ncbi.nlm.nih.gov/38429228/) — immersion moderates post-reinforcement pauses in slot play.
19. [Temporal characteristics of slot-machine play](https://pubmed.ncbi.nlm.nih.gov/11729554/) — inter-trial intervals vary by outcome; winning trials tend to produce larger pauses than losing trials.
20. [Stake Keno guide](https://stake.com/blog/how-to-play-keno-on-stake) — official rules reference; exact PLAY→reveal timings were not published in accessible page text.
21. [Stake Keno](https://stake.com/casino/games/keno) — official game page; exact reveal cadence was not publicly extractable.
22. [Stake Mines](https://stake.com/casino/games/mines) — official game page; exact tile-flip timing was not publicly extractable.
23. [Stake Originals](https://stake.com/casino/group/stake-originals) — official Originals catalogue; no technical animation timings.
24. [Hacksaw Gaming](https://www.hacksawgaming.com/) — official provider claims around graphics/music and game categories; no public millisecond choreography.
25. [Hacksaw Games](https://www.hacksawgaming.com/games) — official game catalogue; no public timing sheets.
26. [Pragmatic Play games](https://www.pragmaticplay.com/en/games/) — official catalogue; no public win-animation timing sheet.
27. [Nolimit City Flight Mode](https://nolimitcity.com/games/flight-mode) — official feature description: cascades, bombs, xHole and persistent multipliers; no public animation timings.
28. [Slingo, “How Fast Is a Plinko Game?”](https://www.slingo.com/blog/guides/how-fast-is-a-plinko-game/) — secondary source reports typical online Plinko rounds around 2–5 s; not a Stake-specific measurement.
29. [PlayMojo animation-timing discussion](https://www.on-magazine.co.uk/stuff/gaming/how-millisecond-level-timing-in-slot-animations-shapes-player-emotion-and-perceived-luck/) — secondary discussion of reel/win timing; not provider documentation and therefore low confidence.
30. [SWOOB KENO MOTION-SPEC-CHEST.md](./MOTION-SPEC-CHEST.md) — supplied local measured/spec values: 320 ms shell flight; 430 ms hit transformation; 280 ms miss sink; 80 ms settle hit-stop; 70 ms chest stagger; 1,470 ms maximum win ceremony.
31. [SWOOB KENO AUDIO-SPEC-D14.md](./AUDIO-SPEC-D14.md) — supplied local spec: 340 ms shot cadence; hit cue at 0/100/240 ms; loss and sub-wager settlement silent; zero-parameter cues; identical feedback across wager/outcome magnitude.

## What casino references do and do not establish

- **KNOWN from public pages:** Stake Keno/Mines/Plinko are rapid, repeated reveal games; Stake describes number/tile/ball outcomes, but accessible public text does **not** provide measured PLAY→first-reveal, reveal-spacing, settle, or re-arm timings. Treat any exact Stake timing as **UNVERIFIED**, not as a fact.
- **KNOWN from public provider pages:** Hacksaw, Pragmatic and Nolimit describe feature/animation-rich products, but provider pages do **not** publish production timing sheets. Exact provider choreography is **UNVERIFIED** unless frame-measured from a specific demo/video.
- **CITED secondary estimate:** online Plinko is commonly described as roughly 2–5 s per round ([Slingo](https://www.slingo.com/blog/guides/how-fast-is-a-plinko-game/)); this is not a Stake measurement.
- **MEASURED local target:** SWOOB KENO already has a 340 ms shot rhythm, 320 ms flight, 430 ms hit beat, 220 ms settle gap and explicit re-arm controlled by the existing game state. These are the reliable implementation anchors for this game, not guesses about competitors.

## Ranked techniques — exactly 12

### 1. Immediate PLAY acknowledgement, before the cannon resolves
- **What it is:** Give a local pressed/committed response on `pointerdown`; do not wait for `click`, network/RNG completion or the first shell landing.
- **Timing numbers:** Nielsen’s cited threshold is **≤100 ms** for an interaction to feel instantaneous. web.dev classifies **≤200 ms INP** as good and **>500 ms** as poor. **Target/inference:** visible PLAY press/recoil cue begins within **0–100 ms**; end-to-first-visible-frame must remain ≤200 ms.
- **SWOOB KENO mapping:** On pointerdown, PLAY disc compresses/recoils and the cannon begins its committed shot sequence. The first shell still flies for the measured **320 ms**; acknowledgement is not outcome disclosure.
- **RG-C5:** **Safe with constraint:** the acknowledgement is identical for every wager, pick count, streak, session length and eventual outcome; it must not imply a win.
- **Evidence confidence:** **Cited + inferred.** The 100/200 ms thresholds are cited; the exact 0–100 ms implementation target is an inference.

### 2. Cause-to-effect hit transformation: impact, flash, then heavy arrival
- **What it is:** A hit must read as a physical transformation, not an instantaneous sprite swap. The outgoing boat leaves/squashes, the cell answers, and the chest arrives with weight.
- **Timing numbers:** Local measured/spec beat is **430 ms total**: squash at **60 ms**, lift peak at **100 ms**, flash **100–142 ms** (≤42 ms), chest appears at **110 ms**, overshoot at **240 ms**, settle at **330–430 ms**.
- **SWOOB KENO mapping:** Cannon shell lands; boat lifts and squashes; white hit flash; raft lights/dips; closed chest lands and settles. The numeral remains fixed and readable.
- **RG-C5:** **Safe:** the same timeline/amplitude for every hit, independent of wager, hit count, payout and session.
- **Evidence confidence:** **Measured/cited locally.** Local spec is direct; game-feel sources support the causal layering but do not specify this exact beat.

### 3. Short hit-stop at the information boundary
- **What it is:** Freeze the scene briefly at the hit moment so the player can register “my shot connected,” then resume the transformation.
- **Timing numbers:** Impact-feedback literature cites **7 frames** for light and **about 10 frames** for heavy attacks in Guilty Gear Xrd; at 60 fps that is about **117 ms / 167 ms**. The local SWOOB KENO ceremony spec uses **80 ms** at settlement. **Recommended inference:** keep the in-draw hit-stop short, approximately **50–100 ms**, not 167 ms unless testing proves it remains readable.
- **SWOOB KENO mapping:** Freeze cannon/board on shell contact for one brief beat, then execute the 430 ms boat→chest transform. Do not freeze during miss or use a longer freeze for higher-value hits.
- **RG-C5:** **Safe with constraint:** fixed duration; no tiering by wager, payout, streak or running hit count.
- **Evidence confidence:** **Cited + inferred.** 7/10 frames are cited; 50–100 ms is a translation, not a measured SWOOB KENO result.

### 4. Keep shell travel identical for hit and miss; reveal outcome only at landing
- **What it is:** Build anticipation through a readable projectile flight while preserving outcome uncertainty until the physical impact.
- **Timing numbers:** Local spec fixes **320 ms** shell flight and **340 ms** shot cadence; audio whistle runs from **+40 ms to +320 ms**, ending exactly at impact. **Known ratio:** 320 ms flight / 340 ms cadence ≈ **0.94**.
- **SWOOB KENO mapping:** Cannon recoil/muzzle cue → shell arc → landing. Hit gets flash/chest; miss gets splash/sink. Never shorten the flight for a hit or telegraph a hit via colour/path.
- **RG-C5:** **Safe:** identical flight, camera, audio and anticipation for all outcomes; no near-miss steering.
- **Evidence confidence:** **Measured locally.** The psychological “anticipation before impact” principle is cited by game-feel and slot literature; the exact SWOOB KENO values are measured/spec.

### 5. Use one clean, repeatable shot cadence rather than a casino-speed blur
- **What it is:** Give every draw a predictable readable beat; let anticipation come from the next shot, not from arbitrary pauses or confusing acceleration.
- **Timing numbers:** Local cadence is **340 ms** per shot, with **10 shots = 3,400 ms** of shot clock before settlement animations. Secondary Plinko reporting puts complete online rounds around **2–5 s**, but is not Stake-specific.
- **SWOOB KENO mapping:** One cannon fire per drawn number at the 340 ms rhythm. Each shell’s 320 ms flight overlaps the cadence only minimally, keeping causality legible. Avoid a special final-shot slowdown unless it is a neutral fixed rule applied to every round.
- **RG-C5:** **Safe with constraint:** cadence cannot lengthen based on wager, prior losses, hit count or “almost won” state; no engineered suspense on selected outcomes.
- **Evidence confidence:** **Measured locally; secondary external comparison.**

### 6. Layer feedback across modalities, but keep each cue semantically specific
- **What it is:** Pair the hit’s visual event with a synchronized impact sound and restrained motion; separate cannon, impact, chest and settlement cues so they do not become mush.
- **Timing numbers:** Local audio spec: hit cue parts at **0 ms**, **+100 ms**, **+240 ms** over a **430 ms** visual beat; cannon whistle ends at **+320 ms**. Impact-feedback research identifies sound coherence as a major impact contributor.
- **SWOOB KENO mapping:** Cannon boom/recoil at shot; flash tick at the boat→chest transition; low chest-weight cue at +240 ms. Miss uses splash; no hit cue. Settlement below wager stays silent.
- **RG-C5:** **Safe with constraint:** cue count, amplitude, duration and pitch are fixed; no louder/more numerous feedback as hit count or payout rises.
- **Evidence confidence:** **Measured locally + cited.** The local timings are specified; cross-modal impact benefit is cited.

### 7. Give the player a visible information gain on every hit, including sub-wager rounds
- **What it is:** A hit must materially change the board state even when the round will not pay; the player should understand that the number landed.
- **Timing numbers:** Local hit transform completes within **430 ms**; the lit raft and closed chest persist to round end. The anti-LDW settlement rule is separate: sub-wager settlement is silent/unlit.
- **SWOOB KENO mapping:** Boat becomes chest on every hit. At settlement, a losing/partial-return round gets no celebratory plate, chime, glow or win language; the already-earned in-draw chest remains factual state information.
- **RG-C5:** **Safe:** information is outcome truth, not a reward whose intensity scales with money or hit count.
- **Evidence confidence:** **Measured/spec locally; cited psychology.** Dixon’s LDW work supports separating truthful in-round information from celebratory settlement.

### 8. Stagger multi-hit celebration only after a true win, with arithmetic cap
- **What it is:** On a genuine win only, reveal/open chests in a readable sequence rather than opening all at once; keep the ceremony finite.
- **Timing numbers:** Local spec: **80 ms** shared hit-stop + **70 ms** between chest starts + **760 ms** per chest; at 10 chests total = **1,470 ms**. The audio spec uses a **130 ms** lid cue, shorter than the 70 ms stagger interval, so at most two overlap.
- **SWOOB KENO mapping:** At settlement, only if `payout >= wager && payout > 0`, open chests in row-major order; coins occur once per round, not once per hit.
- **RG-C5:** **Safe with constraint:** ceremony is gated only by the truthful win condition; its timing, brightness, coin count and sound are invariant across payout size and hit count.
- **Evidence confidence:** **Measured/spec locally.** The arithmetic and anti-LDW gate are directly specified.

### 9. Use a restrained count-up that completes quickly and never fakes value
- **What it is:** If the payout display counts, make the count-up an information display after the outcome, not a suspense lever that delays re-arm or obscures net loss.
- **Timing numbers:** Nielsen’s **1 s** uninterrupted-flow threshold and **10 s** attention threshold bound the interaction; **inferred target:** payout count-up should finish in **≤800–1,000 ms**, with no forced multi-second dwell. No source located that establishes a universal casino count-up duration.
- **SWOOB KENO mapping:** For a true win, count from 0 to the exact payout with a fixed, monotonic duration; for payout below wager, show the factual settlement silently or use the already-defined non-celebratory state. Never count a sub-wager return as “WIN.”
- **RG-C5:** **Safe with constraint:** duration cannot scale with bet, payout magnitude, hit count, streak or session; never count up from wager to payout in a way that hides the net loss.
- **Evidence confidence:** **Cited threshold + inferred implementation.** Exact SWOOB KENO count-up timing is **UNVERIFIED**.

### 10. Re-arm promptly after the last truthful beat; let the player choose PLAY again
- **What it is:** End the round cleanly and make the next action available without an unexplained dead period.
- **Timing numbers:** Local motion spec gives a maximum **1,470 ms** win ceremony and local audio gives **800 ms** win cue; user-facing re-arm should occur after the terminal beat, not after a hidden timer. Slot studies report outcome-dependent post-reinforcement pauses, so longer pauses after wins are an observed behaviour, not a reason to force delay.
- **SWOOB KENO mapping:** After the last required hit/miss and settlement state, return PLAY to an unambiguous enabled state. No autoplay-like forced continuation and no hidden 4.8 s lock without visible explanation.
- **RG-C5:** **Safe with constraint:** do not use variable re-arm latency to manipulate play persistence; fixed state-machine timing, visible disabled reason if any, and no outcome-dependent waiting.
- **Evidence confidence:** **Measured/spec + cited.** Exact final re-arm latency is **UNVERIFIED** and must be measured in the live build.

### 11. Keep ambient life independent from the reward channel
- **What it is:** Boats, water, gulls, sails and background motion make the harbour feel alive, but must not appear to celebrate, tease or compensate for an outcome.
- **Timing numbers:** Supplied audio spec proposes ambient events at fixed independent intervals: rope creak **9–23 s**, gulls **18–44 s**, water/music loops **7–17 s**; supplied plan proposes a **25 s** board swell and **3.4 s ±1.6°** boat rock. These are implementation specs, not external empirical laws.
- **SWOOB KENO mapping:** Ambient motion continues through misses, hits and sub-wager settlements; only cannon/shot/hit/splash/chest channels know the game event.
- **RG-C5:** **Safe:** no ambient cue may scale with bet, streak, session, running hit count or payout; no ambient event may be placed as a near-miss.
- **Evidence confidence:** **Measured/spec locally; psychological rationale inferred from RG-C5 and LDW evidence.**

### 12. Refuse manufactured near-misses, LDW celebration and outcome-scaled juice
- **What it is:** Explicitly reject three powerful casino techniques when they misrepresent the result: steering a miss to look almost successful, celebrating a return below wager, or escalating audiovisual reward by money/outcome count.
- **Timing/numeric evidence:** Dixon’s LDW work shows players can treat sub-wager outcomes as wins when paired with win sounds/visuals; systematic near-miss research reports motivational effects but not a safe universal benefit. The local anti-LDW rule is exact: settlement is silent/unlit when **payout < wager**; exact **1.00×** counts as a win. RG-C5 requires identical per-hit feedback across bet, streak, session and running hit count.
- **SWOOB KENO mapping:** Shell path and timing are identical hit/miss; no shell is redirected or slowed because a selected boat is nearby. Hit flash/chest is truthful information even in a losing round; settlement is silent/unlit below wager; no big-win escalation based on payout or hit count.
- **RG-C5:** **Refuse:** these techniques create false outcome interpretation, near-miss reinforcement or bet-scaled excitement, directly violating the stated structural constraints.
- **Evidence confidence:** **Cited + measured policy.** LDW/near-miss findings are cited; exact SWOOB KENO refusal rules are binding local requirements.

## Short-session pacing synthesis

- **KNOWN:** Immediate control feedback should begin inside **100 ms** where possible; ≤200 ms end-to-end interaction latency is a current web performance “good” boundary.
- **KNOWN:** SWOOB KENO’s reliable internal rhythm is **340 ms** shot spacing, **320 ms** flight, **430 ms** hit transform and **280 ms** miss sink.
- **KNOWN:** True-win ceremony is capped at **1,470 ms** for 10 chests; below-wager settlement is silent/unlit.
- **CITED:** Slot players often pause longer after wins; this is a behavioural result, not a mandate to insert a forced delay. Variable-ratio reinforcement explains persistence but is not a license to add deceptive near-miss or LDW feedback.
- **INFERRED:** A satisfying short round should feel like repeated factual acknowledgements every ~340 ms, with each hit resolved within ~430 ms, then a compact terminal beat and an immediately understandable PLAY state. The design objective is “one clear information/reward beat per shot,” not maximum sensory intensity.
- **UNVERIFIED:** Public sources did not provide trustworthy provider-specific Hacksaw, Pragmatic, Nolimit or Stake PLAY→first reveal→spacing→settle→re-arm measurements. Do not copy competitor numbers without frame-measuring a named demo/video.

## Open questions for the designer

1. What is the measured live-build latency from `pointerdown` to visible PLAY acknowledgement on the target mobile device? **UNVERIFIED.**
2. What is the measured live-build latency from PLAY commit to cannon fire, first shell frame and first landing? **UNVERIFIED.**
3. What exact re-arm condition and latency will replace the currently unexplained disabled interval? **UNVERIFIED; measure from settle signal to PLAY enabled.**
4. Does an in-draw hit-stop of 50, 80 or 100 ms improve recognition without making the 340 ms cadence feel sluggish? Requires A/B test with fixed RG-C5 parameters.
5. Does the 430 ms boat→chest beat remain readable on the target phone at 60 fps and under 4× CPU throttle? Requires headed device-truth capture.
6. Does the count-up finish within 800–1,000 ms while preserving exact payout comprehension? The source literature gives response thresholds, not a universal casino count-up number.
7. Can the team frame-measure a named Stake Keno, Stake Mines or Plinko build, plus one named Hacksaw, Pragmatic and Nolimit game, to replace the current **UNVERIFIED** competitor-cadence entries?
8. Does every hit cue remain byte/trace-identical across wager sizes, hit counts, payouts and session positions? Required RG-C5 verification, not a design assumption.
