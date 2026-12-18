/* S45 round 10 — THE KERNEL EXPERIMENT (run BEFORE the product change).
 *
 * The round-9 blocker is that the CACHED blit and the DIRECT blit of one record disagree by up to
 * 173/255. The fix must make them agree by construction. Before writing it, this settles - by
 * measurement, in the real browser, on the real 2x sheets - which of the candidate shapes can
 * actually reach <= 1 LSB:
 *
 *   A  strip[i] -> dest(w,h)            vs   cell-scratch -> dest(w,h)        (source sub-rect bleed?)
 *   B  canvas record                    vs   PNG-exported Image record        (the round trip's cost)
 *   C  src cell -> dest directly        vs   src cell -> ref copy -> dest     (one resample vs two)
 *   D  integer dest rect                vs   fractional dest rect             (the sub-pixel term)
 *
 * It writes nothing into the game tree and changes no product file.
 * usage: node _kernel-probe.mjs [port]
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const OUT = G + '/output/perf-s45-20260913/optimization/proof-r10';
const PORT = Number(process.argv[2] || 5207);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv = null;

function listening(port) {
  try { return execSync('netstat -ano | findstr LISTENING | findstr :' + port, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); }
  catch (e) { return []; }
}
async function up() {
  if (listening(PORT).length) throw new Error('port ' + PORT + ' is held; refusing to kill anything');
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { /* not yet */ }
    await sleep(100);
  }
  throw new Error('server did not come up');
}

let browser = null;
try {
  await up();
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(500);

  const res = await page.evaluate(async () => {
    const C = window.SwoobahCastS41, sh = C.__sheets();
    /* the record the blocker lives on: cyan `turn`, and its `move` loop for the rim-bearing case */
    const pick = [];
    for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) {
      const r = sh[fig][clip][skin];
      if (!r.img || !(r.scale > 1)) continue;
      if ((clip === 'turn' || clip === 'move') && pick.length < 4) pick.push({ fig, clip, skin, rec: r });
    }
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return [c, g]; };
    const diff = (a, b, w, h) => {
      let px = 0, max = 0;
      for (let i = 0; i < a.length; i += 4) { let d = 0;
        for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
        if (d) { px += 1; if (d > max) max = d; } }
      return { px, max };
    };
    const shot = (g, w, h) => new Uint8Array(g.getImageData(0, 0, w, h).data.buffer);
    const toImg = (c) => new Promise((res2) => { const im = new Image(); im.onload = () => res2(im); im.src = c.toDataURL('image/png'); });

    const out = [];
    for (const p of pick) {
      const rec = p.rec, sw = rec.cell[0], shh = rec.cell[1], frames = rec.frames;
      const refW = 36, refH = Math.max(1, Math.round(rec.cellBoard[1] * refW / rec.cellBoard[0]));
      const cw = 35, ch = Math.max(1, Math.round(rec.cellBoard[1] * cw / rec.cellBoard[0]));
      const i = Math.min(2, frames - 1);
      /* the record, as s41DispDrawCopy builds it: the whole strip */
      const [strip, sg] = mk(refW * frames, refH);
      for (let k = 0; k < frames; k++) sg.drawImage(rec.img, k * sw, 0, sw, shh, k * refW, 0, refW, refH);
      const stripImg = await toImg(strip);
      /* the cell scratch, as the direct path would build it */
      const [cellC, cg] = mk(refW, refH);
      cg.drawImage(rec.img, i * sw, 0, sw, shh, 0, 0, refW, refH);

      const W = 120, H = 120, dx = 20, dy = 20, fdx = 20.37, fdy = 20.62, fw = 34.8, fh = ch * 34.8 / cw;
      const paint = (draw) => { const [c, g] = mk(W, H); draw(g); return shot(g, W, H); };
      /* A  strip sub-rect vs cell scratch, both shrunk ref->cw at an INTEGER rect */
      const A1 = paint((g) => g.drawImage(strip, i * refW, 0, refW, refH, dx, dy, cw, ch));
      const A2 = paint((g) => g.drawImage(cellC, 0, 0, refW, refH, dx, dy, cw, ch));
      /* A0 the same pair at the REFERENCE width (1:1, no resample at blit time) */
      const A01 = paint((g) => g.drawImage(strip, i * refW, 0, refW, refH, dx, dy, refW, refH));
      const A02 = paint((g) => g.drawImage(cellC, 0, 0, refW, refH, dx, dy, refW, refH));
      /* B  canvas record vs PNG-exported Image record (same sub-rect, same dest) */
      const B1 = A1;
      const B2 = paint((g) => g.drawImage(stripImg, i * refW, 0, refW, refH, dx, dy, cw, ch));
      const B01 = paint((g) => g.drawImage(stripImg, i * refW, 0, refW, refH, dx, dy, refW, refH));
      /* C  ONE resample (source -> dest) vs TWO (source -> ref -> dest), same integer dest rect */
      const C1 = paint((g) => g.drawImage(rec.img, i * sw, 0, sw, shh, dx, dy, cw, ch));
      const C2 = A2;
      /* D  integer vs fractional dest rect, single resample from the source (HEAD's direct blit) */
      const D1 = C1;
      const D2 = paint((g) => g.drawImage(rec.img, i * sw, 0, sw, shh, fdx, fdy, fw, fh));
      /* E  the scratch blitted at the fractional rect vs the source at the fractional rect */
      const E1 = paint((g) => g.drawImage(cellC, 0, 0, refW, refH, fdx, fdy, fw, fh));
      const E2 = D2;
      out.push({ fig: p.fig, clip: p.clip, skin: p.skin, frames, cell: [sw, shh], cellBoard: rec.cellBoard,
        refW, refH, cw, ch, frame: i,
        A_strip_vs_cell_shrunk: diff(A1, A2, W, H),
        A0_strip_vs_cell_1to1: diff(A01, A02, W, H),
        B_canvas_vs_png_shrunk: diff(B1, B2, W, H),
        B0_canvas_vs_png_1to1: diff(A01, B01, W, H),
        C_one_vs_two_resamples: diff(C1, C2, W, H),
        D_integer_vs_fractional: diff(D1, D2, W, H),
        E_scratch_vs_source_fractional: diff(E1, E2, W, H) });
    }
    return out;
  });
  writeFileSync(resolve(OUT, 'kernel-probe.json'), JSON.stringify({ port: PORT, errs, res }, null, 2));
  for (const r of res) {
    console.log(r.fig + '/' + r.clip + '/' + r.skin + ' frames=' + r.frames + ' cell=' + r.cell + ' ref=' + r.refW + 'x' + r.refH + ' cw=' + r.cw + 'x' + r.ch);
    for (const k of Object.keys(r)) if (r[k] && r[k].px !== undefined) console.log('    ' + k.padEnd(32) + ' px ' + String(r[k].px).padStart(6) + '  max ' + r[k].max);
  }
  console.log('page errors: ' + errs.length + (errs.length ? ' ' + JSON.stringify(errs) : ''));
} finally {
  if (browser) await browser.close().catch(() => {});
  if (srv) srv.kill();
}
