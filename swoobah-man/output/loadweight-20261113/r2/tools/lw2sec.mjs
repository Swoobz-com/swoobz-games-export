// lw2sec.mjs - r2 security probes for the ?img= tier switch (2026-11-14; from r1 lwsec.mjs). `ship` is now the DEFAULT.
// A: hostile ?img= values -> the switch resolves to the DEFAULT tier (ship) and the page requests exactly the default
//    page's set (nothing from the URL reaches a path). A2: `?img=png` -> switch OFF, zero tier requests, every image a PNG.
// B: tierUrl() on hostile source paths -> null (the PNG is loaded), plain paths map inside their own folder (_img/ship).
// C: ?env=new[&img=<tier>] with zone1's manifest served with a hostile layer path -> zone1 dropped before any image,
//    zone2 still in, and not one request leaves assets/env-world/ for an env path (only the known non-env files).
// usage: node lw2sec.mjs --base=http://localhost:5741 --out=<json>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const base = arg('base', 'http://localhost:5491');
const out = arg('out');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
const res = { A: [], B: null, C: [], pass: true };
const fail = (why) => { res.pass = false; console.log('FAIL', why); };

async function open(q, intercept) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  const reqs = [];
  page.on('request', (r) => reqs.push(r.url()));
  if (intercept) { await page.setRequestInterception(true); page.on('request', (r) => intercept(r)); }
  await page.goto(base + '/boardxl.html' + q, { waitUntil: 'load', timeout: 120000 });
  return { ctx, page, reqs };
}
const paths = (reqs) => reqs.filter((u) => /^https?:/.test(u)).map((u) => { const x = new URL(u); return (x.origin === new URL(base).origin ? '' : x.origin) + x.pathname; });

// baseline PNG set of the default page
let basePaths;
{
  const { ctx, page, reqs } = await open('');
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1500));
  basePaths = new Set(paths(reqs));
  await ctx.close();
}

// A
const HOSTILE = ['', '../../js/xlplay', 'webp90/../..', '..%2f..%2fjs', '%2e%2e', '__proto__', 'constructor', 'toString', 'hasOwnProperty',
  'WEBP90', 'webp90%00', 'webp90;rm', 'webp9', 'webp900', 'sd90/../../x', 'http://evil.example/', '//evil.example', 'javascript:alert(1)', 'webp90%2F..', '%77ebp90'];
for (const v of HOSTILE) {
  const { ctx, page, reqs } = await open('?img=' + v);  // control for A: ?img=webp90 turns it on (see B, active page) 
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1200));
  const st = await page.evaluate('({ active: window.SwoobahImgTier.active, tier: window.SwoobahImgTier.tier, stats: window.SwoobahImgTier.stats() })');
  const p = paths(reqs);
  const extra = p.filter((x) => !basePaths.has(x));
  const tierReq = p.filter((x) => x.includes('/_img/') || x.endsWith('.webp'));
  // /favicon.ico is fetched by the BROWSER (not the page) once per browser process and then served from its favicon
  // cache in later contexts, so it is absent from every run after the baseline (first sec run: missing 1 in all 20).
  // Only that one browser-owned path is excused; every page-requested path must still be present.
  const missing = [...basePaths].filter((x) => !p.includes(x) && x !== '/favicon.ico');
  const outside = tierReq.filter((x) => !x.includes('/_img/ship/'));
  const row = { value: v, active: st.active, tier: st.tier, requests: p.length, extra, missing: missing.length, missingPaths: missing, favicon: p.includes('/favicon.ico'), tierReq: tierReq.length, outsideShip: outside };
  res.A.push(row);
  if (!st.active || st.tier !== 'ship' || outside.length || extra.length || missing.length) fail('A ' + JSON.stringify(row));
  await ctx.close();
}
console.log('A:', res.A.length, 'hostile ?img= values; resolved to ship for', res.A.filter((r) => r.tier === 'ship').length, '; extra requests', res.A.reduce((s, r) => s + r.extra.length, 0), '; tier requests outside _img/ship', res.A.reduce((s, r) => s + r.outsideShip.length, 0));
// A2: ?img=png is the one off switch
{
  const { ctx, page, reqs } = await open('?img=png');
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1200));
  const st = await page.evaluate('({ active: window.SwoobahImgTier.active, tier: window.SwoobahImgTier.tier, stats: window.SwoobahImgTier.stats() })');
  const p = paths(reqs);
  const tierReq = p.filter((x) => x.includes('/_img/') || x.endsWith('.webp'));
  const pngs = p.filter((x) => x.endsWith('.png')).length;
  res.A2 = { active: st.active, tier: st.tier, mapped: st.stats.mapped, tierReq: tierReq.length, pngs, requests: p.length };
  if (st.active || st.tier !== null || st.stats.mapped !== 0 || tierReq.length) fail('A2 ' + JSON.stringify(res.A2));
  console.log('A2: ?img=png ->', JSON.stringify(res.A2));
  await ctx.close();
}

// B
{
  const { ctx, page } = await open('');
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 120000 });
  res.B = await page.evaluate(() => {
    const T = window.SwoobahImgTier;
    const cases = ['../x.png', '/abs/x.png', 'http://evil.example/x.png', '//evil.example/x.png', 'a/../b.png', 'a/./b.png', './a.png', 'a\\b.png',
      'a/b.png?x=1', 'a/b.png#f', 'a/%2e%2e/b.png', 'a//b.png', '', 'a/b.PNG', 'a/b.png/', 'a/.hidden.png', 'data:image/png;base64,AAAA', 'blob:x.png',
      'assets/rope/hang.png', 'characterpacman/board-plate-XL.png', 'assets/env-world/zone1/layers/SN1-frames/frame_00.png'];
    return cases.map((c) => [c, T.tierUrl(c)]);
  });
  await ctx.close();
  const want = { 'assets/rope/hang.png': 'assets/rope/_img/ship/hang.webp', 'characterpacman/board-plate-XL.png': 'characterpacman/_img/ship/board-plate-XL.webp',
    'assets/env-world/zone1/layers/SN1-frames/frame_00.png': 'assets/env-world/zone1/layers/SN1-frames/_img/ship/frame_00.webp' };
  for (const [c, t] of res.B) { const w = want[c] || null; if (t !== w) fail('B ' + c + ' -> ' + t + ' (want ' + w + ')'); }
  console.log('B:', res.B.filter(([c, t]) => t === null).length, 'hostile paths -> null;', Object.keys(want).length, 'plain paths mapped in their own folder');
}

// C
const HOSTILE_FILES = ['../../../js/xlplay.png', '../zone2/layers/S01.png', '/assets/env-world/zone1/layers/S15.png', 'layers/%2e%2e/%2e%2e/x.png',
  'http://127.0.0.1:1/x.png', 'layers\\..\\..\\x.png', 'layers/S15.png?x=1', 'layers/./S15.png', '//evil.example/x.png', 'layers/../../../characterpacman/board-plate-XL.png'];
for (const tier of ['ship', 'sd90']) for (const hf of HOSTILE_FILES) {
  const intercept = async (r) => {
    const u = new URL(r.url());
    if (u.pathname === '/assets/env-world/zone1/manifest.json') {
      const body = JSON.parse(fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/manifest.json', 'utf8'));
      body.layers[0].file = hf;
      return r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    }
    if (!/^https?:/.test(r.url()) || u.origin !== new URL(base).origin) return r.abort();     // nothing leaves localhost
    return r.continue();
  };
  const { ctx, page, reqs } = await open(tier === 'ship' ? '?env=new' : '?env=new&img=' + tier, intercept);
  await page.waitForFunction('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census().settled', { timeout: 180000, polling: 200 });
  await new Promise((r) => setTimeout(r, 1000));
  const z = await page.evaluate('window.SwoobahEnvWorld.census().zones.map(z => ({ id: z.id, ready: z.ready }))');
  const p = paths(reqs);
  const offOrigin = reqs.filter((u) => /^https?:/.test(u) && new URL(u).origin !== new URL(base).origin);
  const z1img = p.filter((x) => x.startsWith('/assets/env-world/zone1/') && /\.(png|webp)$/.test(x));
  const envLike = p.filter((x) => !x.startsWith('/assets/env-world/') && /env-world|zone1|zone2/.test(x));
  const traversal = p.filter((x) => x.includes('..') || /%2e/i.test(x));
  const row = { tier, file: hf, zones: z, zone1Images: z1img.length, offOrigin: offOrigin.length, envOutside: envLike, traversal };
  res.C.push(row);
  const z1 = z.find((q) => q.id === 'zone1'), z2 = z.find((q) => q.id === 'zone2');
  if ((z1 && z1.ready) || !(z2 && z2.ready) || z1img.length || offOrigin.length || envLike.length || traversal.length) fail('C ' + JSON.stringify(row));
  await ctx.close();
}
// control: the same interception with zone1's OWN layer path must leave zone1 in and fetch its tier copies (proves C can see a zone go in)
res.Cctl = [];
for (const tier of ['ship', 'sd90']) {
  const intercept = async (r) => { const u = new URL(r.url()); if (!/^https?:/.test(r.url()) || u.origin !== new URL(base).origin) return r.abort(); return r.continue(); };
  const { ctx, page, reqs } = await open(tier === 'ship' ? '?env=new' : '?env=new&img=' + tier, intercept);
  await page.waitForFunction('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census().settled', { timeout: 180000, polling: 200 });
  const z = await page.evaluate('window.SwoobahEnvWorld.census().zones.map(z => ({ id: z.id, ready: z.ready }))');
  const z1tier = paths(reqs).filter((x) => x.startsWith('/assets/env-world/zone1/') && x.includes('/_img/' + tier + '/'));
  const row = { tier, zones: z, zone1TierImages: z1tier.length };
  res.Cctl.push(row);
  if (!(z.find((q) => q.id === 'zone1') || {}).ready || !z1tier.length) fail('C control ' + JSON.stringify(row));
  await ctx.close();
}
console.log('C control:', res.Cctl.map((r) => r.tier + ' zone1 ' + (r.zones.find((q) => q.id === 'zone1') || {}).ready + ' with ' + r.zone1TierImages + ' tier files').join(' · '));
console.log('C:', res.C.length, 'hostile manifest paths x tiers; zone1 dropped in', res.C.filter((r) => !(r.zones.find((q) => q.id === 'zone1') || {}).ready).length,
  '; zone2 in for', res.C.filter((r) => (r.zones.find((q) => q.id === 'zone2') || {}).ready).length, '; requests off origin', res.C.reduce((s, r) => s + r.offOrigin, 0));
await browser.close();
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(res.pass ? 'VERDICT PASS' : 'VERDICT FAIL');
process.exit(res.pass ? 0 : 1);
