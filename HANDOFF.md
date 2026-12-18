# HANDOFF — Maze Runner (for the next Claude session)

# START HERE — instructions for a new `opus`-tier orchestration session (rewritten 2026-07-22 evening, after R17)

Current model routing comes only from `~/.claude/agents/AGENTS.md` §1. The launcher maps aliases per native/fleet mode; do not auto-substitute a concrete model ID.

**WHAT THIS IS NOW**: the TRAP CASTLE reskin of Maze Runner is BUILT through seventeen gated
batches (R1-R17, all committed on main, HEAD `c64ce21`; ~80% toward ship). On-screen title is
TRAP CASTLE (working title; naming phase not done). The game opens: shoji doors → the ENTRY
(stake+difficulty) screen whose cinematic hero pane PLAYS TIM'S FINISHED 24s TRAILER on loop
(muted autoplay, speaker chip + volume slider) → START DESCENT goes STRAIGHT into the
trap-door hatch round (key-art plates re-graded under the procedural castle scene, REAL
easy/normal/hard). Fullscreen replay with sound lives behind the help modal. Static roster
characters (NO animation — Tim's standing law). A SIX-LENS VERIFY FLEET has run on the
composed game and every actionable finding is fixed (R14/R15): jesse PASS (comprehension all
green, "AAA" verdict), rg-c5 structural PASS, animotty/autisk/artotty/mobile CONDITIONAL→fixed.

**READ ORDER for a fresh session**: (1) this file top-to-bottom — the R13..R17 blocks below
carry the full per-batch detail; (2) RESKIN-PLAN.md (vision + locked decisions — its "iron
rule" hash is superseded by the R11 hash below); (3) the fleet evidence in `qa/fleet-r13/<lens>/`
if re-litigating any finding. Git log IS the session log (baseline b2b0d18 = old 16a).
**Do NOT touch `inputvideo/`** — that is a SEPARATE handoff (Tim, 2026-07-22: game sessions
work the game handoff only). Its finished product already reached us: `input/intro.mp4` (4K
master, KEEP) → `assets/intro.mp4` (8.5MB 1080p web transcode, wired R16/R17).

**IRON RULES (current)**:
- `js/math.js` is RE-FROZEN at sha256
  `c2ded1417ef1a2bf05b10e618b3647cecdb4cc660fafe689cac7eeb22bcca235` (R11, verotty 4-axis
  PASS, tag `r11-difficulty-verified`). Unfrozen EXACTLY once ever, on Tim's explicit GO. The
  ceremony to touch it again: explicit GO → build → full per-mode battery → verotty → re-pin.
- Rollback points: tag `build-2026-07-16b-preskin` · `r11-difficulty-verified`.
- Verification playbook (below) after EVERY batch: node --check, smoke (both "NONE —" lines),
  sim (legacy 1M rows 96.72/96.68/96.66/96.50 EXACTLY; difficulty cells in [96.3,96.7]; WTA
  symmetric), sha256 math.js, qa/capture-start.mjs UNMODIFIED. Commit per batch; the
  orchestrator verifies INDEPENDENTLY of the maker's report — including LOOKING at the proof
  frames — before committing (this catches real defects; see learnings).
- NO character animation — static keyed webp only. No "Infinity Castle" naming. Ronin Zero +
  his 斬 stay OUT (season REGISTER adopted; the game's kanji is 罠). Copy: middot `·`, never
  em-dash. No >3Hz anywhere; pulses ≤1.5Hz (heartbeat is single-peak 1.2Hz since R14).
- The intro seen-flag is now **mr_seen_intro4**; pane-video volume persists as **mr_vid_vol**.
- Port **8178 = Tim's live server** (root serve.mjs, now with video/mp4 MIME + Range/206).
  Fleet/QA agents get their OWN ports (83xx used so far) with their own serve copies, kill
  only their own PIDs.

**ORCHESTRATION LEARNINGS (2026-07-22 session — the fleet/video arc; trust these)**:
- **Independent verify means LOOKING at whole frames, not reading the maker's checklist.**
  R15's maker proved "CTA visible+tappable" with DOM boxes and shipped landscape frames whose
  top-right corner showed the topbar tabs striking through the panel title — its own captures
  contained the defect it missed. The orchestrator eyeball caught it; fix + 5-case re-proof
  before commit. Instruct makers to describe what they SEE in every frame, then look anyway.
- **Subagent transcripts expire fast — a bounce-back via SendMessage can fail.** When the fix
  is small (one CSS rule), the orchestrator edits directly and re-proves; when big, dispatch
  a FRESH self-contained brief. Never assume a completed agent is resumable.
- **autisk runs its own fix→retest loop via Task and leaves an UNCOMMITTED working tree.**
  After an autisk dispatch, expect game-file changes waiting in the tree: diff them, run the
  full battery yourself, then commit them as their own batch (R14 pattern).
- **Video-in-game gotchas (R16/R17, all learned the hard way)**: (1) `<video>` needs HTTP
  Range/206 to play+seek — a naive static server "works" until it doesn't; root serve.mjs is
  patched, every QA serve copy must be too. (2) The deliberate unload (`removeAttribute('src')
  + load()`) emits a benign `net::ERR_ABORTED` on the mp4 — proof-driver whitelists must match
  `intro\.mp4(\?v=\d+)? :: net::ERR_ABORTED` (the `?v` suffix bit one driver) and NOTHING
  else. (3) Autoplay must start MUTED (no gesture yet); a user gesture later legalizes
  unmute — never auto-unmute. (4) preload=metadata + poster keeps first paint instant; always
  pause+unload the stream when its surface hides. (5) Transcode masters: 72MB 4K → 8.5MB
  1080p faststart did the job; the 4K master stays in input/.
- **Tim iterates placement in terse steps** ("use this as starting video" → "should be at the
  beginning where you can chose stake" → "make sure the video loops" → "add a controll volume
  button"). Build the smallest correct version fast, keep each step a verified commit, and
  fold late asks into the running batch via SendMessage if the agent is still alive.
- **Six QA agents in parallel work cleanly** when every brief is self-contained: own port,
  read-only power rule (write only in qa/fleet-r13/<lens>/), REQFAIL+console listeners
  mandatory, "what you could NOT reach" required in the report. jesse must stay uninformed —
  his brief forbids reading engine code/design docs.
- **CSS-only deltas can't move sim/smoke** (they never load styles.css) — but say so
  explicitly when abbreviating the battery, never silently skip.
- Older learnings (single-Escape contract, no-click-skip + flag re-versioning, 404-masquerade,
  fair-by-construction math, dead dev servers, `cmd //c start` for Tim, Higgsfield economy)
  are preserved in the R1-R12 sections below and remain in force.

**SESSION 2026-07-22 (late) — verotty PASS · baselines re-recorded · R18 · decisions landed**:
- **verotty 4-axis gate on the composed R17 tree: PASS, 0 blocker / 0 major** (report:
  qa/verotty-r17/REPORT.md; sim rows exact, smoke clean, live driver on :8391, frames
  eyeballed). Residual: true on-device 60fps pacing unmeasurable headless.
- **qa frame baselines re-recorded on the R17 tree = new canon** (commit 9873a78; log with
  per-frame descriptions: qa/baseline-r17-RERECORD.md). mobile16b driver predates the entry
  screen — needs a rewrite before its next use.
- **R18 (ef409d0)** — roundRect radius clamped ≥0 (iPhone14Pro IndexSizeError, found by the
  re-record), user-facing em-dash placeholders → middot, r17-proof subtest (b) retargeted to
  the R17 LOOP semantics (was a harness false-negative). Full battery green; canonical driver
  re-run PASS on own :8312 serve copy (qa/serve-8312.mjs, repo-rooted — a serve copy in qa/
  needs dirname(dirname(...)) or it 404s everything).
- **Tim's decisions (2026-07-22)**: 10x pick = **Boss-as-HUD** · RG-C8 = **Both** (shell owns
  policy; game ships hooks + minimal always-accessible UI). Spec: DESIGN-BOSSHUD-RGC8.md
  (c6eaf11) — read it before building; its build order renumbers to R19=RG-C8, R20=key the
  masters, R21=Boss-HUD core, R22=biwa audio.
- **Re-key SOLVED FREE**: inputvideo/character{,1,2}.png are 2048px GREEN-SCREEN masters of
  the boss PLAYING THE BIWA (standing-profile / standing-3/4 / kneel; alpha nominal, keys
  with the roster ffmpeg recipe). No Higgsfield needed. Trailer motif (Tim): his biwa twangs
  OPEN the trap doors — audio stems exist (inputvideo/audio-stems/biwa-twang-1..6).

**WHAT TO DO NEXT (ranked)**:
1. **Tim's still-pending decisions**: (a) naming-phase GO; (b) mr_streak keep/cap; (c) the 5
   small design questions at the end of DESIGN-BOSSHUD-RGC8.md (self-exclusion redirect,
   safety-chip glyph, pose swaps, death twang, WTA reaction scope).
2. **Build per DESIGN-BOSSHUD-RGC8.md**: R19 RG-C8 hooks+UI → R20 key the green-screen
   masters (free) → R21 Boss-HUD core → R22 biwa audio (own rg-c5 pass). Battery + commit
   per batch; orchestrator verifies independently incl. LOOKING at frames.
4. **Art follow-ups from artotty** (non-blocking): board-side character presence (asset
   decision), the dark title-card resting frame (superseded by the R17 loop — verify it no
   longer matters), Hana palette (fold into the roster/naming phase).
5. **themotty naming/lore phase** (needs Tim's GO): final title, commander lore map consistent
   with /season, final 4-fighter pick, NPC reconciliation.
6. **Character select screen** (You hard-defaults to Hana via js/roster.js youPfp).
7. **Ship prep**: dead-code cleanup (R1 sprite helpers tileSpriteFor/drawTileFace,
   backdrop-tomb.png + backdrop-pyramid.png deletable, R16's fullscreen-open path only
   reachable via help replay — keep), BUILD bump + `?v` bump on ALL asset tags together,
   snapshot tag, HANDOFF rewrite. Platform-shell decisions ride along (currency denomination,
   RG-C8 surface, Anton = Google-Fonts network dep the embedding shell must supply).

## SESSION 2026-07-21 (evening) — reskin BUILD R1-R3 (trap door + scenes; NO character work)

Tim's GO: "don't animate characters; start building the trap door and the scenes." Built and
committed three presentation-only batches (codotty maker, orchestrator-verified after each —
sim byte-identical, smoke clean both modes, math.js sha256 frozen, every batch):

- **R1 (8bd5c00)** — tiles are wooden trap-door HATCHES (hit-geometry byte-identical, drivers
  unaffected); safe = hatch swings open + token drops/settles; death = flap breaks downward +
  accelerating plunge out of frame (no bombs/explosions anywhere); round-end reveal = open
  hatches over void; playPluck/playHatchOpen/playFall/playFallDistant (zero-param, RG-C5);
  ALL user-facing bombs→traps copy (internal ids like bombSet/bombCountFor unchanged).
- **R2 (c440eec)** — fully procedural castle-interior-over-abyss backdrop (tomb PNG no longer
  drawn); depth-REGIME table keyed only on section index (S0-1 amber / S2-3 indigo / S4+
  crimson) driving bg/lantern/ember/dust/grade/vignette; castle-shift section beat (parallax
  shear + lattice bloom + playGroan); torch→lantern; G1 epilepsy law verbatim.
- **R3 (4355cd6)** — v3 "fall is the opening" intro as DOM overlay (js/intro.js, MazeIntro),
  ported from the approved mockup, party = medallion tokens (no character art); boss loom =
  assets/trapcommander.webp 77KB with the screen-blend + radial-mask + dark-veil recipe;
  typed dialogue, 72bpm heartbeat (startHeartbeat/stopHeartbeat, smooth luminance ramps, no
  >3Hz); localStorage-gated (mr_seen_intro REPLACES auto-help on first entry, end/skip sets
  BOTH flags → drivers' single Escape still lands in a playable game; smoke's no-localStorage
  path untouched); skippable always; reduced-motion static; replay button in help modal.

**Proven live** via qa/reskin-proof.mjs (frames in qa/frames-reskin/): intro beats render,
Escape-mid-intro → playable game + both flags set, veteran reload clean, hatch board + amber
regime + TRAPS LEFT live, ZERO console errors.

**Later same evening — R4 + R5 after Tim's live review** ("you didn't add the trap castle";
"i dont see the opening scene... add the characters for now just dont animate them yet"):
- **R4 (bc32e40)** — TRAP CASTLE on-screen identity (title/wordmark/aria/fairness+help copy;
  SOLO CLIMB → SOLO DESCENT) + castle-scene legibility raise via the REGIME tables (lit
  mid-wall, readable beams, 3 glowing moon-windows, stronger glow-core, brighter active-row
  timber). Verified on live capture.
- **R5 (59f2c6a)** — STATIC characters (no animation): 4 playable fighters (Hana Katana,
  Takeshi Stormyari, Kenji Ashblade, Kaito Kusarigama — PROVISIONAL pick, Tim hasn't chosen;
  keyed to assets/chars/*.webp) replace the intro tokens (walk-in/tumble/land, whole-sprite
  CSS transforms only); 6-fighter NPC PFP pool; js/roster.js single manifest
  (window.MazeRoster, onerror→colored-dot fallback); rail + WTA lobby PFP chips (visual-only
  hash pick). Intro delivery fixed: 900ms click-grace (Escape/skip button always work) +
  seen-flag re-versioned mr_seen_intro→mr_seen_intro2 (existing profiles see the finished
  intro ONCE more). NOTE: qa/reskin-proof.mjs still probes the OLD flag name (logs
  intro:null — harmless); frames-r5/ is the current proof set.

**R6 (dfb56f1)** — background clicks NEVER skip the intro (only Escape + the visible skip/
continue button); seen-flag re-versioned to mr_seen_intro3 (R5's 900ms click-grace still let a
post-grace click eat the cinematic AND burn the flag — proven fixed live via
qa/intro-noskip-proof.mjs).
**R7 (3d2aba9)** — stake-first ENTRY screen (Tim's ask): solo opens on a Swoobz-BetEntry-
register overlay (stake stepper + 1/5/20/MAX chips reusing setBet/adjustBet/S.bet, cyan START
DESCENT, 'skip the intro this time'), with a looping PROCEDURAL cinematic pane (glow-core /
moon-window breathes ≤1.5Hz, 11s castle-shift, boss webp dark loom). Confirm → (first time)
intro → round auto-starts via the literal #btn-action handler. Escape on entry = idle game, NO
auto-start — the single-Escape driver contract holds (capture-start.mjs passed UNMODIFIED);
entry inert on smoke's no-localStorage path. Proof driver qa/r7-proof.mjs + frames-r7/.
**R8 (42df3b9)** — entry screen restyled to the swoobz-player /ds tokens in the
beta.swoobz.com/season REGISTER (Tim's ask; Ronin Zero + 斬 stay OUT — register only): ink
#07080C, coal-glass hairline panels, ANTON display title (Google Fonts link, entry title
only) + cyan/30 leading rule, well stake box, unfilled active chips (#00D0DE + cyan/30, new
is-active hook in updateHud), one flat #0EA5E9 CTA, 罠 watermark @6%, mono letterspaced
caption. Also FIXED an R7 404 (entry pane boss src .png → .webp — the cutout never rendered
before). Entry-scoped --e-* props; proof qa/r8-proof.mjs + frames-r8b/.
**R9 (773885b)** — front-page composition (Tim: "looks very empty... betting ui on the right
and the cinematic box bigger"): grid 1fr/410px ≥960px, cinematic HERO left (min 66vh, boss
scaled up), betting column right with CTA pinned low (the gap above .entry-panel-foot is the
RESERVED SLOT for the difficulty block), mobile stacks cine(34vh)/controls, procedural
full-bleed bg + vignette. **R10 (b4fcbc8)** — Tim gave ART GO ("you can create art for it...
keep it in the style and theme"): two Higgsfield nano-banana 2K plates (~2 cr) → assets/
entry-abyss.webp (page bg; procedural facades/moons retired) + entry-hatchroom.webp (pane
base, 28s transform push-in; procedural bars/glows retired); boss seated with the
dark-veil-under loom recipe (z-order fix). Capture driver qa/entry-art-shot.mjs. NOTE: the
same two plates are strong candidates for the INTRO's exterior/shaft beats and the in-game
backdrop — not yet wired there.
**DIFFICULTY: NOT SHIPPED, AWAITING TIM** (asked twice now — treat next mention as GO; design
confirmed: math is fair-by-construction (pioneerFactor = 1/q, RTP folded once), so difficulty
= bombCountFor ramp param (EASY gentler / NORMAL = today byte-for-byte / HARD steeper), RTP
stays 96.5% in ALL modes automatically; still needs math.js unfreeze + per-mode RTP battery +
new pinned hash + selector in the reserved entry slot + fair-diff row.) — he asked for a difficulty choice on the entry
screen; real difficulty (traps-per-row modes) means UNFREEZING math.js + per-mode ladder
retune + full RTP re-verify (the fairness modal already has a fair-diff row). Decision offered
(real modes / skip / WTA-field-size mapping), no answer yet — do NOT ship a fake selector.

**R11 (a31324c, tag r11-difficulty-verified)** — REAL DIFFICULTY MODES, Tim's GO ("go"): the
one authorized math.js unfreeze. bombCountFor difficulty ramps (easy 1/.25/.20 · normal ==
legacy verbatim · hard 2/.60/.50, coerce→normal); entry selector in the reserved slot + rail
mode label + fairness diff row + mr_difficulty persistence; RTP 96.5% PROVEN per mode (10M/
mode battery, all cells [96.3,96.7], win% easy>normal>hard; legacy 1M rows byte-identical =
NORMAL is bit-identical to the shipped game). **verotty 4-axis PASS, 0 findings** (grid
recompute 288 cells 0 mismatches, money-path floors intact, difficulty snapshotted at round
start, RG-C5 clean). math.js RE-FROZEN at sha256
c2ded1417ef1a2bf05b10e618b3647cecdb4cc660fafe689cac7eeb22bcca235.

**R12 (8d71aa7)** — shoji-door LOADING SCREEN (Tim's ask): procedural CSS paper doors closed
from first paint (inline critical CSS), slide open on window-load/2500ms cap (1.1s out-expo,
transform-only), initial load only; smoke gated on localStorage BEFORE any timer (smoke runs
setTimeout inline — gate order matters); Escape clears doors+entry via escapeEntry;
reduced-motion never paints them. Proof qa/door-proof.mjs + door-esc-proof.mjs + frames-doors/.

**R13 (2026-07-22)** — key-art plates wired deeper (HANDOFF next-step #2 done): entry-abyss.webp
is now the intro EXTERIOR beat base (cover, dark-graded, 22s transform-only push-in; .intro-sky
made translucent so the architecture reads); entry-hatchroom.webp is the intro LANDED-layer base
(.intro-abyss stack, under the boss dark-veil recipe — the falling SHAFT stays procedural by
design) AND the in-game board base: drawBoardPlate() in game.js draws it cover-fit + per-REGIME
tint (PLATE_GRADE_A/PLATE_BASE_WASH module consts) UNDER the whole R2/R4 procedural scene
(castleBaseGrad washes to 0.42 alpha only when the plate is ready; full procedural fallback when
not — smoke-safe). Stale dead bgImg load of backdrop-tomb.png REMOVED (~2MB). Orchestrator
verified independently: node --check, smoke both NONE, sim EXACT (96.72/96.68/96.66/96.50; all
difficulty cells in band; WTA symmetric), math.js sha256 unchanged, capture-start.mjs UNMODIFIED
passes, frames eyeballed. Proof qa/r13-proof.mjs + frames-r13/ (REQFAIL+console listeners: zero).

**R14 (2026-07-22) — verify-fleet round 1 results + autisk-loop fixes.** Six-lens fleet ran on the
R13 tree (evidence qa/fleet-r13/<lens>/): jesse PASS (comprehension all green, AAA verdict) ·
rg-c5 PASS structurally (hash re-derived, audio/tiers/copy clean) · animotty CONDITIONAL ·
autisk CONDITIONAL · artotty CONDITIONAL · mobile CONDITIONAL. R14 commits the autisk fix→retest
loop output (all re-verified by autisk, then playbook re-run by orchestrator: smoke both NONE,
sim EXACT, math sha unchanged, capture-start UNMODIFIED pass): (1) HEARTBEAT single-peak retune —
introBeat/introVeilBeat now ONE peak per 833ms cycle = 1.2Hz, closing the animotty(2.46 flashes/s,
zero margin)+rg-c5(~2.4Hz vs the ≤1.5Hz law) consensus finding; styles.css comment updated;
(2) rivals-rail clip fix @1366x768 (wide+short media query gives the rail 4-row priority) + visible
scrollbar + is-scrollable bottom-fade toggle in updateRail (presentation-only class); (3) intro
gate-silhouette feather (blur on unclipped wrapper .intro-silhouette-mass — clip-path re-clips
blur, the round-1 lesson); (4) boss veil-bleed stopgap: tighter loom masks (52/76→42/62) + warm
veil tints on intro AND entry pane; FULL fix = trapcommander.webp re-key with real alpha —
NEEDS TIM'S HIGGSFIELD GO.

**R15 (2026-07-22) — fleet backlog batch (items 1-5 of the list below CLOSED).** codotty maker +
orchestrator independent verify (smoke both NONE, sim EXACT, math sha unchanged, capture-start
UNMODIFIED, frames eyeballed): (1) entry phone-LANDSCAPE fixed — .entry-overlay overflow-y:auto
safety net + margin:auto anti-clip + a compact two-column landscape media query
(max-width:959px/landscape/max-height:600px); CTA proven visible+tappable on Pixel7+iPhone14Pro
BOTH orientations. Orchestrator verify caught a maker-missed collision (topbar mode tabs struck
through the panel title in landscape) — fixed via body:has(#entry-overlay:not([hidden])) .topbar
display:none SCOPED to that query (topbar returns when entry hides; portrait/desktop unchanged);
re-proof qa/r15-fix-proof.mjs all 5 cases PASS. (2) board plate read-through: PLATE_BASE_WASH
0.42→0.30, PLATE_GRADE_A [0.22,0.50,0.48], REGIME_BG_MID raised — richer scene, tiles/labels
legible, regimes distinct. (3) .intro-skip ≥44px (59x44 / 85x44 measured). (4) tier-2 win
takeover pushed (TIER_* tier-2 slots + one-shot 680ms crimson edge-flare TIER_FLARE_A keyed on
winTier only; playWin untouched). (5) exterior beat: plate/sky grade lifted, chevron softened
(blur+coal), gate-glow diffused, ground edge feathered. (6) death recap now cites the DISPLAYED
multiplier (1.00x at depth 0); CASH OUT label+pointer suppressed during the shuffle hand-off
(G3 guards untouched). Proof qa/r15-proof.mjs + frames-r15/ (reqfail/console zero).

**R16 (2026-07-22) — Tim's finished trailer wired as the OPENING VIDEO.** Tim dropped the final
24s hyperreal cut at input/intro.mp4 (4K/72MB MASTER — keep) and said "use this as starting
video". Orchestrator transcoded → assets/intro.mp4 (8.5MB 1080p H.264+AAC faststart) +
assets/intro-poster.jpg (title card). codotty wired js/introv.js (window.MazeIntroV, mirrors
MazeIntro's contract): entry → START DESCENT → video fullscreen WITH sound (gesture precedes;
respects sound toggle; ambient bed paused/resumed zero-param) → ended/skip → same onDone →
round auto-starts. Seen-flag re-versioned mr_seen_intro3→mr_seen_intro4 (single MR_SEEN_INTRO
const; bitten profiles see the finished intro once). Escape + 44px skip ›  skip; background
clicks never (R6). preload=none until confirm (8.5MB never taxes first paint). DOM intro
(js/intro.js) RETAINED as the reduced-motion path + error/stall(4s watchdog) fallback — proven
live. Note: the deliberate video unload emits one benign net::ERR_ABORTED on intro.mp4 (asset
serves 206) — proof drivers must whitelist exactly that, nothing else. Verified independently:
smoke both NONE, sim EXACT, math sha unchanged, capture-start UNMODIFIED pass, 8-subtest proof
qa/r16-proof.mjs + frames-r16/ (video advances, skip/ended/skip-checkbox/reduced/Escape-idle
paths all PASS). Serving video needs Range/206 — serve.mjs copies for QA must add video/mp4
mime + Range (see qa/serve-r16.mjs).

**R17 (2026-07-22) — trailer moved ONTO the entry (stake) screen + volume control + loop (Tim's
asks, superseding R16's placement).** The pane video #entry-cine-video (assets/intro.mp4?v=1,
poster, preload=metadata, muted autoplay, playsinline, **loop** — Tim: "make sure the video
loops") is now the .entry-cine BASE in all layouts (procedural plate + boss loom hidden while
it owns the pane; caption stays on top). START DESCENT goes STRAIGHT to the round (no second
showing); the 'skip the intro' checkbox is REMOVED; help-modal replay = the R16 MazeIntroV
fullscreen overlay WITH sound (kept for exactly that path; DOM intro = its reduced/error
fallback). VOLUME CONTROL: ≥44px speaker chip + coal-glass cyan-thumb slider (tap-reveal, not
hover-only), drives video.volume, 0==muted, persists as mr_vid_vol (default 0.8), applies to
the replay overlay too; autoplay ALWAYS starts muted (policy); game topbar sound-off forces
pane muted. Reduced-motion/autoplay-refused → poster + ▸ PLAY chip. Escape/confirm tears down
+ unloads the stream. Verified independently (smoke both NONE, sim legacy EXACT, hash frozen,
capture-start UNMODIFIED pass, loop proven live: seek 23.4s → wraps to ~1.7s still playing,
qa/r17-loop-proof.mjs frame 09). Proof qa/r17-proof.mjs 10 subtests + frames-r17/. NOTE for
drivers: whitelist regex for the benign unload abort must match `intro\.mp4(\?v=\d+)? ::
net::ERR_ABORTED` (the ?v suffix).

**FLEET BACKLOG — items 1-5 (landscape entry CRITICAL, board wash, skip target, tier-2
takeover + exterior beat, jesse's recap/shuffle nits) were CLOSED by R15 above. STILL OPEN —
decision-gated only**: RG-C8 safety-tool surface (platform-shell, Tim) · mr_streak cap
(product, Tim) · trapcommander re-key with real alpha (Higgsfield credits, Tim; R14 stopgap
holds) · in-game bottom-bar 32-40px targets (accepted G4.6 floor, future a11y pass) · Hana
palette + board-side character presence (themotty/asset, roster phase).

**Still open before ship** (in order): (1) full verify fleet — artotty/animotty/autisk/jesse/
verotty/mobile — plus qa frame-baseline re-record (all baselines diff by design now);
(2) art polish candidates the fleet will likely raise: intro exterior is minimal-flat, board
backdrop reads dark, R1/R2 dead code (tomb bgImg path, tileSpriteFor/drawTileFace) wants a
cleanup batch, assets/backdrop-tomb.png deletable; (3) heartbeat headed frame-capture vs the
3Hz law (reasoned, not yet pixel-measured); (4) themotty naming phase (game still titled MAZE
RUNNER — original name pending), commander ladder/10x picks STILL awaiting Tim; (5) Higgsfield
scene upgrades remain optional/credit-gated (build is fully procedural today); (6) ship prep:
BUILD bump + ?v=9 + snapshot tag + this file's full rewrite.

## SESSION 2026-07-21 — reskin planning (what was done, learnings, what's next)

### Done (no game code touched; all planning artifacts)
- **Research**: Infinity Castle visual dossier + 25 reference images →
  `art-ref/infinity-castle/REFERENCE.md` (visual DNA, ufotable production notes, an
  open-source Three.js recreation worth studying, image index, IP safety lines).
- **Inputs analyzed**: `input/style*.jpg` (SF2 arcade presentation refs), `input/trapcommander.png`
  (the boss render), `../input/vending/NOT  FINAL MKOMBAT/` (~56 fighter renders on green
  screen, full-body + PFP each), swoobz-player staging `/ds` (design-system registry = the
  chrome), `beta.swoobz.com/season` (Season 0, boss Ronin Zero — he stays OUT of this game;
  Trap Commander is the NEW antagonist this game introduces).
- **Decisions locked with Tim** (full list in RESKIN-PLAN.md): treatment A (arcade layout +
  full-res keyed 3D characters — preview artifact
  claude.ai/code/artifact/415e10d1-f7d9-4230-bece-d27477f63808), reskin IN PLACE, 4 playable
  fighters + NPCs from the rest, Higgsfield small batch approved in principle (per-item GO
  still needed).
- **Intro mockup iterated to v3 with Tim** (three rounds of his notes: v1 reveal-outside →
  v2 enter-first + boss dialogue → v3 THE FALL IS THE OPENING). Live artifact:
  claude.ai/code/artifact/5bf1c8f8-e0f4-4278-94b6-5e46a72797db · local:
  `art-ref/treatment-preview/intro-mockup.html` (+ treatment-pick.html, the A/B/C page).
  v3 beats: approach → pluck, trapline glows underfoot → floor DROPS them → falling shaft →
  LAND in first layer → boss types his intro ("TRAP COMMANDER · First of the Commanders")
  on a 72bpm heartbeat loom → hatch-floor board. Verified frame-by-frame via
  `qa/intro-mock-verify.mjs` (puppeteer beat-capture; screenshots land in the session
  scratchpad `preview/`).
- **Falling mechanic locked** (replaces bombs): safe pick = drop + LAND next room; trap =
  fall out of frame, heartbeat stops. Same math, same rows.
- **10x ideas pitched, AWAITING TIM'S PICK** — castle shuffle, boss-as-HUD, commander
  ladder/collection, one-verb-fall + supporting list. Condensed in RESKIN-PLAN.md bottom
  section. DO NOT start the visual build until Tim picks.

### Learnings (trust these; they cost iteration)
- **Mockup-first is Tim's approval loop**: he asked for a visual preview before approving
  credits, then refined via three note rounds. Pattern that worked: `preview/template.html`
  (placeholders) → node one-liner injects data-URI assets → publish Artifact + copy to
  `art-ref/treatment-preview/` + `cmd //c start` to auto-open (he could not find the artifact
  link the first time — always open it locally for him too).
- **Roster keying recipe**: green-screen renders key clean with ffmpeg
  `colorkey=0x00FF00:0.28:0.08,despill=type=green:mix=0.6:expand=0.3`. The trapcommander.png
  has a DARK bg (not green): for loom effects use `mix-blend-mode:screen` + a radial
  CSS mask feather + a dark veil layer under him, and pulse `brightness()` — without the mask
  his rectangular frame shows; without the dark veil he washes out.
- **Mockup CSS gotcha**: the stage uses `.stage *{position:absolute}` — any flex/grid
  component inside (dialogue box) needs an explicit `position:static` override for its
  children or the layout silently collapses.
- **Copy register applies even in mockups**: em-dash in the boss nameplate was a violation;
  use `·` (middot). No lip-sync in any generated clip, ever — dialogue lives in a typed text
  box, the body acts (this also gives every future commander a reusable intro template).
- **Reference stills are contaminated**: `ic-env-motionbgs.jpg` has a falling Tanjiro figure
  in the left third — any internal comp must crop `x>1700` (source 3840w). All art-ref images
  are copyrighted mood reference ONLY, never ship, never a generation style target.
- **Heartbeat/epilepsy rail**: dread pulse at ~72bpm (1.2Hz) luminance ramps only; the >3Hz
  ban from the G1 torch fix applies to every new flash effect.
- Escalation (boss closer, heartbeat faster per depth) must be TABLE-DRIVEN per section
  index — same RG-C5 doctrine as TIER_*.

### What to do next, in order
1. Read `RESKIN-PLAN.md` fully. Then get Tim's pick on the 10x ideas (he asked "how do we
   make it 10x better", got the pitch, has not chosen). Offer the recorded recommendation:
   boss-as-HUD + commander ladder are the movers; castle shuffle is the juice; one-verb-fall
   is discipline. A cheap browser mockup of shuffle + boss-reactivity was offered.
2. Higgsfield batch: write the exact prompts (use `prompt-craft` + `higgsfield-generation`
   skills; batch list in RESKIN-PLAN.md), show Tim, generate ONLY after per-item GO.
3. Phase 1 (themotty): theme bible, ORIGINAL game name (never ship "Infinity Castle" — it's
   ufotable's film title), pick the 4 playable fighters from the roster, commander lore map
   consistent with /season.
4. Build phases 2-6 per RESKIN-PLAN.md. In-place edits; after EVERY batch run the
   verification playbook below (smoke + sim output must stay IDENTICAL — math is
   byte-frozen, sha256 in "math contract" below). Commit per batch like the uplift did.
5. Full verify fleet + snapshot + rewrite this HANDOFF when the reskin ships.

**The pre-reskin backlog (tier-2 win force-hook, platform-shell decisions, LOW polish) still
exists further down this file — it rides along into the reskin rather than blocking it.**

## What this is

Standalone **zero-build** HTML5 Canvas2D casino game (Squid-Game glass-bridge descent through a
torchlit Egyptian tomb). Classic `<script>` tags — **NO React, NO Vite, NO bundler**. Two modes:

- **SOLO CLIMB** — turn-based descent with 3 NPCs. Pioneer (risk → multiplier step ×1/q) or follow
  (safe, +0). Cash out on your turn.
- **WINNER TAKES ALL** — 6 seats ante the same stake (shown in OP, 1 OP = 1.00), spin picks first
  pioneer, last runner standing takes pot × RTP.

## The math contract (NEVER break these)

All money logic lives in `js/math.js` (`window.MazeMath`, pure, no DOM). sha256
`c2ded1417ef1a2bf05b10e618b3647cecdb4cc660fafe689cac7eeb22bcca235`. Difficulty modes added R11
(easy/normal/hard `bombCountFor` ramps; NORMAL == legacy bit-identical; RTP 96.5% on every difficulty
proven by the per-mode sim battery 2026-07-22). Invariants:

1. **RTP 96.5%** (`RTP_BPS = 9650`), folded in exactly once at cash-out via `displayMultBps()`.
2. **Three `Math.floor` truncations** on the money path — all house-favored. Never add round/ceil.
3. **WTA fairness by symmetry**: uniform first pioneer + fixed rotation + i.i.d. boards ⇒ 1/N each.
4. `bombCountFor` never produces a 0-safe board.
5. `math.js` load-time `selfCheck()` throws on drift — check console first if boot fails.
6. **RG-C5**: audio `play*()` zero-param, module-const timings; money-path randomness ONLY from the
   seeded `S.round.rng`. Win-celebration VISUAL tiers key ONLY on the fixed depth-milestone table
   (`winTier`, `TIER_*` lookup tables — keep them tables, never arithmetic-on-value); `playWin()`
   amplitude byte-identical always.
7. **G3 deferred credit**: cash-out/pot credit is applied EXACTLY ONCE at `winbeat` phase expiry
   (`S._pendingCredit`). The guards that make this safe: `setMode` excludes `winbeat`, `onAction`
   no-ops during it, PLAY AGAIN only exists post-credit, reduceMotion credits immediately. If you
   touch endRound/cashOut/wtaWinner, re-verify all four guards.

## Verification playbook (run ALL after any change)

```
cd <this folder>
node --check js/game.js && node --check js/math.js
node smoke.mjs    # must print "NONE — controller ran clean end-to-end" for BOTH modes AND exit
node sim.mjs      # Solo low-variance 96.72/96.68/96.66/96.50; WTA field-6 = 96.50% + symmetric seats
```

**Visual verification** (server + puppeteer-core in `qa/`):
```
node serve.mjs                      # 127.0.0.1:8178, no-store (run in a USER terminal)
cd qa
node capture-start.mjs / capture-myturn.mjs / wta-shot.mjs out.png / capture-fixes.mjs prefix
```
- **ALL drivers must press Escape ~600ms after page load** — build 16b auto-opens the how-to modal
  on fresh profiles and every puppeteer run is a fresh profile. The four canonical drivers already
  do this; any NEW driver you write must too, or its clicks land on the modal scrim.
- Frame baselines: `qa/frames-verify/` (16b canonical), `qa/frames-g3/` (beat choreography dense
  frames), `qa/frames-h1/` `qa/frames-g4/` `qa/frames-f1/` `qa/frames-f2/` (batch proofs),
  `qa/frames-jesse2/` (fresh-player walkthrough, 80 frames), `qa/frames-assess/` (OLD 16a build —
  before/after comparisons).

**Ship discipline**: bump `var BUILD` in `js/game.js` AND `?v=N` on all index.html asset tags together.

## What this session did (the 10x uplift — summary; git log has full detail)

Fleet-orchestrated: 9-lens assess (all REVISE) → 6 build batches → 7-lens verify → 2 fix rounds.
- **D1** audio.js: torchlit-stone palette (noise/filter primitives), ambient bed (brown-noise
  room-tone + torch-crackle scheduler, `startAmbient/stopAmbient`), 8 new cues. RG-C5 preserved.
- **G1** game.js scene: depth factor off eased cameraDepth → cool-dark grade/vignette/torch dimming;
  parallax planes; camera overshoot + torch pulse on section advance; warm relight of past rows;
  recessed board well; depth-scaled dust + embers; flicker epilepsy fix (no >3Hz component).
- **G2** game.js tokens/board: 6-layer cached medallion token sprites (smoke-safe fallback);
  Kilo recolored periwinkle; colored ordinal pins; engraved warm-gold tile stakes; responsive
  tile-label chips below 92px tile width (mobile collision fix); keycap hints; emerald rim-light.
- **G3** game.js beats: 700ms held-breath pioneer reveal (suspense phase); solo 220ms hold; death
  beat (70ms hit-stop, tile crack halves, medallion plunge, desat); win climax (80ms hit-stop,
  burst + coin sparks to BALANCE, deferred credit, depth-tier table); multiplier single eased
  source (top-left == CASH OUT == rail); WTA spinner comet + final-two spotlight; NPC deliberation
  leans; full audio wiring.
- **H1** styles/index/HUD fns: carved cartouche panels; ember multiplier meter; conic timer ring;
  live actor ticker (the '...' is gone); sidebar DESCENT DEPTH gauge + stats; mobile pill stacking.
- **G4** meta/copy/a11y: descent log (mr_deepest/mr_bestx/mr_streak); NPC archetype voices with
  reactive lines; OP formatted like BALANCE + one-time coachmark; 'Fairness code' + (i); help
  auto-open once (mr_seen_help); aria-live/aria-selected/focus-trap/focus-visible/hit-targets.
  Plus a re-derived fix: setMode force-hides #lobby (was left blocking clicks when switching away).
- **F1** verify fixes: banner sign bug (+-0.04 → -0.04), TIER_* lookup tables, follow-reveal muting
  (0 particles, faint bloom), bombs-counter clamp, coachmark wording (no 'credits' — RG-C7),
  baseline em-dash removed from fairness copy, safe-area-inset-bottom, WTA rail overflow fix
  (footer proven inside panel at 6 runners), mobile hit targets 40/34px, touch-action manipulation.
- **F2** jesse re-gate fixes: net-negative cash-out shows loss treatment + 'CASHED SHORT' (never
  win-green); record flourish needs prior record AND net-positive; fairness (i) opens pre-round
  with placeholders (was silently no-opping on S.lastFair null); inline SVG favicon.

Verify verdicts: artotty PASS (10 dims, all ≥7, cohesion 6→8) · animotty PASS ("death no longer
out-dramatizes winning") · verotty PASS (all gates re-run, deferred credit proven) · autisk/mobile
REVISE→fixed in F1 · jesse re-gate REVISE→fixed in F2 · rgc5 FAIL→BLOCKER fixed in F1, remainder
are platform-shell decisions (below).

## Gotchas / learnings (non-obvious — trust these)

- **`#mult-val`, CASH OUT and the rail your-row now share ONE eased value** (`liveMultText`). The
  banner shows the exact settled value. Do not reintroduce a second writer.
- **smoke.mjs stubs the canvas ctx** — new ctx APIs need a noop in `makeCtx()`. The uplift
  deliberately avoided needing any (scaled arcs instead of `ellipse()`, etc). Offscreen-canvas
  sprite caches (medallions, column shadows) detect stub contexts via `getImageData` absence and
  fall back to flat rendering — keep that guard pattern.
- **No debug hook ships** (`window.__maze` stays removed). Drivers work geometrically; the active
  row band snap in `onCanvasPointer` is forgiving.
- **Auto-help modal**: every fresh profile gets it; drivers press Escape (see playbook). It's
  localStorage-gated (`mr_seen_help`); smoke's stubs have no localStorage — every access is
  try/catch guarded; keep it that way.
- **Ambient audio** starts on first round-start gesture and is gated by the sound toggle; all new
  WebAudio nodes are feature-detected so headless environments stay silent and the process exits.
- **openFair() must never silently no-op** — it now renders placeholders pre-round (F2). The (i)
  in the rail and `verify this maze` in the banner both call it.
- **game-balance-analyst has no Bash** — run sims yourself or use verotty.
- **Background processes die between agent turns** — run serve.mjs in a user terminal. DEV-SERVER
  HYGIENE LAW: check `netstat -ano | findstr :8178` and only kill a PID whose command line points
  at THIS game.
- Chrome for puppeteer-core: `C:\Program Files\Google\Chrome\Application\chrome.exe`, 1180×780 @1.5.
- Copy register: no em-dashes; emerald=safe, rose=trap, cyan=you/action (4-job cyan economy);
  warm tomb + cool accents is deliberate.
- Art pipeline: backdrop/tiles were Higgsfield-generated (16a era). Everything the uplift added is
  PROCEDURAL (medallions, HUD, FX) — no credits were spent this session (human-gated).

## What to do next (ranked)

1. **Platform-shell decisions for Tim/compliance** (rgc5 audit, not code-fixable here):
   (a) real-currency denomination on BALANCE/BET/banners (bare decimals today); (b) session-limit /
   self-exclusion / reality-check surface (none in this standalone build — is it embedded in a
   Swoobz shell that supplies them?); (c) whether the persistent localStorage streak counter should
   exist / be capped.
2. **Tier-2 win verification gap**: nobody has SEEN the full-takeover win tier live (needs S5+
   depth). Per force-state-hooks doctrine, consider a dev-gated force hook (NOT shipped) or a
   scripted deep run to capture it; artotty + animotty both want the proof frame.
3. **Deferred polish backlog (all LOW/MEDIUM, recorded by the verify fleet)**: NPC gem cores get
   the You-orb bevel treatment; in-game reduced-motion toggle (+ live matchMedia listener);
   solo rail 'OUT' vs '✓ banked' wording pass; mid-run NPC bomb reveal rose shockwave; audible
   audio-motion sync pass (headed, verify cues land on beats); per-frame token gradient bake if a
   perf pass ever shows pressure; 'MAX' bet cap (500) unexplained.
4. **Optional Higgsfield asset batch** (credit-gated, needs Tim's OK): NPC medallion sprite sheet,
   celebration banner art, cooler bomb-tile variant. The procedural versions are shippable; this is
   an upgrade, not a gap.
5. **jesse LOW trivia**: 'NPCs fill the rest at start' jargon, '×5.79 (17% to win)' density.

## File map

```
index.html         shell + help/fair modals + coachmark + depth gauge; ?v=8; inline SVG favicon
styles.css         carved-stone chassis over dark glass; ember meter, timer ring, ticker, gauge,
                   focus-visible, safe-area, mobile hit targets
js/rng.js          mulberry32 + seed/hash commit (UNCHANGED)
js/math.js         MazeMath — THE money engine + selfCheck (UNCHANGED, hash above)
js/audio.js        MazeAudio — tomb palette, ambient bed, 14 zero-param cues (RG-C5)
js/game.js         everything else (~2900 lines): state machine incl suspense/hold/winbeat phases,
                   medallion/scene/beat rendering, HUD fns, descent log, chat voices, a11y
sim.mjs / smoke.mjs / serve.mjs   harnesses (smoke untouched by the uplift)
qa/                puppeteer drivers (Escape-patched) + frames-* proof sets + f2-proof.mjs
assets/            backdrop-tomb, tile-stone, tile-safe, tile-bomb (16a Higgsfield set)
```

**Key `js/game.js` anchors** (grep, don't trust line numbers): `depthFactor`/`drawBackdrop`/
`drawBoardWell` (scene) · `buildMedallion`/`medallionSprite`/`drawToken` (tokens) · `drawTileStake`/
`drawLabelChip`/`drawKeycap` (board read) · `SUSPENSE_MS`/`beginDeathBeat`/`beginWinBeat`/`winTier`/
`TIER_*` (beats) · `S._pendingCredit`/`winbeat` (deferred credit) · `liveMultText` (single mult
source) · `setTicker` (idle bar) · `updateRail` (gauge + descent log) · `updateDescentLog`/
`readDescentLog` (localStorage) · `CHAT_VOICE`/`sayVoice` (cast) · `openModal`/`closeModal` (focus
trap) · `openFair` (placeholders pre-round) · `BUILD` const (top).
