// Weighs what boardxl.html downloads: per case (desktop/phone x default/env=new).
// usage: node weigh.mjs <puppeteer-core dir> <chrome exe> <base url> <out json>
import { createRequire } from 'node:module';
import fs from 'node:fs';
const [, , ppDir, chrome, base, out] = process.argv;
const require = createRequire(ppDir + '/');
const puppeteer = require(ppDir);
const cases = [
  ['desktop-default', '', { width: 1600, height: 900, deviceScaleFactor: 1 }],
  ['desktop-env', '?env=new', { width: 1600, height: 900, deviceScaleFactor: 1 }],
  ['phone-default', '', { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
  ['phone-env', '?env=new', { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
];
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-first-run'] });
const result = {};
try {
  for (const [name, q, vp] of cases) {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport(vp);
    if (vp.isMobile) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
    const cdp = await page.createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const url = new Map(); const rows = []; let failed = 0;
    cdp.on('Network.requestWillBeSent', e => url.set(e.requestId, e.request.url));
    cdp.on('Network.loadingFinished', e => rows.push([url.get(e.requestId) || '?', e.encodedDataLength]));
    cdp.on('Network.loadingFailed', () => { failed++; });
    const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
    await page.goto(base + '/boardxl.html' + q, { waitUntil: 'load', timeout: 120000 });
    // settle: stop when the request count has not grown for 4 polls of 1.5 s (max 90 s)
    let last = -1, same = 0, t0 = Date.now();
    while (same < 4 && Date.now() - t0 < 90000) {
      await new Promise(r => setTimeout(r, 1500));
      if (rows.length === last) same++; else { same = 0; last = rows.length; }
    }
    const groups = {}; let total = 0;
    for (const [u, b] of rows) {
      const p = new URL(u).pathname.split('/').filter(Boolean);
      const g = p[0] === 'assets' ? 'assets/' + (p[1] || '') : (p.length > 1 ? p[0] : '(root)');
      groups[g] = groups[g] || { n: 0, bytes: 0 }; groups[g].n++; groups[g].bytes += b; total += b;
    }
    const top = rows.slice().sort((a, b) => b[1] - a[1]).slice(0, 12).map(([u, b]) => [new URL(u).pathname, b]);
    result[name] = { requests: rows.length, failed, totalBytes: total, totalMiB: +(total / 1048576).toFixed(2), groups, top, urls: rows.map(([u]) => new URL(u).pathname), pageErrors: errs, settleMs: Date.now() - t0 };
    await ctx.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(out, JSON.stringify(result, null, 1));
for (const [k, v] of Object.entries(result)) {
  console.log(k, v.requests, 'req', v.totalMiB, 'MiB', 'failed', v.failed, 'errs', v.pageErrors.length);
  for (const [g, x] of Object.entries(v.groups).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 9)) console.log('   ', (x.bytes / 1048576).toFixed(2).padStart(7), String(x.n).padStart(4), g);
}
