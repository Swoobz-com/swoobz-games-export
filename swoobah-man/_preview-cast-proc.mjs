/* THE PROCEDURAL CAST CAMERA — js/castdraw.js photographed MOVING on the real board.
 *
 *   node _preview-cast-proc.mjs [--radius 0.91] [--frames 24] [--tag proc]
 *
 * NOT a gate, and it changes NOTHING: js/xlplay.js still draws its discs. The page
 * gets js/castdraw.js injected, and every frame the cast is drawn on an OFFSCREEN
 * canvas (never appended — an overlay <canvas> in the document blacks out the game
 * canvas in headless, S29) and composited with the game canvas into ONE PNG per
 * frame. The crops, the 4x zoom and the GIFs are made from those PNGs in python
 * (output/cast-proc/_compose.py), so what is on screen is what is in the file.
 *
 * Placements: every option in its four directions along one lane (U at the anchor,
 * then D, L, R at +2 cells), on the bottom ring road (biggest cells) and the top ring
 * road (smallest), plus the four monsters hovering over four lanes. Every anchor cell
 * is checked against Tim's route grid before the shot: a placement off a lane is a
 * bug in this file, not a look.
 *
 * Written: output/cast-proc/<tag>-f00..fNN.png (desktop 1600x900 composites),
 *          <tag>-pixel7-f00..f05.png, <tag>-measure.json (rects, radius, cell px).
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/cast-proc/';
const ARGV = process.argv.slice(2);
const OPT = (n, d) => { const i = ARGV.indexOf(n); return i >= 0 && ARGV[i + 1] ? ARGV[i + 1] : d; };
const RADIUS = Number(OPT('--radius', '0.91'));
const FRAMES = Number(OPT('--frames', '24'));
const TAG = OPT('--tag', 'proc').replace(/[^\w-]/g, '');
const PORT = 6300 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* who · anchor cell · step. Directions U D L R along the step. */
const SPOTS = [
  { who: 'P1', pos: 'P1-near', col: 3, row: 27, step: [2, 0] },
  { who: 'P2', pos: 'P2-near', col: 13, row: 27, step: [2, 0] },
  { who: 'P3', pos: 'P3-near', col: 23, row: 27, step: [2, 0] },
  { who: 'H', pos: 'H-near', col: 33, row: 27, step: [2, 0] },
  { who: 'P1', pos: 'P1-far', col: 3, row: 1, step: [2, 0] },
  { who: 'P2', pos: 'P2-far', col: 13, row: 1, step: [2, 0] },
  { who: 'P3', pos: 'P3-far', col: 23, row: 1, step: [2, 0] },
  { who: 'H', pos: 'H-far', col: 33, row: 1, step: [2, 0] },
  { who: 'M1', pos: 'M1', col: 1, row: 12, step: [2, 0] },
  { who: 'M2', pos: 'M2', col: 35, row: 14, step: [2, 0] },
  { who: 'M3', pos: 'M3', col: 44, row: 20, step: [2, 0] },
  { who: 'M4', pos: 'M4', col: 3, row: 10, step: [2, 0] },
  { who: 'P1', pos: 'P1-mid', col: 45, row: 27, step: [2, 0] },
];

const route = JSON.parse(readFileSync('characterpacman/route-xl-tim-57x29.json', 'utf8')).route_rows;
for (const s of SPOTS) for (let i = 0; i < 4; i++) {
  const c = s.col + s.step[0] * i, r = s.row + s.step[1] * i;
  if (route[r][c] !== '1') throw new Error(`placement ${s.pos} dir ${'UDLR'[i]} at [${c},${r}] is NOT a lane cell`);
}

const START = `(async function () {
  const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
  P.__setManual(true);
  const st0 = P.roundState();
  if (st0.phase.kind === 'game' || st0.phase.kind === 'runup') R.forfeitRound(st0);
  await P.startRound();
  P.repaint();
  return { cell: P.playerCell(), phase: P.roundState().phase.kind };
})`;

/* one frame: draw every placement at time t on the offscreen overlay, composite with
 * the game canvas, return the PNG + the measured rects (first call only) */
const FRAME = `(function (spots, t, radius) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, C = window.SwoobahCastDraw;
  const gc = document.querySelector('canvas');
  const box = gc.getBoundingClientRect();
  const dpr = gc.width / box.width;
  const ov = document.createElement('canvas'); ov.width = gc.width; ov.height = gc.height;
  const ctx = ov.getContext('2d');
  const measured = [];
  for (const sp of spots) {
    const cells = [];
    ['U', 'D', 'L', 'R'].forEach((d, i) => {
      const c = sp.col + sp.step[0] * i, r = sp.row + sp.step[1] * i;
      const xy = B.cellToScreen(c, r), s = P.__cellPx(c, r);
      C.draw(ctx, sp.who, xy[0], xy[1], s, d, t, { moving: true, radiusCells: radius });
      cells.push({ dir: d, col: c, row: r, cellPx: +s.toFixed(2), diameterCssPx: +(2 * radius * s / dpr).toFixed(2) });
    });
    const a = B.cellToScreen(sp.col, sp.row), l = B.cellToScreen(sp.col + sp.step[0] * 3, sp.row + sp.step[1] * 3);
    const s0 = P.__cellPx(sp.col, sp.row);
    measured.push({ pos: sp.pos, who: sp.who, anchorCell: [sp.col, sp.row], cellPxCss: +(s0 / dpr).toFixed(2),
      diameterCssPx: +(2 * radius * s0 / dpr).toFixed(2),
      quad: [Math.round(Math.min(a[0], l[0]) - 3 * s0), Math.round(a[1] - 3.4 * s0), Math.round(Math.abs(l[0] - a[0]) + 6 * s0), Math.round(6 * s0)] });
  }
  const comp = document.createElement('canvas'); comp.width = gc.width; comp.height = gc.height;
  const g = comp.getContext('2d'); g.drawImage(gc, 0, 0); g.drawImage(ov, 0, 0);
  return { png: comp.toDataURL('image/png'), dpr: dpr, canvas: [gc.width, gc.height], measured: measured };
})`;

async function shoot(browser, viewport, label, frames, prefix) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.setViewport(viewport);
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay', { timeout: 30000 });
  await page.addScriptTag({ url: `http://127.0.0.1:${PORT}/js/castdraw.js` });
  await page.waitForFunction('!!window.SwoobahCastDraw', { timeout: 5000 });
  const start = await page.evaluate(`(${START})()`);
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await new Promise((r) => setTimeout(r, 300));
  let meta = null;
  for (let i = 0; i < frames; i++) {
    const t = i / frames;  /* one second of motion, looped */
    const res = await page.evaluate(`(${FRAME})(${JSON.stringify(SPOTS)}, ${t}, ${RADIUS})`);
    const buf = Buffer.from(res.png.split(',')[1], 'base64');
    if (i === 0 && buf.length < 400000 && label === 'desktop') throw new Error(`[${label}] frame 0 is ${buf.length} bytes — a blank board`);
    writeFileSync(`${OUT}${prefix}-f${String(i).padStart(2, '0')}.png`, buf);
    if (!meta) meta = { label, dpr: res.dpr, canvas: res.canvas, measured: res.measured };
  }
  console.log(`  [${label}] phase ${start.phase} · spawn [${start.cell}] · canvas ${meta.canvas.join('x')} @ ${meta.dpr.toFixed(3)} · ${frames} frames` + (errs.length ? ` · PAGE ERRORS ${errs.slice(0, 2).join(' | ')}` : ''));
  await page.close();
  return meta;
}

let browser;
try {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const d = await shoot(browser, { width: 1600, height: 900, deviceScaleFactor: 1 }, 'desktop', FRAMES, TAG);
  const p = await shoot(browser, { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, 'pixel7', 6, TAG + '-pixel7');
  writeFileSync(OUT + TAG + '-measure.json', JSON.stringify({ tag: TAG, radius: RADIUS, frames: FRAMES, desktop: d, pixel7: p }, null, 2));
  console.log('  ' + 'pos'.padEnd(9) + 'who'.padEnd(5) + 'cell'.padEnd(10) + 'desktop dia'.padEnd(13) + 'pixel7 dia');
  for (const m of d.measured) {
    const q = p.measured.find((x) => x.pos === m.pos);
    console.log('  ' + m.pos.padEnd(9) + m.who.padEnd(5) + `[${m.anchorCell}]`.padEnd(10) + `${m.diameterCssPx}`.padEnd(13) + `${q ? q.diameterCssPx : '-'}`);
  }
  process.exit(0);
} catch (e) {
  console.error('  PREVIEW ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
