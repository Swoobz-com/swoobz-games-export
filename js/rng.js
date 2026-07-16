/* Maze Runner — deterministic RNG + commitment hash (provably-fair source)
 * Classic script (no ES module) so index.html runs from file:// with no build step.
 * Exposes: window.MazeRng
 *
 * The whole maze (which tile is a trap in every row) is decided ONCE at round start
 * from a server seed, hashed into a commitment shown BEFORE you descend, then the seed
 * is revealed on settle so the maze can be re-derived and verified. Nothing about the
 * maze changes based on where you step — the reveal only uncovers what was already fixed.
 */
(function () {
  'use strict';

  // mulberry32 — small, fast, deterministic 32-bit PRNG. Seeded → identical stream.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // FNV-1a 32-bit — a deterministic, dependency-free commitment hash for the demo.
  // (A production build would commit with SHA-256; the shape of the fairness proof is
  //  identical — hash first, reveal seed after, re-derive.)
  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  // A fresh, human-shareable seed. Not for real money — just per-round entropy.
  function makeSeed() {
    const rand = (Math.floor(Math.random() * 0xffffffff) >>> 0).toString(16);
    const time = (Date.now() >>> 0).toString(16);
    return (time + '-' + rand).padStart(16, '0');
  }

  // Turn a string seed into a 32-bit integer to feed mulberry32.
  function seedToInt(seed) {
    let h = 0x811c9dc5;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  window.MazeRng = { mulberry32, fnv1a, makeSeed, seedToInt };
})();
