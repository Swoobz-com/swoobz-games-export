# Audio-pass constraints for STANDOFF (read-only extraction)

Paths are relative to `...\streetfighter\`. Abbreviations: PR = PRODUCT.md, DS = DESIGN.md, FS = FIGHT-SPEC.md, CC = CHARACTER-CONTRACT.md, CS = CAMPAIGN-SPEC.md, HO = HANDOFF-STREETFIGHTER.md, FP = src/provider/fightProvider.ts, FA = src/audio/fightAudio.ts.

## 0. Headline conflict: "produced samples" vs. the synth-only rule
- FA:1-2 states "No samples", and FS:63-64 specifies `fightAudio.ts` as a "zero-param play*() WebAudio synth". Produced per-fighter and per-arena samples contradict this wording.
- No doc or handoff line rules on whether samples are allowed. NOT FOUND: any ruling by Tim on samples, per-fighter audio or per-arena audio.
- CS:309 lists "campaign-specific music/VO" as out of scope for phases 16-17. That was deferral, not rejection.
- HO:6171 lists "announcer VO (RG-C5)" under "Older backlog still open". This is the only handoff line on announcer voice. The rule and the open item both predate session 34, and nothing newer contradicts them.
- Samples therefore need an explicit Tim decision, or an RG-C5 reading that keeps them zero-param and constant.

## 1. RG-C5 rules that bind audio
- Audio functions are zero-param, with module-const HZ/VOL/MS (PR:79-81; FS:106; CS:288; HO:6184-6186).
- The victory fanfare is identical whatever the streak (FS:64, FS:106). The receipt fanfare is identical for x1.92 and x39.95 (CS:273-274). Reward-card fanfare is identical across payouts and pack types (HO:5999-6000).
- Presentation must not imply a changed outcome (DS:336-338; PR:113-114). FLAWLESS is value-independent (FS:29; DS:337).
- Impact bursts are identical for every hit of an attacker. KO weight comes from hitstop, launch and zoom, not from a bigger effect (CC:158-160).
- The "-1" shows once. The hits counter derives from contact count only, never from stake, win or streak (CC:198-204). Audio on contacts must not scale with value either.
- Variant takes are picked with `Math.random` only, never from stake, streak or outcome (CC:226-228).
- Special finisher: its trigger is round state only (CC:244-248).
- RG-C5 wording on timing: all timings are module consts, never derived or dynamic (FP:311).

## 2. Existing audio decisions and rulings
- Character select reuses the existing UI tick from `fightAudio` with "no new audio" (CC:174-175).
- Absorbed shield hit: "block-tink audio", no HP drain (CS:246).
- Clash: "metallic clang" (FS:137-138).
- BLOCK win: two-stage block-tink, then a counter-punish smack (FS:142-143).
- Shot clock: digits flash red with an accelerating tick under 3s (FS:127-128).
- Announcer core four: FIGHT! / K.O.! / FLAWLESS / [NAME] WINS (FS:143). These are text banners with "no voice" (FS:94).
- Win differentiation: STRIKE is a flashy hit, THROW a slam, BLOCK a two-stage tink then smack (FS:141-143).
- Existing synth functions in FA, as ground truth beyond the docs: `playPickTick`, `playLockIn`, `playClash`, `playHitStrike`, `playHitThrow`, `playHitBlock`, `playKo`, `playRoundBanner`, `playFightBanner`, `playFlawless`, `playVictory`, `playClockTick`, `playStakeCommit`, `playPayout` (FA:157-318).
- Generated clips are silent: Seedance clips are "silent" (CC:119). Map and arena loops are muted (HO:5852, HO:5975-5976, "strip the audio track").
- Trailer: the generated foley has no accent under the text slams, so the film "wants scoring in post" (HO:37-38). This is trailer-only and not a game-audio ruling.
- Rejected audio ideas: NOT FOUND. No dated Tim ruling on audio exists in any of the six docs.
- Mute, volume or music-toggle UI: NOT FOUND. The HO grep for "mute" hit only video muting. Music and SFX loops: NOT FOUND, except the deferral at CS:309.
- Existing "no coin showers, jackpot chrome, flashing win-meters" ban (DS:339-341) and "No jackpot/gambling words" (FS:107) imply casino-style win sounds are off-brand. This is an inference, not an explicit audio rule.

## 3. Timings and the no-delay rule
- FS §8 timings:
  - Shot clock 5s (FS:127; FP:312; HO:5839). The FS:23 "3-second" text is stale.
  - ROUND banner: slam 150ms, hold 900ms, out 150ms (FS:129).
  - Silence beat of 300-400ms (FS:130).
  - FIGHT!: slam 100ms, hold 600ms, out 200ms. Picking unlocks when FIGHT! lands (FS:130-131).
  - Hitstop 80-120ms, or 200-300ms on a round-ending hit (FS:134).
  - KO: 120ms hitstop, about 800ms at 0.4x with a 1.15x zoom, then snap back and the K.O. banner (FS:134-135).
  - CLASH: 200ms freeze plus a white flash (FS:136-137).
  - Victory pose of about 1.5-2s (FS:144).
  - Screenshake at most 6px and 180ms (FS:108).
  - Health lost-segment flash 2x80ms, then a 300ms collapse (FS:132-133).
- Actual constants in FP:312-332 (not in the docs):
  - VS_INTRO 1800
  - ROUND_BANNER 1200
  - ROUND_INTRO_SILENCE 350
  - FIGHT_BANNER 900
  - REVEAL 550
  - RESOLVE 1800
  - RESOLVE_HIT 2000
  - RESOLVE_KO 2400
  - ROUND_END 2000
- Clip choreography: `CLIP_RATE = 2.0`. Contact fires at `contactMs/CLIP_RATE`. Hitstop pauses both videos. The defender's `hit` clip restarts at every contact (CC:107-110, CC:192-197).
- Per-clip contacts are "measured from the QA sheet, never guessed" (CC:187-190). Impact-sound sync should key off the manifest `contacts`/`contactMs` values. Take selection is per exchange (CC:226).
- Phase list: title → mode → vsIntro → roundIntro → picking → reveal → resolve → roundEnd → matchEnd (FS:59-61).
- Input and consequence rhythm: answer input in 90ms or less. Use 220-260ms for consequence beats and 600ms for scene transitions (DS:328-329).
- NOT FOUND: an explicit "nothing may delay input or outcome" sentence about audio.
- Related lines that imply it:
  - The engine is byte-frozen (CS:286).
  - "Never mix" per-character numbers with global rhythm (CC:111-112).
  - CPU-mode reveal is synchronous (HO:6021-6023).
  - Picking unlocks when FIGHT! lands (FS:131).
  - Audio must therefore not gate or defer any phase transition.

## 4. Brand and tone
- Name: STANDOFF, chosen by Tim 2026-07-20. "Frozen Requiem" is only the package name and stale headers (PR:89-91).
- RONIN ZERO is the season brand and map header, "not the boss identity" (PR:91-92).
- CS:185 labels node 10 "RONIN ZERO (season boss)". PR:54 and HO:22 give the boss as IR-48 HEX PAPER LORD. PR and HO are newer.
- Final boss and node 10: ZERO CITADEL / IR-48 HEX PAPER LORD (PR:53-54; HO:22).
- Register: "Arcade Cabinet in a Dark Room" (DS:89). Armour, lacquer, "RONIN ZERO lacquer-blade language" (DS:96-99). "Quiet expert at the table" voice (PR:97).
- Map: sumi-e, Japanese sengoku, near-black with blood-red glow, ember sparks, seismograph rings and ghost kanji (CS:142-147, CS:203).
- Arcade presentation: MK/Street Fighter feel, with non-gory finishers (FS:139-140).
- Must not look like a slot machine (DS:339-341). Blood red means damage only (DS:343).
- No talking: clips are checked for "no talking" at QA (CC:122), and clips are silent (CC:119). No lip-sync assets exist.
- Announcer is text-only, no voice (FS:94). No-voice rule for characters beyond that: NOT FOUND.

## 5. Removed or forbidden, and stale docs
- Tim 2026-08-07: FROZEN CATHEDRAL is out of the arena roster (HO:255; HO:536-539). `background.png` is retained on disk, unreferenced (HO:686-687).
- Tim 2026-08-06: `gorvak` and `volta` can never be characters (HO:256; HO:510).
- `kitsune-tanto` is not a fighter. It is not in the registry and was declined for now on 2026-08-18. Node 2 is the demon `oni-tetsubo` (HO:78-80; HO:304-305).
- The roster is 12 fighters. The 10 arenas, with names from the code (FS and CS stale-name conflict):
  - LANTERN JETTY
  - ASH GARDEN COURT
  - BAMBOO STREAM
  - TORCHLIT PASS
  - RIVERBANK FORD
  - HOLLOW BELL COURT
  - EMBER PAGODA
  - RED MIST BASIN
  - MOAT BRIDGE
  - SCARLET SANCTUM
- Source: `src/arenas/arenas.ts:42-51`. Arena ids: docks, torii, bamboo, snowfang, kawa, shrine, pagoda, gorge, moat, sanctum.
- Stale in the older docs. The newer source wins in each case:
  - FS:1-8, FS:66, FS:84-85 describe the cathedral, orc and cyber fighters, and "no money" (FS:47). HO:255 and HO:536 supersede these.
  - CC:47-52 and CC:144-145 name GORVAK and VOLTA. HO:256 supersedes.
  - CS:174-185 lists `volta` in every node. HO:510 and HO:5837 supersede this.
  - CS:174-185 gives pays of x1.92-x39.95. CS §0a (CS:19-67) supersedes with the 1.32x-4.00x ladder (Tim, 2026-08-07).
  - PR:102 says "nine wired plus volta" and PR:84 calls node 2 unwired. HO:78-80 supersedes.
  - FS:23 and PR:20 say 3s. FS:127 and FP:312 say 5s.
  - CS:309 says "Out of scope: campaign-specific music/VO".
- HO has many older session blocks. The newest are lines 1-260 (sessions 34 and 35), and Session 34 (HO:49) is marked "START HERE".

## 6. Mode and build constraints
- VS FRIEND:
  - Winner-takes-all, with no house edge (FS:152-154).
  - The relay has a 10s reconnect grace and auto-play on disconnect (HO:5842-5845).
  - The shot-clock pause is single-player only. In friend mode the clock keeps ticking, because pausing stranded the other player (HO:380-383).
  - NOT FOUND: the literal phrase "never stall with a second human". The behavior above is the evidence. Audio must never block `tryReveal` or the clock.
- Reduced motion: no screenshake, no slow-mo, instant banners (FS:101-102). `.fr-reduced` hides the state video and shows the still (HO:6073). WCAG baseline: no flashing above 3Hz (PR:127-129). No audio-specific reduced-motion rule is stated.
- Portrait: Tim 2026-08-07 chose a ROTATE PROMPT, with landscape untouched (HO:252, HO:295-296). The curtain carries `inert` on `.fr-stage` and the PLAY SAFE pill (HO:384-386). The stage is paused behind the curtain, with a single-player shot-clock freeze (HO:387-388). NOT FOUND: whether audio should be muted behind the curtain.
- Marketing demo:
  - Built with `VITE_STANDOFF_NO_RELAY=1`, which hides VS FRIEND (HO:209-212). It is a display gate, and the relay code is untouched.
  - Hosted on Vercel (Tim, 2026-08-18) (HO:81-83, HO:247-248).
  - The build is 179MB, and fit under Vercel's cap is UNVERIFIED (HO:223-225).
  - The demo prunes files from its own copy (HO:179-182).
- Payload: boot 1.49 MB and first match about 29 MB (28.88 MB measured) (HO:67, HO:160-162). Re-measure with `node scripts/qa-mobile-payload.mjs --port N` (HO:67). Sample bytes add directly to this figure, and no audio budget is stated. Never answer the MB question from the 258MB disk number (HO:160-163).
- Clips are preloaded and stacked, never src-swapped mid-fight (CC:102-103). This matters for any audio element handling.

## 7. Sequencing an audio change must not alter
- The engine is byte-frozen: `fightEngine.ts` and `fightAi.ts` must show an untouched git diff (CS:286; HO:6178). Damage is exactly 1 per exchange (CC:183-185).
- Absorbed hits are intercepted by `applyCampaignExchange` before the engine. Buffer refills at each round start. Judge runs after every round (CS:236-242; HO:5904-5908).
- Payout: `payout = stake * multBps / 10000n`, bigint with floor, stake deducted at commit (CS:84-86; PR:71-72). Settlement is a one-shot guard (`campaignSettledRef`, `stakeCommittedRef`) (HO:5908, HO:5845).
- REMATCH returns to the stake screen with no auto-loop (FS:144-145; HO:6026-6028).
- Money picks come from the CSPRNG only (FS:155-162). Audio variation must not consume or seed from it. CC:227 allows `Math.random` for presentation picks.
- "The math is fixed; the feeling is the craft" (PR:113-114).

**Not found anywhere:** audio-specific rulings from Tim with dates, an audio payload budget, a music or SFX mute spec, and any statement on per-fighter or per-arena sound.
