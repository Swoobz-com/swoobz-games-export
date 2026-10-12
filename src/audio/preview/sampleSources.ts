// EMITTED by scripts/audio/emit-manifest.mjs from audio-src/shared-selection.json. Do not edit by hand: re-run the generator.
// Where each shared / voice-set file came from: url -> [source fighter, candidate (c<n>.r<round>), the source slot]. Read by the preview list only,
// so the game bundle never carries it. The globals and the announcer lines have no source fighter and no row here.

// pv13: a recorded CC0 replacement reads [pack, file, 'cc0', round]; the 4th field keys its list-page mark apart from the file it replaced.

export const SAMPLE_SOURCES: Readonly<Record<string, readonly string[]>> = {
  'assets/audio/shared/confirm-1.opus': ["Kenney RPG Audio + Kenney Impact Sounds","doorClose_4 + impactPunch_heavy_003","cc0","pv13"],
  'assets/audio/shared/confirm-2.opus': ["oni-tetsubo","c0.r0","confirm"],
  'assets/audio/shared/confirm-3.opus': ["OGA \"12 wet towel hitting/falling/punching floor sounds\" + Kenney Impact Sounds","wet_towel_on_floor-03 + impactWood_heavy_004","cc0","pv13"],
  'assets/audio/shared/koFall-1.opus': ["OGA \"12 wet towel hitting/falling/punching floor sounds\" + Kenney Impact Sounds + Kenney Sci-fi Sounds","wet_towel_on_floor-12 + impactPunch_heavy_000 + explosionCrunch_004 + lowFrequency_explosion_001","cc0","pv13"],
  'assets/audio/shared/koFall-2.opus': ["OGA \"12 wet towel hitting/falling/punching floor sounds\" + Kenney Impact Sounds + Kenney Sci-fi Sounds","wet_towel_on_floor-01 + impactSoft_heavy_004 + explosionCrunch_002 + lowFrequency_explosion_000","cc0","pv13"],
  'assets/audio/shared/koFall-3.opus': ["Kenney RPG Audio + OGA \"12 wet towel hitting/falling/punching floor sounds\" + Kenney Sci-fi Sounds","dropLeather + wet_towel_on_floor-07 + explosionCrunch_003 + lowFrequency_explosion_001","cc0","pv13"],
  'assets/audio/shared/parry-1.opus': ["Kenney Impact Sounds + Kenney Sci-fi Sounds","impactPunch_heavy_002 + impactPlate_heavy_004 + explosionCrunch_000 + impactMetal_medium_000","cc0","pv13"],
  'assets/audio/shared/select-1.opus': ["Kenney RPG Audio + Kenney Impact Sounds","doorClose_4 + impactWood_heavy_001","cc0","pv13"],
  'assets/audio/shared/select-2.opus': ["OGA \"12 wet towel hitting/falling/punching floor sounds\" + Kenney Impact Sounds","wet_towel_on_floor-05 + impactWood_heavy_002","cc0","pv13"],
  'assets/audio/shared/special-charge-1.opus': ["Kenney Impact Sounds + Kenney Sci-fi Sounds","impactSoft_heavy_001 + explosionCrunch_001 + lowFrequency_explosion_001","cc0","pv13"],
  'assets/audio/shared/special-charge-2.opus': ["Kenney RPG Audio + Kenney Sci-fi Sounds","dropLeather + explosionCrunch_000 + lowFrequency_explosion_001","cc0","pv13"],
  'assets/audio/shared/special-charge-3.opus': ["OGA \"Swish - bamboo stick weapon swhoshes\" + Kenney Sci-fi Sounds","swosh-09 + explosionCrunch_002 + swosh-31 + lowFrequency_explosion_001","cc0","pv13"],
  'assets/audio/shared/special-release-1.opus': ["OGA \"Swish - bamboo stick weapon swhoshes\" + Kenney Sci-fi Sounds","swosh-40 + explosionCrunch_002 + lowFrequency_explosion_001","cc0","pv13"],
  'assets/audio/shared/strikeWhoosh-1.opus': ["OGA \"Swish - bamboo stick weapon swhoshes\" + Kenney RPG Audio","swosh-20 + cloth1","cc0","pv13"],
  'assets/audio/shared/strikeWhoosh-2.opus': ["OGA \"Swish - bamboo stick weapon swhoshes\"","swosh-13","cc0","pv13"],
  'assets/audio/shared/throwGrab-1.opus': ["Kenney RPG Audio + OGA \"40 wet towel club/pound/hit/attack sounds\"","cloth2 + wet_towel_on_body-04","cc0","pv13"],
  'assets/audio/shared/throwGrab-2.opus': ["Kenney RPG Audio + OGA \"Swishes Sound Pack\"","cloth1 + swish-4 + dropLeather","cc0","pv13"],
  'assets/audio/shared/victory-1.opus': ["ir48-hex-paper-lord","c1.r0","victory"],
  'assets/audio/vox/female/hurtVocal-1.opus': ["OGA \"Female RPG Voice Starter Pack\"","damaged1","cc0","pv13"],
};

/** Rows Tim marked "past niet" that were REMOVED (no replacement passed the gate) or whose action was MUTED: id = owner/slot/variant as the
 *  list page keyed the mark, the file it was, and why. Shown in the list page's "verwijderd" section. */
export interface RemovedRow {
  readonly id: string;
  readonly file: string;
  readonly was: string;
  readonly outcome: 'removed' | 'muted';
  readonly reason: string;
}
export const REMOVED_ROWS: readonly RemovedRow[] = [
 {
  "id": "shared/clash/1",
  "file": "clash-1.opus",
  "was": "hollow-pale · c3.r0",
  "outcome": "muted",
  "reason": "0 of 12 CC0 candidates passed the gate, too few for every marked variant (failures: late transient 8, post loudness/level 7, sine screen 2)"
 },
 {
  "id": "shared/clash/2",
  "file": "clash-2.opus",
  "was": "sora-yari · c0.r0",
  "outcome": "muted",
  "reason": "0 of 12 CC0 candidates passed the gate, too few for every marked variant (failures: late transient 8, post loudness/level 7, sine screen 2)"
 },
 {
  "id": "shared/clash/3",
  "file": "clash-3.opus",
  "was": "lady-kurotachi · c3.r0",
  "outcome": "muted",
  "reason": "0 of 12 CC0 candidates passed the gate, too few for every marked variant (failures: late transient 8, post loudness/level 7, sine screen 2)"
 },
 {
  "id": "shared/specialRelease/2",
  "file": "special-release-2.opus",
  "was": "hollow-pale · c1.r0",
  "outcome": "removed",
  "reason": "1 of 8 CC0 candidates passed the gate, too few for every marked variant (failures: peak sync longer than the shortest observed lead 7, sine screen 2)"
 },
 {
  "id": "male/exert/1",
  "file": "exert-1.opus",
  "was": "ir48-hex-paper-lord · c3.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 1)"
 },
 {
  "id": "male/exert/2",
  "file": "exert-2.opus",
  "was": "satoshi-odachi · c1.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 1)"
 },
 {
  "id": "male/exert/3",
  "file": "exert-3.opus",
  "was": "ir56-lion-serpent · c1.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 1)"
 },
 {
  "id": "male/hurtVocal/1",
  "file": "hurtVocal-1.opus",
  "was": "thorn-warden · c1.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 3)"
 },
 {
  "id": "male/hurtVocal/2",
  "file": "hurtVocal-2.opus",
  "was": "sora-yari · c0.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 3)"
 },
 {
  "id": "male/hurtVocal/3",
  "file": "hurtVocal-3.opus",
  "was": "lich-scythe · c2.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 3)"
 },
 {
  "id": "male/koVocal/1",
  "file": "koVocal-1.opus",
  "was": "sora-yari · c0.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 1)"
 },
 {
  "id": "male/koVocal/2",
  "file": "koVocal-2.opus",
  "was": "hollow-pale · c3.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 1)"
 },
 {
  "id": "male/koVocal/3",
  "file": "koVocal-3.opus",
  "was": "gargoyle-spear · c3.r0",
  "outcome": "muted",
  "reason": "0 of 10 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 10, start not at sample 0 1)"
 },
 {
  "id": "female/exert/1",
  "file": "exert-1.opus",
  "was": "eclipse-ofuda · c1.r0",
  "outcome": "muted",
  "reason": "0 of 8 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 8, energy above 4 kHz 2, start not at sample 0 1)"
 },
 {
  "id": "female/exert/2",
  "file": "exert-2.opus",
  "was": "ir37-pink-tessen · c2.r0",
  "outcome": "muted",
  "reason": "0 of 8 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 8, energy above 4 kHz 2, start not at sample 0 1)"
 },
 {
  "id": "female/exert/3",
  "file": "exert-3.opus",
  "was": "lady-kurotachi · c0.r0",
  "outcome": "muted",
  "reason": "0 of 8 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 8, energy above 4 kHz 2, start not at sample 0 1)"
 },
 {
  "id": "female/hurtVocal/2",
  "file": "hurtVocal-2.opus",
  "was": "lady-kurotachi · c9.r1",
  "outcome": "removed",
  "reason": "1 of 8 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 7, energy above 4 kHz 1)"
 },
 {
  "id": "female/hurtVocal/3",
  "file": "hurtVocal-3.opus",
  "was": "eclipse-ofuda · c3.r0",
  "outcome": "removed",
  "reason": "1 of 8 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 7, energy above 4 kHz 1)"
 },
 {
  "id": "female/koVocal/1",
  "file": "koVocal-1.opus",
  "was": "ir37-pink-tessen · c0.r0",
  "outcome": "muted",
  "reason": "0 of 5 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 5)"
 },
 {
  "id": "female/koVocal/2",
  "file": "koVocal-2.opus",
  "was": "lady-kurotachi · c3.r0",
  "outcome": "muted",
  "reason": "0 of 5 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 5)"
 },
 {
  "id": "female/koVocal/3",
  "file": "koVocal-3.opus",
  "was": "eclipse-ofuda · c3.r0",
  "outcome": "muted",
  "reason": "0 of 5 CC0 candidates passed the gate, too few for every marked variant (failures: words in the transcript 5)"
 }
];
