**Recon report: STANDOFF audio and visual sync (read-only, no edits made)**

All paths are under `C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\streetfighter`. Nothing in the 8 items is UNKNOWN. Two things I did not check: `docs/` prose beyond `FIGHT-SPEC.md`, and any `dist/` artifacts.

## 1. Audio module: `src/audio/fightAudio.ts` (329 lines, the only audio file under `src/`)

- **AudioContext:** it is created lazily in `getCtx()` (lines 6-22). It returns null if there is no `window` or no AudioContext constructor. If the context is suspended it calls `resume()` on every play call (line 18-20).
  - There is no explicit unlock handler. It relies on `play*()` being called inside a user gesture.
- **Mute, volume, persistence:** none exist.
  - The only level is the module const `MASTER_VOL = 0.22` (line 35).
  - There is no mute toggle, no setter and no storage. `grep` for mute/volume/localStorage turns up nothing in the audio module.
  - The only localStorage keys in the repo are balance, campaign and arena.
- **Synthesis primitives:** `playStab` (lines 37-54) is an oscillator plus an exponential gain envelope with an 8ms attack. `playNoiseBurst` (lines 56-74) is white noise with a linear decay, drawn from `Math.random`.
- **Exports:** all 14 are zero-parameter `play*(): void`.

| Function | Line | What it synthesises |
|---|---|---|
| `playPickTick` | 157 | 900Hz square, 40ms |
| `playLockIn` | 163 | triangle sweep 520→700Hz, 90ms |
| `playClash` | 176 | sawtooth 260→90Hz, 220ms, plus a 140ms noise burst |
| `playHitStrike` | 190 | square 180→60Hz, 130ms |
| `playHitThrow` | 203 | sawtooth 140→40Hz, 220ms, plus a 160ms noise burst starting at 20ms |
| `playHitBlock` | 217 | 1400Hz sine tink (60ms), then a square smack at +90ms (200→70Hz, 110ms) |
| `playKo` | 238 | sawtooth 110→30Hz, 500ms |
| `playRoundBanner` | 244 | triangle 440→660Hz, 200ms |
| `playFightBanner` | 257 | square 600→900Hz, 140ms |
| `playFlawless` | 270 | 3 triangle notes (660, 880, 1100Hz) |
| `playVictory` | 284 | 4 triangle notes (523, 659, 784, 1046Hz) |
| `playClockTick` | 298 | 1000Hz square, 30ms |
| `playStakeCommit` | 304 | two triangle notes (440, 660Hz) |
| `playPayout` | 318 | triangle 784→1046Hz, 200ms |

- **Call sites:**
  - `src/ui/FightExperience.tsx:2175` (arrow-key navigation in character select).
  - `src/ui/FightExperience.tsx:2715` (arena tile click).
  - `src/ui/FightExperience.tsx:2755` (character tile click).
  - The provider call sites are listed under item 2.
- **Docs:** `FIGHT-SPEC.md:63` and `FIGHT-SPEC.md:106` state the zero-parameter, module-const, identical-fanfare rule.

## 2. Provider: `src/provider/fightProvider.ts`

- **Imports:** 13 of the 14 functions are imported, at lines 20-34. Only `playPickTick` is not.
- **`outcomeSound` (lines 449-465):**
  - A clash plays `playClash`.
  - A round-ending hit plays `playKo`.
  - Otherwise a winning strike plays `playHitStrike`, a winning throw plays `playHitThrow`, and a winning block (the `else` branch) plays `playHitBlock`.
- **`resolveExchangeNow` (lines 775-886):**
  - Line 777 sets phase `'resolve'`.
  - The engine call is at line 796 in CPU and friend modes. Campaign goes through `applyCampaignExchange` at line 786.
  - The outcome comes from the last history record (line 803).
  - Lines 809-813 pick the sound. A shield absorb plays `playHitBlock`; every other case, including a bulk absorb, goes to `outcomeSound`.
  - The sound fires at t=0 of resolve, synchronously.
- **Guard absorb is silent in a different way:** when the player's own guard soaks an enemy hit (`campaignGuarded`, line 793), audio plays a normal hit sound. `guarded` is never read in the UI (grep finds it only in the provider), so the visuals show a normal hit too.
- **Timing consts (lines 312-332):**
  - `SHOT_CLOCK_MS` 5000
  - `CLOCK_TICK_INTERVAL_MS` 1000
  - `VS_INTRO_MS` 1800
  - `ROUND_BANNER_MS` 1200
  - `ROUND_INTRO_SILENCE_MS` 350
  - `FIGHT_BANNER_MS` 900
  - `REVEAL_MS` 550
  - `RESOLVE_MS` 1800 (clash)
  - `RESOLVE_HIT_MS` 2000
  - `RESOLVE_KO_MS` 2400
  - `ROUND_END_MS` 2000
- **Phase chain:** `pick` calls `tryReveal` (line 957). `tryReveal` sets `'reveal'` (line 891) and schedules `resolveExchangeNow` after `REVEAL_MS` (lines 892-894). `resolveDelay` is at lines 819-823: KO is 2400, hit is 2000, otherwise 1800. After that delay one of these runs:
  - **Campaign:** `playFlawless` if flawless (840), then `roundEnd`, then either the next round after `ROUND_END_MS` (846-857) or `playVictory` on a met result with settle after `ROUND_END_MS` (859-864).
  - **Non-campaign match over:** `playVictory`, `settleMatch` (which plays `playPayout`, line 704), then `matchEnd` (867-870).
  - **Non-campaign round over:** `playFlawless` if flawless, then `roundEnd`, then the next round after `ROUND_END_MS` (871-879).
  - **Otherwise:** `beginPicking` (881).
- **Silent transitions and misc audio:**
  - `playRoundBanner` fires at `startRoundIntro` (659).
  - `playFightBanner` fires at `ROUND_BANNER_MS + ROUND_INTRO_SILENCE_MS` (662).
  - `playLockIn` fires at line 926.
  - `playClockTick` fires on every 1s tick (line 995) and is not gated to the last seconds.
  - `playStakeCommit` fires at line 1284.
  - `playPayout` also fires on campaign met (755).
  - Silent: `vsIntro` (set at lines 1061, 1118, 1150), reveal, a lost match or defeat, and the receipt overlay. No audio call exists at the point the receipt is shown.
- **Friend mode:**
  - It uses the same `resolveExchangeNow`, so audio is symmetric on both clients.
  - The opponent's pick arriving (lines 1047-1052) and the peerLost/peerBack/peerGone events (1012-1033) make no sound.
  - Friend mode does not freeze the shot clock when the rotate prompt is up (`pauseClock`, line 985).
  - The pick for auto-play uses `randomMove(autoPickRngRef)`.
- **Reduced motion:** the provider has no reduced-motion awareness (grep finds none), so SFX play regardless.
- **Timer teardown:** the provider's `timersRef` is cleared on unmount (lines 628-633).

## 3. UI: `src/ui/FightExperience.tsx` (3542 lines)

- **No audio call in resolve choreography today**, only the three `playPickTick` sites above.
- **`CLIP_RATE = 2.0`** (line 104). `DEFAULT_CONTACT_MS = 1600` (line 106).
- **`pickVariant` (lines 116-119):** it uses `Math.random`, and returns 0 without drawing when n ≤ 1. The pick is made once per exchange, not per contact.
- **`deriveContactTimes` (lines 131-139):**
  - `contacts` takes precedence over `contactMs`, which takes precedence over the default.
  - Each value is divided by `CLIP_RATE`.
  - Each is clamped to `resolveWindow - hitstop - 40`.
  - Tests are in `src/ui/deriveContactTimes.test.ts` (7 cases covering scale, default fallback, ordering, precedence and clamps).
- **Hitstop consts (lines 442-443):**
  - `HITSTOP_MS` is 100 and `KO_HITSTOP_MS` is 120.
  - The clash freeze is `CLASH_CLIP_FREEZE_MS` = 260 (line 458).
- **Choreography effect (lines 1728-2149),** deps `[phase, lastOutcome, reduced]`, scheduled with `at()` timers from resolve start:
  - **Reduced motion:** the path at 1801-1820 resets state and returns. No videos, no timers, no clip choreography.
  - **Clash, clip path (1822-1888):** it needs both fighters to ship the attack state (1831-1832). Each fighter picks its own take. `clashT` is the later first contact over `CLIP_RATE`, clamped by `RESOLVE_MS - 260 - 220 - 40` (1851). Freeze and shake fire at `clashT`, then both return to idle at `clashT + 260`.
  - **Clash, fallback (1890-1906):** CSS lunge, with the clash at `LUNGE_MS`.
  - **Hit, `useClipChoreo = attackerHasClip && defenderHasHit` (1930-1933):** the attacker plays `ATTACK_STATE[move]`.
    - A round-ending win swaps in `special` if the winner ships it (1944).
    - Each contact in the list runs `at(...)` (1985-2026): spark, impact and hitstop at the first contact, a `hitRetrigger` bump on later contacts, shake on non-KO.
    - The KO zoom is armed on the final contact (2019).
    - The loser launch fires at `finalAt + hitstopMs` (2031).
    - A shield absorb keeps the defender in idle and fires a parry arc plus a "SHIELDED" floater (1765, 1777-1784). A bulk absorb takes no branch.
  - **Fallbacks, no clip:** strike at `LUNGE_MS` (2039-2068), throw at `slamAt` (2069-2106), block with a counter at `LUNGE_MS + BLOCK_TINK_MS` (2107-2136).
- **Video playback:**
  - `Fighter` (lines 1060-1222) renders one preloaded `<video>` per take, with opacity toggled and never a src swap.
  - `playbackRate` is set at line 1117 (`CLIP_RATE` for non-idle, 1 for idle).
  - The play effect (1113-1123) sets `currentTime = 0`, calls `play()` and swallows rejection.
  - Hitstop uses `v.pause()` and `play()` (1126-1136). The re-contact restart is at 1143-1154.
  - There is no `waiting`, `canplay` or `stalled` handler anywhere in the file (grep finds none). Only `onPlaying` (idle only, 1207) and `onEnded` (non-idle, 1208).
  - The contact timers are wall-clock `setTimeout` from the state dispatch. They are not tied to `video.currentTime`, and hitstop pauses the video but not the timers.
  - Because the `play()` effect runs after React renders the state change, there is a latency between timer zero and the first video frame.
- **Timers:** `clearCho` runs at lines 1730 and 1744 and in the effect cleanup (1819, 1887, 1906, 2145). `shakeTimer` (1676) is not cleared on unmount. Provider timers clear on unmount (see item 2).
- **Preload:** `useThriftyMedia` (line 611) sets `preload="metadata"` for non-idle, non-hit states on thrifty clients (line 1206).
- **Arena video:** `StageVideo` (1544-1560) is `muted loop autoPlay playsInline preload="auto"`, shown only if `!reduced && stageLoopUrl && phase !== 'campaignMap'` (2290).
- **Other media:** the ImpactLayer (1252) and campaign-map videos are also muted.

## 4. Characters

**Types (`src/characters/types.ts`):**
- `FighterState` is the union `idle | attack_strike | attack_throw | attack_block | hit | ko | victory | special` (lines 16-24).
- `FighterClip` has `url`, `cal {h, bottom, left}`, optional `contactMs` and optional `contacts` (lines 36-49). `contacts` supersedes `contactMs`.
- `FighterDef` has `id`, `name`, `still`, `faces`, optional deprecated `portrait`, `clips`, `quotes` and optional `fxImpact` (lines 67-119).
- `clipVariants` is at lines 112-118. Lookup is exact-match on the state key, with no aliasing.
- No manifest sets `fxImpact` or `contactMs`. Every contact value is a `contacts` array.

**Registry (`src/characters/index.ts`):** 12 ids in `FIGHTERS`. `getFighter` throws on an unknown id.
- Always selectable: `gargoyle-spear`, `lich-scythe`, `oni-tetsubo` (`rosterGating.ts:18-22`).
- Boss-gated: the other nine.

**Per-fighter take counts.** Every fighter ships `idle`, `hit`, `ko` and `victory` with one take each. Strike, throw and block takes are listed below. "Special" means the special-state takes.

| Fighter (display name) | Strike | Throw | Block | Special |
|---|---|---|---|---|
| `gargoyle-spear` (GARGOYLE SPEAR) | 2 (B contacts [583, 2500]) | 2 | 2 | 3 |
| `lich-scythe` (LICH SCYTHE) | 2 | 2 | 2 | 3 |
| `oni-tetsubo` (ONI TETSUBO) | 1 (file is the -b take) | 2 | 2 | 2 (`special-b`, `special-c`; `special.webm` slot empty) |
| `satoshi-odachi` (SATOSHI ODACHI) | 2 | 1 (-b only) | 2 | 2 |
| `ir37-pink-tessen` (IR-37 PINK TESSEN) | 2 | 2 | 2 | 3 (A is multi-contact [250, 1125]) |
| `ir48-hex-paper-lord` (IR-48 HEX PAPER LORD) | 2 | 2 | 2 | 3 |
| `ir56-lion-serpent` (IR-56 LION-SERPENT) | 2 | 1 | 2 | 3 |
| `eclipse-ofuda` (ECLIPSE OFUDA) | 2 | 2 | 2 (-b contacts [2167, 2833]) | 2 (`special`, `special-c`) |
| `lady-kurotachi` (LADY KUROTACHI) | 2 | 2 | 2 | 2 |
| `hollow-pale` (HOLLOW PALE) | 2 | 1 | 2 | 3 |
| `sora-yari` (SORA YARI) | 2 | 2 | 2 | none |
| `thorn-warden` (THORN WARDEN) | 2 | 2 (both multi-contact: [1917, 2208] and [1333, 2958]) | 2 | none (`special-b.webm` is on disk but not registered) |

- Only `attack_*` and `special` takes carry `contacts`. `idle`, `hit`, `ko` and `victory` carry none.
- **Special take labels** are in the manifest comments:
  - **gargoyle-spear** (`gargoyle-spear.ts:252-292`): A "the herald's spin", B "the fallen lintel", C "the cathedral perch".
  - **lich-scythe** (`lich-scythe.ts:304-355`): 1 "grave furrow", 2 "the tithe", 3 "the hollow crown".
  - **oni-tetsubo** (`oni-tetsubo.ts:237-262`): A is a two-handed thrust (file `special-b`), B is the ogre stomp (file `special-c`).
  - **satoshi-odachi** (`satoshi-odachi.ts:79-95`): A iai flash-cut, B odachi quake. `special-c` (rising crescent) was pulled on 2026-07-26.
  - **ir37-pink-tessen:** A fan gale, B petal flurry, C crescent sweep.
  - **ir48-hex-paper-lord:** A hex broadside, B paper pyre, C drawn line.
  - **ir56-lion-serpent:** A roar burst, B tail strike, C cleaver flash.
  - **eclipse-ofuda:** A ofuda rite, B judgement plunge (file `special-c`). `special-b.webm` is on disk but not registered.
  - **lady-kurotachi:** A crimson crescent, B petal-spark flurry. `special-c` snap-down cut was pulled.
  - **hollow-pale:** A pale harvest, B ink bloom, C ember ribs.
- **On disk but NOT in any manifest** (found by comparing each `public/assets/characters/<id>/` listing against the manifests):
  - `eclipse-ofuda/special-b.webm`
  - `lady-kurotachi/special-c.webm`
  - `satoshi-odachi/attack-throw.webm`
  - `satoshi-odachi/special-c.webm`
  - `thorn-warden/special-b.webm`
  - `public/assets/characters/satoshi-odachi/old/special-b-cyclone.webm`
  - The 26 loose `public/assets/fighter-*.webm` files are legacy, and no `src/` file references them (grep for `fighter-1`/`fighter-2` finds nothing).
- Every URL registered in a manifest exists on disk.

## 5. Arenas and campaign

**Arenas (`src/arenas/arenas.ts:34-45`):**

| Id | Display name |
|---|---|
| `docks` | LANTERN JETTY (default and fallback) |
| `torii` | ASH GARDEN COURT |
| `bamboo` | BAMBOO STREAM |
| `snowfang` | TORCHLIT PASS |
| `kawa` | RIVERBANK FORD |
| `shrine` | HOLLOW BELL COURT |
| `pagoda` | EMBER PAGODA |
| `gorge` | RED MIST BASIN |
| `moat` | MOAT BRIDGE |
| `sanctum` | SCARLET SANCTUM |

- Each arena has a still `.webp` and a `-loop.mp4`, and all are 2752x1536. The loop is muted, looped and autoplaying (`FightExperience.tsx:1547-1558`), so it has no audio track in use.
- `getArena` falls back to `ARENAS[0]` (line 56).
- **Arena choice:**
  - The key is `frozen-requiem.arena.v1` (`FightExperience.tsx:80`). It loads once at line 1584 and saves in an effect at 1585-1587.
  - It lives in the UI, not the provider.
  - The campaign forces the node's arena without writing the key (1627).
  - The picker is hidden during the campaign detour, so it cannot overwrite the saved choice (comment at 2693-2700).
  - Friend mode shows each client's own persisted arena. No arena data goes through the transport (grep of `src/transport`, `src/server`, `src/provider` finds none).

**Campaign table (`src/engine/fightCampaign.ts:148-181`):**

| Node | Name | Fighter | Arena | Format and defense |
|---|---|---|---|---|
| 1 | KUROHAMA DOCKS | `sora-yari` | `docks` | first to 2, none |
| 2 | ASHEN TORII | `oni-tetsubo` | `torii` | first to 2, none |
| 3 | WHISPERING BAMBOO | `thorn-warden` | `bamboo` | first to 2, bulk 1 |
| 4 | SNOWFANG PASS | `hollow-pale` | `snowfang` | first to 2, shield 1 |
| 5 | KAWA CROSSING | `satoshi-odachi` | `kawa` | first to 2, bulk 1 |
| 6 | HOLLOW SHRINE | `eclipse-ofuda` | `shrine` | first to 3, shield 1 |
| 7 | BURNED PAGODA | `ir37-pink-tessen` | `pagoda` | first to 3, bulk 1 |
| 8 | RED MIST GORGE | `ir56-lion-serpent` | `gorge` | first to 2, shield 2 |
| 9 | CRIMSON GATES | `lady-kurotachi` | `moat` | first to 2, bulk 2 |
| 10 | ZERO CITADEL | `ir48-hex-paper-lord` | `sanctum` | first to 3, shield 3 |

- Node 1 can also have a `guard` field, but I did not find one set on any of the ten rows.

## 6. Exchange outcomes (`src/engine/fightEngine.ts`)

- `ExchangeOutcome` is `{kind:'clash'}` or `{kind:'hit'; winner; move; loserMove}` (lines 15-17).
  - There is no separate counter, parry, tie or flawless kind.
  - Strike beats throw, throw beats block, block beats strike (lines 9-13).
- A clash is `p1 === p2` (line 20).
- A hit with `move === 'block'` is the "block wins over strike" case. The provider treats it as `playHitBlock`, the UI as a block-counter clip.
- KO is `next.roundOver` (set at lines 89-93). Flawless is `next.flawless`, which means the round winner kept `HP_MAX`=3 (line 97). `matchOver` is first to 2 (line 53, lines 103-107).
- The campaign layer adds, in `src/engine/fightCampaign.ts`:
  - `absorbed` (player's hit soaked by enemy defense, lines 253-260), with kind `shield` or `bulk` (`defense.kind`, line 40).
  - `guarded` (enemy's hit soaked by player guard, lines 262-270).
  - An intercepted exchange still appends a history record but changes no HP.
- The campaign judge ignores engine `matchOver` (`fightProvider.ts:825-831`), so first-to-3 nodes run past it.

## 7. Tests and vitest config

- `vite.config.ts:29-38`: environment `node`, include `src/**/*.test.ts`, `fileParallelism: false`.
- No test imports `fightAudio`, and none uses `vi.mock`. There are 17 test files in total.
- Some tests import `fightProvider` or `FightExperience`, for example `rosterGating.test.ts:9` and `deriveContactTimes.test.ts:5`. This pulls in `fightAudio` transitively. It is harmless in node because `getCtx` returns null when `window` is undefined.
- Relevant existing gates for clip registration and facing:
  - `clipVariants.test.ts`.
  - `freeRosterFighters.test.ts:67-88`, which checks that declared assets exist on disk.
  - `arenaWiring.test.ts`, which checks arena ids and that the files exist.
- The test environment is node. There is no jsdom or happy-dom, so `.tsx` has no render coverage. Only the pure `deriveContactTimes` is covered.

## 8. `package.json`, vite config, and `public/`

- **Dependencies:** `react` and `react-dom` ^18.3.1 and `ws` ^8.21.1. Dev dependencies are `vite` ^5.4.11, `vitest` ^2.1.8, `typescript`, `pngjs`, `@vitejs/plugin-react` and the type packages. No audio library (Howler, Tone and the like) is present.
- **Scripts:** `dev` (vite), `build` (`tsc --noEmit && vite build`), `typecheck`, `test` (`vitest run`), `start` (`node server.mjs`).
- **Vite config:** it defines a relay plugin (lines 7-18) and port 5340 strict. Nothing is audio-related, and there is no asset-handling or `assetsInclude` config.
- **`public/` counts by extension:**

| Extension | Count |
|---|---|
| `.webm` | 173 |
| `.webp` | 41 |
| `.mp4` | 12 |
| `.png` | 5 |
| `.svg` | 1 |

- There are **zero audio files** in `public/` (no `.mp3`, `.ogg`, `.wav`, `.m4a`, `.aac`, `.flac` or `.opus`).
- The `.mp4` count is 12: 10 arena loops, `campaign-map-loop.mp4` and `fighter-1-impact.mp4`.
- **Directories:** `public/assets/{arenas, characters/<12 ids>, enemies}` plus loose files.
- Webm per directory: 10 to 13 in each of the 12 character folders, 10 mp4 in `arenas/`, and 26 loose in `assets/`. `enemies/` holds 28 files, which I did not break down by extension.

**Sync problem as the code stands:** audio fires at t=0 of resolve (`fightProvider.ts:809-813`). The first visible contact is `contacts[0]/2` ms later. For example it is about 292ms for `lich-scythe` `special-c` (583/2) and about 1833ms for `lich-scythe` block-b (3667/2). Combo strings add further contacts after the first. Contact timers are wall-clock timers started by the choreography effect (`FightExperience.tsx:1985-2026`), not tied to video playback, and there is no buffering handling.
