# BUILDER BRIEF — Key + Wire HOLLOW PALE as node 4 (browser-free)

You are a scoped Opus BUILDER in the STANDOFF (frozen-requiem) fighter project. You MAY edit
files and run scripts. You must NOT git commit — the orchestrator commits after re-verifying.
Do NOT trust your own summary as proof; report exact command OUTPUT and file values so the
orchestrator can re-run every gate.

## CONTEXT
Node 4 currently fights with VOLTA stand-in visuals; its map/card identity is still the OLD
`onryo-katana` (blocked, superseded). Tim replaced Onryo with a new character **HOLLOW PALE**
(pale antlered yokai, serrated bone-blade arm, floats on black smoke / no legs). Its 11 animated
clips are generated on GREEN and recorded in `qa-boss/hollow-pale-clipdata.json` (THE source of
truth for which take is primary — key from each clip entry's `rawUrl`). Raws are also predownloaded
in `qa-boss/raw/hollow-pale-*.mp4` but PREFER the clipdata `rawUrl` per entry so take-selection is
unambiguous. This job makes node 4 fight with its own character AND swaps its map/card identity.

Templates to COPY, do not reinvent:
- Manifest: `src/characters/satoshi-odachi.ts` (GREEN boss, faces:'right', 3-special take-list).
- Keying recipe (crimson-trimmed GREEN char): the Lady Kurotachi recipe recorded in
  `qa-boss/lady-kurotachi-clipdata.json` orchestrator_notes:
  `scripts/key-clips-green-pinksafe.mjs --still <keyedAnchorStill> <framesDir> <outDir>`
  then `scripts/green-despill.mjs <outDir>` then `scripts/green-neutralize.mjs <outDir> 32`.
  (Stock magenta-suppress keyer would CRUSH hollow-pale's crimson/pale-gold effect trim — use pinksafe.)
- Enemy cutout maker: `scripts/key-enemies.mjs` (produces `public/assets/enemies/<id>.webp` + `-pfp.webp`).
- Contract law: `CHARACTER-CONTRACT.md` §6 (per-frame matte sweep over BLACK+WHITE), §10 (2 takes/state),
  §11 (special take-list), cause-free ko, solo-safe throws.

## PART A — KEY + ENCODE the 11 clips → these webms in `public/assets/characters/hollow-pale/`
Key each clip from its clipdata `rawUrl`. Anchor still = key `qa-boss/anchors/hollow-pale-anchor-green.png`
into a keyed still (like LK's `qa-boss/proc/lk-anchor-still.png`) and pass it as `--still`.
Pipeline per clip: pinksafe key → green-despill → green-neutralize(HARD=32). Encode VP9 alpha:
`ffmpeg -framerate 24 -i keyed/f_%03d.png -c:v libvpx-vp9 -pix_fmt yuva420p -b:v 0 -crf 30 -an out.webm`.
Emit + KEEP each clip's `.cal.json` at `qa-boss/webm/hollow-pale-<state>.cal.json` (manifest cal comes
from these — never hand-derive). Save matte proofs `qa-boss/proc/hollow-pale-proof-<state>-{black,white}.png`.

State → clipdata entry → output filename (matches satoshi naming):
| FighterState / take | clipdata key (media id) | webm file |
|---|---|---|
| idle | `idle` (4e729a56) | idle.webm |
| attack_strike take A | `strike_a` (6424cb63, the PRIMARY low-wind-up take) | attack-strike.webm |
| attack_strike take B | `strike_b_v1` (01a406ea) — top-left edge feather f32-40 | attack-strike-b.webm |
| attack_throw take A | `throw_a` (ffb2963a) | attack-throw.webm |
| attack_throw take B | `throw_b` (afe8ed8e) | attack-throw-b.webm |
| attack_block take A | `block_a` (cfe96674) wing-wrap shield | attack-block.webm |
| attack_block take B | `block_b` (98f24846) | attack-block-b.webm |
| hit | `hit` (a7e47a16) | hit.webm |
| ko | `ko` (5827a8c6) — OFF-ANCHOR: sinks/smoke dissipates, no weapon-drop, no opponent; lead/head-trim like satoshi ko | ko.webm |
| victory | `victory` (f52cc470) | victory.webm |
| special take A | `special_1_v1` (7856e9bb) PALE HARVEST | special.webm |
Do NOT key `strike_a_v1` (demoted) or `strike_b_v2` (spare). special_2/special_3 don't exist yet.

For attack_strike/throw/block takes AND special: MEASURE `contacts` (ms) from the motion-energy peak
over the keyed frames (script `scripts/measure-contacts.mjs` if present, else compute per-frame diff
peak × frame_ms). Never guess.

QA GATE per clip (§6): composite a mid keyed frame over BLACK and over WHITE — assert ZERO green
halo, body/bone-blade/crimson-gold effect intact, NO phantom opponent/projectile (throws are the
risk). Report the black+white proof result for every clip. Apply the strike_b_v1 top-left feather
(`scripts/edge-feather.mjs`, 48px, frames 32-40) — verify no other clip overruns; feather only
imperceptible tip kisses, otherwise FLAG it (don't hide an overrun).

## PART B — enemy identity cutouts (onryo → hollow-pale)
In `scripts/key-enemies.mjs`, change the `map 4` roster entry (line ~56) from
`{ dir: 'map 4', base: 'Onryo Katana.png', id: 'onryo-katana', pfp: 'Onryo Katana PFP.png' }`
to `{ dir: 'map 4', base: 'Hollow_Pale.png', id: 'hollow-pale', pfp: 'Hollow_Pale PFP.png' }`
(source files exist: `input/characters/playable characters/npc boss/map 4/Hollow_Pale.png` +
`Hollow_Pale PFP.png`). Run `node scripts/key-enemies.mjs`. Confirm it wrote
`public/assets/enemies/hollow-pale.webp` + `hollow-pale-pfp.webp` and its self-check passed
(exit 0). VIEW `qa-phase20/shots/keyqa-hollow-pale.png` — assert clean cutout, no green halo.

## PART C — manifest + registry
1. `src/characters/hollow-pale.ts`: FighterDef `id:'hollow-pale'`, `name:'HOLLOW PALE'`,
   `still:'assets/enemies/hollow-pale.webp'`, `faces:'right'`, portrait head-crop (derive headX/headY
   from the cutout head center, zoom ~4.5), clips per the table (cal from the .cal.json files,
   contacts measured), `special:[<take A>]` (single-element array — sp2/sp3 append later, no re-wire),
   4 in-character quotes (no em-dashes). Copy satoshi-odachi.ts structure exactly.
2. `src/characters/index.ts`: import HOLLOW_PALE, add `'hollow-pale': HOLLOW_PALE` to FIGHTERS.
3. `src/engine/fightCampaign.ts` node id:4 row ONLY: `fighterId: 'volta'` → `'hollow-pale'`;
   `enemy: { id: 'onryo-katana', name: 'ONRYO KATANA' }` → `{ id: 'hollow-pale', name: 'HOLLOW PALE' }`.
   **Leave `roundsToWin`, `multBps` (19200n), `defense` (none), `arenaId:'snowfang'`, node `name`
   ('SNOWFANG PASS'), `title` ('Sentinel of Snowfang') BYTE-IDENTICAL.** No other row changes.

## CONSTRAINTS (hard)
- NEVER edit `src/engine/fightEngine.ts` or `src/engine/fightAi.ts` (byte-frozen). No money/RTP changes.
- Do not commit. Do not start a dev server. Do not touch other nodes/characters.

## VERIFICATION (run these, paste EXACT output in your report)
1. `npx tsc --noEmit` → clean.
2. `npx vitest run` → must be ≥157 passing (enemyRoster.test checks the new hollow-pale.webp/-pfp.webp
   exist + rosterGating gates node 4; clipVariants resolves the manifest). Paste the summary line.
3. `npm run build` → ok.
4. `git diff --stat src/engine/fightEngine.ts src/engine/fightAi.ts` → EMPTY (untouched).
5. `git diff src/engine/fightCampaign.ts` → shows ONLY the node-4 fighterId + enemy id/name change.
6. `ls -la public/assets/characters/hollow-pale/` → 11 webms present with nonzero size.

## REPORT BACK (structured)
- The 11 cal.json values (h/bottom/left) + measured contacts per attack/special clip.
- Per-clip black+white matte-proof verdict (halo? phantom? crimson intact?).
- Enemy cutout self-check output + keyqa view verdict.
- All 6 gate outputs verbatim.
- Any clip you had to feather or that overran (flag, don't hide).
