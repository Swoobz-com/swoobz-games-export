// v3imgerr.mjs (verotty r3, line 6): page errors + off-origin for hostile ?img= values, board page and env page. node v3imgerr.mjs --port=5486 --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), out = arg('out'), origin = 'http://127.0.0.1:' + port;
const V = ['png', 'PNG', 'png%20', '%20Png+', '__proto__', 'constructor', 'toString', '../../../etc/passwd', 'http://evil.example/x', '//evil.example/x', 'javascript:alert(1)', '%', '%E0%A4%A', 'png%zz', 'A'.repeat(10000), '%00png', 'ship', 'sd90', 'webp90', '__proto__%20png', 'png&img=ship'];
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = [];
for (const env of [false, true]) for (const v of V) {
  const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
  const errs = [], cons = [], urls = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 140))); page.on('console', (m) => { if (m.type() === 'error') cons.push(m.text().slice(0, 120)); });
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); cdp.on('Network.requestWillBeSent', (e) => urls.push(e.request.url));
  const q = 'img=' + v + (env ? '&env=new' : '');
  await page.goto(origin + '/boardxl.html?' + q, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  const art = await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000, polling: 200 }).then(() => true, () => false);
  if (env) await page.waitForFunction('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && window.SwoobahEnvWorld.census().settled', { timeout: 30000, polling: 200 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1200));
  const tier = await page.evaluate('window.SwoobahImgTier ? { tier: window.SwoobahImgTier.tier, active: window.SwoobahImgTier.active, fb: window.SwoobahImgTier.stats().fallback.length } : null').catch(() => null);
  const http = urls.filter((u) => /^https?:/.test(u)); const off = http.filter((u) => !u.startsWith(origin + '/'));
  const r = { env, v: v.length > 40 ? v.slice(0, 20) + '...(' + v.length + ')' : v, art, tier, n: http.length, off: off.length, pageErrs: errs, consErr: cons.filter((c) => !/404/.test(c)).length };
  res.push(r); console.log(env ? 'env ' : 'def ', r.v.padEnd(28), '| art', art, '| tier', JSON.stringify(tier), '| n', r.n, 'off', r.off, 'pageErrs', errs.length, 'consErr(non-404)', r.consErr);
  await page.close();
}
await browser.close(); fs.writeFileSync(out, JSON.stringify(res, null, 1));
