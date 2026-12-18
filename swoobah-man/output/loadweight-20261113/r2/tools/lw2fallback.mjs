// lw2fallback.mjs - r2 (from r1 lwfallback.mjs): with `ship` the DEFAULT (no ?img=), a missing or broken ship WebP falls
// back to that file's PNG, never to a blank; and with EVERY ship file gone the page still comes up whole, on PNGs.
// usage: node lw2fallback.mjs --base=http://localhost:5741 --out=<json>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const base = arg('base', 'http://localhost:5741');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const GARBAGE = Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 this is not an image at all', 'latin1');
const CASES = [
  { name: 'ship (default) env: 3 missing + 2 corrupt', q: '?env=new',
    missing: ['/assets/rope/_img/ship/hang.webp', '/characterpacman/_img/ship/board-plate-XL.webp', '/assets/env-world/zone1/layers/_img/ship/S15.webp'],
    corrupt: ['/assets/player/_img/ship/walk_D.webp', '/assets/pellets/_img/ship/dot.webp'] },
  { name: 'ship (default) board: 2 missing + 2 corrupt', q: '',
    missing: ['/assets/hunter/_img/ship/walk_D.webp', '/assets/ghost-clips/cyan/spook/_img/ship/small_U.webp'],
    corrupt: ['/assets/player-clips/hit/_img/ship/walk_L.webp', '/output/rope-preview/_img/ship/sign-plate.webp'] },
  { name: 'ship (default) env: EVERY ship file missing (whole page on PNG fallbacks)', q: '?env=new', missing: [], missingRe: /\/_img\/ship\//, corrupt: [], all: true },
  { name: 'r1 tier still works: webp90 env, 1 missing', q: '?env=new&img=webp90', missing: ['/assets/rope/_img/webp90/hang.webp'], corrupt: [] },
];
const res = []; let pass = true;
for (const c of CASES) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  await page.setRequestInterception(true);
  const seen = [];
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname; seen.push(p);
    if (c.missing.includes(p) || (c.missingRe && c.missingRe.test(p))) return r.respond({ status: 404, contentType: 'text/plain', body: 'not found' });
    if (c.corrupt.includes(p)) return r.respond({ status: 200, contentType: 'image/webp', body: GARBAGE });
    return r.continue();
  });
  const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await page.goto(base + '/boardxl.html' + c.q, { waitUntil: 'load', timeout: 120000 });
  let ok = true, why = '';
  try {
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 120000 });
    if (c.q.includes('env=new')) await page.waitForFunction('window.SwoobahEnvWorld.census().settled', { timeout: 120000 });
  } catch (e) { ok = false; why = 'not ready: ' + e.message; }
  await new Promise((r) => setTimeout(r, 1500));
  const st = await page.evaluate('window.SwoobahImgTier.stats()');
  const zones = c.q.includes('env=new') ? await page.evaluate('window.SwoobahEnvWorld.census().zones.map(z => z.id + ":" + z.ready)') : null;
  const broken = c.missing.concat(c.corrupt).filter((p) => p.endsWith('.webp'));
  const pngFor = (w) => w.replace(/\/_img\/[a-z0-9]+\//, '/').replace(/\.webp$/, '.png');
  const pngAsked = broken.map((w) => [pngFor(w), seen.includes(pngFor(w))]);
  const wantTier = (/img=([a-z0-9]+)/.exec(c.q) || [, 'ship'])[1];
  if (st.tier !== wantTier) { ok = false; why += ' tier ' + st.tier + ' (want ' + wantTier + ')'; }
  if (c.all) { if (st.fallback.length !== st.mapped || st.webp !== 0) { ok = false; why += ' expected every image to fall back'; } }
  const fbSrc = new Set(st.fallback.map((s) => s.split(' (')[0]));      // the plate is loaded by two loaders: count files, not calls
  if (!c.all && (fbSrc.size !== broken.length || pngAsked.some((x) => !x[1]))) { ok = false; why += ' fallback files ' + fbSrc.size + ' vs ' + broken.length; }
  if (zones && zones.some((z) => !z.endsWith(':true'))) { ok = false; why += ' zone not ready ' + zones; }
  const loaderErrs = errs.filter((e) => /could not load|could not re-import/.test(e));
  if (loaderErrs.length) { ok = false; why += ' loader errors ' + loaderErrs.length; }
  res.push({ case: c.name, ok, why, stats: { mapped: st.mapped, webp: st.webp, sdScaled: st.sdScaled, fallbacks: st.fallback.length, sample: st.fallback.slice(0, 5) }, zones, pngAsked, loaderErrs });
  console.log((ok ? 'PASS ' : 'FAIL ') + c.name + ' · tier ' + st.tier + ' · mapped ' + st.mapped + ' webp ' + st.webp + ' fallback ' + st.fallback.length + (zones ? ' · zones ' + zones.join(' ') : '') + (why ? ' · ' + why : ''));
  if (!ok) pass = false;
  await ctx.close();
}
await browser.close();
if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(res, null, 1));
console.log(pass ? 'VERDICT PASS' : 'VERDICT FAIL');
process.exit(pass ? 0 : 1);
