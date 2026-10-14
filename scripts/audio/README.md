# scripts/audio: the generation pipeline (WI-10 / WI-11)

Spec of record: `audio/AUDIO-SPEC.md` (§F, §C, §H WI-10/11, r3.1 errata, FREEZE N3-N5). Raw output goes to `/audio-src/`
(gitignored with a leading slash, `node scripts/audio/ignore-controls.mjs` proves it). The ledger
`scripts/audio/ledger/ledger.jsonl` is tracked and is the ONE cumulative ledger for all generation.

| file | what |
|---|---|
| `plan.mjs` | dry run, no network, no spend: `npx vite-node scripts/audio/plan.mjs` writes `/audio-src/plan.json` and exits 1 if any count differs from §F (584 assets, 162 pilot, 189 + 603 round-0 fighter candidates, ...) |
| `gen.mjs` | the only thing that talks to fal. Every request passes `admitRequest` (`src/audio/tooling/genBudget.ts`, R1-R6) under an exclusive ledger lock, reserve then settle. Commands: `probe`, `run`, `reroll`, `settle`, `adjust`, `unlock`, `pilot-go`, `status`. `reroll --round 1|2` rerolls SFX/voice slots that are short of variants (never music or ambience, at most 2 rounds) |
| `post.mjs` | SFX and voice chain, objective suite, `post` ledger record per candidate |
| `post-loop.mjs` | music and ambience loops, seam metric, hard-cut control, `--selftest` |
| `project.mjs` | full-roster cost projection at the measured prices vs the sub-caps and the 4000-cent total; exit 1 on a shortfall |
| `review.mjs` | writes `/audio-src/pilot/REVIEW.md` (objective passes per slot, no ear picks) |
| `listen.mjs` | builds the listening page `/audio-src/pilot/listen/index.html` (+ `files/`, < 12 MB) |
| `ledger-audit.mjs` | completeness audit of the ledger (exit 1 on any gap) |
| `costs.mjs` | per-category and cumulative report from the ledger; exit 1 if a limit is violated |
| `prompts/*.json` | the prompt kits (identity sheets, rationale at the top of each file) |
| `lib/` | shared code: paths, ledger I/O + lock, pricing (measured billing basis), fal client, ffmpeg/onset/FFT helpers, prompt composer, slot table |

## Exit codes

`0` ok, `1` usage or other error, `2` could not run (a tool that cannot run is NOT a pass), `3` refused by a spend rule (R1, R2, R4, R5, R6) or a second settle, `4` a `rest` asset before a valid GO (R3), `5` pilot-go without a TTY, `6` ledger lock busy.

## pilot-go is NOT authentication

`gen.mjs pilot-go --verdict go|no-go` is the only command that writes a `pilotGo` record. It needs an interactive terminal
(exit 5 otherwise), prints the pilot spend and the candidate counts, and asks for the exact phrase
`GO PILOT <first 8 hex of the ledger sha256>` (or `NO-GO PILOT ...`). R3 counts a record only if `writtenBy` matches and
`ledgerSha256Before` equals the sha256 of every ledger byte before it.

**This guards against accidental writes by an agent or a stray command. It is not a security boundary.** A determined
local user can append a correctly hashed record by hand and it will be accepted (test xviii keeps that visible).
Spending beyond the pilot additionally requires Tim's explicit go in the conversation, recorded in `qa-boss/AUDIO-RUN-LOG.md`.

R6 (the 1215-cent pilot ceiling) counts until a valid **GO**. A NO-GO keeps the ceiling.

## pilot-go, attested path (no TTY)

`gen.mjs pilot-go --verdict go --attest-run-log` needs a line starting `## PILOT GO (Tim, <date>): "<quote>"` in
`qa-boss/AUDIO-RUN-LOG.md` (exit 5 without it) and writes `writtenBy: 'gen.mjs pilot-go (attested)'` with the run-log line's sha256
(`runLogLineSha256`) and `ledgerSha256Before`. R3 accepts it under the same hash rule; a record without the hashes is refused (exit 4).
**Same limit as the TTY path: it guards against accidents and is not a security boundary.** The real GO was written on 2026-10-06.

## The lock

`ledger.lock` is created with `O_EXCL` and holds `{pid, ts}`. A busy lock exits 6 (not 3). Settle and pilot-go take the lock;
the first settle for a `reserveId` wins and a second exits 3. A crash can leave a stale lock: run
`node scripts/audio/gen.mjs unlock`. It refuses (exit 3) while the recorded PID is alive and removes the file only for a
dead PID or an unreadable lock.

## Money

Integer cents for caps and allocations (4000 = 400 + 100 + 2550 + 450 + 50 + 450; pilot ceiling 1215), integer micro-dollars
per request (1 cent = 10,000 uUSD). BigInt sums; dollars are formatted for display only.

## Billing basis (measured, see `ledger/probes.md`)

The API key cannot read fal billing events (needs an ADMIN scope). Cost is derived from the response header
`x-fal-billable-units` times the catalogue unit price, and every ledger record says so. Units are rounded UP per request:
ElevenLabs SFX bills whole seconds, Mirelo bills whole seconds of output, ElevenLabs music bills whole MINUTES (a 75 s cue
costs $1.20, a 60 s cue $0.60), TTS bills characters / 1000, minimax bills seconds of output.

## Rulings applied 2026-10-06 (orchestrator)

(a) music is requested at <= 60 s (one billed minute, $0.60) and ambience at 19.5 s (20 units, $0.20); (b) loop mono safety =
fold-down loss <= 3 LU AND aphasemeter mean >= 0.2 (`lib/rules.mjs`); (c) FLAWLESS regenerated without the [slow] tag;
(d) short SFX slots filled by rerolls inside the pilot ceiling, no music rerolls (`lib/reroll.mjs`); (e) the limiter stays capped
at 6 dB of peak reduction and class loudness targets are maxima, flagged `crest-limited`. Reroll requests cap SFX at 1.0 s where the
slot asks for <= 1.5 s (whole-second billing) and add a density hint.

## Roster rollout (WI-13) notes, 2026-10-06

- `select.mjs` writes `/audio-src/selection.json` (best objective candidate per slot, same ranking as the listening page); `listen.mjs`
  builds `/audio-src/pilot/listen/`; `project.mjs` projects the cost of what is left.
- `reroll --round 3 --retry-adjusted` is the ONE exception to the 2-round cap: slots whose kit entry carries a `retry` prompt.
- Billing facts learned in WI-13: a 60 s music request returns 60.0-60.07 s and fal bills the OUTPUT in whole minutes, so music is
  requested at **58 s** (one unit). Settles can exceed their reserves, so a sub-cap can be passed by the last in-flight requests; run
  music with low concurrency. A fal billing lock (`User is locked ... Exhausted balance`) stops `gen.mjs run` with exit 2.

## Verifier fixes, 2026-10-06 (spend tooling)

- **Music reserve = worst case.** `elevenlabs/music/v2.5` reserves `ceil((ms + 2500) / 60000)` units ($0.60 each): a 58 s request reserves 2 units and settles at 1 when the file lands under 60 s. A settle ABOVE its reserve now blocks its category (**R8**, exit 3) until `gen.mjs reconcile --category <c> --authorized-by <x> --reason <t>`.
- **R7 session stop is a ledger control record** (`gen.mjs session-stop`); the effective stop is the lower of the record and `--stop-at-cents`. `gen.mjs check-admit` answers "would this be admitted?" offline.
- **`costs.mjs` REPLAYS the caps record by record** (`replayLedger`) and reports every moment a cap was exceeded and every settle above its reserve. Exit 0 = clean replay, **8 = historical breach(es) / unreconciled overruns with the final state inside every cap**, 1 = a cap is violated now, 3 = unreadable. The pilot total is frozen at the GO record.
- Tests: `genBudgetBoundaries.test.ts` pins R1/R2/R6/R7 to the micro-dollar, the R8 + replay rules, and the CLI glue (busy lock = exit 6, ledger byte-identical, lock still present; `--stop-at-cents` reaches `admitRequest`).

## Preview bake-in, 2026-10-11 (Tim: "bak de geluiden in voor nu")

- `emit-manifest.mjs` copies every CHOSEN asset (`audio-src/selection.json`) into `public/assets/audio/{sfx,global,voice,music,ambience}` (opus + its m4a
  sibling) and emits `src/audio/manifest.ts` + `src/audio/loops.ts`. Re-runnable; never hand-edit the outputs. Two global slots are renamed on the way
  (`stakeCommit` -> `commitChime`, `payout` -> `bankNote`): the audio path may not carry money words (rgc5Audio.test (c)).
- The game plays the sample when it is decoded and its synth when it is not (`src/audio/sampleBank.ts`). Slots with no chosen asset keep the synth.
- Listen: start `npx vite --port <p> --strictPort --host 127.0.0.1` and open `/audio-preview.html` (every arena's music + ambience, every character slot
  and variant, the global sounds and the announcer; each button shows its file).
- Check once: `node scripts/qa-audio-bakein.mjs --port <p> --out <dir>` (files, slots, one CPU match per fighter, the beds). Exit 0 / 1 / 2.

## Shared set, 2026-10-11 (Tim: one soundset for every fighter + a male and a female voice set)

- `select-shared.mjs` (`npx vite-node scripts/audio/select-shared.mjs`) writes `/audio-src/shared-selection.json`: for every shared slot the 3 best PASSING candidates
  of ALL fighters (the rank of `lib/rank.mjs`; a clean candidate beats a crest-limited one; at most one per source fighter while possible; ties break by file hash),
  and for the vocal slots (exert, hurtVocal, koVocal) the 3 best per voice, male fighters' candidates for the male set, female fighters' for the female set.
  Every pick keeps its source fighter and candidate id. The three special takes pool into one shared special set (charge, release, contact).
- Which fighter is male or female: `src/audio/voiceMap.ts` (the one small file to correct; runtime follows at once, re-run both scripts to re-pick the voice sets).
- `emit-manifest.mjs` now reads that file (plus `selection.json` for the globals, the announcer, music and ambience) and writes `public/assets/audio/{shared,vox/male,vox/female,global,voice,music,ambience}`,
  `src/audio/manifest.ts` (`SHARED_SAMPLES`, `VOICE_SET_SAMPLES`, `GLOBAL_SAMPLES`, `VOICE_SAMPLES`) and `src/audio/preview/sampleSources.ts` (the list page's source column).
  The old per-fighter `sfx/` folder is removed. Whole chain: `npx vite-node scripts/audio/select-shared.mjs && node scripts/audio/emit-manifest.mjs`.
- Listen: `/audio-list.html` (Shared combat, Male voice, Female voice, Global, Announcer, Music, Ambience; each row shows the source fighter) and `/audio-preview.html` (the stage).
- Check once: `npx vite-node scripts/qa-audio-shared.mjs -- --port <p> --only <male-id>,<female-id>` (every file served 200 and byte-identical, disk == manifest, one CPU match per fighter named).
  `qa-audio-bakein.mjs` / `qa-audio-bakein-slots.mjs` describe the superseded per-fighter layout and no longer apply.

## Universal hit, 2026-10-11 (Tim: "geef het een geluid wat we voor alles kunnen gebruiken", and not sharp)

- strikeImpact, counterImpact, throwSlam and the special contact all play ONE universal hit; hurtMaterial is removed (a deliberate `removed:hurtMaterial`
  voice: no sample, no synth; its cue stays in the plan and logs `no-asset`). `select-shared.mjs` no longer selects those five shared slots
  (`REMOVED_BY_UNIVERSAL_HIT`); their old candidates stay in the ledger.
- Kit: `prompts/universal.json` (slot `hit`, 6 hints). Slot table: `UNIVERSAL_SLOTS` in `lib/slots.mjs`; `plan.mjs` adds `universal/hit` AFTER the F count
  checks (it is not an F asset), category `global`, batch `rest`. Generate + post: `node scripts/audio/gen.mjs run --batch rest --round 0 --only universal/`
  then `node scripts/audio/post.mjs --only universal/`.
- `universal-hit.mjs` (`npx vite-node scripts/audio/universal-hit.mjs`, `--selftest <files>` for controls) cuts each posted master so the onset sits at
  sample 0 and the transient peak within 5 ms, encodes opus + m4a, measures the DECODED file (onset, transient peak, HF > 4 kHz, 60-400 Hz share, a
  whistle/tone screen with a positive control, decay, LUFS-M, true peak) and ranks: `/audio-src/universal-hit.json`.
- `emit-manifest.mjs` copies every candidate to `public/assets/audio/universal/hit-<n>` and emits `UNIVERSAL_HIT_CANDIDATES` into `src/audio/manifest.ts`.
- **Tim's pick = one number in `src/audio/universalHit.ts` (`UNIVERSAL_HIT_ACTIVE`).** No re-emit needed. `/audio-list.html` shows all candidates
  numbered at the top ("Universele hit — kies er één"), the active one marked.
- Known: all six round-0 candidates are REJECTED by post.mjs's loudness rule (crest-limited 6-11 LU under the -12 LUFS-M impact class; LUFS-M uses a
  400 ms window and these hits are ~200 ms) and two show raw flat-top clipping. The active one is wired anyway by the ruling's own acceptance list.

- **Tame the sharp sounds (2026-10-12).** `select-shared.mjs` measures every picked shared variant (`lib/measure.mjs` `hfDb`: energy above 4 kHz relative to the file, 0 dB = all high) and drops those above `SHARP_HF_DB` (-3), always keeping each slot's least-sharp variant; `emit-manifest.mjs` does the same for `clashSweet` (-2). `hit-gain.mjs` (`node scripts/audio/hit-gain.mjs`, run it BEFORE emit-manifest) matches each universal-hit candidate's 50 ms K-weighted level to the median of the old chosen strikeImpact files and writes `audio-src/universal-hit-gain.json`; emit-manifest bakes it as `gainDb`. Chain: `npx vite-node scripts/audio/select-shared.mjs && node scripts/audio/hit-gain.mjs && node scripts/audio/emit-manifest.mjs`. The runtime tone shelf is in `src/audio/webAudioBackend.ts` (`TONE_*`).

## All six hits rotate + the warm global set, 2026-10-12 (Tim: "je mag alle hit effect gebruiken, global sounds hoor ik nog steeds super hoge tonen")
- **Hits.** `UNIVERSAL_HIT_ACTIVE` in `src/audio/universalHit.ts` is now a LIST (default `[1,2,3,4,5,6]`). Each hit slot plays one of them through `sampleBank.ts` `rotating` (`variants.ts` `pickSampleVariant`: Math.random only, never the same one twice running), each with its own fixed `gainDb` from `manifest.ts`. To narrow later: remove numbers from the list (one number = always that hit).
- **Globals.** The 15 global slots were regenerated in a warm, low register: kit `prompts/warm-globals.json` (taiko and low drums, wood blocks, low brass swells, soft low gong; the negative names bells, chimes, glass, high metal, whistle, sparkle, shimmer, high sine, voice). Slot table `WARM_SLOTS` in `lib/slots.mjs` (slot ids `warm/<slot>`, category `global`, batch `rest`, 3 round-0 candidates, `plan.mjs` adds them after the F counts). Generate + post: `node scripts/audio/gen.mjs run --batch rest --round 0 --only warm/` then `node scripts/audio/post.mjs --only warm/`.
- **Auto-pick.** `npx vite-node scripts/audio/select-warm.mjs [--before <hf-before.json>]` writes `audio-src/warm-selection.json`: among the PASSING candidates the lowest energy above 4 kHz (1 dB steps), then the objective rank; koSweet, shieldAbsorb and clashSweet keep 2-3 variants, every other slot 1. `emit-manifest.mjs` reads it for the globals (selection.json's old `global/*` picks are ignored once it exists) and ships the chosen variants as `global/<slot>-<n>`. The unchosen candidates are NOT shipped (fix1 2026-10-14, M1: the audio cleanup removed `globalcand/` and `voicecand/`, and a table must never name a missing file): `PUBLISH_CANDIDATES` in `emit-manifest.mjs` is `false`, so `GLOBAL_CANDIDATES` / `VOICE_CANDIDATES` come out empty and the list page has no "warm set, alle kandidaten" section. Set it to `true` for a listening round: the generator then copies ALL 3 candidates of every slot to `public/assets/audio/globalcand/<slot>-<k>` (and the finish takes to `voicecand/`) and lists exactly those. `hype.mjs` likewise publishes only the chosen takes plus `SWAP_ALTERNATES` (the full result list stays in `audio-src/hype-selection.json`). Chain: `npx vite-node scripts/audio/select-warm.mjs && npx vite-node scripts/audio/select-shared.mjs && node scripts/audio/hit-gain.mjs && node scripts/audio/emit-manifest.mjs`.

## Hype pass + quality bar, 2026-10-12 (Tim: "waar is de MAX dopamine" / "voeg geen geluiden toe als het niet klinkt")

- **Budget.** Cap 4000 -> 5000 cents (`genBudget.ts` CAP_CENTS; global 100 -> 700, announcer 50 -> 450), session stop 3897 -> 4897 (a `sessionStop` record), both noted in the ledger (`note` record) as Tim's ruling.
- **Kits.** `prompts/hype.json` (slots `hype/<slot>`: cursor, pickSlam, vsSlam, koBoom, hit; category `global`) and `prompts/hype-voice.json` (slots `hypevox/<line>`: round1-4, final, fight, finish, flawless, ko, `name-<id>` and `wins-<id>` for all 12; category `announcer`; same voice as voice.json, shouted). Slot table `HYPE_SLOTS` in `lib/slots.mjs`; `plan.mjs` adds them after the F counts.
- **Transcription gate.** `node scripts/audio/gen.mjs transcribe --only hype` runs every posted candidate through `fal-ai/wizper` (reserve -> admitRequest -> settle, charged to the slot's category; the file goes up through fal storage, `lib/fal.mjs` falUpload) into `/audio-src/transcripts.json`.
- **Finish, gate, pick.** `npx vite-node scripts/audio/hype.mjs`: onset at sample 0, 4.5 kHz low-pass on SFX, a baked hall reverb on voice, then the quality bar (see its header); writes `/audio-src/hype-selection.json`, `public/assets/audio/hype/`, `src/audio/hypeManifest.ts`. A slot with no passing candidate is left out.
- **Switches.** `src/audio/hypeEnabled.ts`: one boolean per hype slot. Off = the old sound.
- Chain: `gen.mjs run --batch rest --round 0 --only hype` -> `post.mjs --only hype` -> `gen.mjs transcribe --only hype` -> `hype.mjs`. Live check: `node scripts/qa-hype-match.mjs --port <your server>`.
