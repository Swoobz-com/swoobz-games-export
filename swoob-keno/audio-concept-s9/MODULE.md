# SWOOB KENO · js/keno-audio.js (S10, 2026-09-26)

## Voor Tim, in het kort

- Het geluid van de S9-luisterpagina is nu één losse module voor de game: `js/keno-audio.js` plus twee databestanden, één per muziekformaat (`js/keno-audio-data-opus.js` en `js/keno-audio-data-aac.js`). Een apparaat laadt er maar één. De inbouwer (codotty) sluit de module aan in M2. Aan de game zelf is nog niets veranderd.
- De niveaus zijn precies zoals geïnstalleerd: kanon C op 0.80, de inslag zonder boost, en alle andere geluiden op hun S9-stand. Alle niveaus staan in één vaste tabel (`KenoAudio.CUE`), zodat een tester ze kan aflezen. De definitieve mix kiezen we tijdens het testen.
- Muziek A/B is een testschakelaar. De standaard is A. Elke kijker houdt zijn eigen keuze (opgeslagen in de browser), en met `?music=a` of `?music=b` in de adresbalk kies je voor één keer.
- In RUSTIG geldt jouw S9-regel: bij een pick alleen de tik, de knal van het kanon blijft, inslag en kist klinken op het oplichten, en het deksel geeft een scharnier plus één muntgeluid per ronde.
- iPhone/Safari: sommige versies spelen Ogg Opus niet af. Daarom zit er nu ook een AAC-versie (M4A) van de muziek en de ambience in. De module kiest zelf. Mislukt het ene formaat, dan probeert hij het andere. Beide versies zijn even hard: het verschil is 0.0 tot 0.1 LU.
- Testpagina: open `audio-concept-s9/module-test.html` (werkt via file://), klik op "Geluid aan", probeer de losse geluiden, de demo-ronde en de muziekschakelaar, en klik op "Controles uitvoeren".
- **Niet gedaan / open:** niemand heeft geluisterd en er is niet op een echte iPhone of in Safari getest. Een apparaat laadt 3.1 tot 3.2 MB geluidsdata na de eerste klik.
- Inzet ± en geluid-aan blijven stil: daar is in S9 geen geluid voor goedgekeurd (besluit orchestrator).
- **M3 (2026-09-28):** in turbo valt geen geluid meer weg (tien schoten, tien treffers achter elkaar: alles speelt). Het deksel krijgt in turbo een korter geluid van 75 ms, geknipt uit het bestaande scharnier, zonder volumewijziging. Schakel je midden in een ronde naar RUSTIG, dan stoppen de geluiden die in RUSTIG niet horen; de rest blijft precies even hard.
- **S11b (2026-09-29, jouw punt 6: "niet accepteren"):** elke zichtbare landing krijgt nu zijn eigen geluid, ook in turbo op een trage machine. Vroeger viel een landingsgeluid weg als het te kort na het vorige van dezelfde soort kwam. Nu speelt het nieuwe geluid altijd, en de staart van het vorige geluid van dezelfde soort wordt in 12 ms zacht weggedraaid (een korte turbo-staart; sinds S11t9 pas na zijn hardste moment, zie hieronder). Landen twee boten in hetzelfde beeld (na een hapering), dan klinken ze 30 ms na elkaar, nooit eerder dan hun beeld. Geen volume veranderd: elk los geluid klinkt nooit harder dan zijn vaste stand (twee geluiden van dezelfde soort die even samen klinken zijn samen wel harder, tot 3,4 dB, zie S11t9 hieronder); het wegdraaien gaat van die stand naar 0, en als het nieuwe geluid wordt geannuleerd komt het oude terug op precies die vaste stand. Geen nieuw geluidsbestand. Zie §7.8.
- **S11t9 (2026-09-30):** de controle vond geluiden die wel startten maar niet te horen waren: de kist, het zinken en het deksel bereiken hun hardste moment pas na 90 tot 135 ms, en werden eerder al weggedraaid. Nu wordt een vorig geluid nooit weggedraaid voordat het zijn hardste moment voorbij is (plus ongeveer 20 ms). Tot dan klinken het oude en het nieuwe geluid kort samen, en dat kan tot 3,4 dB harder zijn dan één geluid (gemeten op de bestanden: raak-geluid +3,4 dB, kist +3,1, zinken +2,0, plons +0,7). Dat blijft binnen de ruimte op de uitgang (in het slechtste geval −1.9 tot −2.1 dBTP, grens −1.0), en het hangt alleen af van wanneer geluiden beginnen, nooit van inzet, winst of aantal treffers. Elk geluid houdt zo minstens de helft van zijn energie en zijn hardste moment. Zie §7.9.
- **Plafond op de uitgang (besluit orchestrator, jouw regel: genoeg ruimte, geen vervorming):** één vaste waarde, `OUT_CEIL` 0.51. Staan de schuiven hoog, dan gaat alles samen iets zachter, en alle geluiden blijven onderling even hard. De luidste stand (alle schuiven vol, de zwaarste turboronde) komt nu uit op hoogstens −1.3 dBTP. **Gevolg: de standaardstand is 3.0 dB zachter** (turboronde −17.5 → −20.5 LUFS). Er is geen limiter en er is geen niveau per geluid veranderd.

---

## 1. Files

| file | what | size |
|---|---|---|
| `js/keno-audio.js` | the module (classic script → `window.KenoAudio`) | 31 775 B |
| `js/keno-audio-data-opus.js` | pack "opus": 10 SFX + 3 Opus beds (`window.KENO_AUDIO_PACKS.opus`) | 3 127 488 B |
| `js/keno-audio-data-aac.js` | pack "aac": 10 SFX + 3 AAC beds (`window.KENO_AUDIO_PACKS.aac`) | 3 219 066 B |
| `audio-concept-s9/edit/sfx_08c_lid_hinge_turbo.wav` (+ `.json`, `make_hinge_turbo.py`) | the 75 ms turbo lid cue, cut from `sfx_08a_lid_hinge.wav` | 7 244 B |
| `audio-concept-s9/edit/headroom_sim.py` → `headroom.json` / `headroom-ceil.json` | offline worst-case true peak of a full round (before / after the ceiling) | |
| `audio-concept-s9/edit/headroom_sim_s11b.py` → `headroom-ceil-s11b.json` | S11b: the same worst-case render with the CHOKE rule and the committed (picture-timed, bunched) timelines, §7.8 | |
| `audio-concept-s9/module-test.html` | self-test page, loads only the module | |
| `audio-concept-s9/edit/aac/*.m4a` | AAC-LC fallback beds (music 160k, ambience 128k), loop-wrapped | 900 / 895 / 332 KB |
| `audio-concept-s9/edit/aac/build_aac.py` | WAV masters → M4A (no gain, no limiting) + `wrap.json` | |
| `audio-concept-s9/edit/aac/build_keno_audio_data.py` | writes both packs; asserts every SFX is byte-identical to the S9 data | |
| `audio-concept-s9/edit/aac/measure.py` → `measure.json` | loudness match master / Opus / AAC | |

Contents of each pack: the same 9 SFX WAVs (byte-identical to `edit/sfx_*.wav` and to the S9 `web/audio-data.js`; `sfx_04_cannon` = candidate C, sha256 `77e5aaee62b8ff0f…`), plus 3 beds: the Opus pack holds the Opus beds byte-identical to the S9 data (not re-encoded), the AAC pack the AAC beds. The sha256 of every asset is in each pack's `meta`.

Why a classic script: the test page and the data loader then work over file:// in vanilla Chrome as well, where module scripts are blocked. The game can take it with one line (see §4).

## 2. API (`window.KenoAudio`, frozen)

| call | what |
|---|---|
| `init()` | Installs the first-gesture unlock (pointerdown/touchend/keydown/click, capture) and the hidden-tab pause. It runs once on load and is idempotent. |
| `unlock()` | Call inside a gesture. Since M3b/§7.6 the AudioContext already EXISTS from page load (suspended or silent) with the pack decoded; `unlock()` only resumes it and starts a 1-sample silent buffer (old iOS). No sound and no bed starts before the first gesture (§7.7); beds start one frame after it. (Row corrected by the orchestrator 2026-09-28; the older text described the pre-M3b path.) |
| `anchor(t0)` | Sets the time for the **next** cue only, in the `performance.now()` domain. It must fall within [now − 100, now + 1000] ms. Returns `false` and the cue plays "now" if it does not; it never throws. It carries no amplitude, length or count. |
| `commit()` / `rearm()` | Round start: the draw duck (music −4 dB, ambience −2 dB) and a reset of the once-per-round jingle flag. Rearm releases the duck. |
| `setMusic('a'\|'b')` / `getMusic()` | Test switch. Stored in `localStorage['swoobKeno.audio.v1']` (try/catch) and switched with a 400 ms equal-power crossfade at the same loop phase. Returns `false` on any other value. `?music=a\|b` wins for that page load and is not stored. |
| `setReduced(bool)` | The one RM source (OS or RUSTIG). It defaults to `prefers-reduced-motion` until the game calls it. A switch INTO reduced motion also stops every scheduled or sounding cue that RM forbids (§7.3). |
| `setMuted(bool)` / `isMuted()` | Master mute (20 ms ramp). The beds keep their phase. The game's own store persists it; the module does not. |
| `setVolume('music'\|'amb'\|'sfx', 0..1)` / `getVolume(bus)` | Bus sliders (gain = slider², stored). The defaults are 0.55 / 0.6 / 0.85, as in S9. |
| `setRate(x)` | Global presentation speed (0.25–4, default 1). Only the cue offsets are divided by it; samples are never re-pitched and gains never change. Leave it at 1 unless turbo speeds up the raft/chest/lid animations. |
| `playPress()` `playRaftBreak()` `playBoatLand()` `playUnpick()` `playCannon()` `playDrawnSplash()` `playBoatHit()` `playChestSurface()` `playBoatSink()` `playLidHinge()` `playCoinJingle()` `playWin()` | Zero-parameter cues. `playWin === playCoinJingle` (the same function object): the round's one win sound, at most once per round. Since M3c each returns a frozen handle `{ cancel(), status() }` (§7.7). |
| `cancel(handle)` | M3c. Cancels a cue that has not started yet; same as `handle.cancel()`. Returns `true` if it was removed, `false` if it already sounds, was never scheduled, was cancelled before, or the handle is not one of ours. |
| `state()` / `onChange(fn)` / `log()` | Diagnostics: format per bed, loop points, ctx state, the capped log of the last 300 cue records with their status (`played`, `silent-rm`, `silent-pre-gesture`, `once-per-round`, `cancelled`, `dropped-*`, `not-ready`; S11b: a played CHOKE cue may carry `shiftMs` (moved later by the flam floor) and `choked` (older voices it faded); a faded voice's record gets `chokedAt` (ms it sounded); `dropped-burst` = a same-frame burst beyond LATE_PLAY_MS, §7.8). `state().gestured` says whether the first gesture has happened. |
| `CUE` `BED` `DUCK` `MIX` | The frozen tables. `CUE` is the S9 table, value for value (see CUES.md §2). |

Test-only URL flag: `?bedfmt=opus|aac` forces the bed format.

## 3. The cue table (frozen, = S9 `web/s9audio.js:15-27`)

PRESS 0.35 · BREAK 0.55 · LAND 0.55 · UNPICK 0.30 · **CANNON 0.80** · DRAWN 0.30 · **HIT 0.75 (no boost)** · CHEST 0.55 · SINK 0.40 · HINGE 0.45 · JINGLE 0.50. The voice caps, spacing, OFF and OFF_RM are unchanged. Master trim −1 dB. The key duck on HIT/HINGE is music −2 dB for 150 ms. The test page checks every row against a hard-coded copy of the S9 table.

`TURBO` (frozen, S10 M3) holds only caps, spacing and one file for the draw and ceremony cues at the turbo cadence. It never holds a gain or an offset: CANNON 3/100 · DRAWN 4/100 · HIT 4/100 · CHEST 5/100 · SINK 4/100 · HINGE 5/30 with file `sfx_08c_lid_hinge_turbo` · SFX_VOICES 24 (MAX / SPACING ms; quoted from `js/keno-audio.js` `TURBO`, lines 59-66; the S10 values 2/3/3/4/4/2 and 16 voices were replaced in M3b, §7.6). MAX = the voices of one cue that can still sound at a 150 ms step (lid: 40 ms) when the older ones were up to `LATE_PLAY_MS` late, plus one where an older voice ends within 10 ms of the new start (the code comment: cannon 200 ms → 3 · drawn 295 → 4 · hit 346 → 4 · chest 551 → 5 · sink 450 → 4 · turbo lid 75 → 5).

## 4. Wiring for the integrator (M2; the game is not touched here)

- `index.html`: `<script src="js/keno-audio.js"></script>` before `js/game.js`. In `js/game.js`: `const A = window.KenoAudio;` replaces `import * as A from '../framework/audio.js'` (framework/audio.js itself stays byte-identical). `A.unlock`, `A.setMuted` and `A.isMuted` keep their names.
- Pick tap → `playPress()`. If the game shows the raft break: `anchor(breakAnimStart); playRaftBreak(); anchor(breakAnimStart); playBoatLand();`. Unpick and CLEAR → **one** `playUnpick()`.
- Every shot (replaces `A.playBall()`): `anchor(fireAt); playCannon();`, where fireAt = the muzzle flash / Spine `shot` event.
- Landing, miss: `anchor(L); playDrawnSplash();`. Landing, hit (replaces `A.playHit()`): `anchor(L); playBoatHit(); anchor(L); playChestSurface(); anchor(L); playBoatSink();`. **Each cue needs its own `anchor`**, because an anchor is used up by the next cue.
- Win ceremony, **only inside the `won` branch** (payout ≥ wager, js/game.js:529): per lid `anchor(lidStart_i); playLidHinge();`, and for the first lid also `anchor(lidStart_0); playWin();`. Use the lid's effective start from the INT-C1 anchor. This replaces `A.playWin()` at :541.
- `commit()` when the round commits; `rearm()` when the board re-arms; `setReduced()` from the single RM source, at start and on every change.
- `A.playTick()` (wager ±, mute on) has no S9 cue. **Ruling (orchestrator, S10): both stay silent.** No new sounds; no S9 sound has been approved for them. Remove the `A.playTick()` calls; do not map them to another cue.

## 5. Format fallback and loudness match

- Split (orchestrator ruling S10): one pack per format, each self-contained (SFX + beds), so a device loads exactly one file. The shared-SFX variant (three files) loads the same bytes in one extra request, so it loses. Choice: Opus when `canPlayType('audio/ogg; codecs="opus"') === 'probably'`, otherwise AAC when `audio/mp4; codecs="mp4a.40.2"` is playable. The other pack is loaded only when a bed fails to decode (only the failed beds are decoded from it) or when the first pack fails to load. Each pack is freed after decoding. Tested by corrupting the Opus copy of music A: both packs were requested, music A decoded from AAC, the other beds stayed on Opus, and 41/41 checks passed.
- AAC loop safety: each M4A holds [the last 200 ms of the loop] + [the loop] + [the first 200 ms]. The engine loops over [0.2 s, 0.2 s + LEN], so encoder priming (trimmed or not, up to 2112 samples) cannot break the seam.
- Loudness (ffmpeg ebur128, AAC on its loop window): music A −17.1 / −17.1 / −17.1 LUFS (master / Opus / AAC), true peak −1.3 / −1.4 / −1.3 dBTP. Music B −16.8 / −16.8 / −16.9 LUFS, true peak −0.9 / −1.0 / −0.9. Ambience −27.0 / −27.0 / −27.0 LUFS, true peak −0.4 / −0.9 / −0.9. **AAC − Opus: 0.0 / −0.1 / 0.0 LU.** In the browser (Chrome decodeAudioData, RMS over the loop, left channel), AAC − Opus is −0.02 / −0.03 / −0.10 dB.
- The ambience is AAC at 128k, not 96k: at 96k AAC overshot to a +0.2 dBFS sample peak. PNS is off, so the encode is deterministic.
- Seams: the step at the loop point is 0.33 at most (AAC) and 0.17 (Opus) of the signal's own 99.9th-percentile sample-to-sample step. Anything under 1 is not a click.
- ffmpeg decodes the AAC with offset 0 (priming trimmed). Chrome decodes 2 113 104 samples for music A, against 2 113 109 wrapped: the tail is trimmed, which does not affect the loop.

## 6. Verification (run 2026-09-26, headless Chrome, file://)

- `module-test.html` "Controles uitvoeren" = 41 checks: 12 play functions with `length === 0` that never read `arguments`; the frozen table equals S9 row by row; cannon 0.80; HIT 0.75; `playWin === playCoinJingle`; no loss export; the API is frozen; beds decoded with a correct loop length and a seam under 1; the jingle plays once per round; BREAK is silent in RUSTIG; every played cue used its constant gain; the music switch works and is stored.
- 41/41 passed with `?bedfmt=opus`, `?bedfmt=aac`, the automatic choice, `?music=b`, and without `--allow-file-access-from-files`. Each run requested exactly one pack (the forced/picked one). There were 0 page errors and 0 failed requests. The music choice survives a reload.
- The demo round (CUES §5) played 10 CANNON, 7 DRAWN, 3 HIT, 3 CHEST, 3 SINK and 3 HINGE, plus 1 JINGLE per round.
- `framework/audio.js`, `framework/timing.js` and the other money files still match `output/phase1-tree-hashes.txt` (sha256 -c OK).

**Not verified:** a real iPhone or Safari (the AAC path was tested only in Chrome and ffmpeg); listening by a person; sync inside the game (that comes in M2 with the sync gate); the load time of a 3.1-3.2 MB pack on a phone.

## 7. M3 fixes (2026-09-28)

### 7.1 Turbo
- The module reads `html.turbo` at `commit()` and holds it until `rearm()`, the same moment the game freezes its own turbo timings. The pick phase never uses turbo. **No game API change.**
- Game gate `TURBO won` now has every cue played: CANNON 10, DRAWN 7, HIT 3, CHEST 3, SINK 3, HINGE 3, JINGLE 1, with 0 dropped. Before the fix, 5 of 10 CANNON were dropped.
- Worst case on the test page: 10 picks, 10 hits back to back on the turbo timeline. Of 51 cues, 51 played and 0 were dropped: CANNON/HIT/CHEST/SINK/HINGE 10 each, plus 1 JINGLE.
- The turbo lid cue is `[0, 45 ms) + [72, 102 ms)` of the hinge: the click and the creak stay, and the quiet gap goes. The knock lands at 59.5 ms, 0.66 of its normal time, the same ratio as the turbo lid (120 vs 180 ms). There is a 3 ms splice crossfade and a 10 ms end fade. The samples are copied unscaled, so the peak stays at −3.0 dBFS, the same as the source. The onset stays at 1 ms, the same as the hinge.
- The normal row is unchanged (S9). Note that normal SINK MAX 1 still drops the second sink of two hits in a row (the gate's normal-won round shows `SINK:dropped-voices 1`). This is pre-existing S9 behaviour, and it is not in the count rule.

### 7.2 Output ceiling: the loudest reachable output ≤ −1 dBTP, no limiter
**Ruling (orchestrator, Tim's headroom rule):** the loudest reachable setting must stay at or below −1.0 dBTP, with one constant and no limiter.

- **Mechanism:** `MIX.OUT_CEIL = 0.51`. Master gain = master trim × min(1, OUT_CEIL / the loudest bus gain), where bus gain = slider². The factor is common to every bus, so cannon C vs impact vs music vs ambience stays the same at every setting. No CUE gain changes. The factor depends only on the sliders, never on an outcome (RG-C5). No setting can go louder than "all sliders at 1.0" × 0.51: if the loudest bus is at m, every bus is at most m, and the output is at most the all-max output × 0.51.
- **Why 0.51:** browser captures of one round swing 1–3 dB, because the hit at L+10 lands on the next boom in turbo and the landing is frame-quantised. So the constant comes from `edit/headroom_sim.py`, which uses the module's exact linear gain structure (CUE gain × slider² × master, draw and key ducks, the normal SINK cap), a landing 0–17 ms late, a random bed phase, and a 4× oversampled true peak.
  - Calibration: at the default sliders the sim gives −17.7 LUFS against −17.5 / −17.6 captured.
  - Worst case = 10 hits back to back. Its worst render out of 400 is +4.54 dBTP at all-max; 0.51 (−5.85 dB) brings it to −1.31 dBTP.
  - Independent seed, 2 × 1000 turbo all-max renders: worst −1.39 dBTP, **0 over −1**.
- **Before the ruling:** even the default sliders could reach +1.13 dBTP in that worst case. A ceiling on the top of the slider range alone would not have been enough.
- **Default sliders (0.55/0.6/0.85):** master × 0.706 = **−3.03 dB**, the smallest move of any common-factor solution. A plain master constant would have cost −5.85 dB.

| captured (master tap, headless Chrome) | before: LUFS / true peak | after: LUFS / true peak |
|---|---|---|
| turbo 10 hits, A, default | −17.5 / −4.6 | **−20.5** / −6.5 |
| turbo 10 hits, B, default | −17.6 / −3.3 | **−20.6** / −7.6 |
| normal 10 hits, A, default | −20.4 / −1.9 | **−23.4** / −5.8 |
| normal 10 hits, B, default | −20.6 / −4.7 | **−23.6** / −6.9 |
| picks, A / B, default | −22.7 / −22.9 | **−25.7 / −26.0** |
| turbo 10 hits, A / B, all-max | +1.0 / −0.3 dBTP | **−5.8 / −5.0 dBTP** |
| normal 10 hits, A / B, all-max | −2.1 / +0.1 dBTP | **−5.7 / −6.3 dBTP** |
| picks, A / B, all-max | −2.6 / −2.8 dBTP | **−8.2 / −8.6 dBTP** |

The sim's worst renders after the ceiling (400 per case, `headroom-ceil.json`) at all-max: turbo −1.31 / −1.60, normal −2.32 / −3.65, picks −3.91 / −4.56 dBTP (A / B).
**UX consequence:** above the default, the sliders barely raise the overall loudness (turbo all-max −20.6 vs default −20.5 LUFS). Raising one bus mainly changes the balance. That is the price of "no limiter, ≤ −1 dBTP at every setting". There are no volume sliders in the game today.

### 7.3 RUSTIG from the switch on
- Allowed under RM (`OFF_RM` not null): **PRESS** (tick on pick), **CANNON** (the boom), **DRAWN** + **HIT** (impact on the highlight), **CHEST** (on the highlight), **HINGE** + **JINGLE** (once per round, on the lid crossfade).
- Silent under RM (`OFF_RM` null): **BREAK**, **LAND** (the raft break and the boat landing are pick-phase motion; RM makes the pick an instant swap), **UNPICK**, **SINK**.
- When `setReduced(true)` follows `false`, every scheduled or sounding one-shot of a silent cue is stopped. A cue that has not started never starts. A cue that is already sounding gets a 3 ms fade, then stops. Its log record becomes `cancelled-rm`. Kept cues are not touched (same node, same const gain). Cues fired after the switch follow the RM rule as before (`silent-rm`).
- Not done: a kept cue that was already scheduled with its normal offset (CHEST +110, HINGE +30, JINGLE +180) keeps that time. It is not re-timed to the RM visual.
- **Game call:** none extra. game.js already calls `A.setReduced(rm)` inside `onRMChange` on every switch, mid-round included.
- Module check: during the switch, the scheduled BREAK / LAND / SINK and a sounding UNPICK are `cancelled-rm`; HIT / CHEST stay `played` at unchanged node gains; a BREAK after the switch is `silent-rm`.

### 7.4 Main thread
- Base64 is decoded in slices of at most 5 ms, with a MessageChannel yield between slices. There is one `decodeAudioData` at a time, in this order: SFX, ambience, the music in force, then the other music. After decoding, each pack keeps only its small `meta`, so the gate can read the onsets.
- The AudioContext constructor costs 13–60 ms at 4×. It is no longer built on pointerdown (the game's tap ack) but on the same gesture's pointerup / touchend / click / keydown, still inside the user gesture.
- Measured with the gate's setup (phone 393, 4×, long-animation-frame, scripts over 1 ms), 3 runs:
  - **The pack-load frame is gone.** No frame over 30 ms remains after the tap; before the fix this frame was 73–74 ms, with our onload handler at 49–51 ms.
  - Our pointerup task is 19–23 ms.
  - The tap frame is still 97–106 ms, because puppeteer's click puts pointerdown and pointerup in one frame.
  - **The game's own tap frame without the constructor** (second and third tap, context already built) is **60–104 ms** at 4× (board-fx pointerdown plus render). That frame alone is over 50 ms, so gate line "MAIN THREAD phone393 4x" cannot pass through the module.
  - Desktop 1×: PASS.
- Option (not done, it breaks "unlock inside the gesture"): build the context after the next paint instead of in the gesture. Chrome allows this through sticky activation; iOS would then only resume on the second tap.

### 7.4b First tap: only what iOS needs inside the gesture (coordinator, 2026-09-28)
- Inside the pointerup / touchend / click: `new AudioContext`, `resume()`, one silent 1-sample buffer. Everything else runs after the frame via `afterFrame` (requestAnimationFrame → setTimeout 0, with a 100 ms setTimeout fallback for a hidden tab): the bus graph (`build()`), the pack load and the decode.
- Cues fired before the graph and data are ready are **dropped** (`not-ready`), never queued, so no cue is ever played late. In practice nothing is lost, because before this change the sounds could not play until the pack was decoded either.
- Measured in the game (phone 393, 4×, 3 runs):
  - First pointerup script time: **20 / 27 / 20 ms**. Almost all of it is the AudioContext constructor (17.7 / 24.0 / 17.3 ms); `resume()` takes 0.2 ms.
  - The rest (≈ 3 ms) is the silent buffer and the handler.
  - `build()` no longer runs in that frame.
  - The constructor is the floor that iOS requires inside the gesture.
- 47/47 module checks passed in all five runs, plus the corrupted-Opus fallback.

### 7.5 Checks
- Module test page: now 47 checks (+ the output-ceiling check), including TURBO frozen with no gains, the 75 ms turbo lid file, the turbo round with 0 dropped, and the RM mid-round switch.
- 47/47 passed with forced Opus, forced AAC, automatic, `?music=b`, and without the file-access flag. The corrupted-Opus fallback also passed 47/47 (both packs requested, music A from AAC). The game gate was not rerun after the ceiling, because codotty is working on the game files; the API is unchanged.
- Game gate `node _s10-game-audio-check.mjs`: 27 OK, 1 BAD (MAIN THREAD phone393 4x, the game's tap frame, see §7.4). The CPU guard counted (46 % / 27 %).

### 7.6 M3b (2026-09-28): first tap audible, no drops at a 340 ms cadence, late cues play
**(1) First tap.** The context, the bus graph and the pack decode now run BEFORE any gesture, right after page load (`prepare()` through requestAnimationFrame → setTimeout 0). A context created without a gesture starts `suspended` in Chrome, Firefox and Safari. The first gesture only calls `resume()` and starts one silent buffer: 0.6–0.8 ms at 4× (3 runs).
- A cue fired while the context is still suspended (the same pointerdown as the resume) is queued. It plays as soon as the state is `running`, if it is at most `RESUME_GRACE_MS` 250 ms old; older cues are dropped (`dropped-suspended`), never played late.
  - Mouse and keyboard: the resume happens on the pointerdown itself, so the delay is a few ms.
  - Touch: pointerdown is not an activation event; the tick plays on the finger lift (pointerup / touchend).
- Fallback: if the constructor is missing or throws before the gesture, the M3 in-gesture path runs (built on pointerup / touchend / click / keydown). No tested engine needed it.
- **Cost moved to page load:** the constructor (about 20 ms at 1×, 52–61 ms cold) and the 3.1 MB pack now load for every visitor, including muted ones.
- Proof:
  - Pack decoded before any gesture in 231–419 ms.
  - First tap's tick `played` in every run (5 module runs).
  - A suspended context by hand, 3 runs: the tick was `queued` then `played`; a cue fired without a gesture and resumed 400 ms later was `dropped-suspended`.
  - This headless Chrome starts contexts `running` even without a gesture, even with `--autoplay-policy=user-gesture-required`, so the suspended path was forced with `ctx.suspend()`.
- **Game gate:** line "audio STRUCTURE: no AudioContext before the first gesture" must change to "context created before the gesture (suspended where the engine requires it), running after it; exactly one pack". That is codotty's file; the module no longer meets the old wording by design.

**(2) Caps and late cues.** These are MAX / SPACING only; gains, offsets and files are unchanged, and `OUT_CEIL` is unchanged.
- Normal caps:
  - SINK 1 → 2: the 450 ms file against a 340 ms step made the second of two hits in a row drop.
  - CANNON 1 → 2, DRAWN 1 → 2, CHEST 2 → 3, HINGE 2 → 3.
  - Global voices 8 → 12.
- Turbo caps: CANNON 3, DRAWN 4, HIT 4, CHEST 5, SINK 4, lid 5; global 24.
- The rule: the voices of one cue that can still sound when the next starts, with the older ones up to `LATE_PLAY_MS` late.
- **Late cues:** `LATE_DROP_MS` 40 is replaced by `LATE_PLAY_MS` 100. A cue whose intended start has passed plays at once, up to 100 ms late. Spacing is measured on the INTENDED start, so a late clamp never blocks the next on-time cue. A switch into RM also purges forbidden cues from the suspended queue.
- **Stress, 10 hits back to back** (module page, 2 runs each at 1× and 4×): normal and turbo both played CANNON 10, HIT 10, CHEST 10, SINK 10, HINGE 10 and JINGLE 1, with 0 dropped. Late test: a cannon 60 ms late and a drawn 85 ms late both `played`.
- **Headroom still holds with the new caps plus stalls** (`headroom_sim.py 400 ceil`, `_stall` = one 0–100 ms main-thread stall per 500 ms stacking the cues due inside it):
  - All-max worst: turbo −1.31 / −1.60, normal −2.31 / −3.65, turbo_stall −2.23 / −2.03, normal_stall −2.52 / −3.84 dBTP (music A / B).
  - Default worst: −2.21 dBTP.
- Module test page: 49 checks, up from 47. New: NORMAL 10-hit round and late cue plays. The CUE row check now compares file / gain / offsets with S9 and caps with the S10 table.
  - Results: 49/49 in 5 module runs, plus 2+2 runs at 1× and 4×.

### 7.7 M3c (2026-09-28): silent until the first gesture, fallback latency, cancel handles

**(1) No sound before the first gesture.** The context, graph and decode still run at page load (the first tap stays audible), but nothing starts before the first TRUSTED gesture (pointerdown / pointerup / mousedown / mouseup / touchstart / touchend / keydown / click):
- The beds start one frame after that gesture (`afterFrame`), not when the data is ready.
- A cue fired before it gets status `silent-pre-gesture` and is dropped. It is not queued, so it never plays later.
- The gesture is marked by the module's document capture listener, by `unlock()` (through `window.event`), and by `fire()` itself (through `window.event`). So the first tap's tick plays even if a game handler runs before our listener. The suspended-context queue (§7.6) is unchanged and only flushes after the gesture.

**(2) Fallback clock.** Without `getOutputTimestamp`, `ctx.currentTime` is heard one output latency after now. The module now adds `ctx.outputLatency || ctx.baseLatency || 0` to the heard-time side of the clock pair (`pT = now + lat`). The scheduled context time therefore moves EARLIER by the latency, and the sound is heard at the anchor. That counts the latency once. The timestamp path adds 0, because `performanceTime` already contains it. Every played record carries `clock` (`ts` | `fallback`) and `latS`.

**(3) Cancel for just-in-time cues. The exact call for codotty:**
```js
anchor(L); const h = A.playBoatHit();       // every play*() returns a handle; still zero parameters
// picture delayed by a main-thread stall, new landing time L2:
if (A.cancel(h)) { A.anchor(L2); A.playBoatHit(); }   // or h.cancel(); true = removed, re-fire at the new time
// false = it already sounds (or never got scheduled): do NOT re-fire, or it would double
```
- A cancelled cue that is still ahead never starts. `stop()` runs before its start time.
- Its voice slot and its spacing mark are given back, so the re-timed copy is not dropped for spacing.
- A cancelled jingle gives back its once-per-round slot. Only one jingle can ever sound.
- A cancelled HIT or HINGE also takes back its music key duck. The ducks of the other voices are kept.
- `h.status()` reads the record's status.
- A handle carries no input, so RG-C5 is untouched: the play functions stay `length === 0` and never read `arguments`.

**Checks:** the module test page now has 54 (49 + 5), counted the same way as the 49: 51 pass/fail checks + 3 RMS readouts. Five new checks:
- M3c-1: pre-gesture, after the data is ready + 600 ms and with the context RUNNING, 0 sources started, no bed, a cue returns `silent-pre-gesture`, and output peak = 0 over 120–136 analyser reads.
- M3c-1b: first tap, the tick is `played` and reaches the output 7–10 ms after the gesture.
- M3c-1c: both bed loops start after the gesture.
- M3c-2: fallback `latS` = 0.04 (outputLatency) and the target matches the formula to 1e-9; the ts path has `latS` 0.
- M3c-3: cancel removes a HIT scheduled 300 ms ahead; a re-timed copy 60 ms later plays; a second cancel, `{}`, `null` and an already-sounding press all return `false`.

The probe is a script installed before the module on the page. It counts every `AudioBufferSourceNode.start()` and fans the destination connections into an AnalyserNode (→ gain 0 → destination, so the output is unchanged). The page must be run as: reload → wait for the data → press "Eerste tik" as the FIRST gesture → "Controles uitvoeren".

Results: 54/54 with `?bedfmt=opus`, `?bedfmt=aac`, automatic, `?music=b` (autoplay policy no-user-gesture-required) and automatic under user-gesture-required. Each run loaded exactly one pack, with 0 page errors and 0 failed requests.

**Game gate:** codotty's `_s10-game-audio-check.mjs` was not rerun. Any gate or harness that fires cues from `page.evaluate` without a real input event now gets `silent-pre-gesture` by design. It needs one real click or tap first.

### 7.8 S11b (2026-09-29): CHOKE, never drop, for the landing / chest / wreck / lid cues

**Why.** Since S11 the game hands HIT / DRAWN / CHEST / SINK over only after the first VISIBLE frame of their picture (`js/game.js` `HANDOVER = 'committed'`), so two cues of one kind are exactly as far apart as their pictures. At 4× CPU in turbo those pictures came 77-95 ms apart, under the turbo SPACING of 100 ms, and the S9/S10 rule "drop, never shift" silenced about 5 landing sounds per round (verotty S11 r6: 20 in 4 rounds; M3g 0 because it pre-scheduled on the plan). Tim (2026-09-29): not accepted; every visible landing needs a recognisable sound.

**Rule (`KenoAudio.CHOKE`, frozen: `CUES` DRAWN HIT CHEST SINK HINGE, `MIN_GAP_MS` 30, `FADE_MS` 12, `FADE_MIN_MS` 4).** For those cues, in `schedule()`:
1. Lateness unchanged: a cue more than LATE_PLAY_MS (100 ms) past its intended time is still `dropped-stale`.
2. **Flam floor.** If the latest start of the same cue is less than 30 ms before this one, this one starts 30 ms after it. Only later, never before its intended time (= its picture + the table offset), and at most LATE_PLAY_MS after its intended time; beyond that it is `dropped-burst` (§ residuals). Two identical transients closer than ~30 ms fuse into one louder hit; 30 ms apart they are heard as two.
3. **Choke.** Every older voice of the same cue that started less than SPACING (turbo 100 / normal 150; HINGE 30 / 60) before the new onset is faded linearly to 0 over 12 ms (`chokeVoice()`). The new onset always plays in full. That is the compact turbo tail: the older sound keeps its attack and at least the first FLOOR_MS of its file (per cue: DRAWN 40 · HIT 120 · CHEST 150 · SINK 155 · HINGE 110 ms, each = the envelope peak + ~20 ms, §7.9), then gives way. Timing of the fade, by case:
   The fade timing is ONE derivation, straight from `chokeVoice()` (`js/keno-audio.js`, S11t11a). `s` = the older voice's real start, `F = s + FLOOR_MS[cue]`, `at` = the newer onset, `now` = `ctx.currentTime` when the choke is scheduled. The code:
   ```
   if (F >= older voice's natural end) return;   // never faded (the 75 ms turbo lid)
   if (F > at - 12 ms) { a = max(now, F);              b = a + 12 ms; }                        // floor branch
   else                { a = max(s, now, at - 12 ms);  b = max(at, a + FADE_MIN_MS /* 4 ms */); }  // onset branch
   ```
   The older voice is at its const gain until `a` and linear to 0 at `b`. The two voices overlap for `max(0, b - at)` after the newer onset. Every case follows from this (times in ms on the older voice's own clock, `s` = 0; the first and third rows are what self-test S11b-2/3 measures, the others are derived from the code, not measured):

   | cue | onset `at` | `now` | branch | `a` | `b` | overlap past `at` |
   |---|---|---|---|---|---|---|
   | HIT, F 120 | 80 | 80 (handed over now) | floor | 120 | 132 | **52** (self-test: 52) |
   | HIT, F 120 | 80 | 130 (choke scheduled after the floor) | floor | 130 | 142 | 62 |
   | DRAWN, F 40 | 80 | -170 (scheduled 250 ms ahead, as the self-test does) | onset | 68 | 80 | **0** (self-test: 0) |
   | DRAWN, F 40 | 80 | 74 | onset | 74 | 80 | 0 (fade shortened to 6 ms) |
   | DRAWN, F 40 | 80 | 80 (onset now) | onset | 80 | 84 | 4 (`FADE_MIN_MS`) |
   | DRAWN, F 40 | 80 | 83 (audio clock already 3 ms past the onset) | onset | 83 | 87 | 7 (= 4 + 3) |
   | CHEST, F 150 | 80 | 80 | floor | 150 | 162 | **82** (self-test: 82) |
   | turbo HINGE, F 110 >= file 75 | any | any | never faded | - | - | none |

   What follows: (i) onset later than F + 12 ms and scheduled in good time: the fade is the last 12 ms before the onset, no overlap; (ii) onset sooner than F + 12 ms (floor branch): the fade waits for the floor and the two voices overlap until F + 12 ms, or until `now + 12 ms` if the choke is only scheduled after the floor; (iii) onset branch with the onset less than 4 ms away or already past (`now >= at - 4`): the 4 ms minimum makes the fade end `now + 4 - at` after the onset, i.e. 4 ms plus however far the audio clock already is past `at`; (iv) the floor at or past the file end: never faded.
   **The 8.8 ms of §7.9 versus "4 ms by construction".** In the onset branch the code gives an overlap of 4 ms + (`now` - `at`). `at` is fixed at `when = max(when, ctx.currentTime)` just before `start()` (line 448, after the s13-T1 comment lines; it read 444 in s11-t12 while the code was at 445) and `now` is read inside `chokeVoice()` a few statements later; the audio clock only advances in render quanta (128 samples = 2.7 ms at 48 kHz) and by any time the main thread was stalled in between. 8.8 ms would need `now - at` of about 4.8 ms. That is consistent with the derivation but the extra ~4.8 ms was NOT instrumented and is unexplained (the 8.8 was measured in S11b, before S11t9 changed the timestamps to the real start). Both numbers are small next to the +3.4 dB overlap that the floor allows on purpose.
   (S11b: fade in the last 12 ms before the onset, no overlap; since S11t9 the floor applies, §7.9.)
4. **Voice cap full** (MAX of that cue): the OLDEST voice of that cue is faded the same way; the new one plays. Global cap full: the oldest voice of a CHOKE cue is faded; if there is none, drop as before.
5. Cancel (M3c) of the newer voice before its start gives the faded one back its full length (`unchoke`) while its fade has not begun.
CANNON, JINGLE and the pick beats keep "drop, never shift" unchanged.

**Why this and not a shorter spacing.** A lower SPACING alone lets identical samples stack (up to +6 dB when two onsets fall within a few ms), which the S10 headroom budget did not allow for, and the first S11 measurements show onsets down to one frame apart after a stall. In S11b the choke kept same-cue voices from overlapping inside SPACING (a burst no louder than one voice). **Superseded by §7.9 (S11t9):** with FLOOR_MS same-cue voices DO overlap: an older voice sounds on until its FLOOR_MS + FADE_MS (12 ms) after its own start (when the choke is only scheduled after that floor, the fade starts at "now" and ends 12 ms after "now" instead, §7.8 rule 3) while the newer one has started, so a burst can be louder than one voice (measured on the WAVs, overlap peak above one voice: DRAWN +0.7 dB, HIT +3.4, CHEST +3.1, SINK +2.0; verotty S11t10). That overlap is bounded by the output budget: worst all-max −1.86 dBTP in `headroom_sim_s11b.py` (S11t9) and −2.13 dBTP in verotty's own model, budget −1.0. It depends only on onset times, never on a value (wager, payout, hit count, streak): RG-C5. The flam floor still keeps same-frame onsets apart. No gain, no offset, no file changed; no new sample (so no paid generation).

**Results (2026-09-29, headless Chrome, Parsec virtual display: 56-60 Hz; archive `C:\Users\Erstr\swoobz-archive\keno-s11b-audio\`).**
- Game, seed lastHit (3 hits in a row at the end), 4 rounds per case, s11-t8 vs s11-t7 vs M3g (same art, same data; the old module served for t7/M3g): **s11-t8 dropped 0 landing sounds (HIT / DRAWN / CHEST / SINK) and 0 HINGE in every case** (normal / turbo / CALM × 1× / 4×, plus 150 ms stalls after landings at 4× and 650 ms stalls at 1×). s11-t7: turbo 4× 6-8 per 4 rounds, turbo 4× + stalls 21, 650 ms stalls 6 per 2 rounds. `counts.txt` in the archive.
- Onsets of s11-t8 vs first visible picture (Element Timing): never more than one frame early; median lag 20-57 ms, worst 63 ms (a CHOKE-shifted DRAWN at 4× turbo with stalls). 13 of the counted sounds were shifted, by 2-30 ms. `offsets.txt`.
- Headroom (`headroom_sim_s11b.py`, 400 renders per case, merged `headroom-ceil-s11b.json`): worst all-max −1.72 dBTP (plain turbo timeline, where the choke never acts; S10's −1.31 for the same case is the same logic on another seed); where the choke acts (bunched and stalled timelines) the worst is −1.86 dBTP; the default sliders −2.33. Budget −1.0: OK. The old rule on the bunched timelines drops 9-14 sounds per 10-hit round.
- Module self-test 58/58 (4 variants), 7 new S11b checks.
- **Exception (stated, not seen in any game run):** a burst of 5 or more onsets of the SAME cue inside ~120 ms (4+ landings becoming visible in one frame, all hits, after a stall of about 600 ms or more in turbo). The 5th would be more than LATE_PLAY_MS late and is `dropped-burst`. The stress model (25 % chance that each landing shows in the same frame as the previous one) gives 0.06-0.16 per 10-hit round.
- **TIM RULING (2026-10-01), burst: ACCEPTED as a bounded emergency measure.** Tim's words, translated: "Agreed as a bounded emergency measure: when more than four sounds of exactly the same kind fall in the same picture, the fifth may be dropped to keep the mix manageable. This is not permission to leave out sounds at separate, successive landings. Keep this exception visible in the counts and the documentation." What this means for the code and the counts (a derivation from `schedule()`, `js/keno-audio.js` lines 423-430 (after the s13-T1 comment lines); no code changed by the ruling):
  - The drop the ruling covers is `dropped-burst`: a 5th onset of the same CHOKE cue whose flam-floor spread (`shifted - when`) would exceed `LATE_PLAY_MS` (100 ms). The first four same-picture onsets always fit (+0 / +30 / +60 / +90 ms, S11b-4 and S11b-10).
  - The code tests onset times only (the latest same-cue start is less than `MIN_GAP_MS` before the new onset); it does not test "same picture" itself. Tim's ruling covers the same-picture case. It gives no permission to leave out the sound of a separate, successive landing; if a `dropped-burst` is ever logged for one, that is outside the ruling and must be reported as such.
  - **Counting rule:** `dropped-burst` stays its own status in every count table (game runs, verotty counts, the `module-test.html` output). It is never folded into `played`, into `dropped-stale`, or into a single "dropped" total that hides it. "0 dropped" is only said together with the `dropped-burst` count next to it.

### 7.9 S11t9 (2026-09-30): a choked voice must still be HEARD — per-cue choke FLOOR

**Why (verotty S11b r1, MAJOR).** "0 dropped" hid sounds that started but were never heard. CHEST, SINK and HINGE peak late in their files (envelope peak 128 / 135 / 88 ms); choked 22-100 ms after their start they kept 8-22 % of their peak and 0-4 % of their energy; every choked HIT kept only its first ~10 ms transient (17-23 % energy; the HIT's envelope peak is the break at 93 ms). Tim's rule is a RECOGNISABLE sound for every visible landing.

**Rule change.** `CHOKE.FLOOR_MS` (frozen): DRAWN 40 · HIT 120 · CHEST 150 · SINK 155 · HINGE 110 ms = the file's envelope peak + ~20 ms (measured on `edit/sfx_*.wav`). An older voice is never faded before its floor; until then the older and the newer voice of that cue overlap (a burst can be up to ~3.4 dB louder than one voice, bounded by the output budget, §8), then the older one fades over FADE_MS (12 ms). If the floor is at or past the file's end, the voice is never faded (the 75 ms turbo lid). Energy kept at the floor: DRAWN 92 % · HIT 55 % (its long, low splash tail holds the rest) · CHEST 81 % · SINK 78 % · HINGE ~100 %; every floor lies after the envelope peak. Everything else from §7.8 stays: the newer onset always plays in full, the 30 ms flam floor moves onsets only later, the lateness bound, CANNON / JINGLE unchanged. With a voice cap full the oldest voice is stolen at its floor, so for up to FLOOR + 12 ms one extra voice of that cue can sound.

**Minors fixed.** `v.start`, `rec.when`, `lateMs`, `chokeFrom`, `chokedAt` use the time the source REALLY starts (`max(when, ctx.currentTime)` read right before `start()`; a source began 26 ms late under load). `rec.chokeFrom` is new (ms from the voice's real start where the fade begins). Cancelling the newer voice DURING the older one's fade (module API only; the game never cancels a landing cue mid-fade) now ramps the older voice back to its const gain in FADE_MIN_MS instead of leaving both silent (`rec.unchoked`). The fade overlap (the older voice's tail under the newer onset) was up to 8.8 ms; with the floor, the overlap is intentional and bounded by FLOOR + 12 ms after the older start (a choke scheduled after the floor: at now + 12 ms, §7.8 rule 3). **Burst bound fixed.** The S11b bound compared the spread onset with the cue's INTENDED heard time. A cue handed over "now" already has its intended time about one output latency (~40 ms) in the past, so the bound left room for only ~60 ms of spread: on a saturated box the 3rd of three lids shown in one frame was `dropped-burst` (9 HINGE + 1 DRAWN in the first S11t9 batch, t8 control the same). The bound is now on the delay the spread ADDS to the earliest time the cue can play (`shifted - max(intended, now) <= LATE_PLAY_MS`): 4 same-frame onsets always fit (+0/+30/+60/+90), the 5th is dropped. Price: the 4th of a same-frame burst is heard up to ~90 ms later than the 1st (self-test S11b-10: 132-141 ms after its intended time, output latency included). `dropped-burst` is REACHABLE (stated honestly): 0 in every game run; the stress model gives 0.01-0.20 per 10-landing round at a 25 % same-frame chance and 0.28-0.36 at 60 % (the sim counts every landing a hit; the mixed hit/miss model 0.00-0.02). Tim's ruling of 2026-10-01 (§7.8, TIM RULING, burst) accepts this drop as a bounded emergency measure for 5+ sounds of exactly the same kind in the same picture, not for separate, successive landings; `dropped-burst` stays a separately counted status in every count.

**S11t9 results (2026-09-30; archive `C:\Users\Erstr\swoobz-archive\keno-s11b-audio\`: `counts-t9.txt`, `offsets-t9.txt`, `headroom-t9.txt`, `module-test-t9.txt`).**
- Game, 10 cases (normal / turbo / CALM × 1× / 4×, + 150 ms stalls at 4×, + 650 ms stalls at 1×), seed lastHit, 4 rounds (650 ms cases 2): s11-t9 played every landing / chest / wreck / lid sound AND every one was HEARD (>= 50 % of its file's energy and its envelope peak reached): 0 dropped, 0 not heard. Lowest energy kept: HIT 55 % · DRAWN 92 % · CHEST 81 % · SINK 78 % · HINGE 100 %. The s11-t8 module under the same conditions (t8c control): 0 dropped but 6-7 landing sounds per 4 rounds not heard (CHEST 0 %, SINK 1 %, HIT 17 %).
- **These game runs are LOGIC ONLY:** other agents held the box at 75-100 % CPU for the whole window (two gated tries NOT RUN), so the batch ran without the CPU gate. Counts and audible share are what the module scheduled under that load (harsher than the rule's < 60 %); timing is INFO: 0 sounds more than one frame early on Element Timing; median lag 32-55 ms; worst 194 ms (a CHEST in turbo 4× + stalls on the saturated box). Display 120-238 Hz (the Parsec display was gone).
- Headroom (`headroom_sim_s11b.py` with FLOOR_MS, 9 modes × 400 renders, incl. verotty's mixed hit/miss model `_mix` and the same-frame p 0.6 case): worst all-max −1.86 dBTP (turbo_stall), bunched −2.65, mixed −2.72, p 0.6 −3.24; default sliders −1.90. Budget −1.0: OK.
- Module self-test 61/61 in 4 variants (S11b-1..10 incl. the audible share per cue in a same-frame burst, cancel mid-fade, burst handed over now). Money 8/8 + gates OK.

**TIM RULING (2026-10-01), stall: a measured late overshoot is ACCEPTED for now as a recorded residual.** Tim's words, translated: "For now I accept the measured extra 3-17 ms on the late side as a recorded residual point at stalls. This agreement does not automatically apply to larger deviations or to delay during normal, undisturbed play. Report the actual delay relative to the visible picture. Do not raise the test limits just to make the result green."
- **What was measured (not re-measured in s13-T1).** `_s11-t3-stall-check.mjs` judges every committed sound against the first VISIBLE picture. Its caps: 1× = 60 ms + 1 frame (65.5 ms) + the stall overlap; 4× = 125 ms + the stall overlap (the stall overlap = the part of a stall between the presented picture and the hand-over). After a stall at 1×, committed CHEST / SINK / RM sounds landed 2.7-16.9 ms over "cap + stall overlap" on the late side (range as recorded in HANDOFF 11b §B.2; the old path behaved the same). The highest figure traced to a gate output is 16.9 ms: `swoobz-archive/keno-s11b-final/gate-t3.txt` (verotty's final pass on s11-t10) line 277, 1× "POST-COMMIT landing +4 ms" case: worst lag 232.4 ms, worst stall overlap 150 ms, cap 65.5 ms, worst (lag - overlap - cap) 16.9 ms; line 272, 1× "stall +10 ms": 230.6 / 150 / 65.5 → 15.1 ms. The 2.7 ms end of the range was not traced to a file in s13-T1.
- **The gate caps are NOT changed and no gate script was edited.** The ruling does not turn those cases green and does not alter the gate's own verdict. The 2.7-16.9 ms overshoot is a recorded residual and is reported as measured: lag against the visible picture as a number (in the two traced cases the worst lag was 230.6 and 232.4 ms, and the worst stall overlap 150 ms; these are separate maxima over the samples of a case), with the overshoot beyond "cap + overlap" next to it.
- **Limits of the ruling.** It covers only this measured 3-17 ms late overshoot at stalls. It does not cover a larger overshoot than the recorded range, or any delay in normal, undisturbed play (no stall: the 60 ms + 1 frame / 125 ms caps apply unchanged). Any such number is reported as measured and is not covered by the ruling.

## 8. RG-C5

Every play function takes zero parameters. Every gain, cap, spacing and offset is a const in one frozen table. The only gain applied to a one-shot is `CUE[name].GAIN`, and the log records it for every played cue. `anchor` carries only a time and `setRate` only the global presentation speed, never an outcome. The module knows nothing about wager, payout, hits, streak or session. The win sound is the coin jingle, capped at once per round, and it is only called behind the game's win gate. A loss is silent and has no export. The turbo table changes only how many voices may overlap and swaps one lid file for its shorter cut. It holds no gain. The S11b `CHOKE` table holds a cue list, three times (MIN_GAP_MS, FADE_MS, FADE_MIN_MS) and the per-cue FLOOR_MS (S11t9), and no gain; a voice's gain is never above its frozen `CUE[name].GAIN`: a choke fades an OLDER voice from that const to 0 around a newer onset of the same cue, and `unchoke` (a cancel of the newer voice before it starts) restores exactly that frozen const, never more; the rule reads only onset times (never wager, payout, hit count or streak): the same two onsets get the same treatment in any round. Honest limit: same-cue voices DO overlap: an older voice sounds on until its FLOOR_MS + FADE_MS (12 ms) after its own start (when the choke is only scheduled after that floor, the fade starts at "now" and ends 12 ms after "now" instead, §7.8 rule 3) while the newer one has started, so a burst can be louder than one voice (measured on the WAVs, overlap peak above one voice: DRAWN +0.7 dB, HIT +3.4, CHEST +3.1, SINK +2.0; verotty S11t10). That overlap is bounded by the output budget: worst all-max −1.86 dBTP in `headroom_sim_s11b.py` (S11t9) and −2.13 dBTP in verotty's own model, budget −1.0. It depends only on onset times, never on a value (wager, payout, hit count, streak): RG-C5. The accepted drop, `dropped-burst` (Tim's ruling of 2026-10-01, §7.8: a 5th sound of exactly the same kind in the same picture; not separate, successive landings), is decided by onset times only (`js/keno-audio.js` lines 423-430 (after the s13-T1 comment lines)), never by a value, and stays a separately counted status. Turbo is a player setting frozen at commit, never an outcome. The output ceiling `OUT_CEIL` is one constant applied to the master, and it depends only on the slider settings. The M3c cancel handle is a return value, not an input: it can only remove a cue that has not started, never change its gain.
