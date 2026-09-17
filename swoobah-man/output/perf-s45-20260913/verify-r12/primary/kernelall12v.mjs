/* VERIFY-R10 PRIMARY — items 2 + 11.
 * EVERY CELL of EVERY display record of EVERY s41 sheet, three rasters compared:
 *   REC = the real record d.img (exported PNG strip), cell i, blitted 1:1  -> what the CACHED arm draws
 *   SCR = the scratch kernel (reused canvas, clearRect, willReadFrequently, smoothing high),
 *         one resample rec.img cell -> (cellW,cellH)                      -> what the DIRECT arm draws
 *   REF = ONE clean resample of the same source cell into a FRESH canvas   -> the faithful reference
 * Law under test: max |delta| <= 1 on REC-vs-SCR (agreement) and REC-vs-REF (faithfulness).
 * usage: node kernelall.mjs <treeDir> <tag> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r12/primary';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5251);
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listening(port) {
  try { return execSync('netstat -ano | findstr LISTENING | findstr :' + port, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; }
}
if (listening(PORT).length) throw new Error('port held: ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1200);
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm(true)');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { timeout: 180000 });
  await sleep(600);
  const list = await page.evaluate(() => {
    const sh = window.SwoobahCastS41.__sheets(), out = [];
    for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) {
      const rec = sh[fig][clip][skin];
      if (!rec || !rec.img || !rec.disp) continue;
      const recs = rec.disp.filter((d) => d && d.img).map((d) => [d.cellW, d.cellH, d.filled||0, d.rimFilled||0]);
      if (recs.length) out.push({ fig, clip, skin, frames: rec.frames, cell: rec.cell.slice(), recs });
    }
    return out;
  });
  console.log('sheets with records:', list.length, 'records:', list.reduce((a, s) => a + s.recs.length, 0),
    'cells:', list.reduce((a, s) => a + s.recs.length * s.frames, 0));
  const results = [];
  for (const s of list) {
    const r = await page.evaluate((s) => {
      const sh = window.SwoobahCastS41.__sheets();
      const rec = sh[s.fig][s.clip][s.skin];
      /* the scratch kernel, reproduced exactly as js/xlplay.js:1942-1957 (ONE reused canvas) */
      if (!window.__scr) { const c = document.createElement('canvas'); c.width = 0; window.__scr = { c, g: null }; }
      const S = window.__scr;
      const scratch = function (cw, ch, i) {
        const c = S.c;
        if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; S.g = null; }
        let g2 = S.g; if (!g2) { g2 = S.g = c.getContext('2d', { willReadFrequently: true }); } else g2.clearRect(0, 0, cw, ch);
        g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high';
        g2.drawImage(rec.img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
        return g2.getImageData(0, 0, cw, ch).data;
      };
      if (!window.__scrRim) { const c = document.createElement('canvas'); c.width = 0; window.__scrRim = { c, g: null }; }
      const SR = window.__scrRim;
      const rimScratch = function (cw, ch, i) {
        const c = SR.c;
        if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; SR.g = null; }
        let g2 = SR.g; if (!g2) { g2 = SR.g = c.getContext('2d', { willReadFrequently: true }); } else g2.clearRect(0, 0, cw, ch);
        g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high';
        g2.drawImage(rec.rim, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
        return g2.getImageData(0, 0, cw, ch).data;
      };
      const fresh = (w, h, opts) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return g; };
      const diff = (a, b) => { let px = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { let d = 0;
          for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
          if (d) { px += 1; if (d > mx) mx = d; } } return [px, mx]; };
      const out = { fig: s.fig, clip: s.clip, skin: s.skin, frames: rec.frames, cell: rec.cell.slice(), recs: [] };
      for (const d of rec.disp) {
        if (!d || !d.img) continue;
        const cw = d.cellW, ch = d.cellH;
        const rr = { cellW: cw, cellH: ch, cells: rec.frames,
          recVsScr: [0, 0], recVsRef: [0, 0], scrVsRef: [0, 0], worst: null, ge2: 0,
          rimCells: 0, rimVsRef: [0, 0], rimVsScr: [0, 0], rimGe2: 0, hasRim: !!(d.rim) };
        rr.unfilledBody = 0; rr.unfilledRim = 0; rr.filledBody = 0; rr.filledRim = 0;
        for (let i = 0; i < rec.frames; i++) {
          if (d.cells && !d.cells[i]) { rr.unfilledBody += 1; continue; }
          rr.filledBody += 1;
          const gRec = fresh(cw, ch); gRec.drawImage(d.img, i * cw, 0, cw, ch, 0, 0, cw, ch);
          const A = gRec.getImageData(0, 0, cw, ch).data;
          const gRef = fresh(cw, ch); gRef.drawImage(rec.img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
          const R = gRef.getImageData(0, 0, cw, ch).data;
          const B = scratch(cw, ch, i);
          const a1 = diff(A, B), a2 = diff(A, R), a3 = diff(B, R);
          if (a1[1] > rr.recVsScr[1] || (a1[1] === rr.recVsScr[1] && a1[0] > rr.recVsScr[0])) rr.recVsScr = a1;
          if (a2[1] > rr.recVsRef[1]) rr.recVsRef = a2;
          if (a3[1] > rr.scrVsRef[1]) rr.scrVsRef = a3;
          const w = Math.max(a1[1], a2[1], a3[1]);
          if (w >= 2) { rr.ge2 += 1; if (!rr.worst || w > rr.worst.w) rr.worst = { frame: i, w, recVsScr: a1, recVsRef: a2, scrVsRef: a3 }; }
          /* VERIFY-R11: THE RIM, against MY OWN clean reference and MY OWN scratch - never the product's kernel */
          if (d.rim && d.rimCells && !d.rimCells[i]) { rr.unfilledRim += 1; }
          else if (d.rim && d.rimW === cw && d.rimH === ch && rec.rim) {
            rr.filledRim += 1;
            const gRA = fresh(cw, ch); gRA.drawImage(d.rim, i * cw, 0, cw, ch, 0, 0, cw, ch);
            const RA = gRA.getImageData(0, 0, cw, ch).data;
            const gRR = fresh(cw, ch); gRR.drawImage(rec.rim, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
            const RR = gRR.getImageData(0, 0, cw, ch).data;
            const RS = rimScratch(cw, ch, i);
            const a4 = diff(RA, RR), a5 = diff(RA, RS);
            rr.rimCells += 1;
            if (a4[1] > rr.rimVsRef[1]) rr.rimVsRef = a4;
            if (a5[1] > rr.rimVsScr[1]) rr.rimVsScr = a5;
            if (a4[1] >= 2 || a5[1] >= 2) rr.rimGe2 += 1;
          }
        }
        out.recs.push(rr);
      }
      return out;
    }, s);
    results.push(r);
    const bad = r.recs.filter((x) => x.ge2).length;
    console.log(s.fig, s.clip, s.skin, 'frames', s.frames, 'records', r.recs.length,
      'maxRecVsScr', Math.max(...r.recs.map((x) => x.recVsScr[1])),
      'maxRecVsRef', Math.max(...r.recs.map((x) => x.recVsRef[1])),
      'maxScrVsRef', Math.max(...r.recs.map((x) => x.scrVsRef[1])), bad ? ('RECORDS>=2LSB ' + bad) : '');
  }
  const flat = results.flatMap((r) => r.recs.map((x) => ({ fig: r.fig, clip: r.clip, skin: r.skin, ...x })));
  const summary = { tag: TAG, tree: ROOT, sheets: results.length, records: flat.length,
    cells: flat.reduce((a, x) => a + x.cells, 0),
    filledBody: flat.reduce((a, x) => a + (x.filledBody||0), 0),
    unfilledBody: flat.reduce((a, x) => a + (x.unfilledBody||0), 0),
    unfilledRim: flat.reduce((a, x) => a + (x.unfilledRim||0), 0),
    maxRecVsScr: Math.max(0, ...flat.map((x) => x.recVsScr[1])),
    maxRecVsRef: Math.max(0, ...flat.map((x) => x.recVsRef[1])),
    maxScrVsRef: Math.max(0, ...flat.map((x) => x.scrVsRef[1])),
    rimCells: flat.reduce((a, x) => a + (x.rimCells || 0), 0),
    recordsWithRim: flat.filter((x) => x.hasRim).length,
    maxRimVsRef: Math.max(0, ...flat.map((x) => (x.rimVsRef || [0, 0])[1])),
    maxRimVsScr: Math.max(0, ...flat.map((x) => (x.rimVsScr || [0, 0])[1])),
    rimCellsGe2: flat.reduce((a, x) => a + (x.rimGe2 || 0), 0),
    recordsWithCellGe2: flat.filter((x) => x.ge2).length,
    cellsGe2: flat.reduce((a, x) => a + x.ge2, 0), errs };
  console.log('SUMMARY', JSON.stringify(summary));
  writeFileSync(resolve(O, 'kernelall-' + TAG + '.json'), JSON.stringify({ summary, results }, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
