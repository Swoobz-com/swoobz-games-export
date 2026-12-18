/* VERIFY-R10 PRIMARY — item 11 detail: WHERE do record and single-cell reference differ? */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r10/primary';
const PORT = Number(process.argv[2] || 5252);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try { execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }); throw new Error('port held'); } catch (e) { if (String(e.message).includes('held')) throw e; }
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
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
  const r = await page.evaluate(() => {
    const sh = window.SwoobahCastS41.__sheets();
    const rec = sh.cyan.idle.back;
    const d = rec.disp.filter((x) => x && x.img && x.cellW === 34)[0];
    const cw = d.cellW, ch = d.cellH, i = 19;
    const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; return g; };
    const gA = mk(); gA.drawImage(d.img, i * cw, 0, cw, ch, 0, 0, cw, ch);
    const A = gA.getImageData(0, 0, cw, ch).data;
    const gB = mk(); gB.drawImage(rec.img, i * rec.cell[0], 0, rec.cell[0], rec.cell[1], 0, 0, cw, ch);
    const B = gB.getImageData(0, 0, cw, ch).data;
    /* control: is the strip itself the cause? redraw the strip here, cell by cell, and compare */
    const cs = document.createElement('canvas'); cs.width = cw * rec.frames; cs.height = ch;
    const gs = cs.getContext('2d', { willReadFrequently: true });
    gs.imageSmoothingEnabled = true; gs.imageSmoothingQuality = 'high';
    for (let k = 0; k < rec.frames; k++) gs.drawImage(rec.img, k * rec.cell[0], 0, rec.cell[0], rec.cell[1], k * cw, 0, cw, ch);
    const S = gs.getImageData(i * cw, 0, cw, ch).data;
    const pix = [];
    for (let p = 0; p < cw * ch; p++) { const o = p * 4;
      let dd = 0; for (let c = 0; c < 4; c++) dd = Math.max(dd, Math.abs(A[o + c] - B[o + c]));
      let ds = 0; for (let c = 0; c < 4; c++) ds = Math.max(ds, Math.abs(S[o + c] - B[o + c]));
      let da = 0; for (let c = 0; c < 4; c++) da = Math.max(da, Math.abs(S[o + c] - A[o + c]));
      if (dd || ds || da) pix.push({ x: p % cw, y: (p - (p % cw)) / cw, recVsRef: dd, stripVsRef: ds, stripVsRec: da,
        rec: [A[o], A[o + 1], A[o + 2], A[o + 3]], ref: [B[o], B[o + 1], B[o + 2], B[o + 3]], strip: [S[o], S[o + 1], S[o + 2], S[o + 3]] });
    }
    return { cw, ch, frame: i, frames: rec.frames, srcCell: rec.cell, imgW: rec.img.width, imgH: rec.img.height,
      dImgW: d.img.width, dImgH: d.img.height, dKey: d.key, dRim: !!d.rim, n: pix.length, pix: pix.slice(0, 40),
      maxRecVsRef: Math.max(0, ...pix.map((p) => p.recVsRef)), maxStripVsRef: Math.max(0, ...pix.map((p) => p.stripVsRef)),
      maxStripVsRec: Math.max(0, ...pix.map((p) => p.stripVsRec)) };
  });
  console.log(JSON.stringify({ ...r, pix: undefined }, null, 1));
  console.log('first differing pixels:'); r.pix.slice(0, 18).forEach((p) => console.log('  ', JSON.stringify(p)));
  writeFileSync(resolve(O, 'kerneldetail.json'), JSON.stringify({ errs, ...r }, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
