/* throughput probe — how many rounds per second through the REAL SHA-256 PRF */
import { readFileSync } from 'node:fs';
import { hash as nodeHash } from 'node:crypto';
new Function(readFileSync('js/xlmath.js', 'utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
function loadRound(src) { const r = { SwoobahXL: X }; new Function('window', src)(r); return r.SwoobahXLRound; }
const M = loadRound(readFileSync('js/xlround.js', 'utf8'));
const REAL_SHA = (buf) => nodeHash('sha256', buf, 'buffer');
M.__installSyncDigest(REAL_SHA);
let s = 0x12345678 >>> 0;
const seed = new Uint8Array(32);
function nextSeed() { for (let i = 0; i < 32; i += 4) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; seed[i] = s >>> 24; seed[i + 1] = (s >>> 16) & 255; seed[i + 2] = (s >>> 8) & 255; seed[i + 3] = s & 255; } return seed.slice(); }
for (const [name, strat] of [['S1 rope-on-whole', (st) => st.rung >= 0], ['S5 ride to rung 300', (st) => st.rung >= 300], ['S-ride forever', () => false]]) {
  const t0 = Date.now(); let n = 0, dots = 0;
  while (Date.now() - t0 < 3000) {
    const st = M.makeState(); st.fakeBusts = false;
    M.commitSyncWithSeed(st, nextSeed(), new Uint8Array(8));
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 400000) {
      if (st.phase.kind === 'game' && strat(st)) { M.grabRope(st); break; }
      const v = M.eatDot(st); if (v === 'ignored' || v === 'stall') break; dots++;
    }
    n++;
  }
  const secs = (Date.now() - t0) / 1000;
  console.log(name.padEnd(22) + (n / secs).toFixed(0).padStart(8) + ' rounds/s   ' + (dots / n).toFixed(1).padStart(8) + ' dots/round   ' + (dots / secs / 1000).toFixed(0) + 'k dots/s');
}
