/* PROBE 7 — THE ONE THAT DECIDES IT: does the money still read on white marble?
 *
 * The repo's structural floor is 3:1 (game.js palette notes, HANDOFF §"WHY THE
 * PALETTE INVERSION IS A BLOCKER").  49% of this board's coins are X-RAYED —
 * drawn OVER a wall top, because dots and cast paint after all stone
 * (NEVER-OCCLUDE).  The x-ray coin is a #f0b542 fill at alpha 0.62 inside a
 * FULL-ALPHA #ffdc91 ring that is two thirds of the blob (game.js:1594-1637).
 * That ring was made BRIGHT on purpose, because the wall top was DARK teal.
 *
 * Measured here, the repo's own way: build the marble board twice — with coins
 * and without — isolate the coin INK by differential (never a sample box, see
 * HANDOFF §38), and take the WCAG contrast of each ink pixel against the
 * surface it actually sits on.
 *
 * Usage: node output/marble/probe7-contrast.mjs [port]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const P = (f) => 'data:image/png;base64,' + readFileSync('input/carrara-marble/' + f).toString('base64');
const KIT = {
  vbar: P('straight-long-vertical.png'), hbar: P('straight-long-horizontal.png'),
  cNW: P('corner-l-open-top-left.png'), cNE: P('corner-l-open-top-right.png'),
  cES: P('corner-7-open-bottom-right.png'), cSW: P('corner-thick-open-bottom-left.png'),
  tN: P('tee-stem-down.png'), tS: P('tee-stem-up.png'),
  tE: P('tee-stem-left.png'), tW: P('tee-stem-right.png'), plus: P('plus.png'),
};
const SIG = {
  5: { top: ['vbar', 1, 254], face: null }, 4: { top: ['vbar', 1, 2], face: null },
  1: { top: ['vbar', 1, 507], face: ['vbar', 1, 592] }, 10: { top: ['hbar', 254, 0], face: ['hbar', 254, 86] },
  9: { top: ['cNW', 211, 211], face: ['cNW', 211, 296] }, 3: { top: ['cNE', 0, 212], face: ['cNE', 0, 297] },
  6: { top: ['cES', 0, 0], face: null }, 12: { top: ['cSW', 211, 1], face: null },
  14: { top: ['tN', 254, 0], face: null }, 11: { top: ['tS', 254, 211], face: ['tS', 254, 296] },
  13: { top: ['tE', 211, 254], face: null }, 7: { top: ['tW', 1, 254], face: null },
  15: { top: ['plus', 254, 254], face: null },
  0: { top: ['plus', 254, 254], face: null }, 2: { top: ['hbar', 1, 0], face: ['hbar', 1, 86] }, 8: { top: ['hbar', 507, 0], face: ['hbar', 507, 86] },
};

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 900));

const res = await p.evaluate(async (KIT2, SIG2) => {
  const G = window.SwoobahGame, V = G.VIEW, PAL = G.PAL, M = window.SwoobahMaze;
  const { COLS, ROWS } = V, ds = V.scale();
  const cw = document.getElementById('screen').width, ch = document.getElementById('screen').height;
  const load = async (u) => { const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = u; }); return im; };
  const IM = {}; for (const k of Object.keys(KIT2)) IM[k] = await load(KIT2[k]);
  const LAY = M.LAYOUT;
  const wall = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAY[r][c] === '#';
  const maskAt = (c, r) => (wall(c, r - 1) ? 1 : 0) | (wall(c + 1, r) ? 2 : 0) | (wall(c, r + 1) ? 4 : 0) | (wall(c - 1, r) ? 8 : 0);
  const X = (col, u) => V.povX(col, u) * ds, Y = (u) => V.povY(u) * ds;

  const build = (withCoins) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true });
    const WALLD = V.WALL * ds;
    x.fillStyle = PAL.floor;
    x.beginPath(); x.moveTo(X(0, 0), Y(0)); x.lineTo(X(COLS, 0), Y(0));
    x.lineTo(X(COLS, ROWS), Y(ROWS)); x.lineTo(X(0, ROWS), Y(ROWS)); x.closePath(); x.fill();
    for (let r = 0; r < ROWS; r++) {
      const yB = Y(r + 1), yT = yB - WALLD, yTopA = Y(r) - WALLD, yTopB = yB - WALLD;
      for (let c2 = 0; c2 < COLS; c2++) {
        if (!wall(c2, r) || wall(c2, r + 1)) continue;
        const s = SIG2[maskAt(c2, r)]; if (!s || !s.face) continue;
        x.drawImage(IM[s.face[0]], s.face[1], s.face[2], 85, 130, X(c2, r + 1), yT, X(c2 + 1, r + 1) - X(c2, r + 1), WALLD);
      }
      for (let c2 = 0; c2 < COLS; c2++) {
        if (!wall(c2, r)) continue;
        const s = SIG2[maskAt(c2, r)]; if (!s) continue;
        const x0 = X(c2, r + 0.5), x1 = X(c2 + 1, r + 0.5);
        x.drawImage(IM[s.top[0]], s.top[1], s.top[2], 85, 85, x0, yTopA, (x1 - x0) + 0.6, (yTopB - yTopA) + 0.6);
      }
    }
    if (withCoins) {
      /* THE REAL X-RAY COIN, copied from game.js:1594-1637 exactly: a #f0b542
       * fill at alpha .62 inside a FULL-ALPHA #ffdc91 ring of width rx*0.22. */
      for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
        const ch2 = LAY[r][c2]; if (ch2 !== '.' && ch2 !== 'o') continue;
        const cell = V.cell(c2, r);
        const rx = (ch2 === 'o' ? 2.3 : 1.45) * cell.s * ds, ry = rx * 0.5;
        x.beginPath(); x.moveTo(cell.cx * ds + rx, cell.cy * ds);
        x.ellipse(cell.cx * ds, cell.cy * ds, rx, ry, 0, 0, Math.PI * 2);
        x.globalAlpha = 0.62; x.fillStyle = PAL.orb; x.fill(); x.globalAlpha = 1;
        x.strokeStyle = PAL.orbHi; x.lineWidth = Math.max(0.5, rx * 0.22); x.stroke();
      }
    }
    return x.getImageData(0, 0, cw, ch).data;
  };
  const A = build(false), B = build(true);

  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const rl = (r, g, b2) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b2);
  const wcag = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

  const onStone = [], onFloor = [];
  let bgStoneL = [], bgFloorL = [];
  for (let i = 0; i < cw * ch; i++) {
    const j = i * 4;
    if (A[j] === B[j] && A[j + 1] === B[j + 1] && A[j + 2] === B[j + 2]) continue;  // no coin ink here
    const lbg = rl(A[j], A[j + 1], A[j + 2]);
    const lfg = rl(B[j], B[j + 1], B[j + 2]);
    const k = wcag(lfg, lbg);
    if (lbg > 0.15) { onStone.push(k); bgStoneL.push(lbg); } else { onFloor.push(k); bgFloorL.push(lbg); }
  }
  const stat = (a) => { if (!a.length) return null; const s = [...a].sort((u, v) => u - v); return { n: a.length, mean: a.reduce((x2, y2) => x2 + y2, 0) / a.length, p10: s[(s.length * 0.1) | 0], p50: s[(s.length * 0.5) | 0], p90: s[(s.length * 0.9) | 0], under3: a.filter(v => v < 3).length / a.length }; };

  /* the analytic palette table, so the number survives a change of render */
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const L = (h) => { const [r, g, b2] = hex(h); return rl(r, g, b2); };
  /* the marble top face, sampled from the render itself */
  const marbleL = bgStoneL.length ? bgStoneL.reduce((a, b2) => a + b2, 0) / bgStoneL.length : null;
  const pal = {};
  for (const k of ['orb', 'orbHi', 'orbLo', 'orbDead', 'orbDeadHi', 'player', 'floor', 'wall', 'wallLit', 'wallMass', 'text'])
    pal[k] = { hex: PAL[k], L: L(PAL[k]) };

  return { stone: stat(onStone), floor: stat(onFloor), marbleL, floorL: bgFloorL.length ? bgFloorL.reduce((a, b2) => a + b2, 0) / bgFloorL.length : null, pal };
}, KIT, SIG);
await b.close();

writeFileSync('output/marble/probe7-contrast.json', JSON.stringify(res, null, 1));
const f = (v) => v == null ? '-' : v.toFixed(3);
console.log('-- COIN INK vs THE SURFACE IT SITS ON, isolated by coins-on/coins-off differential --');
for (const [k, s] of [['X-RAYED (over marble)', res.stone], ['OPEN AIR (over corridor floor)', res.floor]]) {
  if (!s) { console.log(k, ' none'); continue; }
  console.log(`  ${k.padEnd(32)} n=${String(s.n).padStart(7)}  mean ${s.mean.toFixed(2)}:1   p10 ${s.p10.toFixed(2)}  p50 ${s.p50.toFixed(2)}  p90 ${s.p90.toFixed(2)}   UNDER 3:1 = ${(100 * s.under3).toFixed(1)}%`);
}
console.log(`\n  marble top face mean relative luminance = ${f(res.marbleL)}`);
console.log(`  corridor floor  mean relative luminance = ${f(res.floorL)}`);
console.log(`  (HANDOFF measured today's TEAL wall top at 0.158 and the floor at 0.011)`);

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const wc = (a, b2) => ((Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05));
console.log('\n-- the palette against a WHITE-MARBLE wall top (L ' + f(res.marbleL) + ') vs TODAY\'S TEAL wall top (L 0.158) --');
console.log('  colour            hex        L       vs marble   vs teal today   repo floor 3:1');
for (const k of ['orbHi', 'orb', 'orbLo', 'orbDead', 'orbDeadHi', 'player', 'text']) {
  const e = res.pal[k];
  const m = wc(e.L, res.marbleL), t = wc(e.L, 0.158);
  console.log(`  ${k.padEnd(16)} ${e.hex.padEnd(10)} ${e.L.toFixed(3)}    ${m.toFixed(2)}:1       ${t.toFixed(2)}:1        ${m >= 3 ? 'PASS' : 'FAIL'}`);
}
const need = (res.pal.orbHi.L + 0.05) / 3 - 0.05;
console.log(`\n  For the CURRENT bright x-ray ring (#ffdc91, L ${res.pal.orbHi.L.toFixed(3)}) to clear 3:1 the wall top must sit at`);
console.log(`  relative luminance <= ${need.toFixed(3)}  — i.e. a MID GREY, not Carrara white (measured ${f(res.marbleL)}).`);
