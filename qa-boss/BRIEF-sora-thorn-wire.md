# BUILDER BRIEF — Wire SORA YARI → node 1 and THORN WARDEN → node 3 (browser-free)

Scoped Opus BUILDER. You MAY edit files/run scripts. Do NOT git commit — the orchestrator commits
after independently re-verifying. Report EXACT command output; flag anything uncertain, don't hide it.

## CONTEXT
Two boss kits are already keyed + QA-passed and just need wiring as node enemies (like satoshi/eclipse).
Their enemy map identity is ALREADY correct (node 1 enemy = sora-yari, node 3 = thorn-warden; the
phase-20 cutouts `public/assets/enemies/sora-yari.webp`+`-pfp.webp` and `thorn-warden.webp`+`-pfp.webp`
already exist). So NO enemy-identity swap — only the `fighterId` flip + a new FighterDef manifest.
Neither has specials (session-1/2 chars) — `special` is OPTIONAL on FighterDef; OMIT it. A no-special
fighter correctly plays its attack state on a round-ending win (verified: FightExperience.tsx:1789).

Template to COPY: `src/characters/satoshi-odachi.ts` (GREEN boss, faces:'right', per-clip cal+contacts).
IMPORTANT: **SORA YARI is Tim's ALIVENESS BENCHMARK — never re-key or alter its clips.** Use the EXISTING
keyed webms as-is. Same for thorn.

## Keyed source (already made, in `qa-boss/webm/`)
- sora-yari: 10 webms (idle, strike-a, strike-b, throw-a, throw-b, block-a, block-b, hit, ko, victory).
  cal.json present for 6 (block-a, block-b, hit, ko, throw-b, victory); MISSING for idle, strike-a,
  strike-b, throw-a.
- thorn-warden: 10 webms (same 10 states); cal.json MISSING for ALL 10.
- Facing: both faces:'right' (roster faces right; engine mirrors for the enemy slot). NO hflip.
- thorn block_a has a baked white flash (known, Tim's call — SHIP as-is, just note it).

## TASK per character (sora-yari → node1, thorn-warden → node3)
1. Copy the 10 keyed webms into `public/assets/characters/<id>/` using satoshi's filenames:
   idle.webm, attack-strike.webm, attack-strike-b.webm, attack-throw.webm, attack-throw-b.webm,
   attack-block.webm, attack-block-b.webm, hit.webm, ko.webm, victory.webm.
   (source `qa-boss/webm/<id>-idle.webm` → `attack-strike.webm` etc. Map strike-a→attack-strike,
   strike-b→attack-strike-b, throw-a→attack-throw, throw-b→attack-throw-b, block-a→attack-block,
   block-b→attack-block-b.)
2. **Derive cal.json for every MISSING clip** so the manifest cal is keyer-accurate. Do NOT re-key
   (would risk the benchmark). Instead decode the SHIPPED webm's frames (`ffmpeg -i x.webm f_%03d.png`)
   and compute the SAME cal the keyer emits — read the cal formula in `scripts/key-clips-green-pinksafe.mjs`
   / `key-idle-clips.mjs` (h = opaque-bbox height as % of frame height, `bottom` = gap below bbox,
   `left` = bbox horizontal centre as % of width). Cross-check your formula against the 6 EXISTING sora
   cal.json values by re-deriving them from those webms and matching — only then trust it for the missing ones.
   Save each as `qa-boss/webm/<id>-<state>.cal.json`.
3. MEASURE `contacts` (ms) for the 6 attack takes (strike-a/b, throw-a/b, block-a/b) via
   `scripts/measure-contacts.mjs` (motion-energy argmax over the webm frames × 1000/24). Verify each
   argmax is the action beat, not the return-to-anchor recovery (plot/inspect the series).
4. Write `src/characters/<id>.ts` FighterDef (copy satoshi structure): id, name (SORA YARI / THORN WARDEN),
   still `assets/enemies/<id>.webp`, faces:'right', portrait head-crop (derive headX/headY from the cutout
   head centre, zoom ~4.5), clips with cal (from cal.json) + contacts (measured). OMIT `special`.
   4 in-character quotes (no em-dashes).
5. `src/characters/index.ts`: import + register `'sora-yari'` and `'thorn-warden'`.
6. `src/engine/fightCampaign.ts`: node id:1 row `fighterId: 'volta'`→`'sora-yari'`; node id:3 row
   `fighterId: 'volta'`→`'thorn-warden'`. Change ONLY fighterId on those two rows — leave name/title/
   roundsToWin/multBps/arenaId/enemy BYTE-IDENTICAL (enemy id/name already correct).

## CONSTRAINTS
- NEVER edit fightEngine.ts / fightAi.ts. No money/RTP change. No commit. No dev server.
- Do not alter sora/thorn clip pixels. Touch no other node/character.

## VERIFY (paste exact output)
1. `npx tsc --noEmit` clean. 2. `npx vitest run` ≥157 (enemyRoster already passes; clipVariants resolves
   both manifests). 3. `npm run build` ok. 4. `git diff --stat src/engine/fightEngine.ts src/engine/fightAi.ts`
   EMPTY. 5. `git diff src/engine/fightCampaign.ts` shows ONLY node1+node3 fighterId. 6.
   `ls public/assets/characters/sora-yari/ public/assets/characters/thorn-warden/` = 10 webms each.

## REPORT
- Per character: the 10 cal values + 6 measured contacts; your cal-formula cross-check result vs the 6
  known sora cals (must match); confirmation you did NOT re-key. All 6 gate outputs verbatim. Any flag.
