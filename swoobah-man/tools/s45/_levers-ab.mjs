/* S45 close — THE LEVERS A/B (cache levers a/b/c on vs `?levers=off`), desktop 1600x900 DPR 1.
 *
 *   node tools/s45/_levers-ab.mjs           # server on 5189 must be up (node serve.mjs 5189)
 *
 * WHAT IT PROVES, at a PINNED clock and a pinned drift, on the real board, with the FOUR ghosts
 * parked in explicit states (ghost 0 = cyan on the square with magma to its screen right, facing
 * right; ghost 1 = violet on the square with magma to its screen left, facing left, i.e. FLIPPED;
 * ghosts 2/3 idle at home) and the thief at spawn:
 *   S38  `?cast=s38` vs `?cast=s38&levers=off`  -> the two canvases are BYTE-IDENTICAL (md5 both).
 *   S41  `?cast=s41` vs `?cast=s41&levers=off`  -> every differing pixel lies inside a ghost's drawn
 *        rect (+1 px); per ghost: the record width vs the drawn width (scale 1 = reference width,
 *        so only the rim can differ there; < 1 = lever c's shrink, the body differs too).
 *   S41  `?cast=s41&levers=bc` vs `?cast=s41`   -> lever (a) ALONE: the rim at half resolution;
 *        differing pixels = the rim's, count + max delta per ghost.
 * Crops (x4 nearest) of ghost 0 and ghost 1 for off / on / |diff| are written beside the JSON.
 * Headed Chrome (device truth). Never asserts money, never steps the game. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import zlib from 'node:zlib';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5189);
const OUT = 'output/perf-s45/levers/';
const T = 30000;
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');

/* a tiny PNG writer (RGBA, no deps) for the crops */
function png(w, h, rgba) {
  const crc = (buf) => { let c = ~0; for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (~c) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy ? rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4) : raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const crop = (buf, W, x0, y0, w, h, zoom, fn) => {
  const out = Buffer.alloc(w * zoom * h * zoom * 4);
  for (let y = 0; y < h * zoom; y++) for (let x = 0; x < w * zoom; x++) {
    const sx = x0 + Math.floor(x / zoom), sy = y0 + Math.floor(y / zoom); const i = (sy * W + sx) * 4, o = (y * w * zoom + x) * 4;
    const px = fn ? fn(i) : [buf[i], buf[i + 1], buf[i + 2], 255];
    out[o] = px[0]; out[o + 1] = px[1]; out[o + 2] = px[2]; out[o + 3] = 255;
  }
  return png(w * zoom, h * zoom, out);
};

async function shoot(set, query) {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
  });
  const res = { set, query, errs: [] };
  try {
    const page = (await browser.pages())[0];
    page.on('pageerror', (e) => res.errs.push(e.message));
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${set}&drawn=on${query ? '&' + query : ''}`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
    if (set === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
    await page.evaluate('window.pinDrift(0)');
    await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T}); })()`);
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
    if (set === 's41') {
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 100, timeout: 120000 });
      await page.waitForFunction(`(function(){ var S = window.SwoobahCastS41.__sheets(), W = window.SwoobahCastS41.WARM_CLIPS; for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L = S[f][c][s].disp || [];
        for (var q = 0; q < L.length; q++) if (L[q].img && W.indexOf(c) >= 0 && !L[q].rim) return false; } return true; })()`, { polling: 100, timeout: 120000 });
    }
    /* the two magma squares, the rim-flip probe's method */
    const squares = await page.evaluate(() => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, rows = [];
      for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) {
        const lb = P.__lavaBounce(c, r); if (!lb || lb.s < 0.95) continue;
        const a = B.cellToScreen(c, r), bx = B.cellToScreen(c + 1, r), by = B.cellToScreen(c, r + 1);
        const ex = [bx[0] - a[0], bx[1] - a[1]], ey = [by[0] - a[0], by[1] - a[1]];
        const vx = ex[0] * lb.dx + ey[0] * lb.dy, vy = ex[1] * lb.dx + ey[1] * lb.dy;
        rows.push({ c, r, vx, vy, horiz: Math.abs(vx) >= Math.abs(vy) });
      }
      const pick = (sign) => rows.filter((q) => q.horiz && Math.sign(q.vx) === sign && Math.abs(q.vy) < 0.3 * Math.abs(q.vx)).sort((p, q) => sign * (q.vx - p.vx))[0];
      /* ghosts 2/3 park on FIXED squares (the first two walkable squares with no lava bounce, scanning
       * from the top row) - not on wherever the round had walked them before the rAF stub, which
       * differs per load and put S38 ghost pixels outside the ON run's rects */
      const quiet = [];
      for (let r = 0; r < B.MOVE.rows && quiet.length < 2; r++) for (let c = 0; c < B.MOVE.cols && quiet.length < 2; c++) {
        if (!B.isWalkable(c, r)) continue; const lb = P.__lavaBounce(c, r); if (lb && lb.s > 0) continue; quiet.push({ c, r });
      }
      return { vxPos: pick(1), vxNeg: pick(-1), quiet };
    });
    const paint = () => page.evaluate((sq, T) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
      window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
      p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
        strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
      Object.assign(p.ghosts[0], { col: sq.vxPos.c, row: sq.vxPos.r, dir: [1, 0], prog: 0.3, step: 1 });
      Object.assign(p.ghosts[1], { col: sq.vxNeg.c, row: sq.vxNeg.r, dir: [-1, 0], prog: 0.3, step: 1 });
      Object.assign(p.ghosts[2], { col: sq.quiet[0].c, row: sq.quiet[0].r });
      Object.assign(p.ghosts[3], { col: sq.quiet[1].c, row: sq.quiet[1].r });
      p.tik = null;
      P.__pinClock(T);
      const cv = document.getElementById('screen'), c = cv.getContext('2d', { willReadFrequently: true });
      B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
      P.draw(c);
      const id = c.getImageData(0, 0, cv.width, cv.height);
      let s = ''; const a = new Uint8Array(id.data.buffer);
      for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
      const ghosts = [0, 1, 2, 3].map((i) => { const d = P.__s41Drawn(i); const gr = P.__ghostRect(i);
        return { rect: gr, s41: d ? { clip: d.clip, skin: d.skin, frame: d.frame, flip: d.flip, disp: d.disp, drawn: d.rect, sq: d.sq } : null }; });
      return { w: cv.width, h: cv.height, b64: btoa(s), ghosts, census: P.__castS41().dispCache };
    }, squares, T);
    await paint();                    // first paint may build a one-shot synchronously; the export lands between evaluates
    await new Promise((r) => setTimeout(r, 300));
    const A = await paint();
    await new Promise((r) => setTimeout(r, 300));
    const B2 = await paint();
    res.w = A.w; res.h = A.h; res.buf = Buffer.from(A.b64, 'base64'); res.stable = A.b64 === B2.b64;
    res.md5 = md5(res.buf); res.ghosts = A.ghosts; res.squares = squares;
    res.census = { totalMb: A.census.totalMb, built: A.census.built, levers: A.census.levers, oneShotSync: A.census.oneShotSync, oneShotAsync: A.census.oneShotAsync,
                   keys: Object.fromEntries(Object.entries(A.census.figures || {}).map(([f, v]) => [f, Object.keys(v.sizes)])) };
  } finally { await browser.close().catch(() => {}); }
  return res;
}

function diff(a, b, W, rects, pad) {
  let n = 0, maxd = 0, outside = 0; const per = rects.map(() => ({ px: 0, maxDelta: 0 })); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  const inR = (x, y, r) => r && x >= r[0] - pad && x < r[0] + r[2] + pad && y >= r[1] - pad && y < r[1] + r[3] + pad;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    if (!d) continue;
    n++; if (d > maxd) maxd = d; const x = (i >> 2) % W, y = ((i >> 2) / W) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    let hit = false;
    rects.forEach((r, k) => { if (inR(x, y, r)) { hit = true; per[k].px++; if (d > per[k].maxDelta) per[k].maxDelta = d; } });
    if (!hit) outside++;
  }
  return { px: n, maxDelta: maxd, outsideGhostRects: outside, bbox: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null, perGhost: per };
}

const tree = execSync('md5sum js/xlplay.js js/boardxl.js', { encoding: 'utf8' }).trim().replace(/\s+/g, ' ');
const report = { when: new Date().toISOString(), tree, clockMs: T, runs: {} };
/* `s38|ab=2` is the CONTROL: the same s38 page loaded twice - whatever differs between two loads
 * with the ghosts VISIBLE (the per-load ghost paint state the pinned dump hides) is the noise floor
 * the on-vs-off s38 comparison must be read against. */
const runs = [['s38', ''], ['s38', 'levers=off'], ['s38', 'ab=2'], ['s41', ''], ['s41', 'levers=off'], ['s41', 'levers=bc']];
const R = {};
for (const [set, q] of runs) {
  const r = await shoot(set, q); R[set + '|' + q] = r;
  console.log(`${set} ${q || '(levers on)'}: md5 ${r.md5} stable ${r.stable} errs ${r.errs.length}` + (set === 's41' ? ` cache ${r.census.totalMb} MB built ${r.census.built} levers ${JSON.stringify(r.census.levers)} oneShot sync/async ${r.census.oneShotSync}/${r.census.oneShotAsync}` : ''));
  report.runs[set + '|' + q] = { md5: r.md5, stable: r.stable, errs: r.errs, ghosts: r.ghosts, squares: r.squares, census: r.census };
}
const rectsOf = (r) => r.ghosts.map((g) => (g.s41 && g.s41.drawn) || g.rect);
/* S38: identical */
const s38on = R['s38|'], s38off = R['s38|levers=off'];
const s38ctl = R['s38|ab=2'];
report.s38 = { identical: s38on.md5 === s38off.md5, md5On: s38on.md5, md5Off: s38off.md5, diff: diff(s38on.buf, s38off.buf, s38on.w, rectsOf(s38on), 1),
               control_sameConfigTwoLoads: { md5: s38ctl.md5, diff: diff(s38on.buf, s38ctl.buf, s38on.w, rectsOf(s38on), 1) } };
console.log('S38 levers on vs off: identical', report.s38.identical, JSON.stringify(report.s38.diff));
console.log('S38 CONTROL same config, two loads:', JSON.stringify(report.s38.control_sameConfigTwoLoads.diff));
/* S41: on vs off, and (a) alone */
const on = R['s41|'], off = R['s41|levers=off'], bc = R['s41|levers=bc'];
const scale = (r) => r.ghosts.map((g) => g.s41 && g.s41.disp ? { fig: g.s41.clip + '/' + g.s41.skin, flip: g.s41.flip, recW: g.s41.disp.cellW, drawnW: g.s41.drawn[2], scale: +(g.s41.drawn[2] / g.s41.disp.cellW).toFixed(4), rim: g.s41.disp.rim, key: g.s41.disp.key } : null);
report.s41 = {
  onVsOff: { diff: diff(on.buf, off.buf, on.w, rectsOf(on), 1), scalesOn: scale(on), scalesOff: scale(off) },
  aAlone_bcVsOn: { diff: diff(on.buf, bc.buf, on.w, rectsOf(on), 1), scalesBc: scale(bc) },
};
console.log('S41 levers on vs off:', JSON.stringify(report.s41.onVsOff.diff), 'scales on', JSON.stringify(report.s41.onVsOff.scalesOn));
console.log('S41 (a) alone [bc vs abc]:', JSON.stringify(report.s41.aAlone_bcVsOn.diff), 'scales bc', JSON.stringify(report.s41.aAlone_bcVsOn.scalesBc));
/* crops of ghost 0 and 1: off / on / |diff| x4 */
for (const G of [0, 1]) {
  const g = on.ghosts[G]; const rr = (g.s41 && g.s41.drawn) || g.rect; const M = 8;
  const x0 = Math.max(0, Math.floor(rr[0] - M)), y0 = Math.max(0, Math.floor(rr[1] - M)), w = Math.ceil(rr[2] + 2 * M), h = Math.ceil(rr[3] + 2 * M);
  writeFileSync(`${OUT}ab-ghost${G}-off.png`, crop(off.buf, on.w, x0, y0, w, h, 4));
  writeFileSync(`${OUT}ab-ghost${G}-on.png`, crop(on.buf, on.w, x0, y0, w, h, 4));
  writeFileSync(`${OUT}ab-ghost${G}-diff-x8.png`, crop(on.buf, on.w, x0, y0, w, h, 4, (i) => { const d = Math.min(255, 8 * Math.max(Math.abs(on.buf[i] - off.buf[i]), Math.abs(on.buf[i + 1] - off.buf[i + 1]), Math.abs(on.buf[i + 2] - off.buf[i + 2]))); return [d, d, d, 255]; }));
  writeFileSync(`${OUT}ab-ghost${G}-a-alone-diff-x8.png`, crop(on.buf, on.w, x0, y0, w, h, 4, (i) => { const d = Math.min(255, 8 * Math.max(Math.abs(on.buf[i] - bc.buf[i]), Math.abs(on.buf[i + 1] - bc.buf[i + 1]), Math.abs(on.buf[i + 2] - bc.buf[i + 2]))); return [d, d, d, 255]; }));
}
writeFileSync(OUT + 'levers-ab.json', JSON.stringify(report, null, 1));
console.log('wrote', OUT + 'levers-ab.json');
