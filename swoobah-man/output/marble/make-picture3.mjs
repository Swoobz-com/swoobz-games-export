/* PICTURE 3 — THE MONEY TEST, and the named fix.
 *
 * Panel B draws the marble AS DELIVERED with the game's REAL x-ray coin
 * (game.js:1594-1637: #f0b542 fill at alpha .62 inside a full-alpha #ffdc91
 * ring). Panel E draws the same marble VALUE-GRADED so its top face lands at
 * relative luminance ~0.215 — the level probe7 derives as the highest the wall
 * top may sit at for that bright ring to clear the repo's 3:1 floor.
 *
 * Usage: node output/marble/make-picture3.mjs [port]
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
const todayURI = await p.evaluate(() => document.getElementById('screen').toDataURL('image/png'));

const out = await p.evaluate(async (KIT2, SIG2, todayU) => {
  const G = window.SwoobahGame, V = G.VIEW, PAL = G.PAL, M = window.SwoobahMaze;
  const { COLS, ROWS } = V, ds = V.scale();
  const cw = document.getElementById('screen').width, ch = document.getElementById('screen').height;
  const load = async (u) => { const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = u; }); return im; };
  const IM = {}; for (const k of Object.keys(KIT2)) IM[k] = await load(KIT2[k]);
  const today = await load(todayU);
  const LAY = M.LAYOUT;
  const wall = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAY[r][c] === '#';
  const maskAt = (c, r) => (wall(c, r - 1) ? 1 : 0) | (wall(c + 1, r) ? 2 : 0) | (wall(c, r + 1) ? 4 : 0) | (wall(c - 1, r) ? 8 : 0);
  const X = (col, u) => V.povX(col, u) * ds, Y = (u) => V.povY(u) * ds;

  const stoneLayer = () => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    const WALLD = V.WALL * ds;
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
    return c;
  };
  const grade = (src, mulHex) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = mulHex; x.fillRect(0, 0, cw, ch);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0);
    return c;
  };
  const compose = (stone) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    x.fillStyle = PAL.floor;
    x.beginPath(); x.moveTo(X(0, 0), Y(0)); x.lineTo(X(COLS, 0), Y(0));
    x.lineTo(X(COLS, ROWS), Y(ROWS)); x.lineTo(X(0, ROWS), Y(ROWS)); x.closePath(); x.fill();
    x.drawImage(stone, 0, 0);
    for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
      const ch2 = LAY[r][c2]; if (ch2 !== '.' && ch2 !== 'o') continue;
      const cell = V.cell(c2, r);
      const rx = (ch2 === 'o' ? 2.3 : 1.45) * cell.s * ds, ry = rx * 0.5;
      x.beginPath(); x.moveTo(cell.cx * ds + rx, cell.cy * ds);
      x.ellipse(cell.cx * ds, cell.cy * ds, rx, ry, 0, 0, Math.PI * 2);
      x.globalAlpha = 0.62; x.fillStyle = PAL.orb; x.fill(); x.globalAlpha = 1;
      x.strokeStyle = PAL.orbHi; x.lineWidth = Math.max(0.5, rx * 0.22); x.stroke();
    }
    return c;
  };
  const raw = stoneLayer();
  const panelB = compose(raw);
  const panelE = compose(grade(raw, '#949494'));   // solves L 0.719 -> ~0.215

  /* measure what the grade actually achieved */
  const meas = (cv) => {
    const x = cv.getContext('2d', { willReadFrequently: true });
    const d = x.getImageData(0, 0, cw, ch).data;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    let s = 0, n = 0;
    for (let i = 0; i < cw * ch; i++) { const j = i * 4; if (d[j + 3] < 200) continue; const L = 0.2126 * lin(d[j]) + 0.7152 * lin(d[j + 1]) + 0.0722 * lin(d[j + 2]); s += L; n++; }
    return n ? s / n : 0;
  };
  const Lraw = meas(raw), Lgr = meas(grade(raw, '#949494'));

  const r0 = 36, bh0 = Math.max(0, Math.floor(V.povY(r0) * ds) - 40), bh1 = Math.ceil(V.povY(ROWS) * ds);
  const bh = bh1 - bh0, Z = 2;
  const c = document.createElement('canvas');
  c.width = 40 + cw * Z; c.height = 108 + 3 * (bh * Z + 58);
  const h = c.getContext('2d');
  h.fillStyle = '#101418'; h.fillRect(0, 0, c.width, c.height);
  h.fillStyle = '#e8ecf2'; h.font = 'bold 30px system-ui, sans-serif';
  h.fillText('THE MONEY TEST — the REAL x-ray coin (#f0b542 fill @.62 inside a full-alpha #ffdc91 ring) on marble. Rows 36..49, 2x.', 24, 44);
  h.font = '19px system-ui, sans-serif'; h.fillStyle = '#98a8b8';
  h.fillText(`Marble as delivered measures relative luminance ${Lraw.toFixed(3)}. Graded x#949494 it measures ${Lgr.toFixed(3)}. The repo's structural floor is 3:1.`, 24, 76);
  [[today, "A — TODAY (teal wall top L 0.158, x-rayed coin 2.74-3.82:1)"],
   [panelB, `B — MARBLE AS DELIVERED (wall top L ${Lraw.toFixed(3)}) — x-rayed coin measures 1.12:1, 100% under 3:1`],
   [panelE, `E — MARBLE VALUE-GRADED to L ${Lgr.toFixed(3)} — the level that puts the bright ring back over 3:1`]]
    .forEach(([im, t], i) => {
      const py = 108 + i * (bh * Z + 58);
      h.imageSmoothingEnabled = false;
      h.drawImage(im, 0, bh0, cw, bh, 20, py, cw * Z, bh * Z);
      h.imageSmoothingEnabled = true;
      h.fillStyle = '#e8ecf2'; h.font = 'bold 22px system-ui, sans-serif';
      h.fillText(t, 20, py + bh * Z + 34);
    });
  return { uri: c.toDataURL('image/png'), Lraw, Lgr };
}, KIT, SIG, todayURI);
await b.close();
writeFileSync('output/marble/PICTURE-3-money.png', Buffer.from(out.uri.split(',')[1], 'base64'));
console.log(`wrote output/marble/PICTURE-3-money.png   marble L ${out.Lraw.toFixed(3)} -> graded ${out.Lgr.toFixed(3)}`);
