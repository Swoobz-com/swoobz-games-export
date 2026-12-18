/* ROUND 15 LAYER A — one tree-agnostic count harness.
 * Tree selection is ONLY VGAME. Every launch starts one strict-port server, fetches and asserts the
 * served xlplay md5, records chrome.exe before launch + the page-probed display, and closes both
 * browser and server in finally. Main arms are 50 s after a 10 s settle. */
import puppeteer from 'puppeteer-core';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const GAME = resolve(process.env.VGAME || '');
const EXPECTED_MD5 = process.env.VMD5 || '';
const PORT = Number(process.env.VPORT || 5450);
const OUT = resolve(process.env.VOUT || 'churn15-out');
const TAG = process.env.VTAG || 'x';
const PHONE = process.env.VPHONE === '1';
const CONTROL = process.env.VCONTROL || '';
const THR = Number(process.env.VTHR || 4);
const SECS = Number(process.env.VSECS || 50);
const SETTLE_MS = Number(process.env.VSETTLE_MS || 10000);
const K = Number(process.env.VK || 3);
const SEED = Number(process.env.VSEED || 20260910) >>> 0;
const allowed = ['', 'prewarmoff', 'cA1', 'cA2', 'cA2rim', 'cA4', 'cA5', 'cA6'];
if (!GAME || !EXPECTED_MD5) throw new Error('VGAME and VMD5 are required');
if (!allowed.includes(CONTROL)) throw new Error('bad VCONTROL ' + CONTROL);
mkdirSync(OUT, { recursive: true });
const md5 = (b) => createHash('md5').update(b).digest('hex');
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2' };
const chromeCount = () => {
  try { return Number(execFileSync('powershell.exe',['-NoProfile','-Command',"(Get-Process chrome -ErrorAction SilentlyContinue | Measure-Object).Count"],{encoding:'utf8'}).trim()); }
  catch { return -1; }
};
const displayAdapters = () => {
  try { return execFileSync('powershell.exe',['-NoProfile','-Command',"Get-CimInstance Win32_VideoController | Select-Object Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status | ConvertTo-Json -Compress"],{encoding:'utf8'}).trim(); }
  catch (e) { return 'DISPLAY_QUERY_FAILED ' + e.message; }
};
let server;
let browser;
let serverClosed = false;
const closeServer = async () => {
  if (!server || serverClosed) return;
  serverClosed = true;
  await new Promise((res) => { try { server.closeAllConnections(); server.close(res); } catch { res(); } });
};
try {
  server = createServer((q,r) => {
    try {
      const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/,'') || 'index.html';
      const file = resolve(join(GAME, rel));
      if (!file.startsWith(GAME)) { r.writeHead(403).end('forbidden'); return; }
      const body = readFileSync(file);
      r.writeHead(200,{'content-type':mime[extname(file).toLowerCase()]||'application/octet-stream','cache-control':'no-store'}); r.end(body);
    } catch { r.writeHead(404).end('not found'); }
  });
  await new Promise((res,rej) => { server.once('error',rej); server.listen(PORT,'127.0.0.1',res); });
  const served = await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`,{cache:'no-store'}).then(async r=>Buffer.from(await r.arrayBuffer()));
  const servedMd5 = md5(served);
  if (servedMd5 !== EXPECTED_MD5) throw new Error(`served xlplay md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
  const chromeExeBeforeLaunch = chromeCount();
  const osDisplays = displayAdapters();
  browser = await puppeteer.launch({executablePath:CHROME,headless:false,
    args:['--window-size=1616,1020','--force-color-profile=srgb','--disable-lcd-text'],
    defaultViewport:PHONE?{width:412,height:915,deviceScaleFactor:2.625,isMobile:true,hasTouch:true}:{width:1600,height:900,deviceScaleFactor:1}});
  const page=(await browser.pages())[0];
  const cdp=await page.target().createCDPSession(); if(THR>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});
  const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('requestfailed',q=>errs.push('requestfailed '+q.url()));
  await page.evaluateOnNewDocument(() => {
    const W = window;
    W.__LF = { calls: 0, checked: 0, maxDelta: 0, worst: null, over1: 0, samples: [] };
    const orig = W.createImageBitmap.bind(W);
    const rd = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    W.createImageBitmap = function (src, sx, sy, sw, sh) {
      W.__LF.calls++;
      const p = orig.apply(W, arguments);
      try {
        if (W.__LF.checked < 40 && src && src.getContext && typeof sw === 'number') {
          const before = src.getContext('2d').getImageData(sx, sy, sw, sh).data;
          p.then((bmp) => {
            try {
              rd.canvas.width = sw; rd.canvas.height = sh;
              rd.clearRect(0, 0, sw, sh); rd.drawImage(bmp, 0, 0);
              const after = rd.getImageData(0, 0, sw, sh).data;
              let mx = 0, at = -1, nonzero = 0;
              for (let i = 0; i < before.length; i++) {
                const d = Math.abs(before[i] - after[i]);
                if (d) nonzero++;
                if (d > mx) { mx = d; at = i; }
              }
              W.__LF.checked++;
              W.__LF.samples.push({ sw, sh, maxDelta: mx, nonzeroChannels: nonzero, totalChannels: before.length });
              if (mx > 1) W.__LF.over1++;
              if (mx > W.__LF.maxDelta) {
                W.__LF.maxDelta = mx;
                W.__LF.worst = { sw, sh, at, before: [before[at - (at % 4)], before[at - (at % 4) + 1], before[at - (at % 4) + 2], before[at - (at % 4) + 3]], after: [after[at - (at % 4)], after[at - (at % 4) + 1], after[at - (at % 4) + 2], after[at - (at % 4) + 3]] };
              }
            } catch (e) { W.__LF.err = String(e); }
          });
        }
      } catch (e) { W.__LF.err2 = String(e); }
      return p;
    };
  });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await new Promise((r) => setTimeout(r, SECS * 1000));
  const lf = await page.evaluate(() => JSON.parse(JSON.stringify(window.__LF)));
  const census = await page.evaluate(() => JSON.parse(JSON.stringify(window.SwoobahXLPlay.__castS41().dispCache || {})));
  const row = { tag: TAG, treeMd5: servedMd5, chromeExeBeforeLaunch, osDisplays, pageErrors: errs.length,
    lateFidelity: { createImageBitmapCalls: lf.calls, cellsChecked: lf.checked, maxDeltaLSB: lf.maxDelta, cellsOver1LSB: lf.over1, worst: lf.worst, err: lf.err || null, err2: lf.err2 || null, firstSamples: (lf.samples || []).slice(0, 8) },
    census: { lateReady: census.lateReady ?? null, lateHits: census.lateHits ?? null, lateMb: census.lateMb ?? null, lateEvicted: census.lateEvicted ?? null, warmOpen: census.warmOpen ?? null, paintSeq: census.paintSeq ?? null, directBodyCells: census.directBodyCells ?? null, directRimCells: census.directRimCells ?? null, fillSliceMsMax: census.fillSliceMsMax ?? null, fillSliceBudgetMs: census.fillSliceBudgetMs ?? null } };
  writeFileSync(join(OUT, `latefid-${TAG}.json`), JSON.stringify(row, null, 1));
  console.log(JSON.stringify(row, null, 1));
} finally {
  try { if (browser) await browser.close(); } catch {}
  await closeServer();
}
