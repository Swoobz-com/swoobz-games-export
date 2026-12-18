// r3img.mjs (load weight r3, 2026-11-14): finding 4. The request list of boardxl.html for each ?img= value, against a
// reference: every spelling of `png` must give exactly the ?img=png list (the original PNGs, tier off); every hostile or
// unknown value must give exactly the default (ship) list, with no request off the page's origin.
// usage: node r3img.mjs --port=<r3srv> --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const PORT = +arg('port'), OUT = arg('out'), BASE = 'http://127.0.0.1:' + PORT;
await fetch(BASE + '/__rules?r=' + encodeURIComponent('[]'));
const SINGLE = arg('single', null);   // --single=<group>|<env q>|<img q>: one case only (the frozen pre-r1 root as a reference)
const ALL_CASES = [
  ['png-ref', '', 'img=png'], ['png', '', 'img=PNG'], ['png', '', 'img=png%20'], ['png', '', 'img=%20Png+'], ['png', '', 'img=pNg%09'],
  ['default-ref', '', ''], ['default', '', 'img='], ['default', '', 'img=SHIP'], ['default', '', 'img=sd90%20'], ['default', '', 'img=..%2F..%2Fx'],
  ['default', '', 'img=http://evil.example/x'], ['default', '', 'img=ship%00'], ['default', '', 'img=%E0%A4%A'], ['default', '', 'img=__proto__'],
  ['default', '', 'img=png.webp'], ['default', '', 'img=pngx'],
  ['envpng-ref', 'env=new', 'img=png'], ['envpng', 'env=new', 'img=PNG'], ['envpng', 'env=new', 'img=png%20'],
  ['envdefault-ref', 'env=new', ''], ['envdefault', 'env=new', 'img=%2e%2e'], ['envdefault', 'env=new', 'img=constructor'],
];
const CASES = SINGLE !== null ? [SINGLE.split('|')] : ALL_CASES;
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const out = [];
try {
  for (const [group, envq, imgq] of CASES) {
    const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await page.setViewport({ width: 1600, height: 900 });
    const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const reqs = [], off = [];
    page.on('request', (r) => { const u = r.url(); if (/^(blob|data):/.test(u)) return; if (!u.startsWith(BASE + '/')) { off.push(u); return; } const p = new URL(u); if (p.pathname === '/favicon.ico') return; /* Chrome asks for it once per browser, on the first page only */ reqs.push(p.pathname + (p.pathname.endsWith('.html') ? '' : p.search)); });
    const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
    const q = [envq, imgq].filter(Boolean).join('&');
    await page.goto(BASE + '/boardxl.html' + (q ? '?' + q : ''), { waitUntil: 'load', timeout: 300000 });
    await page.waitForFunction(envq ? 'window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true && window.SwoobahEnvWorld && window.SwoobahEnvWorld.census().settled'
      : 'window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 300000, polling: 100 });
    let last = -1, same = 0; const t0 = Date.now();
    while (same < 3 && Date.now() - t0 < 60000) { await new Promise((r) => setTimeout(r, 700)); if (reqs.length === last) same++; else { same = 0; last = reqs.length; } }
    const tier = await page.evaluate('window.SwoobahImgTier ? { active: window.SwoobahImgTier.active, tier: window.SwoobahImgTier.tier, stats: window.SwoobahImgTier.stats() } : null');
    await ctx.close();
    out.push({ group, q, tier, list: reqs.slice().sort(), n: reqs.length, png: reqs.filter((r) => /\.png$/.test(r)).length, webp: reqs.filter((r) => /\.webp$/.test(r)).length, off, errs });
  }
} finally { await browser.close(); }
const refOf = (g) => out.find((o) => o.group === g.replace(/-ref$/, '') + '-ref') || out[0];
let fails = 0;
for (const o of out) {
  const ref = refOf(o.group);
  const same = JSON.stringify(o.list) === JSON.stringify(ref.list);
  o.sameAsRef = same; o.ref = ref.q || '(none)';
  const ok = same && o.off.length === 0 && o.errs.length === 0;
  if (!ok) fails++;
  console.log(`${o.group.padEnd(15)} ?${(o.q || '').padEnd(32)} tier=${String(o.tier && o.tier.tier).padEnd(5)} active=${o.tier && o.tier.active} req=${o.n} png=${o.png} webp=${o.webp} off-origin=${o.off.length} errs=${o.errs.length} sameAs(?${o.ref})=${same}`);
}
console.log('CASES ' + out.length + ' FAIL ' + fails);
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
