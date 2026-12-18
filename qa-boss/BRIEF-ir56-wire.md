# BUILDER BRIEF — Wire IR-56 LION-SERPENT → node 8 (browser-free, MAGENTA kit)

Scoped Opus BUILDER, repo root C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter.
Do NOT git commit (orchestrator commits + live-drives). Never edit fightEngine.ts/fightAi.ts. No money
change. Report EXACT gate output; flag anything uncertain.

Same wiring pattern as the just-shipped sora/thorn wire (see `qa-boss/BRIEF-sora-thorn-wire.md` and the
live manifests `src/characters/sora-yari.ts` / `satoshi-odachi.ts` as templates). ir56 is a node enemy
whose map identity is ALREADY correct (node 8 RED MIST GORGE, enemy `ir56-lion-serpent` "IR-56
LION-SERPENT"; cutouts `public/assets/enemies/ir56-lion-serpent.webp` + `-pfp.webp` already exist). So
this is a `fighterId` flip + a new FighterDef manifest. UNLIKE sora/thorn, ir56 HAS 3 specials.

## Keyed source (already made, MAGENTA chroma, in `qa-boss/webm/`) — 12 clips
idle, strike_a, strike_b, throw_b, block_a, block_b, hit, ko, victory,
special_1_roar_burst, special_2_tail_strike, special_3_cleaver_flash.
MISSING: throw_a (it failed QA - torso rotation; a re-fire is queued separately). So wire
attack_throw as a SINGLE take (throw_b only) for now - a second take drops in later, no re-wire.
Read `qa-boss/ir56-lion-serpent-clipdata.json` for per-clip verdicts, cal, contacts, and any
magenta-fringe notes. The magenta fringe was already neutralized (warm-haze pass) - but SPOT-CHECK
each clip's matte over black+white yourself (composite a mid frame); if any magenta fringe or halo
remains around the specials' effects, FLAG it (do not hide).

## TASK
1. Copy the 12 keyed webms → `public/assets/characters/ir56-lion-serpent/` using satoshi-style names:
   idle.webm, attack-strike.webm, attack-strike-b.webm, attack-throw.webm (= throw_b),
   attack-block.webm, attack-block-b.webm, hit.webm, ko.webm, victory.webm,
   special.webm (= special_1_roar_burst), special-b.webm (= special_2_tail_strike),
   special-c.webm (= special_3_cleaver_flash).
2. cal per clip: prefer the keyer's emitted cal.json (in qa-boss/webm/ or the clipdata). If any are
   missing, DERIVE from the shipped webm exactly as the sora/thorn builder did (decode frames, compute
   h/bottom/left; cross-check your formula against any clip that HAS a known cal before trusting it).
3. contacts (ms) for the 5 attacks (strike_a/b, throw_b, block_a/b) AND the 3 specials via
   `scripts/measure-contacts.mjs`; verify each argmax is the action beat, not the return-to-anchor.
4. **FACING**: verify ir56's facing from its enemy cutout / anchor (`qa-boss/anchors/ir56-*` if present,
   else the enemy webp). Set `faces:'right'` unless the art clearly faces screen-LEFT (like eclipse) -
   if left, set `faces:'left'` and NO hflip. State which you chose and why.
5. `src/characters/ir56-lion-serpent.ts`: FighterDef (copy satoshi structure), id 'ir56-lion-serpent',
   name 'IR-56 LION-SERPENT', still 'assets/enemies/ir56-lion-serpent.webp', faces per (4), portrait
   head-crop (derive + eyeball), clips per the table, `special: [roar, tail, cleaver]` (3-take list),
   4 in-character quotes (no em-dashes). attack_throw = single take (throw_b).
6. `src/characters/index.ts`: import + register 'ir56-lion-serpent'.
7. `src/engine/fightCampaign.ts`: node id:8 row `fighterId: 'volta'`→`'ir56-lion-serpent'` ONLY. Leave
   name/title/roundsToWin(3)/multBps(42530n)/defense(shield 1)/arenaId/enemy BYTE-IDENTICAL.

## VERIFY (paste exact)
1. tsc clean. 2. vitest >=157. 3. build ok. 4. `git diff --stat` engines EMPTY. 5. `git diff
src/engine/fightCampaign.ts` shows ONLY node 8 fighterId (note: nodes 1/3/4 already committed, should
not appear). 6. `ls public/assets/characters/ir56-lion-serpent/` = 12 webms.

## REPORT
- 12 cal + 8 contacts; facing choice + why; per-clip matte spot-check verdict (magenta fringe gone?);
  the missing-throw_a note; all gate outputs verbatim; any flag.
