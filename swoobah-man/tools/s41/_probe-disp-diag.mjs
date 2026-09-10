/* S44 · display-cache diagnostic: how long the copies and their rims take, and whether any rim never lands.
 *   node tools/s41/_probe-disp-diag.mjs   (server on 5188) */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
const con = [];
page.on('console', (m) => { const t = m.text(); if (/rim|disp|swoobah/i.test(t)) con.push(t.slice(0, 160)); });
page.on('pageerror', (e) => con.push('PAGEERROR ' + e.message));
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
console.log('ready at', ((Date.now() - t0) / 1000).toFixed(1), 's');
await page.evaluate('window.pinDrift(0)');
await page.evaluate('(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(24000); })()');
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
const tw = Date.now();
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
const census = () => page.evaluate(`(function(){ var S = window.SwoobahCastS41.__sheets(), out = { recs: 0, img: 0, warmRecs: 0, warmRim: 0 };
  for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L = S[f][c][s].disp || []; for (var q = 0; q < L.length; q++) { out.recs++; if (L[q].img) out.img++;
    if (c === 'idle' || c === 'move') { out.warmRecs++; if (L[q].rim) out.warmRim++; } } }
  var d = window.SwoobahXLPlay.__castS41().dispCache; out.building = d.building; out.queued = d.queued; out.built = d.built; return out; })()`);
let last = '';
for (let i = 0; i < 90; i++) {
  const c = await census();
  const line = JSON.stringify(c);
  if (line !== last) { console.log(((Date.now() - tw) / 1000).toFixed(1) + 's', line); last = line; }
  if (c.building === 0 && c.queued === 0 && c.warmRim === c.warmRecs) break;
  await new Promise((r) => setTimeout(r, 2000));
}
console.log('console lines:', con.length); con.slice(0, 20).forEach((l) => console.log('  ', l));
await browser.close();
