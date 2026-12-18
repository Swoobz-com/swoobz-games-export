/* verotty AC1: pinned canvas hash + request list. --base serves HEAD's boardxl.html by interception (bytes from a file), else the served frozen file. */
const puppeteer = require('puppeteer-core'); const crypto = require('crypto'); const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const a = process.argv.slice(2); const arg = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
const PORT = 5460, BASE = arg('--base', ''), QUERY = arg('--query', ''), PHONE = a.includes('--phone'), OUT = arg('--out');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
async function once(browser) {
  const page = await browser.newPage(); const reqs = [], errs = []; let servedHtmlMd5 = null;
  await page.setRequestInterception(true);
  page.on('request', (r) => { const u = r.url(); reqs.push(u.startsWith('data:') ? 'data:' + sha(u).slice(0, 12) : u.replace(/^http:\/\/127\.0\.0\.1:\d+/, ''));
    if (BASE && /\/boardxl\.html(\?|$)/.test(u)) { const body = fs.readFileSync(BASE); r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body }); return; }
    r.continue(); });
  page.on('response', async (res) => { if (/\/boardxl\.html(\?|$)/.test(res.url())) { try { servedHtmlMd5 = crypto.createHash('md5').update(await res.buffer()).digest('hex'); } catch (e) {} } });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${QUERY ? '?' + QUERY : ''}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
  if (QUERY.indexOf('env=new') >= 0) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await sleep(600);
  await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })'); await sleep(700);
  await page.evaluate('window.dispatchEvent(new Event("resize"))'); await sleep(400);
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); window.SwoobahXLPlay.__pinClock(7000);' + (QUERY.indexOf('env=new') >= 0 ? 'window.__envPin(8000);' : ''));
  await sleep(900); await page.evaluate('window.SwoobahXLPlay.__pinClock(7000); window.pinDrift(1234);');
  for (let k = 0; k < 30; k++) { await sleep(120); await page.evaluate('window.pinDrift(1234)'); }
  await sleep(500);
  const png = Buffer.from((await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))).split(',')[1], 'base64');
  const info = await page.evaluate(() => ({ w: document.getElementById('screen').width, h: document.getElementById('screen').height, envScriptTag: !!document.querySelector('script[src*="envworld"]'), hasEnvGlobal: !!window.SwoobahEnvWorld, envMode: window.__envMode ? window.__envMode() : 'no __envMode' }));
  if (OUT) fs.writeFileSync(OUT + (once.n = (once.n || 0) + 1) + '.png', png);
  await page.close();
  return Object.assign(info, { pngSha256: sha(png), servedHtmlMd5, resources: reqs.slice().sort(), errors: errs });
}
(async () => {
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', '--disable-background-timer-throttling'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE } });
  try { const r1 = await once(browser), r2 = await once(browser);
    const res = { base: BASE || '(served frozen boardxl.html)', query: QUERY, phone: PHONE, r1: Object.assign({}, r1, { resources: undefined }), r2sha: r2.pngSha256, repeatable: r1.pngSha256 === r2.pngSha256, resourceCount: r1.resources.length, resources: r1.resources, envRequests: r1.resources.filter((u) => /env/i.test(u)), at: new Date().toISOString() };
    console.log(JSON.stringify(res)); } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
