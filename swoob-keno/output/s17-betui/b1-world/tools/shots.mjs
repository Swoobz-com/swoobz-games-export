// B1 W4: deterministic state screenshots for the BEFORE (n3) / AFTER (b1) SSIM comparison.
// node tools/shots.mjs <port> <outDir> <vp,vp,...>
// The page runs on the repo's own virtual clock (tree/_s10-vclock.mjs VCLOCK + VCLOCK_TL), stepped from document start with a FIXED time base, so both
// trees render the same virtual instant: every timer, rAF, Web Animation and document.timeline read is virtual; only network / decode are real
// (the tool steps until the page is ready + the resource list is quiet, then on to a fixed virtual time T0 before the first frame).
// States: 01-pre-empty · 02-picks (3) · 03-ten-picks · 04-turbo-draw-mid (landed >= 5) · 05-big-settle (forced draw, 6 hits) · 06-autoplay · 07-menu · 08-fair
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { VCLOCK, VCLOCK_TL, DT } from '../tree/_s10-vclock.mjs';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
const [port, outDir, vpList] = process.argv.slice(2);
const VPS = {
  iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  'iphone-small': { width: 375, height: 664, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
};
const PICKS = [2, 7, 13, 19, 26, 31, 38, 40, 11, 22];
const FORCE_BIG = [2, 7, 13, 19, 26, 31, 1, 3, 4, 5];   // 6 of the 10 picks hit (tools/evidence.mjs FORCE.big)
const T0 = 9000;   // virtual ms of the first frame
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = {};
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 600000,
  userDataDir: await mkdtemp(join(tmpdir(), 'b1sh-')), args: ['--no-sandbox'] });
async function open(vp, q) {
  const v = VPS[vp], page = await browser.newPage(); await page.setViewport(v);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ } });
  // test harness only: seeded randomness, so the fair panel's seeds / hashes are the same text in both trees (the real game uses the real crypto)
  await page.evaluateOnNewDocument(() => { let s = 0x5eedb1; const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    Math.random = r; crypto.getRandomValues = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) u[i] = Math.floor(r() * 256); return a; }; });
  await page.evaluateOnNewDocument(VCLOCK); await page.evaluateOnNewDocument(VCLOCK_TL);
  await page.evaluateOnNewDocument(() => { window.__V.go(); window.__V.vt = 40;
    window.__trace = []; addEventListener('swoob:presentation-trace', e => window.__trace.push(e.detail && e.detail.type)); addEventListener('swoob:ui', e => window.__trace.push('ui:' + e.detail.type)); });
  const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${port}/?look=n${q || ''}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const step = (n = 1) => page.evaluate(async (n, dt) => { let t; for (let i = 0; i < n; i++) t = await window.__V.step(dt); return t; }, n, DT);
  let quiet = 0, last = -1, vt = 0;
  for (let i = 0; i < 2000; i++) {
    vt = await step(3);
    const st = await page.evaluate(() => ({ ok: !!(window.__lkn && window.__v2) && document.fonts.status === 'loaded' && document.readyState === 'complete' && document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural)/.test(document.documentElement.dataset.rig || '') && [...document.images].every(i => i.complete || i.loading === 'lazy'),
      n: performance.getEntriesByType('resource').length }));
    if (st.ok && st.n === last) quiet++; else quiet = 0; last = st.n;
    if (quiet >= 20) break;
  }
  const readyVt = vt;
  while (vt < T0) vt = await step(1);
  return { page, v, step, errs, readyVt, startVt: vt };
}
async function tap(o, sel) {
  const b = await o.page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  if (!b) throw new Error('no ' + sel);
  if (o.v.hasTouch) await o.page.touchscreen.tap(b[0], b[1]); else await o.page.mouse.click(b[0], b[1]);
  await o.step(6);
}
const shot = async (o, dir, name) => { await o.page.screenshot({ path: join(dir, name + '.png') }); };
for (const vp of vpList.split(',')) {
  const dir = join(outDir, vp); await mkdir(dir, { recursive: true }); const L = log[vp] = {};
  // A: pre-empty, picks, ten picks, turbo draw mid, big settle (forced draw)
  let o = await open(vp, '&forceDraw=' + FORCE_BIG.join(',')); L.A = { readyVt: o.readyVt, startVt: o.startVt };
  await shot(o, dir, '01-pre-empty');
  for (const n of PICKS.slice(0, 3)) await tap(o, `#board .cell[data-n="${n}"]`);
  await o.step(60); await shot(o, dir, '02-picks');
  for (const n of PICKS.slice(3)) await tap(o, `#board .cell[data-n="${n}"]`);
  await o.step(60); await shot(o, dir, '03-ten-picks');
  await tap(o, '#v2Turbo'); await o.step(30);
  await tap(o, '#v2Fire');
  let k = 0; while (k++ < 3000 && !(await o.page.evaluate(() => (window.__v2.landed || 0) >= 5))) await o.step(1);
  L.A.midSteps = k; await shot(o, dir, '04-turbo-draw-mid');
  k = 0; while (k++ < 6000 && !(await o.page.evaluate(() => window.__trace.includes('round-settled') || window.__trace.includes('ui:rearm')))) await o.step(1);
  L.A.settleSteps = k; await o.step(90); await shot(o, dir, '05-big-settle');
  L.A.hits = await o.page.evaluate(() => [...document.querySelectorAll('#board .cell.hit')].map(c => +c.dataset.n));
  L.A.errs = o.errs; await o.page.close();
  // B: autoplay sheet
  o = await open(vp, ''); L.B = { readyVt: o.readyVt };
  await tap(o, '#v2Auto'); await o.step(54); await shot(o, dir, '06-autoplay');
  L.B.open = await o.page.evaluate(() => !document.getElementById('autoConfig').hidden); L.B.errs = o.errs; await o.page.close();
  // C: menu, fair check
  o = await open(vp, ''); L.C = { readyVt: o.readyVt };
  await tap(o, '#v2Menu'); await o.step(48); await shot(o, dir, '07-menu');
  L.C.menu = await o.page.evaluate(() => document.getElementById('sideDrawer').classList.contains('open'));
  await o.page.evaluate(() => document.getElementById('lknDrawerX').click()); await o.step(40);
  await tap(o, '#lknSeal'); await o.step(48); await shot(o, dir, '08-fair');
  L.C.fair = await o.page.evaluate(() => document.getElementById('dFair').classList.contains('open')); L.C.errs = o.errs; await o.page.close();
  console.log(vp, JSON.stringify(L));
}
await browser.close();
await writeFile(join(outDir, 'shots-log.json'), JSON.stringify(log, null, 1));
