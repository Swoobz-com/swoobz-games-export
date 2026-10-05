# STANDOFF audio: architecture and sync spec, r3 (T1)

## r3 changelog

| Item | Finding / ruling | What changed in r3 (section) |
|---|---|---|
| N1 | Swing error was measured against the committed time (self-referential) | **G2:** swing truth is now `truthPerf(contact0) − WHOOSH_LEAD_MS`, clamped to the anchor truth. **A3.5:** no beat commits before the anchor is resolved (rVFC sample or deadline). **G1:** `exchangeConductor.test` case (d) added. |
| N2 | FE money could reach the glue hooks through an intermediate variable | **B:** glue-hook args are exact closed types, and facts are built only by the pure `exchangeFactsFrom` in a scanned module. **G1 (d):** exact type equality. **G5 rule 4:** every added line in every FE hunk that touches audio or plan code is scanned. **G5 rule 7:** a call-site allowlist fixes the argument text of every FE audio entry point. **G5 control (v):** the reviewer's `mood` fixture must FAIL. |
| N3 | No master tap defined | **B:** `masterTap` sits after `master → limiter`. **WI-7** uses it for the unmuted control, the muted window and the peak check. |
| N4 | G1 cases 2 and 3 expected exert beats that A5 lacked | **A5:** the special and block-counter rows now include exert (attacker / counter-winner). G1 values are unchanged and now consistent. |
| N5 | Ambience round 0 was costed at 1 candidate per asset | **F:** ambience gets 2 candidates per asset: 6 pilot + 16 rest = 22 × 20 s × $0.01/s = $4.40, re-costed in the allocation table. |
| N6 | The `<video` regex missed inline tags | **G1 (f):** count via the TypeScript AST (JSX elements with tag `video`) instead of a regex. Frozen count 5, comments are excluded by construction, and every element must carry `muted`. |
| N7 | `expectedUrls` depended on roster unlock state | **B/C:** `preloadSetFor` takes `selectableIds` explicitly. **G3:** the driver clears origin storage, asserts exactly 3 selectable tiles (gargoyle-spear, lich-scythe, oni-tetsubo) or exits 2, and computes `expectedUrls` from that list. |
| (a) | Announcer is a firm YES (Tim, 2026-10-02) | Every "if Tim says yes" is removed (§0, A5, B, F, H, WI-14). Voice lines are in the pilot. Totals are **584** (pilot 162). Voice is costed in F at ≈ $0.02 round 0 against a $0.50 allocation. |
| (b) | K.O. banner stays (Tim, 2026-10-02) | **A5:** the banner (FE:2242) is unchanged and koCall fires at the final contact; both are kept. The open decision is removed from H. |
| (c) | One cumulative $40 cap (Tim, 2026-10-02) | **F:** per-batch caps are removed. The single ledger cap is $40, with a per-category allocation table enforced as sub-caps, a pilot-go gate, and one `minimax/music-3` comparison cue. **WI-10/12/13** acceptance is rewritten to match. |

## r2 changelog (history)

| # | Reviewer finding | What changed in r2 (section) |
|---|---|---|
| 1 | Swing, exert, parry and clash-swing leads mixed clip ms with real ms | A5 defines every lead in real ms after `/CLIP_RATE`. A2 adds `c0r`. G1 cases rewritten. |
| 2 | "No finale for sanctum" contradicted the brief | §D: sanctum final-boss arrangement keyed by `arenaId` only, ±1 LU; G1 (h) added. |
| 3 | Diff-guard `if/else` allowlist let money reach audio | G5: exact-line allowlist, a line scan, and positive/negative controls. |
| 4 | Commit rule vs. single source | A3.5: commit is binding for both consumers; re-commit moves both. G1 late-sample cases added. |
| 5 | Sweep test was vacuous | A2 frozen clamped-take set; G1 equality. |
| 6 | G3 subset checks passed on zero audio | G3: set equality + byte floor; synth-liveness. |
| 7 | WI-7 mute check had no positive control | WI-7: unmuted control first. |
| 8 | rgc5 (f)(g) had no liveness term | G1 (f) frozen count; (g) status-expected loop count. |
| 9 | `'failed'` ambiguity; friend joiner side | A7: `'failed'` semantics quoted; joiner is p1 locally; friend driver added. |
| 10 | Whoosh had no runtime measurement | B `sfxSwingTap`, C synth swing voice, G2. |
| 11 | Frequent sounds had < 3 variants | F: raised to 3; remaining single-variant slots labelled. |
| 12 | Non-measurable criteria | Numbers given; koFall optional. |
| S1 | Self-found | The friend LocalSim provider tests cited in r1 do not exist; replaced by `qa-friend-audio.mjs`. |

---

Everything here comes from reading the code. Nothing was run. Line references are to HEAD `5f5f302`. In the text, **FE** = `src/ui/FightExperience.tsx`, **FP** = `src/provider/fightProvider.ts`, **FA** = `src/audio/fightAudio.ts`. Lines read for r2/r3: FP:686, 859, 868, 896-960, 1036-1060, 1338-1357; `fightCampaign.ts:34-35` and `282-295`; `matchTransport.ts:57-87`; every `<video` occurrence in `src/ui` (5 JSX elements at FE:316/1187/1258/1513/1547, plus 5 comment mentions); and the test-file list.

---

## 0. Decisions at a glance

| # | Decision | Reason |
|---|---|---|
| D1 | Visual contact and impact sound get their times from one runtime object, the **ExchangeConductor** (`src/fight/exchangeConductor.ts`). It is fed by one pure **ExchangePlan** (`src/fight/exchangePlan.ts`). | The bug today has two clocks: the provider plays audio at t=0 of resolve (FP:809-813), while the UI fires visuals from wall-clock `at()` timers (FE:1985-2026). |
| D2 | Beat times are anchored to the attacker video's **first presented frame** (from `requestVideoFrameCallback` `expectedDisplayTime`/`mediaTime`). They are re-anchored after every hitstop. A bounded deadline falls back to the nominal timeline. | That is what the screen actually shows. The bounded fallback means nothing ever waits. |
| D3 | Audio is scheduled ahead of time on the AudioContext. The conductor's `performance.now()` targets are mapped to context time with `getOutputTimestamp()`, so output latency is included. | Reacting to frame events would add 16-50 ms plus output latency and miss the 30 ms target. |
| D4 | The provider keeps phase-anchored, identity-free sounds: banners, lock-in, clock tick, stake commit, payout, victory/defeat and flawless. Every impact-family call is **deleted** from the provider. | These sounds fire at the provider's own phase transition, which is their visual moment. Impacts belong to the presentation's beats. |
| D5 | Format: **Ogg Opus (`.opus`) primary, AAC `.m4a` fallback**, chosen by a runtime decode probe. Each client fetches only one encoding. | Opus pre-skip is mandatory for decoders to honour, so loop lengths stay exact. Safari support is unverified (§I), and the probe makes that safe. |
| D6 | The transient offset is stored in the manifest (`syncMs`, measured offline) **and re-detected on the decoded buffer at runtime**, using the same pure onset function. | This cancels codec priming and decoder differences without needing to trust them. |
| D7 | Fighter audio identity lives in new `src/audio/fighters/<id>.ts` manifests, bound in the presentation. Character manifests and the provider are not touched. | The provider stays identity-agnostic. `src/characters` gating and tests stay byte-stable. |
| D8 | Special-take sounds are keyed by the **registered clip `url`**, not by position. | Oni's take A is the file `special-b`, and Satoshi/Lady had takes pulled. A positional key would mis-bind silently. |
| D9 | Shield absorb uses a global `shieldAbsorb` voice. Bulk **and guard** use exactly the normal-hit cues. | This matches the brief (bulk = normal hit), and guard mirrors bulk (the longer p1 bar, FE:1642-1648). |
| D10 | **Announcer is firm** (Tim, 2026-10-02): five zero-parameter lines, ROUND / FIGHT / KO / FLAWLESS / VICTORY, on the voice bus. The K.O. banner stays at resolve start (FE:2242) and the KO call fires at the final contact (Tim, 2026-10-02). | Tim's rulings. |
| D11 | **All generation spend sits under one cumulative ledger cap of $40** (Tim, 2026-10-02), with per-category sub-caps. Nothing outside the pilot is generated before Tim's pilot go. | Tim's ruling, enforced in code (F). |

**Doc conflicts the brief or rulings override.** These are recorded in WI-15:
- FA:1-2 and FIGHT-SPEC:63-64 say "No samples". Needs Tim's confirmation.
- FIGHT-SPEC:94 says the announcer is text-only. **Superseded by Tim's 2026-10-02 ruling.**
- CHARACTER-CONTRACT:174-175 says character select gets "no new audio". Needs Tim's confirmation.
- CHARACTER-CONTRACT:158-160 says KO weight is not a bigger effect. In this spec the audio KO layer depends on the event type only. Needs Tim's confirmation.
- The FE:36-38 comment ("the UI never touches audio" in fight) becomes false and must be rewritten.

---

## A. Timing model

### A1. Where the truth lives

- **`src/fight/exchangePlan.ts` (pure, node-tested)** turns *what happens* into *beats with nominal offsets*.
- **`src/fight/exchangeConductor.ts` (clocked; `now`, `setTimer` and `clearTimer` are injected; node-tested with fake timers)** turns beats into **absolute `performance.now()` timestamps**. It owns them for the exchange's lifetime and emits each one to two consumers:
  - `onBeatTimeKnown(beat, perf)`: the audio consumer schedules ahead.
  - `onBeat(beat)`: the visual consumer is a timer at that same `perf`, and replaces today's `at(fn, contactAt)`.
- **Invariant:** at every moment, a beat has exactly one time, and both consumers hold it. A3.5 defines how it may change.

No other code computes a contact time. `deriveContactTimes` (FE:131) moves into `exchangePlan.ts`, keeps identical semantics, and is re-exported from FE so `deriveContactTimes.test.ts:5` keeps its witness.

```ts
type PlanPath = 'clipHit'|'clipClash'|'cssStrike'|'cssThrow'|'cssBlock'|'cssClash'|'reduced';
interface Beat { id: string; kind: 'start'|'exert'|'swing'|'parry'|'contact'|'clash'|'koCall';
  clock: 'p1'|'p2'|'stage'; clipMs: number|null; nominalMs: number;
  index: number; final: boolean; heavy: boolean; clamped?: boolean }
interface ExchangePlan { path: PlanPath; hitstopMs: number; windowMs: number;
  attacker: Side|null; defender: Side|null; move: Move|null; roundEnding: boolean;
  absorb: 'none'|'shield'; attackerState: FighterState|null; attackerTake: number;
  defenderState: FighterState; defenderTake: number; specialUrl: string|null; beats: Beat[] }
planExchange(facts: ExchangeFacts, picks: TakePicks): ExchangePlan
```

The two inputs:
- `ExchangeFacts` is `{ outcome, clashMove, roundEnding, absorb: 'none'|'shield'|'bulk', guarded, reduced, p1Def, p2Def }`.
  - It is built **only** by `exchangeFactsFrom(matchState, lastOutcome, campaignAudioFacts, reduced, p1Def, p2Def)` in `src/fight/exchangeFacts.ts`.
  - `campaignAudioFacts` is `{ absorbed: boolean; defenseKind: 'shield'|'bulk'|null; guarded: boolean }`.
  - Bulk and guard collapse to `'none'` inside the planner, and a test pins that.
- `TakePicks` are the `pickVariant` (FE:116) results. They are still drawn with `Math.random` in the effect and injected into the planner, which keeps it pure. In a StrictMode re-run, the picks are redrawn together with the plan (the existing FE:1838 rule).

### A2. How a contact time is derived

For the chosen take: `contacts = take.contacts ?? [take.contactMs] ?? [DEFAULT_CONTACT_MS]`. These are clip-time ms; `contacts` beats `contactMs`, as at FE:136. The hitstop is `H = roundEnding ? KO_HITSTOP_MS(120) : HITSTOP_MS(100)` (FE:442-443, applied to every contact as at FE:1964).

**All times below are real (beat) ms.** Clip ms are divided by `CLIP_RATE` exactly once, here.

- **Real first contact:** `c0r = contacts[0] / CLIP_RATE`.
- **Nominal offset from the attacker anchor:** `nominal_i = contacts[i] / CLIP_RATE + i·H`.
  - The `i·H` term is the drift fix. Hitstop pauses both videos (FE:1126-1136) but not today's timers, so today contact *i* fires `i·H` early relative to its own frame.
  - Example: thorn-warden throw `[1917, 2208]` gives `[958.5, 1204]` instead of today's `[958.5, 1104]`.
- **Where `i·H` applies:** only on the `clipHit` path, including shield absorb, because FE:1997 and FE:2006 dispatch `hitstop:true` on every contact regardless of `shieldAbsorb`. CSS, reduced and clip-clash paths have a single contact or clash beat, so no accumulation applies.
- **Absolute time:** `abs_i = anchorPerf + nominal_i`, clamped to `latest = resolveStartPerf + W − H − 40`, where `W = roundEnding ? RESOLVE_KO_MS : RESOLVE_HIT_MS`. This is the same guard as FE:137, now applied to absolute time.
  - A clamped beat is marked `clamped: true`. Its truth is the beat itself, not the clip frame.
  - Contacts whose clamped times fall within 20 ms of each other merge into one audio cue. Visual retriggers stay per contact.
- **Phase timing is unchanged.** The provider still flips phase at `RESOLVE_*_MS` (FP:819-883), and every beat plus its hitstop-off lands inside the window by construction.

**Frozen clamped-take set.** I computed this from a grep of manifest `contacts` (anchor latency L0 ∈ {0, 150} ms). WI-4 pins it in a test, and the first run must reproduce it; investigate any disagreement before pinning.

| Path | Clamped at L0 = 0 | Clamped at L0 = 150 |
|---|---|---|
| Hit, non-KO (latest 1860) | ∅ | lich-scythe `attack_block` take 0 (3500 → 1750); lich-scythe `attack_block` take 1 (3667 → 1833.5) |
| Hit, KO (latest 2240) | ∅ | ∅ |
| Clip clash (latest `RESOLVE_MS − 260 − 220 − 40` = 1280, FE:1851; condition `c0r + L0 > 1280`) | eclipse `attack_block`#0 (3167); ir48 `attack_block`#1 (2583); lich `attack_block`#0 (3500) and #1 (3667); oni `attack_block`#0 (2708); sora `attack_strike`#0 (2667), `attack_throw`#1 (2583), `attack_block`#0 (2917) and #1 (2833); thorn `attack_strike`#0 (2792) | the L0 = 0 set, plus hollow `attack_strike`#0 (2333), ir37 `attack_throw`#1 (2333), satoshi `attack_block`#1 (2375) |

Take index = position in `clipVariants(def, state)`. Oni's strike list has one entry, and Sora's has two.

Audio follows the beat (the clamp or freeze), so sound and visible fx stay together. Retiming those takes is a Tim decision; changing `RESOLVE_*` is out of scope.

### A3. Anchoring to actual playback

1. The effect dispatches the attacker state as today. The conductor records `dispatchPerf`.
2. The glue hook `useVideoFrameSampler(side)` uses the active `<video>` for that side. `Fighter` exposes it through a `videoRegistry` ref filled from `videoRefs` (FE:1092).
   - It calls `requestVideoFrameCallback` and reports `{side, mediaTimeS, presentedPerf: meta.expectedDisplayTime}`.
   - Fallback without rVFC: on the `playing` event, `presentedPerf = performance.now()` and `mediaTimeS = v.currentTime`.
3. **Anchor** = `presentedPerf − mediaTimeS·1000 / CLIP_RATE`. This is when clip time 0 was or would have been shown.
4. **Deadline:** `ANCHOR_DEADLINE_MS = min(150, max(0, c0r − AUDIO_MIN_LEAD_MS(25)))`. For example, ir37 `special` with c0r = 125 gives 100 ms. If no sample arrives in time, `anchor = dispatchPerf`. That is today's nominal timeline, flagged `anchorMode: 'nominal'`.
   - **The anchor is *resolved* at the earlier of the first sample and the deadline.**
5. **Commit and re-commit (the single-source rule):**
   - **No beat commits before the anchor is resolved.** This covers start/charge, exert, swing, parry, clash and every contact.
     - A beat whose time is already past at resolution is handed to `cueDisposition` (late-play or drop) by both consumers. The visual fires immediately; the audio follows A6.
     - Example: ir37 `special` with a sample at L0 = 120 → swing at 185, contact at 245 (60 ms apart, as intended).
     - Example: ir37 `special` on the deadline path → anchor = dispatch, swing at 65 is 35 ms late at resolution (100 ms) → `late-play`, which is within the 60 ms whoosh tolerance.
   - **Re-anchor.** After each hitstop resume, the first rVFC sample after `hitstop:false` predicts every not-yet-fired contact: `abs_i' = presentedPerf + (contacts[i] − mediaTimeS·1000)/CLIP_RATE + (hitstops still ahead before i)·H`, then the A2 clamp. A correction is accepted only within `[−40, +250]` ms; anything outside keeps the prior prediction.
   - **Commit.** After anchor resolution, beat *i* commits at the earlier of (a) its accepted re-anchor (for contact 0, the anchor resolution itself) and (b) `abs_i − COMMIT_LEAD_MS(60)`. At commit, time `T_i` becomes binding for **both** consumers: the audio source is scheduled at `T_i` and the visual timer is armed at `T_i`.
   - **Re-commit, the only exception.** A re-anchor arriving after commit moves the beat to `T_i'` only if `|T_i' − T_i| ≥ 8 ms` **and** `now ≤ min(T_i, T_i') − RECOMMIT_GUARD_MS(25)`. The conductor then calls `stop()` on the not-yet-started source (silent), schedules a new one at `T_i'`, and re-arms the visual timer at `T_i'`, all as one operation.
   - Otherwise both consumers keep `T_i`. Neither consumer ever wins over the other: **the beat moves as a unit, or not at all.** A sample arriving after `T_i` is used only for later beats.
6. **Buffering:** a `waiting` event on the attacker video marks the plan `videoUnreliable`. Later re-anchors are ignored and cues follow the last prediction, so nothing chases a stalled video.
7. **playbackRate** enters only through `CLIP_RATE` in the formulas. `mediaTime` is clip time.

### A4. Hitstop accounting (no cumulative drift)

Accounting has two layers:
- **Prediction:** `i·H` is in the nominal plan.
- **Measurement:** the re-anchor or re-commit after every resume absorbs React-effect pause/resume latency (FE:1126) and frame quantisation.

All derived timers re-base on the conductor's absolute contact times: hitstop-off (`T_i + H`), launch (`T_final + H`, FE:2031), impact-clear (FE:1785), the hits-counter hold (FE:2036) and the KO zoom spot (FE:2019). A re-commit moves these derived timers too.

### A5. Beat and cue times per path

All values are real ms. `abs_0` is the (possibly clamped) absolute first contact, and `anchor` is that path's anchor. Lead constants are new presentation module consts:
- `WHOOSH_LEAD_MS = 60`
- `EXERT_LEAD_MS = 250`
- `KO_CALL_DELAY_MS = 150`
- `BLOCK_TINK_MS = 90` (existing, FE:464)

The whoosh's `syncMs` marks its peak.

| Path | Beats | Cues: owner → slot |
|---|---|---|
| clipHit strike/throw | exert at `max(anchor, abs_0 − 250)`; swing at `max(anchor, abs_0 − 60)`; contact *i* at `abs_i` | exert: att→`exert`. Swing: att→`strikeWhoosh` / `throwGrab`. Contact: att→`strikeImpact` / `throwSlam`, def→`hurtMaterial`, def→`hurtVocal` (i=0 only) |
| clipHit special (round-ending) | start at `anchor`; exert at `max(anchor, abs_0 − 250)`; swing at `max(anchor, abs_0 − 60)`; contacts | att→`special[url].charge` at start, att→`exert`, `.release` at swing, `.contact` at each contact. def→`hurtMaterial` |
| clipHit block-counter (move=`block`) | exert at `max(anchor, abs_0 − 250)`; parry at `max(anchor, abs_0 − 90)`; contacts | winner→`exert`, winner→`parry`, winner→`counterImpact`, loser→`hurtMaterial` + `hurtVocal` |
| Any KO string, final contact (`heavy`) | `abs_final`; koCall at `abs_final + H + 150` | add global `koSweet`; def→`koVocal` replaces `hurtVocal`; duck profile `ko`; koCall → voice line `KO`. The K.O. **banner** stays at resolve start (FE:2242), unchanged by Tim's 2026-10-02 ruling. Both are kept |
| Shield absorb (any hit path) | same beats | att→exert + whoosh only, plus global `shieldAbsorb` at each contact. No hurt, vocal, KO layer or koCall. The planner asserts `!roundEnding` |
| Bulk / guard | identical to no-absorb | identical (a test asserts deep-equal cue lists) |
| clipClash | `clashAbs = min(max_k(anchor_k + c0r_k), resolveStart + 1280)`; swing_k at `max(anchor_k, min(anchor_k + c0r_k, clashAbs) − 60)` | each side→whoosh; at clash: p1→`clash` + p2→`clash` + global `clashSweet`; duck profile `clash` |
| cssStrike / cssThrow / cssBlock / cssClash (no clip) | anchor = first rAF after dispatch. Strike: swing at anchor, contact at +`LUNGE_MS` (120). Throw: grab at +120, slam at +`slamAt` = 120 + 3·70 = 330 (FE:2087). Block: striker swing at +0, parry +120, counter +210 (FE:2118). Clash: swings at +0, clash at +120 | same slot mapping as the clip rows (no exert on CSS paths: the 120 ms lunge leaves no lead room) |
| reduced (FE:1801 skips everything) | anchor = effect run; the CSS-family contact, parry and clash times of the outcome, with no swing or exert | contact, parry, clash, KO cues and koCall as above. Audio stays informative |

**Missing or unloaded clips.**
- No registered clip: the CSS path runs, which is exactly today's fallback ladder (FE:1930-1933).
- Registered but not playing: the anchor deadline from A3 applies.
- Sample not decoded at commit time: a synth voice plays at the same context time (§C). Voice lines have no synth; they log `no-asset` and stay silent.

### A6. Audio clock mapping

At commit, `ts = ctx.getOutputTimestamp()` (used only if `ts.performanceTime > 0`). Then:

`ctxAt(perf) = ts.contextTime + (perf − ts.performanceTime)/1000`

If `getOutputTimestamp` is unavailable: `ctx.currentTime + (perf − performance.now())/1000 − (ctx.outputLatency ?? ctx.baseLatency ?? 0)`.

The source starts at `ctxAt(perf) − syncMs/1000/rate`, where `rate` is the ±3% cosmetic pitch (none for voice lines).

`cueDisposition(nowPerf, perf, kind, visible, ctxRunning)` is pure and decides:
- `schedule`
- `late-play`: lateness ≤ 30 ms for contacts, ≤ 60 ms for whooshes, exerts, voice and UI; plays from sample start, never skipping the transient
- `drop-stale`: beyond those thresholds (contacts more than 120 ms late are dropped; between 30 and 120 ms they also late-play)
- `drop-hidden`

### A7. Provider changes (audio lines only)

**Delete** FP:806-813 (the impact choice) and `outcomeSound` (FP:449-465), plus the imports of `playClash`, `playHitStrike`, `playHitThrow`, `playHitBlock` and `playKo` (FP:20-34). No `set*`, `schedule`, `resolveDelay`, engine call or ref changes.

**Victory and defeat** (WI-6):
- **What `'failed'` means.** `evaluateCampaignMatch` (`fightCampaign.ts:288-295`) returns `'met'` when `roundsWonP1 >= roundsToWin` and `'failed'` when `roundsWonP2 >= roundsToWin`; `CampaignMatchResult` is `'met'|'failed'|'open'` (`:35`). So `'failed'` = **the enemy won the node, i.e. the player lost the fight**. It is not a settlement failure, and settlement has no failure value here.
- **Campaign edit.** FP:859 is today exactly `if (result === 'met') playVictory();`. It gains one following line, exactly `else playDefeat();`. The code is inside `} else {` reached only for `result !== 'open'`, so the `else` fires only for `'failed'`.
- **Non-campaign edit.** FP:868 is today exactly `playVictory();` (inside `if (next.matchOver) {`). It becomes exactly the two lines `if (next.matchOver === 'p1') playVictory();` and `else playDefeat();`.
  - Today `playVictory` also fires for the **loser** in CPU and friend mode.
- **The friend joiner is p1 locally.**
  - `pick()` writes the local move to `pendingRef.current.p1` unconditionally (FP:925).
  - Opponent picks arrive through `transport.onOpponentPick` → `oppPickBufferRef` → `pendingRef.current.p2` (FP:1047-1051, FP:907). This holds for both creator and joiner.
  - `startFriendCreate`/`startFriendJoin` (FP:1338-1357) set only `pendingStartRef`, with no side swap.
  - `settleMatch` computes `playerWon = winner === 'p1'` (FP:686).
  - So `next.matchOver === 'p1'` means "this client's player won" on **both** clients. Each client hears its own result, and the two are opposite.
  - The only paths to `matchEnd` are FP:861-862 and FP:869-870 (grep), so no forfeit path bypasses this.
- Both new calls are zero-parameter. `settleMatch`/`settleCampaign` calls and arguments stay byte-identical, and the G5 diff guard enforces it.

**Stays in the provider:** `playRoundBanner` (FP:659), `playFightBanner` (662), `playLockIn` (926, answers input in ≤ 90 ms synchronously), `playClockTick` (995), `playStakeCommit` (1284), `playPayout` (704/755), `playVictory`/`playDefeat`, `playFlawless` (840/873). They stay because:
1. Each fires at a transition the provider owns, which is also when its banner or overlay renders.
2. They are identity-free by nature.
3. They are already called from timers and handlers, not from updaters, so they are StrictMode-safe.
4. Moving them would add a render of latency and a second trigger path.

**Announcer, firm.** Four of the five lines ride the existing zero-parameter provider calls *inside* `fightAudio.ts`, so **FP gains no new call for them**:
- `playRoundBanner` → `ROUND`
- `playFightBanner` → `FIGHT`
- `playFlawless` → `FLAWLESS`
- `playVictory` → `VICTORY`

The fifth line, `KO`, is the presentation's koCall beat (A5).

`fightAudio.ts` keeps all 14 zero-parameter exports and adds `playDefeat`, `playUiConfirm` and `playUiBack`. Internally they now route through the engine (sample, with a synth fallback). FA:18-20's resume-on-every-play is **removed**. Resume happens only on a gesture or on becoming visible (§E).

---

## B. Module layout

| File | Kind | Content |
|---|---|---|
| `src/fight/choreoConsts.ts` | pure | `CHO`, `CLIP_RATE`, `DEFAULT_CONTACT_MS` moved verbatim from FE:104-106/436-490; FE imports them. A value-pinning test is added. |
| `src/fight/exchangeFacts.ts` (+test) | pure | `exchangeFactsFrom(matchState, lastOutcome, campaignAudioFacts, reduced, p1Def, p2Def)`: the only builder of `ExchangeFacts` |
| `src/fight/exchangePlan.ts` (+test) | pure | `planExchange`, `deriveContactTimes`, `resolveBeatTimes`, `reanchor`, `anchorDeadline`, `recommitDecision` |
| `src/fight/exchangeConductor.ts` (+test) | injected clock | per-exchange runtime; `videoSample`, `videoWaiting`, `hitstopResumed`, `dispose()` |
| `src/audio/cues.ts` (+test) | pure | `cuesForPlan(plan) → Cue[]`, sides only with no fighter ids; `EVENT_PROFILE` (frozen const: priority, bus, gain dB, duck profile per `CueKind`) |
| `src/audio/clock.ts` | pure | `ctxAt`, `cueDisposition` |
| `src/audio/onset.ts` | pure | `detectOnsetMs(Float32Array, sr)`, `detectPeakMs`; shared with the offline pipeline via vite-node |
| `src/audio/variants.ts` | pure | `pickSampleVariant(n, last, rand = Math.random)`: no immediate repeat; n ≤ 1 returns 0 without drawing |
| `src/audio/voices.ts` | pure | `admitVoice(active, cand, limits)`: 16 sfx voices, 2 per slot, 1 voice-bus line at a time, steals lowest-priority-oldest, never a higher priority |
| `src/audio/duck.ts` | pure | `duckEnvelope(profile, atCtx)` returns automation points |
| `src/audio/prefs.ts` | pure | `parseAudioPrefs` (corrupt-safe), key `standoff.audio.v1`, `{v:1, muted, master, music, ambience}` |
| `src/audio/director.ts` | pure | `musicSceneFor(phase, arenaId)`, `ambienceFor(phase, arenaId)`, `preloadSetFor(phase, p1Id, p2Id\|null, arenaId, selectableIds)`, `nextBarTime`, `sceneTransition` |
| `src/audio/scheduler.ts` (+test) | injected `AudioBackend` | scopes, dispatch-once, cancel, re-commit (stop unstarted + reschedule), stale/hidden drop, synth fallback |
| `src/audio/webAudioBackend.ts` | DOM glue | bus graph (below), decode, unlock, visibility, format probe, debug log |
| `src/audio/synthVoices.ts` | DOM glue | today's stab and noise tables (FA:76-318) made schedulable at a context time, plus a new `swing` voice and `shieldAbsorb` tink |
| `src/audio/manifest.ts` | types | `SampleRef {url, syncMs, durMs, lufsM, tpDb, samples, bytes}`, `FighterSoundManifest` (incl. optional `koLandMs`), `status: 'synth'\|'pilot'\|'final'` |
| `src/audio/fighters/<id>.ts`, `fighters/index.ts` | data (emitted) | 12 manifests; keys must equal `FIGHTERS` |
| `src/audio/arenas.ts`, `ui.ts`, `voice.ts`, `music.ts` | data (emitted) | arena ambience and music, UI set, the 5 announcer lines, the motif and its arrangements |
| `src/audio/soundsets.ts` | pure | `bindSoundset(fighterId) → Readonly<Record<SlotKey, () => SampleRef\|SynthId>>`: zero-parameter selectors, frozen |
| `src/audio/tooling/genBudget.ts` (+test) | pure, **not imported by the app** | `admitRequest(ledger, request, policy)`: the F spend rules, unit-testable in vitest |
| `src/audio/debug/tapWorklet.js` | debug only | loaded only under `?audiodebug=1` |
| `src/ui/useExchangeAudio.ts`, `useAudioDirector.ts`, `useVideoFrameSampler.ts` | React glue | no decisions inside; **exact closed argument types** (below) |

**Glue-hook argument types (exact, closed; pinned by G1 (d)):**
```ts
type FighterId = keyof typeof FIGHTERS;
interface ExchangeAudioArgs { conductor: ExchangeConductor; p1Id: FighterId; p2Id: FighterId }
interface AudioDirectorArgs { phase: Phase; arenaId: ArenaId; p1Id: FighterId;
  p2Id: FighterId | null; selectableIds: readonly FighterId[] }
```

The conductor is constructed only as `new ExchangeConductor(planExchange(exchangeFactsFrom(...), picks), deps)`. G5 rule 7 freezes the argument text of every call site.

**Bus graph.** Every source goes through `master → limiter → destination`. The buses and their default linear gains are:

| Bus | Default gain |
|---|---|
| music | 0.55 |
| ambience | 0.40 |
| sfx | 1.0 |
| ui | 0.7 |
| voice | 0.9 |
| master | 0.8 |

- Voice carries the five announcer lines (firm, D10).
- Debug-only taps:
  - `sfxImpactTap` is fed by contact, clash and parry cues only.
  - `sfxSwingTap` is fed by swing cues only (whoosh and grab), for G2.
  - **`masterTap` is connected after `master → limiter`**, so it sees the exact signal sent to the destination. It is used for WI-7 (mute control and peak) and for the G2 headroom check.
- The limiter is a `DynamicsCompressorNode`: threshold −3 dB, ratio 20, knee 0, attack 2 ms, release 100 ms.
- Mute sets master gain to 0 before the limiter.
- Panning is fixed per cue: owner p1 at −0.3, p2 at +0.3. Defender cues sit on the defender's side. Voice is centred.

**RG-C5 API shape.**
- The provider-facing entry points are zero-parameter `play*()`.
- Fighter audio is reached only through bound zero-parameter selectors.
- The scheduler's public cue call is `scheduleCue(scope, cueId, atPerf, voice, kind)`. It has **no gain or intensity argument**: gain comes only from `EVENT_PROFILE[kind]`.
- Identity binding is glue only: `useExchangeAudio` maps `plan.attacker`/`plan.defender` to `p1Id`/`p2Id` through `bindSoundset`. The provider never imports `src/audio/fighters`.

---

## C. Asset format and loading

**Format.**
- SFX and voice: mono Ogg Opus at 48 kbps VBR.
- Music: stereo Opus at 48 kbps.
- Ambience: stereo Opus at 32 kbps.
- Fallback: AAC-LC `.m4a` at the same nominal rates.
- At unlock, the engine decodes an embedded ~300-byte Opus probe constant (generated by ffmpeg in WI-10). If that fails, the client switches to `.m4a`.
- Reasoning: Chrome and Firefox `decodeAudioData` handle Ogg Opus with pre-skip and end trimming, so the decoded length is exact, which loops need. iOS Safari Opus decode is **unverified**.
- `staticServer.ts` (MIME table at :33-44) gains `.opus` → `audio/ogg` and `.m4a` → `audio/mp4`.
- Risk: the server falls back to an SPA 200 page for missing files (comment at :175). A missing file therefore *decodes as failure*. The engine treats that as missing (synth fallback plus a debug log), and the coverage test stops it shipping.

**Loudness targets.** Measured offline with ffmpeg `ebur128=peak=true`; all are stored in the manifest.

| Class | Target | True peak |
|---|---|---|
| impacts / slam / counter / clash | −12 LUFS-M max | ≤ −3 dBTP |
| specialContact | −11 LUFS-M | ≤ −3 dBTP |
| parry / shieldAbsorb | −14 LUFS-M | ≤ −3 dBTP |
| whoosh / grab | −18 LUFS-M | ≤ −3 dBTP |
| exert / hurtVocal | −17 LUFS-M | ≤ −3 dBTP |
| koVocal | −15 LUFS-M | ≤ −3 dBTP |
| select / confirm | −18 LUFS-M | ≤ −3 dBTP |
| UI ticks | −24 LUFS-M | ≤ −3 dBTP |
| fanfare / defeat | −16 LUFS-I | ≤ −3 dBTP |
| announcer | −16 LUFS-I | ≤ −2 dBTP |
| music loops | −24 LUFS-I | ≤ −3 dBTP |
| ambience | −32 LUFS-I | ≤ −6 dBTP |

- **Durations:** victory fanfare ≤ 2500 ms; defeat sting ≤ 1200 ms; each announcer line ≤ 1200 ms. They are measured as `durMs` after trim, and the coverage test asserts all three.
- Variant sets: spread ≤ 1.5 LU.
- Arena music loops: within ±1 LU of each other, sanctum included (§D).
- **Mono safety, SFX and voice:** compute the ffmpeg `aphasemeter` mean on the stereo master.
  - If it is ≥ 0.3, downmix to (L+R)/2.
  - If it is < 0.3, take the louder single channel.
  - In both cases the mono result must lose ≤ 3 LU vs. the stereo integrated loudness, or the candidate is rejected.
- **Mono safety, music and ambience:** `aphasemeter` mean ≥ 0.3 and fold-down loss ≤ 3 LU.

**Trimming and transient.**
- Leading silence is cut to a 5 ms pre-roll before onset, and the tail is cut at −60 dB with a 30 ms fade.
- `syncMs` is the onset (whooshes: the peak), detected by `onset.ts`.
- At runtime the decoded buffer is re-scanned and the runtime value is used. A difference over 15 ms from the manifest goes to the debug log.

**Preload policy.** The policy is a pure `preloadSetFor(phase, p1Id, p2Id, arenaId, selectableIds)`. Fetches are keyed by **phase, not gesture**: `qa-mobile-payload.mjs` uses `el.click()` (:63), which is not a trusted gesture, so gesture-keyed fetches would measure zero bytes.

| When | What is fetched |
|---|---|
| boot / title | **0 audio bytes** |
| phase leaves `title` | UI set + the 5 voice lines + menu music |
| `campaignMap` | map music + map ambience |
| `charSelect` | select/confirm for exactly `selectableIds` (passed from `isFighterSelectable` over `ctl.campaign.beaten`), plus select music |
| `stake` (both ids known) | both fighter soundsets + arena music + ambience. In friend mode the opponent set is fetched when `opponentFighterId` arrives; anything missing at resolve plays synth. Never wait. |
| eviction | LRU of 4 fighter sets; at most 2 music buffers decoded |

Only manifests at status `pilot`/`final` contribute URLs; `synth` contributes none.

**Byte budget (arithmetic estimate, not measured):**

| Item | Size |
|---|---|
| one fighter (38 one-shots × ~0.7 s × 6 KB/s, plus containers) | ≈ 200 KB, plus ≈ 20 KB per special take |
| UI set (21) + voice (5) | ≈ 160 KB |
| each music loop (≤ 48 s at 6 KB/s) | ≈ 290 KB |
| ambience (20 s at 4 KB/s) | ≈ 80 KB |

- Campaign path (the one the payload driver plays): UI + voice 160 + menu 290 + map 370 + select 320 + arena 370 + 2 fighters ≈ 400-460 KB, roughly **1.9-2.0 MB**. That is about +6.8% on 28.88 MB.
- **Budgets:** boot audio = 0 B and boot JS ≤ +25 KB. First-match audio ≤ 2.5 MB. Peak decoded audio ≤ 96 MB, read from engine `stats().decodedBytes`.

**Synth fallback.** Every SFX `CueKind` maps to a synth voice taken from today's tables:
- strike → FA:190
- throw → FA:203
- parry/counter → the two halves of FA:217
- clash → FA:176
- KO → FA:238

Plus two new voices:
- `swing`: a 120 ms band-passed noise swell, peak at 40 ms (`syncMs = 40`)
- `shieldAbsorb`: a frost tink

The fallback fires when a sample is missing, failed to decode, or the client is in `synth` status. Fallback is logged per cue. Voice lines have no synth fallback; they are silent and log `no-asset`.

---

## D. Music and ambience

- **One STANDOFF motif** is generated first as the *menu* cue. Its best 30 s window becomes the `audio_reference` for every arrangement through `elevenlabs/music/v2.5` `composition_plan`.
- **Cues:** menu, select, map (calm arrangements) plus 10 arena arrangements, 13 in total. Each has a fixed BPM band (90-110), 4/4 time, and 24-32 bars at ≤ 48 s.
- **SCARLET SANCTUM (`sanctum`) is the final-boss arrangement.** It is distinct and imposing:
  - a full, low-register statement of the motif;
  - choir, low brass and taiko ostinato;
  - heavier harmonic weight;
  - recognisable from the first bar.
  - It is held to the **same** −24 LUFS-I ±1 LU and the same 90-110 BPM band as every arena. "Imposing" comes from arrangement and instrumentation, never from louder or faster.
- **RG-C5:**
  - Arena music is a function of `arenaId` only. `musicSceneFor(phase, arenaId)` has no mode, node, stake or multiplier input. So sanctum sounds identical in a quick duel at 1.92x and on node 10 at 4.00x, because the choice of track never sees the value.
  - Nothing escalates with streak or progress: map music never changes with `beaten`, and there is no per-node layering.
- **Loop construction (offline):**
  1. Measure tempo with an onset-autocorrelation node script.
  2. Find the first downbeat, then cut the body at an integer number of bars.
  3. Seam: equal-power crossfade of the 80 ms *after* the cut end onto the head, then write the exact body.
  4. Store `bpm`, `beatsPerBar`, `samples`, `loopStartS = 0` and `loopEndS`.
- **Seam verification:** spectral flux at the seam must be ≤ the p95 of in-loop flux, and the sample jump ≤ 0.02 FS. Positive control: a hard cut at a non-bar point **must fail**. A 3× concatenation is listened to by ear.
- **Runtime:** an `AudioBufferSourceNode` loops with `loopEnd = manifest.samples / 48000`. A decoded-length mismatch is logged in debug.
- **Scene mapping** (`musicSceneFor`):

| Phases | Music | Ambience |
|---|---|---|
| title, mode | menu | – |
| campaignMap | map | map |
| charSelect, stake | select | – |
| vsIntro through roundEnd | `arena:<effectiveArenaId>` (FE:1627), no restart between rounds | arena, fade in 1.5 s at vsIntro |
| matchEnd | menu, after the sting duck | fade out 2 s |

- **Transitions:**
  - Wait for `nextBarTime` with a 50 ms minimum lead, capped at `min(barSec, 2 s)`; beyond that, use the next beat.
  - Outgoing crossfades over `min(1 bar, 1.5 s)`. Incoming starts on its own bar 0 with a 50 ms fade-in.
  - `requestScene()` returns void and nothing awaits it. Requesting the current scene again is a no-op, which makes it StrictMode-safe.
- **Ducking** (`duck.ts`; attack 15 ms, release 350 ms):

| Event | Music | Ambience | Hold |
|---|---|---|---|
| clash | −6 dB | −4 dB | 200 ms |
| KO final contact | −9 dB | – | 800 ms (the KO zoom hold) |
| ROUND/FIGHT banner | −3 dB | – | banner length |
| announcer line | −6 dB | – | line length |
| victory/defeat sting | −12 dB | – | sting length |

- Arena videos stay `muted` (FE:1547-1558, 1194) and are never read. Ambience runs on its own loop clock. Ambience still plays under reduced motion.

---

## E. Cancellation and lifecycle

- **Scopes.** Each resolve-effect run opens `scope = scheduler.openScope(lastOutcome)`, using the outcome object's identity. The effect cleanup (FE:1819/1887/1906/2145) calls `conductor.dispose()`, which clears the timers and calls `scope.cancel()`. `cancel()` calls `stop(0)` on every source started or scheduled in that scope and removes their cue ids from the fired set.
- **Dispatch-once.** There is at most one *live* instance per `(scopeKey, cueId)`; a re-commit replaces it and never adds one. A StrictMode dev re-run cancels the first run's cues (none commit before anchor resolution, which is ≥ the next frame) before scheduling its own.
- **Phase change and rematch** both pass through that cleanup. The music scene persists if it is unchanged.
- **Unmount:** cancel all sfx, ui and voice; fade music and ambience over 300 ms. `shakeTimer` (FE:1676) is not cleared on unmount today. Leave it alone; it is visual only.
- **Background tab:**
  - On `visibilitychange: hidden`: cancel all non-music scopes, then `ctx.suspend()`.
  - On `visible`: `resume()` (only if previously unlocked), then sync the director to the current phase.
  - While hidden, `cueDisposition` returns `drop-hidden`. After return, throttled `at()` bursts become `drop-stale`.
  - Result: **no backlog, no replay**. This is why the FA:18-20 auto-resume must go.
- **Unlock:** a capture-phase `pointerdown` / `keydown` / `touchend` listener runs once. It resumes the context and starts a 1-sample silent buffer inside the gesture (needed for iOS). It also sets `navigator.audioSession.type = 'ambient'` where that exists (see I8).
- **Friend mode:** every engine entry point is synchronous, returns void, and is wrapped in try/catch. The provider never awaits audio, and `tryReveal`, the clock and the transport have no audio dependency.
- **Portrait curtain:** no audio state change. Single-player freezes the clock (FP:985), so ticks stop by themselves. Friend mode keeps ticking, so the player hears it and is prompted to rotate. Audio controls carry no money, so they need no `inert`.

---

## F. Generation pipeline

**Layout.**
- `scripts/audio/plan.mjs` (vite-node; reads `FIGHTERS` + `clipVariants` and writes `/audio-src/plan.json`, which marks each asset `batch: 'pilot'|'rest'`)
- `prompts/<id>.json` (identity sheets), `prompts/music.json`, `prompts/voice.json`
- `gen.mjs` (fal queue REST with `FAL_KEY` from env, plain `fetch`, no new dependency; every request first passes `admitRequest`)
- `post.mjs` (SFX and voice chain)
- `post-loop.mjs`
- `emit-manifest.mjs` (writes `src/audio/**` data; never hand-edit numbers)
- `costs.mjs` (per-category and cumulative report from the ledger)
- `ledger/ledger.jsonl` (tracked; **one cumulative ledger for all generation**)

Raw outputs go to **`/audio-src/`** (gitignored *with the leading slash*). WI-10 includes a positive control: `git check-ignore audio-src/raw/x.wav` succeeds and `git check-ignore src/audio/fighters/x.ts` fails. ElevenLabs SFX has no seed, so raw files are irreplaceable: back them up outside git and record their sha256.

**Ledger records.** There is one record per shipped asset, plus control records (`pilotGo`, `reallocate`, `probe`):
```ts
{ assetId, batch: 'pilot'|'rest', category, slot, fighterId?, arenaId?, specialUrl?,
  candidates: [{ cand, round, endpoint, model, requestId, prompt, negative, settings,
    submittedAt, completedAt, costUsd, costBasis, chargedTo /* category or 'buffer' */,
    rawFile, rawSha256, verdict, rejectReason, judgedBy }],
  chosen: { cand, reason },
  post: { chain /* exact ffmpeg argv */, ffmpegVersion, trimLeadMs, trimTailMs,
          lufsBefore, lufsAfter, truePeakDb, phaseMean, syncMs, durMs, samples,
          outFiles: { opus, m4a }, outSha256: { opus, m4a }, outBytes: { opus, m4a } } }
{ kind: 'pilotGo', decidedBy: 'Tim', date, verdict: 'go'|'no-go', notes }
```

**ffmpeg post chain (SFX and voice):** decode to 48 kHz f32 → `highpass=30` → `silenceremove` to a 5 ms pre-roll → tail trim and `afade` 30 ms → two-pass `loudnorm` to the class target with the class TP → `aphasemeter` mono rule (§C) → mono → `onset.ts` (`syncMs`) → `libopus` 48k and `aac` 48k. Loops use the §D chain.

**Bounded reroll rule.**
- Round 0 generates `variants + 1` candidates per slot (2 per special-take slot, 2 per music cue, 2 per ambience loop).
- At most **2 reroll rounds per slot**, and every reroll is also subject to the spend rules below.
- Every candidate is judged on the **full suite**: loudness, true peak, duration, onset found, no clipping, phase rule, wordless (by ear; not for voice), material read (by ear). This follows the "regeneration relocates its defect" rule.

**Spend rules: one cumulative $40 cap (Tim, 2026-10-02).** These are implemented in `admitRequest` and called by `gen.mjs` before every submit. The estimate is price × requested seconds (or characters), from the pricing table in `costs.mjs`, corrected after the WI-10 billing probe.

- **R1, cumulative cap:** if Σ `costUsd` over the **whole** ledger plus the request estimate exceeds **$40.00**, refuse with **exit 3**.
- **R2, category sub-cap:** if the category spend plus the estimate exceeds the category allocation, refuse with exit 3. The exception is `--from-buffer`: the request is then charged to `buffer` if `buffer` has room.
- **R3, pilot gate:** any request for a `batch: 'rest'` asset when the ledger has no `pilotGo` record with `verdict: 'go'` from Tim is refused with **exit 4**.
- **R4, comparison cue:** at most **one** `minimax/music-3` request in the whole ledger. It must be for a pilot music asset, the docks arrangement, compared against its ElevenLabs version. It is charged to `buffer`. A second request gets exit 3.
- **R5, unreadable ledger:** an unreadable or corrupt ledger means refuse with exit 3.

**Allocation table.** The sub-caps sum to the $40 cap. The orchestrator's numbers were approved by Tim.

| Category | Allocation | Round-0 candidates (pilot + rest) | Unit estimate | Round-0 estimate |
|---|---|---|---|---|
| fighter SFX + specials | **$4.0** | 189 + 603 = 792 | ~1.5 s × $0.002/s = $0.003 | ≈ $2.38 |
| global SFX | **$1.0** | 36 + 0 | $0.003 (fanfare ~$0.005) | ≈ $0.12 |
| music | **$25.5** | 8 + 18 = 26 cues | 75 s × $0.01/s = $0.75 | $19.50; ~8 rerolls × $0.75 = $6.00 of headroom |
| ambience | **$4.5** | 6 + 16 = 22 (2 per asset, N5) | 20 s × $0.01/s = $0.20 | $4.40; rerolls only via `--from-buffer` |
| announcer | **$0.5** | 5 lines × 10 takes ≈ 500 chars, all pilot | $0.04 / 1000 chars | ≈ $0.02 |
| billing probe + buffer | **$4.5** | probes (~$0.05) + minimax comparison (75 s × $0.002/s = $0.15) + overflow rerolls | – | ≈ $0.20 |
| **Total** | **$40.0** | | | **≈ $26.6 round 0** |

- Pilot round-0 estimate ≈ $8.1: fighter $0.57, global $0.11, music $6.00, minimax $0.15, ambience $1.20, voice $0.02, probes $0.05.
- Ambience is generated at 20 s (Mirelo `ambience=true`, `num_samples=1`), matching the §C byte budget.

**Prompt template (English, one line each block):**
`[ONE-SHOT|SEAMLESS LOOP] · action: <e.g. heavy overhead club strike landing> · identity: <fighter, weapon material, body material, mass> · contact material: <iron on lacquered armour> · weight: <light|medium|heavy> · attack: <sharp transient|soft swell> · body: compact · decay: <tail ≤ N ms, dry, small room> · duration ≈ N s · perspective: close mic, mono, centred · style: arcade versus-fighter, punchy, Street-Fighter-inspired · NEGATIVE: no music, no speech, no words, no crowd, no reverb wash`

Identity sheets (weapon, body and voice character per fighter) come from manifest comments and stills, and are signed off by Tim (WI-11).

**Announcer:**
- Route: `elevenlabs/tts/eleven-v4-turbo`, one stock voice, fixed `seed`, about 10 takes per line, best take chosen by ear.
- Delivery is original. The prompt and judging forbid imitating any existing fighting-game announcer.
- Each line is 1 variant. This is a labelled deviation: RG-C5 needs identical VICTORY/FLAWLESS, and ROUND/FIGHT/KO are fixed calls by genre convention.

**Slots per fighter (15 slots, 38 assets, of which 37 are required; from the 8 `FighterState`s).**

| Slot | Variants | Note |
|---|---|---|
| select | 1 | labelled deviation: deliberate player action, UI-style identity sound, at most once per selection |
| confirm | 1 | labelled deviation: same reason as select |
| exert | 3 | |
| strikeWhoosh | 3 | |
| strikeImpact | 3 | |
| throwGrab | 3 | |
| throwSlam | 3 | |
| parry | 3 | |
| counterImpact | 3 | |
| clash | 3 | |
| hurtMaterial | 3 | |
| hurtVocal | 4 | |
| koVocal | 3 | |
| koFall | 1, **optional** | present **iff** the audio manifest carries a measured `koLandMs`; labelled deviation: once per round, masked by the KO layer |
| victory | 1 | labelled deviation: once per round win, paired with the victory clip |

- **Per registered special take:** charge, release and contact, so 3 each. A special fires only on a round-ending win, which is rare per match, so this is a labelled deviation from 3-5 variants.
- Registered special takes total **26**: gargoyle 3, lich 3, oni 2, satoshi 2, ir37 3, ir48 3, ir56 3, eclipse 2, lady 2, hollow 3, sora 0, thorn 0.
- Unregistered disk files get **nothing**: eclipse `special-b`, lady `special-c`, satoshi `special-c` and `attack-throw`, thorn `special-b`, and `satoshi/old/*`.

**Globals (21).**
- 12 single-variant: pickTick, lockIn, clockTick, roundBanner, fightBanner, flawless, victory, defeat, stakeCommit, payout, uiConfirm, uiBack. These are labelled deviations: RG-C5 requires victory, payout, banners and flawless to be identical every time, and UI ticks are fixed-identity by convention.
- koSweet 3, clashSweet 3, shieldAbsorb 3.

**Voice (5, firm):** ROUND, FIGHT, KO, FLAWLESS, VICTORY.

**Counts.**

| | Shipped assets |
|---|---|
| Pilot | Sora 38 + Oni 44 + IR-48 47 = **129** fighter, + 21 globals + 4 music (motif + docks, torii, sanctum) + 3 ambience + 5 voice = **162** |
| Full roster | 12 × 38 + 78 = **534** fighter + 21 globals + 13 music + 11 ambience + 5 voice = **584** |

- The minimax comparison candidate ships only if Tim prefers it over the ElevenLabs docks cue; then it replaces that cue, and the count is unchanged.
- Pilot counts assume `koLandMs` is measured for all three pilot fighters. Without it, subtract 1 per fighter.
- The pilot's three arenas are each pilot fighter's home node: docks, torii and sanctum. That means the final-boss arrangement and the announcer are both judged in the pilot.

---

## G. Verification

**G1. Node unit tests.** All are `src/**/*.test.ts`, so they are picked up by the existing include.

| Test | What it asserts |
|---|---|
| `exchangePlan.test.ts` | All expected values are real ms; anchor = resolveStart = 0 unless stated. (1) thorn `attack_throw`#0 `[1917,2208]`: contacts `[958.5, 1204]`, swing 898.5, exert 708.5. (2) ir37 `special`#0, KO, `[250,1125]`: contacts `[125, 682.5]`, release 65, charge 0, exert 0, koCall 682.5 + 120 + 150 = 952.5. (3) eclipse `attack_block`#0 `[3167]` (block-counter): contact 1583.5, parry 1493.5, exert 1333.5. (4) Clash sora `attack_strike`#0 (2667) vs gargoyle `attack_strike`#0 (1083): clash = min(1333.5, 1280) = 1280, swing_sora = 1220, swing_gargoyle = 481.5. (5) lich `attack_block`#1, L0 = 150, non-KO: contact clamped to 1860, `clamped: true`, swing 1800, exert 1610. (6) CSS times exactly 120 / 330 / 120-210 / 120, imported from `choreoConsts`. (7) Reduced path has no swing or exert. Shield path has no hurt, vocal, KO or koCall and still applies `i·H`. **bulk ≡ guard ≡ none** (deep-equal). (8) **Sweep:** every registered take of all 12 fighters × L0 ∈ {0, 150} × {non-KO, KO, clash}. The computed clamped set must **equal** the frozen A2 table; any new or removed member fails. Every beat + H ≤ W − 40. |
| `exchangeConductor.test.ts` | Fake timers and a fake video. Every beat's visual fire time **equals** its audio start perf, in every case below. Anchor latency of 80 ms shifts all beats by 80. A simulated 16 ms pause lag is absorbed by the re-anchor (error < 1 ms). A +400 ms jump is rejected. Deadline fallback goes nominal. `waiting` freezes predictions. `dispose()` cancels everything. **Late-sample cases (thorn throw, contact 1 at 1204, commit at 1144):** (a) the re-anchor sample arrives at 1150 with +40 ms correction: re-commit moves both consumers to 1244, exactly one live source, and the first is stopped before its start. (b) The sample arrives at 1190 (< 25 ms guard): both stay at 1204. (c) The sample arrives at 1210: no change to contact 1, and the sample is used only for later beats. **(d) Anchor-resolution case (ir37 `special`, sample at L0 = 120):** nothing is committed before t = 120; the swing commits at 185 and contact 0 at 245. On the deadline variant (no sample), the swing is `late-play` at 100 and contact 0 is at 125. |
| `scheduler.test.ts` | Fake backend. Same `(scope, cueId)` twice gives one start. StrictMode simulation (open, schedule, cancel, reopen, schedule) leaves exactly one live source, and the first is stopped before its start. Re-commit replaces, never adds. Phase cancel. `drop-stale` and `drop-hidden` counts. A missing buffer plays synth at the identical context time (voice: `no-asset`, silent). Start = `T − syncMs/rate`. Voice stealing. A **backend that throws never throws out of a `play*()`**. |
| `exchangeFacts.test.ts` | `exchangeFactsFrom` maps shield/bulk/guard/none correctly from `campaignAudioFacts`, and its output keys equal the closed `ExchangeFacts` key set. |
| `clock.test.ts`, `variants.test.ts`, `onset.test.ts`, `duck.test.ts`, `prefs.test.ts`, `director.test.ts` | `variants`: 10k draws with no immediate repeat; default `rand` is `Math.random` (spy); n = 1 draws nothing. `director`: full phase→scene table; `preloadSetFor('title', …)` has no fighters; the charSelect set equals the select/confirm URLs of exactly `selectableIds`; friend opponent added only when its id is known; repeating a scene is a no-op; bar maths. |
| `genBudget.test.ts` | `admitRequest`: (i) ledger spent $39.90 + a $0.20 estimate → refuse (R1). (ii) A category at its allocation → refuse (R2); the same request with `--from-buffer` and buffer room → admit, charged to buffer. (iii) A `rest` asset without `pilotGo` → refuse with code 4 (R3); with `pilotGo: 'no-go'` → refuse; with `'go'` → admit. (iv) A second `minimax/music-3` request → refuse (R4). (v) A corrupt ledger → refuse (R5). (vi) Allocations sum to exactly 40.00. **Negative control:** a fresh ledger + a pilot SFX request → admit. |
| `audioCoverage.test.ts` | For **each fighter in `FIGHTERS`**, an audio manifest exists. For status `pilot`/`final`, every required slot has ≥ its variant count, and **koFall is present iff `koLandMs` is present**. **Set of special keys == set of registered special `url`s.** Positive control: a fixture keyed `…/thorn-warden/special-b.webm` must fail. All 5 voice lines are present at `pilot`/`final`. Every manifest URL exists on disk in both encodings. Orphan audio files fail. All special-take sha256s are distinct. The ledger has a chosen record whose `outSha256` matches the disk file. victory `durMs` ≤ 2500, defeat `durMs` ≤ 1200, each voice line `durMs` ≤ 1200. |
| `rgc5Audio.test.ts` | (a) Every `fightAudio` export has `.length === 0` and the export set equals the expected list. (b) The import graph of `src/audio/**` (excluding `tooling/`), `src/fight/**` and the three glue files excludes `fightStakes`, `fightCampaign`, `secureRng` and the provider. No app module imports `src/audio/tooling/**`. (c) A forbidden-identifier scan (`/lamports\|stake\|payout\|multBps\|balance\|streak\|receipt\|settle\|committed\|bigint\|\d+n\b/i`) on those files, with only the export names `playStakeCommit`/`playPayout` exempt inside `fightAudio.ts`; positive control: the scanner flags a fixture. (d) Exact type equality (`expectTypeOf<…>().toEqualTypeOf<…>()`, both directions) for `ExchangeFacts`, `ExchangeAudioArgs`, `AudioDirectorArgs` and the `exchangeFactsFrom` parameter tuple against the closed shapes in A1/B. None contains `bigint`, and the `scheduleCue` parameters have no gain. (e) `victory` and `payout` resolve to single frozen `SampleRef`s. (f) **AST count:** parse every `src/ui/**/*.tsx` with the TypeScript compiler API and count `JsxOpeningElement`/`JsxSelfClosingElement` whose tag is `video`. Comments are excluded by construction and inline tags are included. The count **equals 5** (at HEAD: FE:316/1187/1258/1513/1547; update only in the commit that adds or removes one), is ≥ 3, and every element has a `muted` attribute. (g) Arena loop count equals the status-expected count: `synth` 0, `pilot` 3 (docks, torii, sanctum), `final` 10. All present loops are within ±1 LU and inside the 90-110 BPM band. (h) `musicSceneFor` and `ambienceFor` have arity 2, and their outputs for `sanctum` are identical across any calling context; neither function receives mode or node. |
| `providerAudio.test.ts` | Source scan: FP contains no `playHit\w*\|playClash\|playKo` call (positive control on a fixture) and still contains every retained call. |

**G2. Real-Chrome drivers.** Headful Chrome on a real audio device, with `--autoplay-policy=no-user-gesture-required` and `?audiodebug=1`. Each driver starts its own server on its own port, clears origin storage (CDP `Storage.clearDataForOrigin`) unless it seeds a roster, and gives pick input with `page.mouse.click`, never `el.click()`. It **aborts with exit 2** if the build marker `__standoffAudio` is absent.

- **`qa-audio-sync.mjs`** (seeds an unlocked roster on a fresh origin):
  - **Instruments:**
    - The engine logs every cue: `{cueId, intendedPerf, ctxStart, syncMs, outputLatency, disposition, recommitted}`.
    - The rVFC log records, per contact, the presented time of the first attacker frame with `mediaTime ≥ contacts[i]/1000`, and per exchange the rVFC anchor truth.
    - An AudioWorklet on `sfxImpactTap` detects onsets: |x| > −30 dBFS after ≥ 40 ms below −50 dBFS, with an 80 ms refractory period.
    - A second worklet instance on `sfxSwingTap` reports the envelope **peak** within 200 ms after each swing onset.
    - Context frames are mapped to perf time through `getOutputTimestamp`.
    - **This measures graph render time plus reported output latency, not sound at the ear.** That limitation is stated in every report.
  - **Contact truth** `truthPerf(contact_i)`: the rVFC contact frame for unclamped clip beats; otherwise the conductor beat.
  - **Impact error:** `err = audiblePerf(onset) − truthPerf(contact_i)`.
  - **Swing error:** `peakPerf − swingTruth`, where **`swingTruth = max(anchorTruth, truthPerf(contact_0) − WHOOSH_LEAD_MS)`** (N1).
    - This is measured against the *contact* truth, not the committed swing time, so an early whoosh (e.g. 180 ms before an ir37 impact) shows up as about −120 ms.
    - Clash swings use `truthPerf(clash) − 60`, per side.
    - Pass: |median| ≤ 25 ms and p95 ≤ 40 ms. Whoosh timing is perceptually looser.
  - **Liveness, otherwise exit 2:** ≥ 30 contacts, ≥ 5 contacts with i ≥ 1 (thorn throws, gargoyle `strike-b`, eclipse `block-b`, ir37 `special`), ≥ 15 swings incl. ≥ 1 with `c0r < 150`, ≥ 2 clashes, ≥ 1 KO final, ≥ 1 parry, ≥ 1 reduced-motion exchange (via `emulateMediaFeatures`).
  - **Positive control:** `&syncbias=100` adds +100 ms to every audio commit. The driver must measure a median of 100 ± 15 ms on both taps, otherwise exit 2. **Baseline control:** on pre-WI-5 code, contact errors must show the known t=0 defect (hundreds of ms early).
- **`qa-friend-audio.mjs` (needs the relay, so a normal dev build without `VITE_STANDOFF_NO_RELAY`):**
  - Two browser contexts on one origin act as creator and joiner (CREATE ROOM, then JOIN with the code). The match is played to the receipt.
  - Each context's debug cue log must contain exactly one of `victory`/`defeat`, consistent with that context's own receipt (its `WINS`/`playerWon` text).
  - The two contexts' sting outcomes must be **opposite**: one victory, one defeat. That is the liveness and consistency term.
  - Variant `&audiofault=throw` makes every backend call throw. Both contexts must still reach the receipt within the normal phase timings (± 1 s).
- **Gameplay capture:** an ffmpeg `gdigrab` + WASAPI loopback recording of 10 contacts, frame-stepped by eye. This is **manual, and labelled as such**. Device availability is unverified.

**G3. Payload.** Extend `qa-mobile-payload.mjs` to report, per stage, the AUDIO subtotal (`/assets/audio/` URLs) and the exact audio URL set.

- **Roster state is an explicit input (N7).**
  - The driver clears origin storage before BOOT, so `beaten` is all false.
  - It asserts that charSelect shows **exactly 3 selectable tiles** (gargoyle-spear, lich-scythe, oni-tetsubo, per `rosterGating.ts:18-22`); otherwise it exits 2.
  - `selectableIds` = that list is passed to the expected-set computation.
- **BOOT:** audio URL set **= ∅**, and BOOT total ≤ 1.49 MB + 25 KB. The existing `PRESS TO BEGIN` check is the liveness term.
- **MATCH (any status):** the audio URL set **equals** `expectedUrls` = the union of `preloadSetFor(phase, 'gargoyle-spear', 'sora-yari', 'docks', selectableIds)` over the phases the driver visits. The expected set is filtered by manifest status and computed by importing `director.ts` + the manifests via vite-node.
- **At `pilot`/`final`:** `expectedUrls` must be non-empty; MATCH audio bytes ≥ 0.9 × Σ manifest `outBytes` of `expectedUrls` (the floor) and ≤ 2.5 MB.
- **At `synth`:** `expectedUrls` = ∅, and the debug log must show ≥ 1 synth-played contact cue during the match. That is the synth-liveness term, so a 0-byte result cannot pass vacuously.
- The engine's peak `decodedBytes` ≤ 96 MB.

**G4. RG-C5 structural:** `rgc5Audio.test.ts` (above), plus `providerAudio.test.ts`, plus G5 rules 3, 4 and 7.

**G5. Existing gates plus a diff guard:**
- `npx tsc --noEmit` = 0.
- `npx vitest run --pool=forks --poolOptions.forks.singleFork=true`: all green, with the count rising from 281/17.
- `npm run build` clean.
- `node scripts/qa-phase294.mjs` 60/60, kept unextended; new UI assertions live in `qa-audio-ui.mjs`.
- `qa-phase294-receipt.mjs` passes.
- **`scripts/audio/diff-guard.mjs <base>`**, with its classifier as a pure function under unit test:
  1. **Untouched files:** `fightEngine.ts`, `fightAi.ts`, `fightCampaign.ts`, `fightStakes.ts` and `secureRng.ts` have an empty diff.
  2. **FP removed lines** must each byte-match an entry in a frozen list kept in the guard: the 17 lines of `outcomeSound` (FP:449-465), the 8 lines FP:806-813, the five import-name lines, and the single `playVictory();` line at FP:868.
  3. **FP added lines** (whitespace-trimmed) must each be one of exactly:
     - `if (next.matchOver === 'p1') playVictory();`
     - `else playDefeat();` (at most 2 occurrences)
     - `playDefeat,` (inside the `fightAudio` import)
     - a `//` comment line
     - Nothing else: no free-form `if` wrappers.
  4. **Forbidden-identifier scan** with the (c) regex and no exemptions, applied to every added FP line **and to every added line of every FE hunk that touches audio or plan code**. A hunk touches audio or plan code if any of its added or removed lines matches `/\b(play[A-Z]\w*|scheduleCue|useExchangeAudio|useAudioDirector|useVideoFrameSampler|bindSoundset|exchangeFactsFrom|planExchange|ExchangeConductor|pickVariant)\b/`.
  5. **Frozen tables:** exported FP timing consts (FP:312-332), `CHO` and `CLIP_RATE` equal a frozen table.
  6. **Controls**, all in the classifier's unit test. Positive controls that must FAIL:
     - (i) a fixture adding `if (payout > committedStakeRef.current) playVictory();` (fails rule 3 and rule 4);
     - (ii) a fixture changing `export const RESOLVE_MS = 1800;` to `1700` (fails rule 5);
     - (iii) a fixture adding `useExchangeAudio({ conductor, p1Id, p2Id, stake: ctl.stakeLamports })` to FE (fails rule 4, rule 7 and tsc);
     - (v) **the reviewer's N2 fixture**: an FE diff adding `const mood = ctl.stakeLamports > 10n ? 'gargoyle-spear' : 'lich-scythe';` in one hunk and `useExchangeAudio({ conductor, p1Id: mood, p2Id })` in another (fails rule 7, because the argument text is not the frozen form, and rule 4 on the second hunk).
     Negative control that must PASS:
     - (iv) a fixture containing exactly the intended WI-5 + WI-6 FP diff and the intended FE call sites, which proves the guard is not fail-always.
  7. **Call-site allowlist (whole FE file, not only the diff):** every call to `useExchangeAudio(`, `useAudioDirector(`, `exchangeFactsFrom(` and `new ExchangeConductor(` must match one frozen argument text, whitespace-normalised:
     - `useExchangeAudio({ conductor, p1Id: p1Def.id as FighterId, p2Id: p2Def.id as FighterId })`
     - `useAudioDirector({ phase, arenaId: effectiveArenaId, p1Id: p1Def.id as FighterId, p2Id: opponentIdOrNull, selectableIds: selectableFighterIds })`
     - `exchangeFactsFrom(matchState, lastOutcome, campaignAudioFacts, reduced, p1Def, p2Def)`
     - `new ExchangeConductor(planExchange(facts, picks), conductorDeps)`

     Each free identifier in those texts (`opponentIdOrNull`, `selectableFighterIds`, `campaignAudioFacts`, `facts`, `picks`, `conductorDeps`) must be defined by exactly one frozen declaration line, also checked:
     - `campaignAudioFacts = { absorbed: ctl.campaign.absorbed, defenseKind: campaignNode?.defense?.kind ?? null, guarded: ctl.campaign.guarded }`
     - `selectableFighterIds = selectableFighters.map((d) => d.id as FighterId)`
     - `opponentIdOrNull = (phase === 'charSelect' ? null : (opponentId as FighterId))`
     - `picks` built only from `pickVariant(…)` calls
     - `conductorDeps` built only from `performance.now`/`setTimeout`/`clearTimeout` and the scheduler scope

---

## H. Work items

"Money/RNG" means whether the item touches money or RNG *logic*. Every item runs the G5 gates.

| WI | Scope | Files | Measurable acceptance (gate) | Money/RNG |
|---|---|---|---|---|
| 1 | Extract consts and the pure planner and facts builder; **no behaviour change**: the conductor is not wired yet, and the planner is used in nominal mode with `i·H` off behind a flag | `src/fight/choreoConsts.ts`, `exchangeFacts.ts`, `exchangePlan.ts` (+tests), FE imports | Golden test: planner nominal contact times == today's scheduled times for every take and CSS path. `deriveContactTimes.test` unchanged and green. `rgc5Audio` (f) AST count = 5. 60/60 (G1, G5) | no |
| 2 | Engine core, synth-only facade (incl. new `swing` and `shieldAbsorb` synth voices), unlock, visibility, prefs storage, `masterTap` | `src/audio/{scheduler,clock,variants,voices,prefs,synthVoices,webAudioBackend}.ts`, FA rewritten as facade | `scheduler`/`clock`/`variants`/`prefs` tests. 14 exports with `.length === 0`. Driver probe: `stats().state` is `running` after a trusted click and `suspended` after the page is hidden. 60/60 | no (`Math.random` only, asserted) |
| 3 | Instruments and drivers, **run on current code as baseline** | `src/audio/debug/*`, `scripts/qa-visual-sync.mjs`, `scripts/qa-audio-sync.mjs` | Positive control (+100 ms bias) measured at 100 ± 15. Liveness met. Baseline report in `qa-boss/AUDIO-SYNC-BASELINE.md` shows, differenced to cancel L0, median(visual drift at i ≥ 1) − median(visual drift at i = 0) **= H ± 20 ms (80-120 ms non-KO)**, and contact-audio median error ≤ −250 ms (the t=0 defect) (G2) | no |
| 4 | Conductor: video anchor, anchor-resolution commit rule, hitstop accumulation, re-anchor and re-commit; the choreography effect consumes it (visual) | `exchangeConductor.ts` (+test), `useVideoFrameSampler.ts`, FE effect FE:1728-2149 and `Fighter` registry | Conductor tests incl. cases (a)-(d). Sweep test equals the frozen A2 set. `qa-visual-sync`: \|fx dispatch − contact frame\| median ≤ 25 ms, p95 ≤ 45 ms, and the i ≥ 1 p95 is no worse than i = 0 + 10 ms. 60/60 | no |
| 5 | **Impact audio moves**: delete FP:449-465 and 806-813; conductor-driven synth cues for every path (clip, CSS, reduced, shield, clash, KO, swing, exert) | FP (audio lines only), `cues.ts` (+test), `useExchangeAudio.ts` | `providerAudio.test`. Diff guard incl. controls (i)-(v) and rule 7. `qa-audio-sync`: impact \|median\| ≤ 15 ms, p95 ≤ 30 ms, max ≤ 50 ms, i ≥ 1 p95 ≤ 30 ms; swing error vs contact truth \|median\| ≤ 25 ms, p95 ≤ 40 ms; positive control passes. `qa-friend-audio --audiofault=throw`: both contexts reach the receipt. A CPU driver match with `window.AudioContext` deleted reaches the receipt | no (provider edit is audio lines only) |
| 6 | Victory/defeat (fixes the loser hearing victory). Per-fighter select/confirm/victory-foley hooks on synth placeholders. koCall beat wired (voice bus; silent `no-asset` until WI-12 delivers the line) | FP:859 (+1 line) and FP:868 (1 → 2 lines), import line, FE:2175/2715/2755, `soundsets.ts` | Diff guard (exact-line allowlist). CPU receipt-driver run: the debug log shows `defeat` on a loss and `victory` on a win (≥ 1 of each across runs). Campaign run: a lost node logs `defeat`, a beaten node logs `victory`. **`qa-friend-audio.mjs`: creator and joiner each log exactly one sting, matching their own receipt, and the two are opposite.** The debug log shows one koCall beat per KO exchange. `rgc5Audio` (e) | **money-adjacent text only**: two exact lines in the settle branch; `settleMatch`/`settleCampaign` unchanged and diff-guarded |
| 7 | Mix: buses, limiter, ducking, voice limit, prefs UI (mute, master, music, ambience) | `duck.ts`, backend, FE HUD control, `scripts/qa-audio-ui.mjs` | `duck`/`voices` tests. `qa-audio-ui`, **all on `masterTap`** (after `master → limiter`): control present (liveness). **Unmuted positive control first**: peak > −30 dBFS within a 2 s window spanning ≥ 1 contact. Then a trusted click flips `aria-pressed` false→true, and the same scripted window peaks < −90 dBFS. The setting persists across reload. Over a 3-round match unmuted: sample peak ≤ −1 dBFS and limiter `reduction` ≤ 6 dB | no |
| 8 | Music/ambience director with **locally generated placeholder loops** (ffmpeg sine plus a bar click; no credits) | `director.ts` (+test), `useAudioDirector.ts`, `post-loop.mjs` seam metric | Director tests incl. `rgc5Audio` (h). Seam metric passes the placeholder and **fails the hard-cut control**. Tap-measured scene change lands on a bar boundary ± 5 ms; maximum wait ≤ 2 s; decoded length == `samples` | no |
| 9 | Loader, manifest types, coverage tests (status `synth`), format probe, server MIME, payload audio accounting with explicit roster input | `manifest.ts`, `fighters/*.ts` (empty, `synth`), `staticServer.ts` MIME, `qa-mobile-payload.mjs` | `audioCoverage.test` incl. the unregistered-take positive control. G3 at `synth`: 3-tile roster precondition met; BOOT set = ∅; MATCH set = ∅ with the synth-liveness term; boot ≤ 1.49 MB + 25 KB | no |
| 10 | Generation pipeline, dry-run, **one cumulative ledger with the $40 cap, category sub-caps, pilot gate and minimax limit**, post chain, `/audio-src/` ignore with controls. **Billing probes** (one 1-s ElevenLabs SFX call, one 1-s Mirelo call; ≈ $0.05, charged to buffer) | `scripts/audio/*`, `src/audio/tooling/genBudget.ts` (+test) | `genBudget.test` (i)-(vi) plus the negative control. Dry-run writes `plan.json`: per fighter 15 slots / 38 assets (koFall conditional), 26 special keys, 21 globals, 5 voice, 13 music, 11 ambience = 584, with 162 marked `pilot`. Probe ledger records `requestId` + `costUsd`. The `costs.mjs` pricing table is corrected to the probe-measured billing basis before any batch, and the report shows cumulative spend ≤ $0.10. **Needs: fal balance confirmed ≥ $40** | no |
| 11 | Identity sheets and prompt kits for the pilot, incl. the sanctum final-boss brief and the announcer delivery brief | `scripts/audio/prompts/{sora-yari,oni-tetsubo,ir48-hex-paper-lord,music,voice}.json` | Every slot has a filled template with no empty field (schema check). **Tim sign-off** | no |
| 12 | Pilot batch: generate, post, emit, wire (status `pilot`); the 5 voice lines; **one `minimax/music-3` docks comparison cue** | `public/assets/audio/**`, `src/audio/**` data, ledger | Coverage at `pilot` for the 3 fighters + 21 globals + 5 voice. Variant spread ≤ 1.5 LU. Seams pass. `rgc5Audio` (g) = 3 loops, ±1 LU incl. sanctum. G3 MATCH set equality + byte floor + ≤ 2.5 MB. `qa-audio-sync` re-run with samples meets WI-5 numbers. **`costs.mjs`: cumulative ledger spend ≤ $40 and every category ≤ its allocation; exactly one `minimax/music-3` request, with Tim's A/B verdict recorded.** **Tim in-game go/no-go, written as the ledger `pilotGo` record** (incl. "sanctum reads as final boss", "announcer works") | no |
| 13 | Roster rollout: 9 fighters, 21 more special takes, 7 arenas, select and map; `koLandMs` measured where possible | same | `gen.mjs` refuses any `rest` asset (exit 4) until `pilotGo: 'go'` is present; this is demonstrated once in the run log before the go. Coverage `final` for all 12. `rgc5Audio` (g) = 10 loops ±1 LU. G3 equality + floor. **`costs.mjs`: final cumulative spend ≤ $40.00 and every category ≤ its allocation; zero refusals bypassed.** All G gates pass | no |
| 14 | Announcer integration (firm): the 5 lines wired into FA internals (`playRoundBanner`, `playFightBanner`, `playFlawless`, `playVictory`) and the koCall beat; music duck under lines | FA internals, `voice.ts` data, `useExchangeAudio.ts` | Per scripted match, the debug log counts: ROUND = rounds played, FIGHT = rounds played, KO = round-ending exchanges, FLAWLESS = flawless rounds, VICTORY = local match wins, and 0 on a loss. The music bus gain, read from `stats()`, sits at −6 ± 0.5 dB during each line. Still zero-parameter (G4). The K.O. banner position is unchanged (FE:2242 untouched by diff) | no |
| 15 | Docs: FIGHT-SPEC audio §, CHARACTER-CONTRACT step "7. audio manifest + coverage", AGENTS map, FE:36-38 comment | docs | Docs record the D-list supersessions with Tim's ruling or confirmation date (announcer, K.O. banner and $40 cap: 2026-10-02) | no |

Order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 is all credit-free, and sync is proven at WI-5 using synth voices whose onset or peak is known exactly. Then 10 → 11 → 12 (pilot gate) → 13 → 14 → 15. WI-14 wiring may proceed in parallel with WI-12 once the voice assets exist.

**Tim decisions still needed:**
- Doc supersessions for "No samples", character-select audio and KO weight (§0).
- fal balance confirmation (WI-10).
- Pilot go/no-go, recorded as `pilotGo` (WI-12). This blocks all `rest` spend.
- The minimax vs ElevenLabs docks A/B verdict (WI-12).
- Commercial licence terms for the fal/ElevenLabs output, before public ship (T0c §8.3).
- Whether to retime the clamped takes (A2 frozen set).

Already ruled 2026-10-02 and no longer open: announcer firm YES; K.O. banner stays, plus koCall; one cumulative $40 cap.

---

## Traceability: SYNC and RG-C5 requirements

| Requirement | Mechanism | Verification |
|---|---|---|
| One shared timing source using the chosen take's contacts | Conductor's absolute beats from the plan built on the picked take; no commit before anchor resolution; commit binds both consumers, and re-commit moves both (A1-A3) | `exchangeConductor.test` (visual == audio incl. cases a-d); `qa-audio-sync` |
| Whoosh at swing, impact at contact, tail after | swing beat `max(anchor, abs_0 − 60)` (real ms) aligned to the whoosh `syncMs` peak; impact sample includes the tail (A5) | `exchangePlan.test` cases 1-5; `qa-audio-sync` swing error vs **contact truth** and impact-tap onset error |
| Every combo contact gets audio, damage stays one event | one contact cue per beat; `-1` stays final-only (FE:1991) | `cues.test`; liveness ≥ 5 contacts with i ≥ 1 |
| KO impact on final decisive contact | `heavy` final beat gets the KO layer; koCall after it; banner unchanged | `exchangePlan.test` case 2, `cues.test`; driver KO liveness; WI-14 counts |
| CLASH at shared clash moment | `min(max_k(anchor_k + c0r_k), resolveStart + 1280)` | `exchangePlan.test` case 4; driver clash liveness |
| Block/parry, counter, shield distinct; shield ≠ hit | separate slots; shield path has no hurt, KO or koCall | `cues.test`, `exchangePlan.test` case 3 |
| BULK keeps normal-hit presentation | bulk → `'none'` | deep-equal test |
| No double triggers | provider impact calls deleted; dispatch-once scopes; re-commit replaces | `providerAudio.test`, `scheduler.test` |
| Reduced motion | `reduced` plan path | `exchangePlan.test`; driver reduced exchange |
| Missing or unloaded clip | CSS path / anchor deadline / synth fallback | conductor and scheduler tests; G3 synth-liveness |
| Video start, buffering, rate, hitstop | rVFC anchor, `waiting`, `CLIP_RATE` in formula, `i·H` + re-anchor/re-commit | conductor tests; `qa-visual-sync` |
| Cumulative drift | re-anchor after each resume; frozen clamp set | i ≥ 1 p95 criteria (WI-4/5); sweep equality |
| Pre-decoded samples, shared clock | decode at preload; `ctxAt` via `getOutputTimestamp` | `clock.test`; driver |
| Leading silence / transient | trim + `syncMs` + runtime re-detect | `onset.test`; coverage `syncMs` present |
| ≤ 30 ms, measured | debug timestamps + three taps + controls + manual capture | G2 |
| Same victory/payout fanfare | zero-parameter, single frozen `SampleRef`; victory/defeat chosen only by `matchOver === 'p1'` / `result` | `rgc5Audio` (a)(e); diff guard rule 3; `qa-friend-audio` |
| Intensity by event type, fixed profiles | `EVENT_PROFILE` const; no gain argument; all arena loops (incl. sanctum's final-boss arrangement) ±1 LU, same BPM band, chosen by `arenaId` only | `rgc5Audio` (d)(g)(h) |
| No financial inputs | import-graph and identifier scan on audio modules and glue; exact closed glue types; facts only via `exchangeFactsFrom`; line scan on every changed FP line and every FE audio/plan hunk; call-site allowlist; money-conditioned positive controls | `rgc5Audio` (b)(c)(d); G5 rules 3, 4 and 7 with controls (i)(iii)(iv)(v) |
| Zero-parameter entry points | FA exports + bound selectors; announcer lines ride the existing zero-parameter calls | `rgc5Audio` (a) |
| Cosmetic variation `Math.random` only | `pickSampleVariant` default; no `secureRng` import | `variants.test`, `rgc5Audio` (b) |

---

## I. Risks and what I could not verify

1. **Browser support, unverified:** iOS Safari Opus `decodeAudioData`; Safari `getOutputTimestamp`/`outputLatency`; Firefox `requestVideoFrameCallback`, believed shipped in about v132. The runtime probe and fallback chains make each degrade safely, but **only Chrome on Windows will be measured.**
2. **The taps measure render time plus reported latency, not sound at the ear.** Bluetooth sinks (100-250 ms) cannot be compensated beyond what the browser reports.
3. **Contact quantisation:** clips are 24 fps (`oni-tetsubo.ts:78`), so measured contacts are ±10 ms of beat time at `CLIP_RATE` 2. That error is inside the 30 ms budget, not on top of it.
4. **Clamped takes** (A2 frozen set) cannot be frame-synced inside the frozen `RESOLVE_*` windows. Audio follows the visible freeze or spark instead. The set was computed by me from a grep of manifest `contacts`; WI-4 must reproduce it before pinning.
5. **Possible existing KO-zoom bug, from reading only:** `KO_ZOOM_IN_MS` (FE:2141) runs 120 ms after resolve start, while the clip-path final contact (≥ 290 ms) arms `koZoom` later. The functional updater then sees `null`, so the "active" zoom may never fire on clip KOs. This needs checking in the browser and is out of scope.
6. **Generation:**
   - ElevenLabs SFX has no seed, so results are not reproducible.
   - The billing basis (requested vs. delivered duration; Mirelo `num_samples`) is unverified, hence the WI-10 probe.
   - "Wordless" vocals may contain words; this is judged by ear, and no automated speech check is specified.
   - Music models may not hold the requested BPM, or deliver an "imposing" sanctum inside ±1 LU; the seam and tempo scripts and Tim's pilot judgement decide.
   - Licence terms are unverified.
   - **The $40 cap is tight for music:** round 0 uses $19.50 of the $25.50 allocation, leaving about 8 rerolls across 13 cues. Ambience has no in-category reroll room ($4.40 of $4.50) and must draw on the buffer. If the probe shows a costlier billing basis, the allocation table must be revisited with Tim **before** spending, and `gen.mjs` refuses in the meantime.
   - A stock TTS voice may sound generic. "Original" here means not imitating any existing announcer, which is judged by ear.
7. **Memory and bytes:** the budgets in C are arithmetic estimates, so **G3 decides.** Two decoded 48 s stereo music buffers are ≈ 37 MB; iOS memory headroom is unknown.
8. **`puppeteer-core` is not in `package.json`.** It resolves from `node_modules` and a parent `node_modules`. The new drivers inherit that fragility. The `navigator.audioSession` 'ambient' choice (respects the iOS silent switch) is untested.
9. **Visible change:** contact fx will land later by the real video-start latency, and later contacts by `i·H`. That is the intended fix, but it changes what players see.
10. **StrictMode** only double-runs in dev. Production behaviour depends on the same scope logic, so it is covered by the same tests, but there is no separate prod check.
11. **The provider has no hook-level unit tests.** No `*.test.ts` imports `useFightController` or `LocalSimTransport`. Friend-mode audio guarantees are therefore verified **only** by the real-Chrome `qa-friend-audio.mjs` and the scheduler's throwing-backend unit test. The joiner-is-p1 conclusion is from reading FP:907/925/686/1338-1357, not from execution.
12. **The G5 rule 7 call-site allowlist** freezes argument text, so legitimate refactors of those call sites must update the frozen texts in the same commit. A semantic money leak that keeps the exact frozen text is impossible by construction, but a leak through a *new* audio entry point not on the list is caught only by rule 4's hunk scan and the import-graph scan.

### Critical files for implementation
- C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter\src\ui\FightExperience.tsx (FE:104-139, 436-490, 1055-1222, 1728-2149, 2175/2715/2755, 2242; `<video>` at 316/1187/1258/1513/1547)
- C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter\src\provider\fightProvider.ts (FP:20-34, 449-465, 686, 806-813, 859, 867-868, 907, 925, 1047-1051, 1338-1357)
- C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter\src\engine\fightCampaign.ts (read-only reference: 35, 282-295)
- C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter\src\audio\fightAudio.ts
- C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter\scripts\qa-mobile-payload.mjs

---

## r3.1 errata

**Effect on WI-1:** two changes reach WI-1. Its pure modules are otherwise unchanged.
1. **E-L2** tightens the `rgc5Audio` (f) check that WI-1's acceptance criteria assert. The 5 `<video>` elements at HEAD already pass it, because each one uses a bare `muted` attribute.
2. **E-M1** adds G5 rule 8. If WI-1 adds any FE call to `planExchange(` or `exchangeFactsFrom(`, rule 8 must land in the same WI. Otherwise, keep the FE wiring for WI-4.

| ID | Amends | Change |
|---|---|---|
| **E-M1** | G5 (new **rule 8**); B | **Declaration-closure scan.** A plain token scan of the whole FE file cannot work: 131 FE lines legitimately contain money identifiers (receipts, stake picker). Rule 8 instead runs over the whole file, using the TypeScript compiler API (`Program` + `TypeChecker`). **Steps:** (1) For each call allowlisted by rule 7, start from every identifier in its arguments: `reduced`, `effectiveArenaId`, `phase`, `matchState`, `lastOutcome`, `conductor`, `facts`, `picks`, `p1Def`, `p2Def`, `campaignAudioFacts`, `opponentIdOrNull`, `selectableFighterIds`, `conductorDeps`. (2) Resolve each one to its declaration with `checker.getSymbolAtLocation(...).declarations`. (3) Repeat this for every identifier inside those declarations, until the set stops growing. The closure stops at imports, and its scope is FE only. (4) Run the (c) forbidden-identifier regex over the full text of every declaration in the closure. **Pass:** zero hits. Today `reduced` resolves to FE:1567 `useReducedMotion()`, and `phase`/`matchState`/`lastOutcome` resolve to the destructure at FE:1711; neither declaration contains a hit. **Rule 7 additions:** a frozen declaration `const facts = exchangeFactsFrom(...)` (the exact text from rule 7) and `const conductor = new ExchangeConductor(...)` (the exact text from rule 7). **Positive controls that must FAIL rule 8:** (vi) `const reduced = prefersReduced \|\| ctl.stakeLamports > 10n;` and (vii) `const effectiveArenaId = ctl.receipt ? 'sanctum' : arenaId;`. The negative control (iv) must still PASS rule 8. |
| **E-M2** | G5 rule 6, control (v) | Replace "(fails rule 7 … and rule 4 on the second hunk)" with: **"fails rule 7 (argument text) and rule 8 (`mood`'s declaration is in the closure and contains `stakeLamports`)."** The classifier test asserts that the set of failing rules equals exactly `{7, 8}` for (v), `{3, 4}` for (i), `{5}` for (ii), `{4, 7}` for (iii), and `{8}` for (vi)/(vii). Rule 4 is no longer claimed for (v). |
| **E-M3** | F spend rules (new **R6**); G1 `genBudget.test`; WI-12 | **R6, pilot ceiling.** Until a valid `pilotGo` record exists (E-L3), every admitted request counts toward the pilot. The limit is pilot spend + open reserves + estimate ≤ **1215 cents** ($8.10 round-0 estimate × 1.5 reroll margin). Over the limit, `admitRequest` refuses with exit 3. **Test (xi):** pilot spend 1200 ¢ + a 20 ¢ estimate → refuse; after a valid `pilotGo` → admit if R1/R2 pass. **WI-12 acceptance adds:** `costs.mjs` reports pilot total ≤ 1215 ¢, and the R6 refusal count is printed. |
| **E-M4** | F ledger and R1/R2/R6; G1 `genBudget.test` | **Reserve, then settle.** (1) `gen.mjs` takes an exclusive lock: it creates `ledger.lock` with `O_EXCL`; if the lock exists → exit 3. (2) Under the lock it runs `admitRequest` and appends `{kind:'reserve', reserveId, assetId, category, model, estimateMicro}`. The ledger file is synced before the lock is released. (3) Then it submits. (4) It appends `{kind:'settle', reserveId, requestId, actualMicro}`. The actual cost comes from the fal response or usage. On error or timeout, the actual is kept at the **estimate** unless fal confirms "not billed". **R1, R2 and R6 sum all settled `actualMicro` plus `estimateMicro` of every unsettled reserve.** An unsettled reserve stays charged until `gen.mjs settle --reserve <id> --micro N` is run by hand (value taken from the fal dashboard). **Tests:** (xii) two reserves without settle → the second admit sees both; (xiii) a failed submit keeps the estimate; (xiv) a lower settle releases the difference; (xv) an existing lock → exit 3. |
| **E-L1** | A6 `cueDisposition` (replaces the three disposition bullets); A3.5 example; G1 conductor case (d) | **Lateness is measured at the cue's sync point:** the onset for impacts, UI and voice, and the **peak** for whoosh and grab. For a sample, the peak is `start + syncMs`. A **new rule:** a whoosh or grab must never peak later than `contact_0 − 10 ms`. **Table below.** **Corrected example** (ir37 `special`, deadline path): anchor = dispatch, contact 0 at 125, intended swing peak at 65. At resolution (t = 100) the earliest possible peak is 100 + 40 = 140, which is later than 115 (= 125 − 10), so the swing is **dropped**. Contact 0 commits at 100 with 25 ms lead and is scheduled. **Conductor case (d), deadline variant, replaced:** swing → `drop-stale` (peak-after-impact), contact 0 at 125. The sample variant is unchanged: the swing peak is at 185, with the start scheduled at 145. |
| **E-L2** | G1 `rgc5Audio` (f) | Replace "has a `muted` attribute" with: **"has a `muted` JSX attribute with either no initializer or exactly the initializer `{true}`."** **Positive controls that must FAIL:** `<video muted={false}/>`, `<video muted={m}/>`, `<video/>`. **Negative control:** `<video muted/>` passes. |
| **E-L3** | F control records; R3; G1 `genBudget.test` | **Who may write `pilotGo`.** A `pilotGo` record is written **only** by `gen.mjs pilot-go`. That command: requires `process.stdin.isTTY`, otherwise exit 5; prints the pilot spend, asset counts and chosen candidates; and requires the operator to type the exact phrase `GO PILOT <first 8 hex of ledger sha256>` (or `NO-GO PILOT …`). It then appends `{kind:'pilotGo', writtenBy:'gen.mjs pilot-go', decidedBy:'Tim', verdict, date, ledgerSha256Before}`. **R3 counts a `pilotGo` as valid only if** `writtenBy` matches and `ledgerSha256Before` equals the sha256 of the ledger bytes before that record. A hand-appended record without the matching hash is ignored. **Tests:** (xvi) a forged `pilotGo` with a wrong hash → `rest` asset refused, exit 4; (xvii) `pilot-go` run without a TTY → exit 5. **Disclosure:** this guard stops agents and accidental writes. It is not a security boundary against a determined local user. |
| **E-L4** | WI-14 acceptance | **Liveness:** the driver plays CPU matches until every one of these has been observed at least once: ROUND, FIGHT, KO, VICTORY, a local loss, and FLAWLESS (FLAWLESS counted from the banner in the DOM). The cap is 20 matches; otherwise exit 2. Each line's log count must **equal** the count of the matching DOM banner or event, and every count must be ≥ 1 across the run. VICTORY is 0 in the lost matches. **Duck sampling** of `stats().musicGainDb`: at line start + 100 ms and at line end − 50 ms, both must read −6 ± 0.5 dB. **Control:** at line end + 350 ms + 200 ms, the gain must be back within 0.5 dB of 0 dB. |
| **E-L5** | F Announcer bullet (re-added) | **"All five lines are zero-parameter and contain no round numbers.** ROUND is spoken as 'Round' in every round, including rounds whose banner reads FINAL ROUND." **Test** in `audioCoverage.test`: the voice manifest has exactly the line ids `{round, fight, ko, flawless, victory}`. The ledger's TTS `text` for every voice asset must not match `/\d\|\b(one\|two\|three\|four\|five\|final)\b/i`. **Positive control:** the fixture text "Round 2" fails. |
| **E-L6** | F allocation table, minimax row | **Price derivation.** T0c §4 lists `minimax/music-3` at **$0.002/s**, with songs of at most 5 minutes. So the worst case is 300 s × $0.002 = **$0.60 = 600,000 µ$**, and the intended 75 s request costs $0.15. Its billing basis is unverified, because the WI-10 probe covers only ElevenLabs and Mirelo. The request therefore **reserves the worst case (600,000 µ$)** against `buffer` and settles to the actual cost (E-M4). |
| **E-L7** | F spend rules; ledger schema; `genBudget.test` (vi) | **Integer money units.** Caps and allocations are integer **cents**: total **4000**; fighter 400, global 100, music 2550, ambience 450, announcer 50, buffer 450 (they sum to 4000); pilot ceiling **1215**. Per-request amounts are integer **micro-dollars** (1 ¢ = 10,000 µ$), rounded up per request. *Reason for the deviation:* a 1.5 s SFX costs 0.3 ¢, and rounding each request up to a whole cent would charge 792 fighter SFX at $7.92 instead of $2.38, which breaks the 400 ¢ allocation. All comparisons use `BigInt` or safe-integer arithmetic, and no float touches a cap. The ledger fields `costUsd` become `estimateMicro` / `actualMicro`; `costs.mjs` formats dollars for display only. **Test (vi) now asserts:** the allocations sum to exactly 4000 ¢; 792 × 3000 µ$ = 2,376,000 µ$ ≤ 4,000,000 µ$; no `number` with a fractional part is ever stored (`Number.isInteger` on every amount). |

**E-L1 per-kind disposition table** (it replaces the three disposition bullets in A6; `schedule` applies whenever the lateness is ≤ 0):

| Kind | Sync point | `late-play` if lateness ≤ | Extra condition | Otherwise |
|---|---|---|---|---|
| contact, counter, clash, parry, shieldAbsorb, koSweet | onset | 120 ms | – | `drop-stale` |
| whoosh / grab (swing) | **peak** | 60 ms | peak ≤ `contact_0 − 10 ms` | `drop-stale` |
| exert | onset | 60 ms | onset ≤ `contact_0` | `drop-stale` |
| special charge / release | onset (release: peak) | 60 ms | release peak ≤ `contact_0 − 10 ms` | `drop-stale` |
| voice (koCall, provider lines) | onset | 250 ms | – | `drop-stale` |
| UI (provider) | onset | 60 ms | – | `drop-stale` |
| any non-music, document hidden | – | – | – | `drop-hidden` |

**G1 additions:**
- `clock.test.ts` asserts every row and boundary of this table at lateness = threshold and threshold + 1 ms.
- It also asserts the peak-after-impact drop, using synth `syncMs = 40`.
---

## r3.1 FREEZE (Tim, 2026-10-02): the open items, bound to their work items

The spec is frozen at r3.1. Tim chose this over another spec round. The findings from the r3.1 check (`audio/SPEC-REVIEW-r3.1-sonnet.md`) are **hard acceptance criteria of the WI that builds them**. That WI's independent verifier must check each one explicitly. A WI with an open item from this list is not done.

| Item | Bound to | Acceptance |
|---|---|---|
| N1: rule 8 also follows **write references** | WI-5 (diff guard) | The closure includes the enclosing statement of every write to a closure symbol: assignment, compound assignment, `useState` setter calls, `ref.current =` and `++`/`--`. State the node granularity: the `BindingElement`/`VariableDeclaration` of the symbol only, never the whole destructure statement. Positive control (viii): `setArena(ctl.stakeLamports > 10n ? 'a' : 'b')` in a separate hunk must FAIL rule 8. The intended diff (iv) must still PASS. |
| N2: closure **seed** = actual arguments | WI-5 | Seed = every identifier in the actual arguments of every call to `useExchangeAudio`, `useAudioDirector`, `exchangeFactsFrom` and `new ExchangeConductor`, plus the frozen list. The classifier test asserts that (v) fails exactly `{7, 8}`. |
| N3: pilot-go is **not** authentication | WI-10 | The spec, the README and the tool output say "guards against accidental writes; it is not a security boundary". Test (xviii): a correctly hashed hand-appended record IS accepted, so the limitation stays visible. Spending beyond the pilot additionally requires Tim's explicit go **in the conversation**, recorded in `qa-boss/AUDIO-RUN-LOG.md`. |
| N4 | WI-10 | R6 reads "until a valid **GO** record". A NO-GO keeps the ceiling. Test included. |
| N5 | WI-10 | Lock busy = exit 6 (distinct from refusal exit 3). Stale-lock procedure: the lock file holds PID + timestamp, and `gen.mjs unlock` refuses if that PID is alive. Settle and pilot-go take the lock. The first settle for a `reserveId` wins and a second one exits 3. Tests included. |
| N6 | WI-2 (`clock.ts`) / WI-5 | Voice late-play threshold: 250 ms, justified because voice lines are announcer calls that lag their banner by design. The report states the deadline-path whoosh drop (c0r < 200) and its effect on the swing-liveness term. Swing liveness counts the sample path only. |
| N7 | WI-1/WI-4 (`rgc5Audio` (f)) | A `<video>` element carrying any spread attribute FAILS (control). |
| N8 | WI-14 | The duck control runs only where the gap to the next line is ≥ 550 ms. Duck attack is 15 ms (§D), so start + 100 ms reads the plateau. |

### Rulings made during the work items

These are orchestrator rulings from 2026-10-02, during WI-1.

- **G1 case (5) follows A5.** lich `attack_block` is a block-counter: contact 1860, **parry** 1770, exert 1610, and no swing. The spec's "swing 1800" value is witnessed by the synthetic strike case (5b).
- **`src/fight/choreoConsts.ts` has a named exemption from the rgc5 (c) forbidden-identifier scan.** The exemption covers **only the verbatim-moved block**: HEAD FE lines 101-106 and 435-492, which are `choreoConsts.ts` lines 1-69 at WI-1. `SETTLE_EASE` is a CSS easing curve, and the comment words are presentation prose. The new code after that block is scanned normally. The scan implementation (WI-5) must scope the exemption by exact token and line range, never by whole file.
- **A round-ending special on a block win plays the special's beats** (start, exert, swing). It does not play the block-counter parry.
- **WI-1 test-hardening residuals are acceptance criteria for WI-4** (2026-10-04). Both verifiers rated them MINOR or LOW. WI-4 must close every item below, and its verifier must check each one:
  - The reduced-branch "no timer" check must cover `at`, `setTimeout`, `setInterval`, `requestAnimationFrame` and `queueMicrotask` with optional whitespace before the call, or use an exact snapshot.
  - String and template contents must be blanked before pins are counted. Add an M12s control.
  - The effect slice must start at `useEffect(() => {` and contain exactly one `useEffect(`. Add a decoy-effect control.
  - The dead-code copy limit must either be documented in the test header or closed with a TypeScript AST check of the effect body.
  - The tautological `p1 + p2 === scenarios` assertion must be removed.
- **WI-2 rulings** (2026-10-04, orchestrator, accepted by both verifiers):
  - (a) `drop-suspended` is a disposition for a context that is not running. Cues are dropped, never queued.
  - (b) The unlock listeners stay armed until the context really runs. They re-arm when the state leaves `running` (an OS interruption). This supersedes §E's "runs once".
  - (c) A "play now" cue less than 1 ms late counts as `schedule`. This is a clock-read tolerance, an amendment to E-L1's "≤ 0".
  - (d) Provider cues run in one transient scope with unique ids, so every call sounds once, as at HEAD. Dispatch-once applies to exchange scopes.
  - (e) The `fanfare` kind uses the UI disposition row.
  - (f) The levels through the §B bus graph versus HEAD are UI −4.8 dB, commitChime −3.3 dB, impacts −1.7 dB and fanfares −0.3 dB. These are measured pre-limiter, and the limiter's automatic makeup gain makes post-chain levels read higher. The limiter adds +6-7 ms of onset delay. WI-3 accounts for the delay, and WI-7 re-measures after the chain and sets the final mix.
  - (g) A pending resume counts as running only if it was gesture-asked, `navigator.userActivation.isActive === true`, and it is at most 250 ms old. Without the API it never counts, and the visible-resume ask never counts.
  - **WI-2 residuals bound to WI-3** (both verifiers rated them LOW or MINOR):
    - `onstatechange` with any state other than `running` also clears `pending`.
    - The engine probe asserts `visibilityState === 'visible'` through CDP before P3, and retries or aborts if the page is hidden.
- **WI-3 rulings** (2026-10-04, orchestrator):
  - (a) **The baseline visual-drift criterion is amended to the measured mechanism.** Today contact i's timer fires about H early, so the video is paused by that contact's own hitstop before the contact frame is shown. The frame therefore pays one extra pause. The WI-3 baseline criterion becomes:
    - When contact 0 started on time (drift₀ < 50 ms), drift(i≥1) − drift(0) = **(i+1)·H ± 20 ms** (measured 194.9 against 200 non-KO, and 222.9 against 240 KO).
    - When contact 0 started late, it is **i·H ± 20** (measured 91.9 against 100).
    - This amends only a description of *today's defect*. No ship target changes.
  - (b) **The WI-4 implication must be proven.** The conductor fires contact i at its re-anchored true frame after the resume. Contact i's hitstop therefore starts AT its frame, and the A2 nominal `i·H` is the correct prediction. WI-4's `qa-visual-sync` must show it: the i≥1 median and p95 must be no worse than i=0 plus 10 ms, as WI-4 already requires.
  - (c) **The onset detector** uses a 4 ms peak-hold on the "≥ 40 ms below −50 dBFS" quiet-run rule. The swing tap uses −40/−60 dBFS. The positive control is accepted through exact-truth calibration cues, the game's onset minus its intended time, and the bias-minus-plain differential (100.0/100.1 ms).
  - (d) **The measured floor:** the scheduler logs immediate cues a median 52.5 ms after their intended time. This is output latency. WI-5 must schedule ahead through `getOutputTimestamp` (A6), so its ≤ 30 ms target is measured on scheduled cues. The limiter delay is a measured 6.0 ms.
  - (e) **The baseline has 18 of 20 i≥1 contacts with no sound.** Today only one impact sound plays per exchange. WI-5 must give every contact beat audio.
- **WI-3 → WI-5 binding** (Tim, 2026-10-05: "commit, fix in WI-5"). WI-3 is committed as the baseline instrument. The fixed-mode findings from WI-3 round 2 are **hard acceptance criteria that must be green BEFORE any WI-5 sync verdict counts**:
  1. *(MAJOR)* selfTest gets clash cases. When neither clip shows its frame, or only one does, the clash must come out missing-truth, produce no audio row, and count in `clashShare`. Mutants T1c, T1d and T1e must die.
  2. *(MAJOR)* The re-attack rule must not create a false onset on one long impact. Make the reference window span the lowest voice period (≥ 35-40 ms) or use a smoothed envelope. A unit test with a 500 ms sawtooth sliding 110→30 Hz must give exactly 1 onset. Re-attack onsets are tagged, and fixed mode fails any exchange that carries a stray onset or an attribution resting only on a re-attack. A negative control that logs the tink with the counter muted must give 0 counter attributions.
  3. *(MED)* Missing-truth and clamped beats still need a cue, matched on `firedPerf`, with presence-only gating. The parry/tink slot gets the same gate. Add a clash rVFC-share floor and a per-stratum n ≥ 10.
  4. *(MED)* `qa-visual-sync` exits 2 when the rVFC share is below `RVFC_SHARE_MIN`.
  5. *(MINOR)* Pin these with self-tests: measured-pair liveness (T4a-d), the ≥ 60-pair minimum, visual-control coverage ≥ 0.9 (T6b), and the 25 ms re-attack window. Report the parry spread across runs. Extend the prod-proof grep list (`cueLog`, `masterPeak`, `cal-block`, `sfxImpactTap`, `fireTestTick`) and run it on `marketing-demo/out`.
- **WI-3 baseline numbers of record** (verified by re-run): the contact-audio rVFC median is −641/−648 ms; i≥1 contacts are 20/20 silent; visual drift is (i+1)·H 198.7 against 200 on an on-time start and i·H 95.1 against 100 on a late start; the impact-tap offset is 6.3 ms; the fire-now floor is ~52 ms; the limiter adds 6.0 ms.
- **WI-4 rulings** (Tim, 2026-10-05):
  - (a) **A3.5 "refine" (contact-0 anchor refinement) is ACCEPTED as spec.** At `T₀ − ANCHOR_REFINE_LEAD_MS` (= COMMIT_LEAD_MS, 60 ms), the median implied anchor of the playing frames presented before contact 0's frame re-anchors contact 0 and its pre-contact beats (swing, exert, parry). The move goes through the ordinary `reanchor()` path: [−40, +250] window, |Δ| ≥ 8 ms, the 25 ms re-commit guard, and both consumers move together.
    - *Why:* A3.3's single first-frame anchor carries vsync-phase noise and a measured startup hiccup. In 5-6% of clip exchanges the first playing frame shows mediaTime ≈ 167 ms at ~45 ms, which implies an anchor 57-88 ms off.
    - *Known limit:* swing and exert cues committed from the first anchor can already have fired before the refinement lands. WI-5 must measure that on the swing tap.
  - (b) **The A3.6 `waiting` rule is amended.** A counted `waiting` stalls a side only until that side presents its next frame. It no longer disables re-anchoring for the whole exchange.
  - (c) **The hitstop gate is bounded:** wait ≤ `min(50, latestFreezeStart − now)`, where `latestFreezeStart` = resolveStart + W − H − 40, minus RETURN for clashes. Hitstop-off ≤ W − 40, unless the fire itself is late. A newer freeze suppresses the end announcement of the older one.
  - (d) **The KO zoom hangs on the final contact beat.** It is presentation-only and now engages on every KO path (spec §I.5 resolved). `KO_ZOOM_IN_MS` is dead and should be removed with its test line at the next touch.
  - (e) **WI-4 is committed on the clean runs** (verifier run B: 10.4 / 34.2 / 33.0 vs 32.0; maker run 6). In run A target 3 failed while another project's headless Chrome held the box at 94-98% CPU.
- **WI-4 → WI-5 additions** (bound like the WI-3 items):
  - 6. *(load rule)* `qa-visual-sync` and `qa-audio-sync` discard and re-run, or abort with exit 2, any session whose `cpuBefore` exceeds ~85%. Verdicts must not depend on other agents' load.
  - 7. *(KO zoom)* Cap the zoom release at W − 40, or accept the phase reset's snap.
  - 8. *(coverage)* Steer a 3-contact string so that i = 2 has rows. i·H beyond one hitstop is not yet proven live.
  - 9. *(refine)* Use the true median for even n (today it takes the upper middle). Re-arm refine after a late-first-sample re-anchor.
- **WI-5a closed** (2026-10-05). The judge is hardened, and WI-3 binding items 1-5 plus WI-4 addition 6 are DONE. Addition 8 is not reachable: no registered take has 3 contacts (max 2). The visual driver aborts if a 3-contact take ever appears with no i=2 row.
- **WI-5a residuals, folded into WI-5b:**
  - **Two-session tag fixture.** Add a fixture with one tagged session and one untagged. It must FAIL (mutant V4b3: `sessionsTagged === runA.length` → `> 0` survives).
  - **Selftest signal handling.** qa-sync-selftest must restore `onsetTaps.ts` on SIGINT and SIGTERM, not only on exit.
  - **Re-measure on the real samples.** Check the onset-tap 80 ms refractory against the 90 ms tink→smack spacing (a tink onset more than 17 ms late loses the smack). Check that the smack sits 10-12 dB above the tink tail.
