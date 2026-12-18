/* R11 diagnostic: why does networkidle0 never arrive on the new tree? Counts requests over time and
 * samples the census. usage: node netidle.mjs <tree> <tag> <port> */
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5294);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = (await browser.pages())[0];
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  let inflight = 0, total = 0; const buckets = [];
  page.on('request', () => { inflight += 1; total += 1; });
  page.on('requestfinished', () => { inflight -= 1; });
  page.on('requestfailed', () => { inflight -= 1; });
  const t0 = Date.now();
  page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  for (let i = 0; i < 12; i++) {
    await sleep(2500);
    let c = null;
    try { c = await page.evaluate('(function(){try{var x=window.SwoobahXLPlay.__castS41().dispCache;return {built:x.built,builtEver:x.builtEver,building:x.building,queued:x.queued,oneShotQueued:x.oneShotQueued,rimRecords:x.rimRecords,rimQueued:x.rimQueued,rimUnproved:x.rimUnproved,rimDeferred:x.rimDeferred,paintSeq:x.paintSeq,totalMb:x.totalMb};}catch(e){return null;}})()'); } catch (e) { /* not ready */ }
    buckets.push({ t: Date.now() - t0, inflight, total, census: c });
    console.log(TAG, 'ms', Date.now() - t0, 'inflight', inflight, 'totalRequests', total, JSON.stringify(c));
  }
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
