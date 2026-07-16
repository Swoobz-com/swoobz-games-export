/* NPC behaviour probe (single-board model) — confirms NPCs act like varied real players.
 * Run: node npc-probe.mjs
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
global.window = {};
require('./js/math.js');
const M = global.window.MazeMath;

function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
const COMFORT = { cautious: 2.0, balanced: 6.5, greedy: 22.0 };

function armBombs(tiles, section, shove) {
  const fresh = []; for (let i = 0; i < tiles.length; i++) if (tiles[i] === 'unknown') fresh.push(i);
  if (!fresh.length) return new Set();
  return new Set(shuffle(fresh).slice(0, M.bombCountFor(section, shove, fresh.length)));
}
function choose(tiles, bombCount, p) {
  const fresh = [], proven = [];
  for (let i = 0; i < tiles.length; i++) { if (tiles[i] === 'unknown') fresh.push(i); else if (tiles[i] === 'proven') proven.push(i); }
  const danger = bombCount / Math.max(1, fresh.length);
  let wantFollow = p === 'cautious' ? proven.length > 0 : p === 'balanced' ? (proven.length > 0 && danger > 0.45) : (proven.length > 0 && danger > 0.7);
  const pool = (wantFollow && proven.length) ? proven : (fresh.length ? fresh : proven);
  return pool[Math.floor(Math.random() * pool.length)];
}
function decide(r, tiles, bombCount) {
  if (r.depth >= 1) {
    const mult = M.displayMultBps(r.raw) / M.ONE_X_BPS;
    const fresh = tiles.filter(t => t === 'unknown').length;
    const danger = bombCount / Math.max(1, fresh);
    const satisfied = Math.min(1.5, mult / COMFORT[r.p]);
    if (Math.random() < Math.min(0.9, (0.12 + 0.72 * danger) * satisfied)) return { cash: true };
  }
  return { cash: false, tile: choose(tiles, bombCount, r.p) };
}

const N = 100000;
console.log('NPC behaviour — do they act like varied real players? (' + N.toLocaleString() + ' rounds)\n');
const tally = { cautious: mk(), balanced: mk(), greedy: mk() };
function mk() { return { cashed: 0, out: 0, goal: 0, sumX: 0, sumDeath: 0 }; }
for (let n = 0; n < N; n++) {
  const runners = ['cautious', 'balanced', 'greedy'].map(p => ({ p, alive: true, cashed: false, depth: 0, raw: 1 }));
  for (let s = 0; s < M.SECTIONS; s++) {
    const tiles = new Array(M.TILES).fill('unknown');
    let shove = 0, bombSet = armBombs(tiles, s, shove);
    for (const r of shuffle(runners.filter(r => r.alive && !r.cashed))) {
      const d = decide(r, tiles, bombSet.size);
      if (d.cash) { r.cashed = true; tally[r.p].cashed++; tally[r.p].sumX += M.displayMultBps(r.raw) / M.ONE_X_BPS; continue; }
      const isProven = tiles[d.tile] === 'proven';
      const fresh = tiles.filter(t => t === 'unknown').length;
      const isBomb = isProven ? false : bombSet.has(d.tile);
      const factor = isProven ? 1 : M.pioneerFactor(fresh, bombSet.size);
      if (isBomb) { r.alive = false; tally[r.p].out++; tally[r.p].sumDeath += s + 1; tiles[d.tile] = 'bomb'; }
      else { r.depth = s + 1; r.raw *= factor; if (!isProven) tiles[d.tile] = 'proven'; }
      shove++; bombSet = armBombs(tiles, s, shove);
    }
  }
  runners.forEach(r => { if (r.alive && !r.cashed) { tally[r.p].goal++; tally[r.p].sumX += M.displayMultBps(r.raw) / M.ONE_X_BPS; } });
}
for (const p of ['cautious', 'balanced', 'greedy']) {
  const t = tally[p], banked = t.cashed + t.goal;
  console.log(`  ${p.padEnd(9)} banked ${(banked / N * 100).toFixed(0)}%  busted ${(t.out / N * 100).toFixed(0)}%  avg cash ${(t.sumX / Math.max(1, banked)).toFixed(2)}x  avg death @S${(t.sumDeath / Math.max(1, t.out)).toFixed(1)}`);
}
