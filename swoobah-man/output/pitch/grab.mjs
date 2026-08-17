/* grab.mjs — the ONE way this round obtains its two real subjects.
 *
 * Shared by measure.mjs and calib.mjs deliberately: if the calibration ran
 * against a different frame from the one the measurement reads, the thresholds
 * it picks would be fitted to a picture nobody is measuring. This is the same
 * defect shape the repo already carries a note about at output/recess/lip.mjs
 * ("one function so the measurement harness and the acceptance gate cannot
 * drift apart"), so it is one function here from the start.
 *
 * Serves the repo READ-ONLY on its own port and modifies nothing.
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, '..', '..');
export const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const REF_PATH = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\characterpacman\\map new.jpg';

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

export function serveRepo(port) {
  const server = createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
      if (rel === '/') rel = '/index.html';
      const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
      if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
      const b = await readFile(f);
      res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                           'cache-control': 'no-store' });
      res.end(b);
    } catch { res.writeHead(404).end('no'); }
  }).listen(port);
  return { server, ROOT };
}

export function launch() {
  return puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
    protocolTimeout: 600000,
  });
}

const decode = (o) => ({ w: o.w, h: o.h, d: new Uint8ClampedArray(Buffer.from(o.b64, 'base64')), P: o.P });

/** OUR RENDER — the shipped path, mid position on the real route, CAM_Z 1.62,
 *  hunters parked off-board so the dot lattice is not polluted by sprites.
 *  Also returns the projection's OWN row/column ladders in device px: for this
 *  subject the true answer is knowable, and handing it back is what makes C3
 *  a measurement instead of an argument. */
export async function grabOurs(page, port) {
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 30000 });
  const o = await page.evaluate(() => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    const D4 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    const key = (c, r) => r * V.COLS + c;
    const prev = new Map([[key(M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row), null]]);
    const q = [[M.PLAYER_SPAWN.col, M.PLAYER_SPAWN.row]];
    while (q.length) {
      const [c, r] = q.shift();
      if (c === M.GATE.col && r === M.GATE.row) break;
      for (const k of Object.keys(D4)) {
        const nc = M.wrapCol(c + D4[k][0], r), nr = r + D4[k][1];
        if (nr < 0 || nr >= V.ROWS || M.isWall(S.grid, nc, nr) || prev.has(key(nc, nr))) continue;
        prev.set(key(nc, nr), [c, r]); q.push([nc, nr]);
      }
    }
    const path = []; let cur = [M.GATE.col, M.GATE.row];
    while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])) || null; }
    path.reverse();
    const [c, r] = path[Math.floor(path.length * 0.55)];
    if (M.isWall(S.grid, c, r)) throw new Error('mid tile is a WALL');
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.paused = false;
    S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
    S.player.col = c; S.player.row = r; S.player.dir = 'up'; S.player.wantDir = null;
    S.player.acc = 0; S.player.cornerPx = 0;
    S.stunFrames = 0; S.freezeFrames = 0; S.justAte = 0;
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    G.tick(S); V.CAM.zoom(1.62); G.render(S);
    const x = cv.getContext('2d', { willReadFrequently: true });
    const im = x.getImageData(0, 0, cv.width, cv.height);
    let s2 = ''; const CH = 32768;
    for (let i = 0; i < im.data.length; i += CH) s2 += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
    const k = cv.width / V.W;
    /* rowsDev is the row EDGE ladder; centresDev is where a DOT is actually
     * drawn. The distinction is not cosmetic: comparing detected bands against
     * the edges puts every band half a row out, which reads as "the detector
     * missed every row" when the detector was right and the target was wrong.
     * Pitch is the difference between consecutive entries and is identical for
     * both, which is why KY was already correct while coverage said 12/32. */
    const rowsDev = [], centresDev = [], colsDev = [], cellWDev = [];
    for (let rr = 0; rr <= V.ROWS; rr++) rowsDev.push(V.povY(rr) * k);
    for (let rr = 0; rr < V.ROWS; rr++) centresDev.push(V.povY(rr + 0.5) * k);
    for (let cc = 0; cc <= V.COLS; cc++) colsDev.push(V.povX(cc, V.ROWS / 2) * k);
    /* ONE CELL'S WIDTH AT EVERY DEPTH, from the projection itself. The bead
     * detector has to infer this from gaps between beads, and on a row whose
     * corridor is broken by lava every gap it can see spans more than one cell
     * — so its width is right where the lattice is dense and a multiple where
     * it is not. Here the true answer is free, so Q2's own row gets an exact
     * companion instead of a caveat. */
    for (let rr = 0; rr < V.ROWS; rr++)
      cellWDev.push((V.povX(1, rr + 0.5) - V.povX(0, rr + 0.5)) * k);
    return { w: cv.width, h: cv.height, b64: btoa(s2),
             P: { ROWS: V.ROWS, COLS: V.COLS, TILE: V.TILE, camZ: 1.62,
                  dpr: window.devicePixelRatio, cssW: cv.getBoundingClientRect().width,
                  devPerLogical: k, midCol: c, midRow: r, viewW: V.W, viewH: V.H,
                  rowsDev, centresDev, colsDev, cellWDev } };
  });
  return decode(o);
}

/** THE REFERENCE — decoded by the same Chrome that rendered ours, so the two
 *  subjects never differ by their codec or colour handling. */
export async function grabRef(page) {
  const b64 = (await readFile(REF_PATH)).toString('base64');
  const o = await page.evaluate(async (uri) => {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = uri;
    });
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let s = ''; const CH = 32768;
    for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
    return { w: c.width, h: c.height, b64: btoa(s), P: null };
  }, `data:image/jpeg;base64,${b64}`);
  return decode(o);
}

/** Write an RGBA buffer to PNG through the same page. */
export async function savePng(page, path, img) {
  const { writeFileSync } = await import('node:fs');
  const b64 = Buffer.from(img.d.buffer, img.d.byteOffset, img.d.length).toString('base64');
  const url = await page.evaluate((w, h, b) => {
    const bin = atob(b);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const im = g.createImageData(w, h);
    for (let i = 0; i < im.data.length; i++) im.data[i] = bin.charCodeAt(i);
    g.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  }, img.w, img.h, b64);
  writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
}
