/* Trap Castle — roster manifest (R5). Exposes window.MazeRoster.
 *
 * SINGLE SOURCE for character id → display name → art paths. The art is NOT FINAL (roster is a
 * placeholder cast); themotty owns renaming later, so nothing downstream should hardcode a path or
 * a name — read them from here. Characters are COSMETIC ONLY: identical odds for everyone, no stats.
 *
 * All four playable full-body renders face RIGHT (verified R5) — the intro advances them rightward
 * toward the centred gate, so no CSS scaleX flip is needed. PFPs are 128px round portraits.
 */
(function () {
  'use strict';
  var DIR = 'assets/chars/';

  // the 4 playable fighters (full body + pfp). `faceRight` documents the render's facing.
  var PLAYABLES = [
    { id: 'hana',    name: 'Hana Katana',      full: DIR + 'hana.webp',    pfp: DIR + 'hana-pfp.webp',    faceRight: true },
    { id: 'takeshi', name: 'Takeshi Stormyari', full: DIR + 'takeshi.webp', pfp: DIR + 'takeshi-pfp.webp', faceRight: true },
    { id: 'kenji',   name: 'Kenji Ashblade',   full: DIR + 'kenji.webp',   pfp: DIR + 'kenji-pfp.webp',   faceRight: true },
    { id: 'kaito',   name: 'Kaito Kusarigama', full: DIR + 'kaito.webp',   pfp: DIR + 'kaito-pfp.webp',   faceRight: true }
  ];

  // the NPC / WTA-seat portrait pool (pfp only)
  var NPC_POOL = [
    { id: 'bjorn',  name: 'Bjorn Waraxe',   pfp: DIR + 'bjorn-pfp.webp' },
    { id: 'freya',  name: 'Freya Waraxe',   pfp: DIR + 'freya-pfp.webp' },
    { id: 'roland', name: 'Roland Claymore', pfp: DIR + 'roland-pfp.webp' },
    { id: 'elowen', name: 'Elowen Spear',   pfp: DIR + 'elowen-pfp.webp' },
    { id: 'sora',   name: 'Sora Yari',      pfp: DIR + 'sora-pfp.webp' },
    { id: 'rin',    name: 'Rin Tonfa',      pfp: DIR + 'rin-pfp.webp' }
  ];

  // you default to Hana until a character-select screen exists (later batch)
  var YOU_PFP = PLAYABLES[0].pfp;

  // deterministic, VISUAL-only portrait pick from a runner NAME (never S.round.rng — the money path).
  // A stable string hash → a fixed pool index, so Vex/Kilo/Orla and every WTA seat keep one portrait.
  function hashStr(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0x7fffffff; return h; }
  function pfpForName(name) { return NPC_POOL[hashStr(name) % NPC_POOL.length].pfp; }
  function pfpForRunner(r) { return (r && r.isYou) ? YOU_PFP : pfpForName(r && r.name ? r.name : ''); }

  window.MazeRoster = {
    playables: PLAYABLES,
    npcPool: NPC_POOL,
    youPfp: YOU_PFP,
    pfpForName: pfpForName,
    pfpForRunner: pfpForRunner
  };
})();
