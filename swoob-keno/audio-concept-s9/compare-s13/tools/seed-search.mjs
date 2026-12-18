// s13-T2: deterministic seed search for the four listening rounds. Reads the game's own framework/fair.js + js/math.js (never changes them).
// Fixed picks (8, 0-based data-index), clientSeed 'int-c1', nonces 0..3 (a fresh page starts at nonce 0). Candidate server seed i of round r =
// sha256('compare-s13/' + r + '/' + i). Output: seeds.json (the chosen seed per round + drawn order + hits + hit-run pattern + payout class).
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { deriveDraw } = await import(pathToFileURL(join(ROOT, 'framework', 'fair.js')).href);
const M = await import(pathToFileURL(join(ROOT, 'js', 'math.js')).href);
const { TAG } = await import(pathToFileURL(join(ROOT, 'js', 'round.js')).href);
const PICKS = [1, 4, 9, 12, 17, 23, 29, 36], CLIENT = 'int-c1', WAGER = 1_000_000n;
const runs = (drawn) => { const hit = drawn.map(d => PICKS.includes(d)); const out = []; let n = 0; for (const h of hit) { if (h) n++; else { if (n) out.push(n); n = 0; } } if (n) out.push(n); return { hit, runs: out }; };
const WANT = [
  { id: 'R1-streak', why: '5+ hits in a row (the same-cue overlap case)', ok: (h, r) => h >= 5 && Math.max(...r) >= 5 },
  { id: 'R2-pairs', why: '4 hits as two runs of 2, or a run of 3 + 1', ok: (h, r) => h === 4 && ((r.length === 2 && r[0] === 2 && r[1] === 2) || (r.length === 2 && Math.max(...r) === 3)) },
  { id: 'R3-spread', why: '3 hits, never next to each other (isolated hits)', ok: (h, r) => h === 3 && r.length === 3 },
  { id: 'R4-loss', why: '2 hits = no win (8 picks pay from 3 hits): the silent loss', ok: (h, r) => h === 2 && r.length === 2 },
];
const out = [];
for (let r = 0; r < 4; r++) {
  let found = null;
  for (let i = 0; i < 2_000_000 && !found; i++) {
    const seed = createHash('sha256').update(`compare-s13/${r}/${i}`).digest('hex');
    const { drawn } = await deriveDraw({ serverSeedHex: seed, clientSeed: CLIENT, nonce: r, tag: TAG, picks: PICKS, boardSize: M.BOARD_SIZE, count: M.DRAW_COUNT });
    const { hit, runs: rr } = runs(drawn); const hits = hit.filter(Boolean).length;
    if (WANT[r].ok(hits, rr)) found = { round: r + 1, id: WANT[r].id, why: WANT[r].why, serverSeed: seed, candidateIndex: i, nonce: r, drawn, hitPattern: hit.map(h => h ? 'H' : '.').join(''), hits, runs: rr,
      payoutMicro: String(M.settlePayout(WAGER, PICKS.length, hits)), wagerMicro: String(WAGER), won: M.settlePayout(WAGER, PICKS.length, hits) >= WAGER };
  }
  if (!found) throw new Error('no seed for ' + WANT[r].id);
  out.push(found); console.log(found.id, found.candidateIndex, found.hitPattern, 'hits', found.hits, 'won', found.won);
}
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'seeds.json'), JSON.stringify({ picks: PICKS, clientSeed: CLIENT, tag: TAG, wagerMicro: String(WAGER), rounds: out }, null, 1));
