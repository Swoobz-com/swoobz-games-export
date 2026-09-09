/* VERIFIER (S43 round 3): the lava RIM on the s41 path, measured with my own instruments.
 *   node output/verify-s42/_probe-rim.mjs        (server on 5188)
 * Writes to output/verify-s42/rim/:
 *   rim-<clip>-<skin>.png      the BAKED rim Image the engine holds (SwoobahCastS41.__sheets().cyan[clip][skin].rim)
 *   live-<tag>-<on|off|flat>.png   canvas crops of cyan on a square with magma left / right, pass on / off / flicker-off
 *   live.json                  rects, cells, squares, lava direction, flicker sweep crops (base64 inline)
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const FIG = process.env.FIG || 'violet'; const G = Number(process.env.G || 1);
const OUT = 'output/verify-s42/rim-' + FIG + '/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE', m.text()); } });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
/* wait for every rim copy of the 6 warm sheets */
await page.waitForFunction(`(function(){ var S = window.SwoobahCastS41.__sheets()['${FIG}'], n = 0; for (var c in S) for (var s in S[c]) if ((c === 'idle' || c === 'move') && S[c][s].rim) n++; return n >= 6; })()`, { timeout: 60000 });
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
console.log('cast rim params', JSON.stringify(cast.rim), 'want/got', cast.progress.want, cast.progress.got);
await sleep(1200);
await page.evaluate('window.pinDrift(0)');
await sleep(500);

/* 1 · DUMP THE BAKED RIM IMAGES + the rim's constructor type */
const dump = await page.evaluate((FIG) => {
  const S = window.SwoobahCastS41.__sheets()[FIG], out = {};
  for (const clip in S) for (const skin in S[clip]) {
    const r = S[clip][skin]; if (!r.rim) continue;
    const c = document.createElement('canvas'); c.width = r.rim.naturalWidth || r.rim.width; c.height = r.rim.naturalHeight || r.rim.height;
    c.getContext('2d').drawImage(r.rim, 0, 0);
    out[clip + '-' + skin] = { type: Object.prototype.toString.call(r.rim), w: c.width, h: c.height, png: c.toDataURL('image/png') };
  }
  return out;
}, FIG);
for (const k in dump) { writeFileSync(OUT + 'rim-' + k + '.png', Buffer.from(dump[k].png.split(',')[1], 'base64')); console.log('rim', k, dump[k].type, dump[k].w + 'x' + dump[k].h); }

/* 2 · SQUARES with magma LEFT vs RIGHT of the ghost (screen-space sign of the bounce direction) */
const squares = await page.evaluate(() => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, rows = [];
  for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) {
    const lb = P.__lavaBounce(c, r); if (!lb || lb.s < 0.95) continue;
    const a = B.cellToScreen(c, r), bx = B.cellToScreen(c + 1, r), by = B.cellToScreen(c, r + 1);
    /* screen vector of the bounce direction through the plane axes, like the engine */
    const ex = [bx[0] - a[0], bx[1] - a[1]], ey = [by[0] - a[0], by[1] - a[1]];
    const vx = ex[0] * lb.dx + ey[0] * lb.dy, vy = ex[1] * lb.dx + ey[1] * lb.dy;
    rows.push({ c, r, s: +lb.s.toFixed(3), dx: +lb.dx.toFixed(2), dy: +lb.dy.toFixed(2), vx: +vx.toFixed(2), vy: +vy.toFixed(2), horiz: Math.abs(vx) >= Math.abs(vy) });
  }
  const right = rows.filter((q) => q.horiz && q.vx > 0 && Math.abs(q.vy) < 0.3 * Math.abs(q.vx)).sort((p, q) => q.vx - p.vx)[0];
  const left = rows.filter((q) => q.horiz && q.vx < 0 && Math.abs(q.vy) < 0.3 * Math.abs(q.vx)).sort((p, q) => p.vx - q.vx)[0];
  return { n: rows.length, right, left };
});
console.log('squares', JSON.stringify(squares));

/* paint cyan parked on (c,r) at clock T with the pass on/off and crop the drawn rect + margin */
const crop = async (sq, clockMs, mode) => page.evaluate((sq, clockMs, mode, G) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  const g = p.ghosts[G];
  Object.assign(g, { col: sq.c, row: sq.r, dir: null, pdir: null, prog: 0, step: 0, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9 }); p.tik = null;
  P.__lavaBounceOff(mode === 'off'); P.__lavaFlickerOff(mode === 'flat');
  P.__pinClock(clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  P.__lavaBounceOff(false); P.__lavaFlickerOff(false);
  const d = P.__s41Drawn(G), R = d.rect, M = 24;
  const x0 = Math.floor(R[0] - M), y0 = Math.floor(R[1] - M), w = Math.ceil(R[2] + 2 * M), h = Math.ceil(R[3] + 2 * M);
  const t = document.createElement('canvas'); t.width = w; t.height = h;
  t.getContext('2d').putImageData(c.getImageData(x0, y0, w, h), 0, 0);
  return { png: t.toDataURL('image/png'), x0, y0, w, h, rect: R.map((v) => +v.toFixed(3)), figure: d.figure, clip: d.clip, skin: d.skin, frame: d.frame, cell: d.cell, root: d.root, sq: d.sq, flip: d.flip, clockMs: d.clockMs };
}, sq, clockMs, mode, G);
const out = { squares, rim: cast.rim, live: {}, flicker: {}, errs };
const T = 30000;
for (const tag of ['right', 'left']) {
  const sq = squares[tag]; if (!sq) { console.log('no square for', tag); continue; }
  for (const mode of ['on', 'off', 'flat']) {
    const r = await crop(sq, T, mode);
    writeFileSync(OUT + `live-${tag}-${mode}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    delete r.png; out.live[tag + '-' + mode] = r;
    console.log('live', tag, mode, JSON.stringify(r));
  }
  /* flicker sweep: 0..700 ms in 35 ms steps, pass on, then flicker off */
  for (const mode of ['on', 'flat']) {
    const rows = [];
    for (let dt = 0; dt <= 700; dt += 35) { const r = await crop(sq, T + dt, mode); rows.push({ dt, png: r.png, rect: r.rect, frame: r.frame }); }
    out.flicker[tag + '-' + mode] = rows;
  }
}
writeFileSync(OUT + 'live.json', JSON.stringify(out));
console.log('pageerrors/console errors:', errs.length);
await browser.close();
