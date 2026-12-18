/* VERIFY-R10 PRIMARY — item 2: WAS HEAD'S RASTER THE DEGRADED ONE?
 * On the HEAD tree: every display record HEAD actually holds is a BUCKET size bw != the painted
 * width w. HEAD's on-screen sprite is that record resampled AGAIN to (w,h). This measures, for
 * every record and every cell, HEAD's chain against ONE clean resample of the same source cell to
 * the same (w,h):   REF = source -> (w,h)      HEADCHAIN = source -> (bw,bh) -> PNG -> (w,h).
 * w is taken as round(bw / bucketRatio) from HEAD's own census, and also bw-1 / bw-2 as a sweep.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r10/primary';
const ROOT = process.argv[2], TAG = process.argv[3] || 'head', PORT = Number(process.argv[4] || 5261);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  const census = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return {levers:c.levers,keysCap:c.keysCap,built:c.built,totalMb:(c.figures&&0)||null};})()');
  console.log('HEAD census levers', JSON.stringify(census));
  const r = await page.evaluate(() => {
    const sh = window.SwoobahCastS41.__sheets(), out = [];
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return g; };
    const diff = (a, b) => { let px = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { let d = 0;
      for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; } if (d) { px += 1; if (d > mx) mx = d; } }
      return [px, mx]; };
    for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) {
      const rec = sh[fig][clip][skin];
      if (!rec || !rec.img || !rec.disp) continue;
      for (const d of rec.disp) {
        if (!d || !d.img) continue;
        const bw = d.cellW, bh = d.cellH;
        for (const w of [bw - 1, bw - 2, bw - 3]) {
          if (w < 8) continue;
          const h = Math.max(1, Math.round(bh * w / bw));
          let worst = [0, 0], frame = -1;
          for (let i = 0; i < rec.frames; i++) {
            const gR = mk(w, h); gR.drawImage(rec.img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, w, h);
            const R = gR.getImageData(0, 0, w, h).data;
            const gH = mk(w, h); gH.drawImage(d.img, i * bw, 0, bw, bh, 0, 0, w, h);
            const H = gH.getImageData(0, 0, w, h).data;
            const dd = diff(R, H);
            if (dd[1] > worst[1]) { worst = dd; frame = i; }
          }
          out.push({ fig, clip, skin, bw, bh, w, h, cells: rec.frames, worstPx: worst[0], worstMax: worst[1], frame });
        }
      }
    }
    return out;
  });
  const maxAll = Math.max(...r.map((x) => x.worstMax));
  const med = r.map((x) => x.worstMax).sort((a, b) => a - b)[Math.floor(r.length / 2)];
  console.log('HEAD chain vs one clean resample:', r.length, 'record/width pairs; max |delta|', maxAll, 'median', med);
  console.log('examples:'); r.slice(0, 6).forEach((x) => console.log('  ', x.fig, x.clip, x.skin, x.bw + '->' + x.w, 'px', x.worstPx, 'max', x.worstMax));
  writeFileSync(resolve(O, 'headdegrade-' + TAG + '.json'), JSON.stringify({ errs, maxAll, med, rows: r }, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
