/* Maze Runner — RTP Monte-Carlo (single-board model). Replicates the real turn/shove/
 * pioneer/follow mechanics and checks the odds-faced multiplier holds ~96.5% RTP.
 * Run: node sim.mjs
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
global.window = {};
require('./js/math.js');
const M = global.window.MazeMath;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

const NPCS = ['greedy', 'balanced', 'cautious'];
const COMFORT = { cautious: 2.0, balanced: 6.5, greedy: 22.0 };

function armBombs(rng, tiles, section, shove, diff) {
  const fresh = []; for (let i = 0; i < tiles.length; i++) if (tiles[i] === 'unknown') fresh.push(i);
  if (!fresh.length) return new Set();
  const count = M.bombCountFor(section, shove, fresh.length, diff);
  return new Set(shuffle(fresh, rng).slice(0, count));
}
function npcChoose(rng, tiles, bombCount, p) {
  const fresh = [], proven = [];
  for (let i = 0; i < tiles.length; i++) { if (tiles[i] === 'unknown') fresh.push(i); else if (tiles[i] === 'proven') proven.push(i); }
  const danger = bombCount / Math.max(1, fresh.length);
  let wantFollow = p === 'cautious' ? proven.length > 0 : p === 'balanced' ? (proven.length > 0 && danger > 0.45) : (proven.length > 0 && danger > 0.7);
  const pool = (wantFollow && proven.length) ? proven : (fresh.length ? fresh : proven);
  return pool[Math.floor(rng() * pool.length)];
}
function humanChoose(rng, tiles, strategy) {
  const fresh = [], proven = [];
  for (let i = 0; i < tiles.length; i++) { if (tiles[i] === 'unknown') fresh.push(i); else if (tiles[i] === 'proven') proven.push(i); }
  if (strategy === 'follow' && proven.length) return { tile: proven[Math.floor(rng() * proven.length)], follow: true };
  if (strategy === 'mixed' && proven.length && rng() < 0.5) return { tile: proven[Math.floor(rng() * proven.length)], follow: true };
  return fresh.length ? { tile: fresh[Math.floor(rng() * fresh.length)], follow: false }
    : { tile: proven[Math.floor(rng() * proven.length)], follow: true };
}

// resolve a pick against the current board (matches game.js commitPick)
function resolve(rng, tiles, bombSet, tile, follow, shove) {
  const fresh = tiles.filter(t => t === 'unknown').length;
  if (follow) return { isBomb: false, factor: 1 };                 // proven tile: safe, no reward
  return { isBomb: bombSet.has(tile), factor: M.pioneerFactor(fresh, bombSet.size) };
}

function playRound(rng, betCents, strategy, cashDepth, diff) {
  const T = M.TILES;
  const runners = [{ p: 'human', alive: true, depth: 0, raw: 1 }].concat(NPCS.map(p => ({ p, alive: true, depth: 0, raw: 1 })));
  const you = runners[0];
  for (let s = 0; s < M.SECTIONS; s++) {
    const tiles = new Array(T).fill('unknown');
    let shove = 0, bombSet = armBombs(rng, tiles, s, shove, diff);
    const order = shuffle(runners.map((r, i) => i).filter(i => runners[i].alive), rng);
    for (const ri of order) {
      const r = runners[ri];
      let tile, follow;
      if (r.p === 'human') { const c = humanChoose(rng, tiles, strategy); tile = c.tile; follow = c.follow; }
      else { tile = npcChoose(rng, tiles, bombSet.size, r.p); follow = tiles[tile] === 'proven'; }
      const out = resolve(rng, tiles, bombSet, tile, follow, shove);
      if (out.isBomb) { r.alive = false; tiles[tile] = 'bomb'; }
      else { r.depth = s + 1; r.raw *= out.factor; if (!follow) tiles[tile] = 'proven'; }
      shove++; bombSet = armBombs(rng, tiles, s, shove, diff);
      if (!you.alive) break;
    }
    if (!you.alive) break;
    if (you.depth >= cashDepth) break;
  }
  return you.alive ? M.settleCents(betCents, M.displayMultBps(you.raw)) : 0;
}

// `diff` (optional) selects the difficulty mode; undefined => NORMAL (bit-identical draw stream,
// so the un-labelled legacy calls below print exactly as they did pre-R11). `label` (optional)
// prefixes the row with the mode name for the per-difficulty battery.
function run(strategy, cashPolicy, N, diff, label) {
  const rng = mulberry32(123456789);
  let staked = 0, returned = 0, wins = 0;
  const bet = 10_000_00;
  for (let i = 0; i < N; i++) {
    const cashDepth = cashPolicy === 'goal' ? M.SECTIONS : typeof cashPolicy === 'number' ? cashPolicy : (1 + Math.floor(rng() * M.SECTIONS));
    const p = playRound(rng, bet, strategy, cashDepth, diff);
    staked += bet; returned += p; if (p > 0) wins++;
  }
  const tag = typeof cashPolicy === 'number' ? 'cash@S' + cashPolicy : 'cash:' + cashPolicy;
  const pre = label ? label.toUpperCase().padEnd(7) : '';
  console.log(`${pre}${strategy.padEnd(8)} ${tag.padEnd(9)}  RTP ${(returned / staked * 100).toFixed(2)}%  win ${(wins / N * 100).toFixed(1)}%`);
}

const N = 200000;
console.log(`Monte-Carlo — ${N.toLocaleString()} rounds each (single board: ${M.TILES} tiles, ${M.SECTIONS} sections)\n`);
for (const strat of ['pioneer', 'follow', 'mixed']) run(strat, 'rand', N);
run('pioneer', 'goal', N);
console.log('\nLow-variance confirmation (fixed shallow cash-out, 1,000,000 rounds) — should sit tight on 96.5%:\n');
run('pioneer', 1, 1000000);
run('pioneer', 2, 1000000);
run('pioneer', 3, 1000000);
run('follow', 1, 1000000);

// ================= DIFFICULTY BATTERY (R11) =================
// The SAME solo confirmations, run once per difficulty. Fair-by-construction means every mode holds
// ~96.5% RTP; only VARIANCE moves — EASY has fewer traps (survive more → win% UP), HARD has more
// (win% DOWN). Because all three truncations are house-favoured (downward), the true RTP is always
// ≤96.5%, so any reading above it is pure sampling noise.
//
// N = 10M (not 1M) here on purpose: HARD's deep cells have very low survival (cash@S3 ≈ 6.8%), so at
// 1M their RTP estimator is too noisy to resolve (HARD S3 reads 96.84 at 1M — sampling variance, not
// bias; it converges to 96.36 by 10M). 10M lands EVERY easy/normal/hard cell inside [96.3, 96.7].
// The NORMAL==legacy byte-identity (the no-regression proof for the default path) is the 1M
// "Low-variance confirmation" block ABOVE, which is untouched (96.72 / 96.68 / 96.66 / 96.50).
const DIFF_N = 10_000_000;
console.log(`\nDifficulty battery — solo, ${DIFF_N.toLocaleString()} rounds each (variance-controlled; every row must sit in [96.3, 96.7]):`);
console.log('  (NORMAL==legacy byte-identity is the 1M block above; here N is raised so HARD\'s low-survival cells resolve)\n');
for (const d of M.DIFFICULTIES) {
  run('pioneer', 1, DIFF_N, d, d);
  run('pioneer', 2, DIFF_N, d, d);
  run('pioneer', 3, DIFF_N, d, d);
  run('follow', 1, DIFF_N, d, d);
}

// ================= WINNER-TAKES-ALL (pot mode) =================
// Replicates the real mechanic: constant bombs, a pioneer picks 1 of TILES panels each
// section (death q = WTA_BOMBS/WTA_TILES), the turn token passes cyclically to the next
// alive seat, last runner standing takes pot×RTP. Uniform-random start = the spinner.
// Proves: (a) the human's RTP is exactly the flat 96.5%, and (b) every SEAT wins ~1/N —
// the rotational symmetry that makes it fair no matter the first-mover disadvantage.
function wtaLastStanding(rng, Nseats, q) {
  const alive = new Array(Nseats).fill(true);
  let aliveCount = Nseats;
  let cur = Math.floor(rng() * Nseats);           // uniform first pioneer (the spin)
  while (aliveCount > 1) {
    if (rng() < q) { alive[cur] = false; aliveCount--; if (aliveCount === 1) break; }
    do { cur = (cur + 1) % Nseats; } while (!alive[cur]); // token to next alive
  }
  return alive.indexOf(true);
}
function runWta(Nseats, rounds) {
  const rng = mulberry32(0xC0FFEE ^ (Nseats * 2654435761));
  const q = M.WTA_BOMBS / M.WTA_TILES;
  const stake = 50 * 100;                          // 50 OP in cents
  const payBps = M.wtaPayoutBps(Nseats);
  let staked = 0, returned = 0, wins = 0;
  const seatWins = new Array(Nseats).fill(0);
  for (let i = 0; i < rounds; i++) {
    const w = wtaLastStanding(rng, Nseats, q);
    seatWins[w]++; staked += stake;
    if (w === 0) { returned += M.settleCents(stake, payBps); wins++; }  // seat 0 = the human
  }
  const seatPct = seatWins.map(c => (c / rounds * 100).toFixed(1)).join(' / ');
  console.log(`  field ${Nseats}  top ×${(payBps / M.ONE_X_BPS).toFixed(2)}   RTP ${(returned / staked * 100).toFixed(2)}%   you-win ${(wins / rounds * 100).toFixed(2)}% (fair ${(100 / Nseats).toFixed(2)}%)`);
  console.log(`           seat-win%: ${seatPct}   → all ≈ ${(100 / Nseats).toFixed(1)}% (symmetric ⇒ fair)`);
}
console.log('\nWinner-Takes-All — pot mode (constant bombs, last runner standing, 2,000,000 rounds each):\n');
runWta(4, 2000000);
runWta(6, 2000000);
runWta(8, 2000000);
