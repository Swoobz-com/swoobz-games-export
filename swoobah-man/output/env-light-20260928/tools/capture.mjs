/* capture.mjs — env-light-20260928 board-layer capture (codotty). READ-ONLY on the game.
 *
 *   node output/env-light-20260928/tools/capture.mjs desktop
 *   node output/env-light-20260928/tools/capture.mjs phone <col> <row>
 *
 * Serves the game folder on 127.0.0.1:5477 from THIS process (strict: exits if the port is taken),
 * drives boardxl.html in its own headless Chrome (own profile dir), and writes ONLY into
 * output/env-light-20260928/build/. Nothing under js/, assets/ or the html is written.
 *
 * HOW THE ACTORS ARE REMOVED (no code edit): the page paints `B.draw(...)` (plate + lights +
 * pellets) and then `P.draw(ctx)` (every actor). In the page context, after load, we replace the
 * property `SwoobahXLPlay.draw` with a no-op (a runtime property on the live object; the file on
 * disk is untouched), so the next paint is the board layer exactly as the engine draws it, with the
 * pellets in their game positions and look. The canvas is read back with toDataURL (exact pixels).
 * Clock: window.pinDrift(1300) (as the old B0) + SwoobahXLPlay.__pinClock(0).
 */
import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORK = resolve(HERE, '..');
const GAME = resolve(WORK, '..', '..');
const OUT = join(WORK, 'build');
const PORT = 5477;
const STOPS = [join(GAME, 'output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt'), join(WORK, 'STOP')];
const PIN_MS = 1300;

function stopNow() { return STOPS.find((p) => existsSync(p)) || null; }

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/boardxl.html';
    const file = join(GAME, normalize(rel).replace(/^([/\\])+/, ''));
    if (!file.startsWith(GAME)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' });
    res.end(body);
  } catch (e) { res.writeHead(404).end('nf'); }
});

async function listenStrict() {
  await new Promise((ok, bad) => {
    server.once('error', bad);
    server.listen(PORT, '127.0.0.1', ok);
  });
}

async function dataUrlToFile(dataUrl, path) {
  const b64 = dataUrl.split(',')[1];
  await writeFile(path, Buffer.from(b64, 'base64'));
}

async function waitReady(page) {
  await page.waitForFunction(() => window.BOARD_XL_READY === true, { timeout: 60000 });
  await page.waitForFunction(() => {
    const B = window.SwoobahBoardXL;
    return B.ready() && (!B.pelletsReady || B.pelletsReady());
  }, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 1500));
}

/* The board-only paint. Returns the canvas as PNG data URLs for: marks on (engine), marks off,
 * and marks off at a second drift phase (the lava breath diff for the lava debug mask). */
async function boardLayers(page) {
  return page.evaluate((PIN) => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, M = window.SwoobahXLMobile;
    P.__pinClock(0);
    P.draw = function () { /* actors removed for the board layer (runtime only) */ };
    window.pinDrift(PIN);
    const canvas = document.getElementById('screen');
    const ctx = canvas.getContext('2d');
    const on = canvas.toDataURL('image/png');
    const paintWith = (marks, t) => {
      M.beforeDraw();
      B.draw(ctx, canvas.width, canvas.height, { grid: false, gridLava: true, marks, t, eaten: P.eatenMask() });
      return canvas.toDataURL('image/png');
    };
    const onAgain = paintWith(true, PIN);
    const off = paintWith(false, PIN);
    const offAlt = paintWith(false, (PIN + 1300) % 2600);
    window.pinDrift(PIN);
    const r = canvas.getBoundingClientRect();
    return { on, onAgain, off, offAlt, canvasW: canvas.width, canvasH: canvas.height,
      rect: [r.left, r.top, r.width, r.height], dpr: window.devicePixelRatio,
      view: JSON.parse(JSON.stringify(B.view)), portrait: M.active ? M.active() : false,
      camState: M.__state ? M.__state() : null };
  }, PIN_MS);
}

async function geometry(page) {
  return page.evaluate(() => {
    const B = window.SwoobahBoardXL;
    const cols = B.MOVE.cols, rows = B.MOVE.rows;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ctr = B.cellToScreen(c, r), sz = B.cellSize(c, r);
      const k = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([dx, dy]) => B.cellToScreen(c + dx, r + dy));
      cells.push({ c, r, x: ctr[0], y: ctr[1], sw: sz[0], sh: sz[1], walk: !!B.isWalkable(c, r),
        pellet: B.pelletAt ? B.pelletAt(c, r) : null, quad: k });
    }
    return { cols, rows, cells, MOVE: B.MOVE, grid_rows: B.MAP.grid_rows, route_rows: B.MAP.route_rows,
      lava: { cols: B.LAVA && B.LAVA.cols, rows: B.LAVA && B.LAVA.rows }, corners: B.CORNERS,
      plate: [B.PLATE_W, B.PLATE_H], hash: B.hash, counts: B.counts };
  });
}

async function main() {
  const mode = process.argv[2] || 'desktop';
  const hit = stopNow();
  if (hit) { console.log('STOP flag present before start: ' + hit); process.exit(3); }
  await mkdir(OUT, { recursive: true });
  await listenStrict();
  const profile = join(process.env.TEMP || WORK, 'envlight-chrome-profile');
  let browser = null;
  try {
    browser = await puppeteer.launch({
      executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      headless: true, userDataDir: profile,
      args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
    });
    const proc = browser.process();
    console.log('chrome pid ' + (proc ? proc.pid : '?') + ' node pid ' + process.pid);
    const page = await browser.newPage();
    if (mode === 'desktop') {
      await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
      await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0', timeout: 90000 });
      await waitReady(page);
      if (stopNow()) throw new Error('STOP flag appeared: ' + stopNow());
      const L = await boardLayers(page);
      await dataUrlToFile(L.on, join(OUT, 'board-desktop.png'));
      await dataUrlToFile(L.onAgain, join(OUT, 'board-desktop-repaint.png'));
      await dataUrlToFile(L.off, join(OUT, 'board-desktop-nomarks.png'));
      await dataUrlToFile(L.offAlt, join(OUT, 'board-desktop-nomarks-t2600.png'));
      await page.screenshot({ path: join(OUT, 'page-desktop-noactors.png') });
      const G = await geometry(page);
      await writeFile(join(OUT, 'geometry-desktop.json'), JSON.stringify({ capture: { viewport: [1600, 1000], dpr: 1,
        pinDriftMs: PIN_MS, pinClockMs: 0, canvasW: L.canvasW, canvasH: L.canvasH, rect: L.rect, view: L.view,
        portrait: L.portrait }, ...G }, null, 1));
      console.log('desktop canvas', L.canvasW, L.canvasH, 'rect', L.rect.join(','));
    } else if (mode === 'probe') {
      /* read-only seams: the engine's own lava-bounce answer per placement cell (+ the flicker at clock 0) */
      await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
      await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0', timeout: 90000 });
      await waitReady(page);
      const cellsArg = JSON.parse(process.argv[3]);
      const R = await page.evaluate((cells) => {
        const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
        P.__pinClock(0);
        const out = {};
        for (const [c, r] of cells) {
          const a = B.cellToScreen(c, r), bx = B.cellToScreen(c + 1, r), by = B.cellToScreen(c, r + 1);
          out[c + ',' + r] = { bounce: P.__lavaBounce(c, r), ex: [bx[0] - a[0], bx[1] - a[1]], ey: [by[0] - a[0], by[1] - a[1]] };
        }
        return { cells: out, flicker: P.__lavaFlicker(0) };
      }, cellsArg);
      await writeFile(join(OUT, 'probe-bounce.json'), JSON.stringify(R, null, 1));
      console.log('probe written');
    } else if (mode === 'phone') {
      const col = +process.argv[3], row = +process.argv[4];
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
      await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'networkidle0', timeout: 90000 });
      await waitReady(page);
      if (stopNow()) throw new Error('STOP flag appeared: ' + stopNow());
      /* the follow-camera's own framing: the player on the square, snap (= the camera centres the
       * player, xlmobile snap()), then pin that exact focus so no easing moves it. */
      const cam = await page.evaluate((c, r) => {
        const P = window.SwoobahXLPlay, M = window.SwoobahXLMobile;
        P.__placeAt(c, r);
        M.snap();
        const st = M.__state();
        M.__pinCamera(st.camPlate[0], st.camPlate[1]);
        return M.__state();
      }, col, row);
      const L = await boardLayers(page);
      await dataUrlToFile(L.on, join(OUT, 'board-phone.png'));
      await dataUrlToFile(L.off, join(OUT, 'board-phone-nomarks.png'));
      await page.screenshot({ path: join(OUT, 'page-phone-noactors.png') });
      const G = await geometry(page);
      await writeFile(join(OUT, 'geometry-phone.json'), JSON.stringify({ capture: { viewport: [390, 844], dpr: 3,
        pinDriftMs: PIN_MS, pinClockMs: 0, canvasW: L.canvasW, canvasH: L.canvasH, rect: L.rect, view: L.view,
        portrait: L.portrait, cam, focusCell: [col, row] }, ...G }, null, 1));
      console.log('phone canvas', L.canvasW, L.canvasH, 'rect', L.rect.join(','), 'portrait', L.portrait, 'zoom', cam.zoom);
    }
  } finally {
    if (browser) { try { await browser.close(); } catch (e) { /* */ } }
    await new Promise((r) => server.close(r));
  }
}

main().then(() => process.exit(0), (e) => { console.error('capture failed:', e && e.stack || e); process.exit(1); });
