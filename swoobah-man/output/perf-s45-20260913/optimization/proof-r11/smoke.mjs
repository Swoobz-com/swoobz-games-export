/* R11 smoke: load, warm, read the census, report page errors + cache bytes. */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r11';
const PORT = Number(process.argv[2] || 5251);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (PORT < 5200) throw new Error('port >= 5200');
try { if (execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim()) throw new Error('port held ' + PORT); } catch (e) { if (String(e.message).includes('port held')) throw e; }
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const cons = []; page.on('console', (m) => { if (m.type() === 'error') cons.push(m.text()); });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1500);
  const before = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm(true)');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { timeout: 180000 });
  await sleep(800);
  const warm = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await sleep(15000);
  const play = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const out = { port: PORT, errs, consoleErrors: cons.slice(0, 20),
    before: { totalMb: before.totalMb, built: before.built },
    warm: { totalMb: warm.totalMb, built: warm.built, rimRecords: warm.rimRecords, rimUnproved: warm.rimUnproved,
      rimDeferred: warm.rimDeferred, copyCells: warm.copyCells, scratchBlits: warm.scratchBlits,
      figures: Object.fromEntries(Object.entries(warm.figures).map(([k, v]) => [k, { mb: v.mb, rimMb: Math.round(v.rimBytes / 1048576 * 100) / 100, records: v.records, sizes: Object.keys(v.sizes).length }])) },
    play: { totalMb: play.totalMb, built: play.built, builtEver: play.builtEver, rimRecords: play.rimRecords,
      rimUnproved: play.rimUnproved, rimDeferred: play.rimDeferred, scratchBlits: play.scratchBlits,
      copyCells: play.copyCells, syncBuilds: play.syncBuilds, demandSync: play.demandSync, demandFailed: play.demandFailed,
      demandMsMax: play.demandMsMax, demandCapped: play.demandCapped, shotBuildMsMax: play.shotBuildMsMax,
      shotSliceMsMax: play.shotSliceMsMax, evictBy: play.evictBy, decodeRejected: play.decodeRejected,
      paintSeq: play.paintSeq, oneShotQueued: play.oneShotQueued, building: play.building } };
  console.log(JSON.stringify(out, null, 1));
  writeFileSync(resolve(O, 'smoke.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
